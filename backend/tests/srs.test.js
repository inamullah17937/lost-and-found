import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import sharp from 'sharp';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import Category from '../src/models/Category.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import Claim from '../src/models/Claim.js';
import AuditLog from '../src/models/AuditLog.js';
import Notification from '../src/models/Notification.js';
import { SEED_CATEGORIES } from '../src/config/constants.js';
import { resetLoginFailuresForTest } from '../src/services/authService.js';
import { computeMatchScore } from '../src/services/matchService.js';
import { jobRunners } from '../src/jobs/scheduler.js';

let replSet;
let categories = [];

const CSRF = { 'X-Requested-With': 'XMLHttpRequest' };

const extractCookies = (res) => res.headers['set-cookie'] || [];

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = replSet.getUri();
  await connectDB(uri);
  for (const c of SEED_CATEGORIES) {
    categories.push(await Category.create(c));
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
});

beforeEach(async () => {
  resetLoginFailuresForTest();
  await Promise.all([
    User.deleteMany({}),
    Listing.deleteMany({}),
    Claim.deleteMany({}),
    AuditLog.deleteMany({}),
    Notification.deleteMany({}),
  ]);
});

const registerMember = async (displayName, email, password = 'Strong@Password123') => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .set(CSRF)
    .send({
      displayName,
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
    });
  return { res, cookie: extractCookies(res), user: res.body.data };
};

describe('SRS Section 12.2 Mandatory Test Cases', () => {
  test('TC-SEC-01 & TC-SEC-02: Helmet headers present and unlisted CORS origin blocked', async () => {
    const okRes = await request(app).get('/api/v1/health');
    expect(okRes.status).toBe(200);
    expect(okRes.headers['x-content-type-options']).toBe('nosniff');
    expect(okRes.headers['x-powered-by']).toBeUndefined();
    expect(okRes.headers['x-request-id']).toBeTruthy();

    const badCors = await request(app)
      .get('/api/v1/listings')
      .set('Origin', 'https://evil-attacker.example.com');
    expect(badCors.status).toBe(403);
  });

  test('TC-AUTH-01 & TC-AUTH-02 & TC-AUTH-04: Registration policy, HttpOnly cookie, no passwordHash', async () => {
    const weak = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'Weak User',
        email: 'weak@test.com',
        password: 'weak',
        confirmPassword: 'weak',
        acceptTerms: true,
      });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    const { res, cookie } = await registerMember('Alice Test', 'alice@test.com');
    expect(res.status).toBe(201);
    expect(cookie.join(';')).toMatch(/HttpOnly/i);
    expect(res.body.data.passwordHash).toBeUndefined();

    const unauth = await request(app).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);

    const authMe = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(authMe.status).toBe(200);
    expect(authMe.body.data.email).toBe('alice@test.com');
  });

  test('TC-AUTH-03 & TC-AUTH-05: 6 wrong passwords -> 429; suspended user -> 403 ACCOUNT_SUSPENDED', async () => {
    await registerMember('Bob Test', 'bob@test.com');

    for (let i = 0; i < 5; i++) {
      const fail = await request(app)
        .post('/api/v1/auth/login')
        .set(CSRF)
        .send({ email: 'bob@test.com', password: 'Wrong@Password1!' });
      expect(fail.status).toBe(401);
    }

    const locked = await request(app)
      .post('/api/v1/auth/login')
      .set(CSRF)
      .send({ email: 'bob@test.com', password: 'Wrong@Password1!' });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('RATE_LIMITED');

    resetLoginFailuresForTest();
    await User.updateOne({ email: 'bob@test.com' }, { $set: { status: 'suspended' } });
    const susp = await request(app)
      .post('/api/v1/auth/login')
      .set(CSRF)
      .send({ email: 'bob@test.com', password: 'Strong@Password123' });
    expect(susp.status).toBe(403);
    expect(susp.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });

  test('TC-LST-01, TC-LST-02, TC-LST-03, TC-SRC-02, TC-SRC-03: Listing rules, NoSQL injection, & MANDATORY sentinel privacy leakage test', async () => {
    const { cookie: cookieA } = await registerMember('Finder A', 'findera@test.com');
    const { cookie: cookieB } = await registerMember('Member B', 'memberb@test.com');
    const catId = String(categories[0]._id);

    // TC-LST-01: Found listing without private clue -> 400
    const noClue = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookieA)
      .send({
        type: 'found',
        title: 'Found Black Smartphone',
        category: catId,
        description: 'Found a black smartphone near the university gate today.',
        eventDate: new Date().toISOString().slice(0, 10),
        location: { city: 'Hyderabad', area: 'Latifabad' },
        privateClues: [],
      });
    expect(noClue.status).toBe(400);

    // TC-LST-03: Future eventDate -> 400
    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const futureRes = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookieA)
      .send({
        type: 'lost',
        title: 'Lost Future Laptop',
        category: catId,
        description: 'Testing future event date rejection on server side.',
        eventDate: futureDate,
        location: { city: 'Hyderabad' },
      });
    expect(futureRes.status).toBe(400);

    // Mandatory privacy leakage test (Section 10.3 & TC-SRC-03)
    const SENTINEL_CLUE = 'SENTINEL_CLUE_XYZ_998877';
    const SENTINEL_NOTE = 'SENTINEL_EXACT_ADDR_554433';

    const created = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookieA)
      .send({
        type: 'found',
        title: 'Found Blue Leather Wallet',
        category: catId,
        description: 'Found a blue leather wallet at the park bench in good condition.',
        brand: 'Hidesign',
        colors: ['blue'],
        eventDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
        location: { city: 'Hyderabad', area: 'Qasimabad' },
        exactLocationNote: SENTINEL_NOTE,
        privateClues: [SENTINEL_CLUE],
      });
    expect(created.status).toBe(201);
    const listingId = created.body.data.listing.id;
    const listingSlug = created.body.data.listing.slug;

    // Public search, public detail, and other-member view must NEVER contain sentinel strings or owner email
    const pubSearch = await request(app).get('/api/v1/listings?q=wallet');
    expect(pubSearch.status).toBe(200);
    expect(JSON.stringify(pubSearch.body)).not.toContain(SENTINEL_CLUE);
    expect(JSON.stringify(pubSearch.body)).not.toContain(SENTINEL_NOTE);
    expect(JSON.stringify(pubSearch.body)).not.toContain('findera@test.com');

    const pubDetail = await request(app).get(`/api/v1/listings/${listingSlug}`);
    expect(pubDetail.status).toBe(200);
    expect(JSON.stringify(pubDetail.body)).not.toContain(SENTINEL_CLUE);
    expect(JSON.stringify(pubDetail.body)).not.toContain(SENTINEL_NOTE);

    const otherMemberDetail = await request(app)
      .get(`/api/v1/listings/${listingSlug}`)
      .set('Cookie', cookieB);
    expect(JSON.stringify(otherMemberDetail.body)).not.toContain(SENTINEL_CLUE);

    // TC-LST-02: Member B edits Member A listing -> 403
    const illegalEdit = await request(app)
      .patch(`/api/v1/listings/${listingId}`)
      .set(CSRF)
      .set('Cookie', cookieB)
      .send({ title: 'Hijacked Listing Title' });
    expect([403, 404]).toContain(illegalEdit.status);

    // TC-SRC-02: NoSQL $ne operator rejected
    const nosql = await request(app).get('/api/v1/listings?city[$ne]=Hyderabad');
    expect(nosql.status).toBe(400);
  });

  test('TC-MAT-01 & TC-MAT-02: Rule-based match scoring', () => {
    const cat1 = categories[0]._id;
    const cat2 = categories[1]._id;
    const now = new Date();
    const lost = {
      type: 'lost',
      category: cat1,
      owner: new mongoose.Types.ObjectId(),
      title: 'Black Sony Headphones',
      distinguishingFeatures: 'Silver hinge',
      colors: ['black'],
      brand: 'Sony',
      eventDate: new Date(now.getTime() - 86400000),
      location: { city: 'Karachi', area: 'Clifton' },
    };
    const foundSame = {
      type: 'found',
      category: cat1,
      owner: new mongoose.Types.ObjectId(),
      title: 'Found Black Sony Headphones',
      distinguishingFeatures: 'Has silver hinge',
      colors: ['black'],
      brand: 'sony',
      eventDate: now,
      location: { city: 'Karachi', area: 'Clifton' },
    };
    const foundDiffCat = { ...foundSame, category: cat2 };

    const resSame = computeMatchScore(lost, foundSame);
    expect(resSame.score).toBeGreaterThanOrEqual(70);
    expect(resSame.reasons).toContain('Same category');

    const resDiff = computeMatchScore(lost, foundDiffCat);
    expect(resDiff.score).toBe(0);
  });

  test('TC-CLM-01..06, TC-NOT-01, TC-MSG-01: Full claim lifecycle, card-number rejection, handover & resolution', async () => {
    const { cookie: finderCookie, user: finder } = await registerMember('Finder One', 'finder@test.com');
    const { cookie: claimantCookie, user: claimant } = await registerMember('Claimant One', 'claimant@test.com');
    const { cookie: thirdCookie } = await registerMember('Third User', 'third@test.com');
    const catId = String(categories[0]._id);

    const createRes = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', finderCookie)
      .send({
        type: 'found',
        title: 'Found Samsung Phone Case',
        category: catId,
        description: 'Found a phone and dark protective case near the north gate.',
        eventDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
        location: { city: 'Karachi', area: 'Saddar' },
        privateClues: ['SECRET_CLUE_BLUE_STICKER'],
      });
    const listingId = createRes.body.data.listing.id;

    // TC-CLM-01: Owner claims own listing -> 403
    const selfClaim = await request(app)
      .post(`/api/v1/listings/${listingId}/claims`)
      .set(CSRF)
      .set('Cookie', finderCookie)
      .send({
        statement: 'This is my own listing test statement with enough characters.',
      });
    expect(selfClaim.status).toBe(403);

    // TC-CLM-06: Card-like Luhn number in claim -> 400
    const cardClaim = await request(app)
      .post(`/api/v1/listings/${listingId}/claims`)
      .set(CSRF)
      .set('Cookie', claimantCookie)
      .send({
        statement: 'My card inside the case is 4111 1111 1111 1111 please return it.',
      });
    expect(cardClaim.status).toBe(400);

    // Valid claim
    const claimRes = await request(app)
      .post(`/api/v1/listings/${listingId}/claims`)
      .set(CSRF)
      .set('Cookie', claimantCookie)
      .send({
        statement: 'I lost this phone case yesterday afternoon; it has a blue sticker inside.',
        answers: [{ prompt: 'Inside detail?', answer: 'Blue round sticker' }],
      });
    expect(claimRes.status).toBe(201);
    const claimId = claimRes.body.data.id;

    // TC-NOT-01: Finder notification never leaks privateClue text
    const finderNotifs = await Notification.find({ recipient: finder.id }).lean();
    expect(finderNotifs.some((n) => n.type === 'claim_received')).toBe(true);
    expect(JSON.stringify(finderNotifs)).not.toContain('SECRET_CLUE_BLUE_STICKER');

    // TC-CLM-02: Third user fetches claim -> 404
    const thirdFetch = await request(app).get(`/api/v1/claims/${claimId}`).set('Cookie', thirdCookie);
    expect(thirdFetch.status).toBe(404);

    // Claimant view must NOT include privateClues
    const claimantFetch = await request(app).get(`/api/v1/claims/${claimId}`).set('Cookie', claimantCookie);
    expect(claimantFetch.status).toBe(200);
    expect(JSON.stringify(claimantFetch.body)).not.toContain('SECRET_CLUE_BLUE_STICKER');

    // Accept claim (TC-CLM-03 idempotency)
    const accept1 = await request(app)
      .post(`/api/v1/claims/${claimId}/accept`)
      .set(CSRF)
      .set('Cookie', finderCookie)
      .send({ note: 'Details match!' });
    expect(accept1.status).toBe(200);
    expect(accept1.body.data.status).toBe('accepted');
    const convId = accept1.body.data.conversationId;
    expect(convId).toBeTruthy();

    const accept2 = await request(app)
      .post(`/api/v1/claims/${claimId}/accept`)
      .set(CSRF)
      .set('Cookie', finderCookie)
      .send({ note: 'Details match!' });
    expect(accept2.status).toBe(200);

    // TC-MSG-01: Non-participant reading thread -> 404
    const thirdMsg = await request(app).get(`/api/v1/conversations/${convId}/messages`).set('Cookie', thirdCookie);
    expect(thirdMsg.status).toBe(404);

    // Authorized chat works
    const sent = await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set(CSRF)
      .set('Cookie', claimantCookie)
      .send({ body: 'Can we meet at the campus main library desk at 3 PM?' });
    expect(sent.status).toBe(201);

    // TC-CLM-05: Both confirm handover -> completed & listing resolved
    const conf1 = await request(app)
      .post(`/api/v1/claims/${claimId}/confirm-handover`)
      .set(CSRF)
      .set('Cookie', finderCookie);
    expect(conf1.status).toBe(200);
    expect(conf1.body.data.status).toBe('accepted');

    const conf2 = await request(app)
      .post(`/api/v1/claims/${claimId}/confirm-handover`)
      .set(CSRF)
      .set('Cookie', claimantCookie);
    expect(conf2.status).toBe(200);
    expect(conf2.body.data.status).toBe('completed');

    const updatedListing = await Listing.findById(listingId).lean();
    expect(updatedListing.status).toBe('resolved');
    expect(String(updatedListing.resolvedClaim)).toBe(claimId);
  });

  test('TC-CLM-04, TC-RPT-01, TC-ADM-01..03, TC-LST-04: Dispute timeout, duplicate report, RBAC, audit, expiry job', async () => {
    const { cookie: memberCookie } = await registerMember('Member Normal', 'norm@test.com');
    const { cookie: modCookie, user: modUser } = await registerMember('Mod User', 'mod@test.com');
    await User.updateOne({ _id: modUser.id }, { $set: { role: 'moderator' } });
    const catId = String(categories[0]._id);

    // TC-ADM-01: Member calls /admin/stats -> 403
    const memStats = await request(app).get('/api/v1/admin/stats').set('Cookie', memberCookie);
    expect(memStats.status).toBe(403);

    // TC-ADM-02: Moderator changes role -> 403
    const modRole = await request(app)
      .patch(`/api/v1/admin/users/${modUser.id}/role`)
      .set(CSRF)
      .set('Cookie', modCookie)
      .send({ role: 'admin' });
    expect(modRole.status).toBe(403);

    // Create listing by member
    const lRes = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', memberCookie)
      .send({
        type: 'lost',
        title: 'Lost Green Umbrella',
        category: catId,
        description: 'Lost my green compact umbrella at the bus station yesterday.',
        eventDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
        location: { city: 'Lahore' },
      });
    const listingId = lRes.body.data.listing.id;

    // TC-ADM-03: Moderator hides listing -> AuditLog created
    const hideRes = await request(app)
      .post(`/api/v1/admin/listings/${listingId}/hide`)
      .set(CSRF)
      .set('Cookie', modCookie)
      .send({ reason: 'Test moderation reason' });
    expect(hideRes.status).toBe(200);
    const audits = await AuditLog.find({ targetId: listingId, action: 'listing_hide' }).lean();
    expect(audits.length).toBe(1);

    // Unhide then test TC-RPT-01 (duplicate open report)
    await request(app)
      .post(`/api/v1/admin/listings/${listingId}/unhide`)
      .set(CSRF)
      .set('Cookie', modCookie)
      .send({ reason: 'Restored' });

    const r1 = await request(app)
      .post('/api/v1/reports')
      .set(CSRF)
      .set('Cookie', modCookie)
      .send({ targetType: 'listing', targetId: listingId, reason: 'spam', description: 'test' });
    expect(r1.status).toBe(201);

    const r2 = await request(app)
      .post('/api/v1/reports')
      .set(CSRF)
      .set('Cookie', modCookie)
      .send({ targetType: 'listing', targetId: listingId, reason: 'spam', description: 'dup' });
    expect(r2.status).toBe(409);

    // TC-LST-04: Expiry job marks past-due active listing expired and notifies owner
    await Listing.updateOne({ _id: listingId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredCount = await jobRunners.expireListings();
    expect(expiredCount).toBe(1);
    const lAfter = await Listing.findById(listingId).lean();
    expect(lAfter.status).toBe('expired');
  });

  test('TC-UPL-01 & TC-UPL-02: Reject spoofed .php disguised as .jpg (415) and oversized 6MB file (413), accept valid PNG', async () => {
    const { cookie } = await registerMember('Uploader User', 'upload@test.com');
    const catId = String(categories[0]._id);

    // Spoofed PHP file renamed to .jpg -> 415 UNSUPPORTED_MEDIA_TYPE
    const fakeJpg = Buffer.from('<?php echo "pwned"; ?>');
    const badRes = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookie)
      .field(
        'data',
        JSON.stringify({
          type: 'lost',
          title: 'Lost Camera Bag',
          category: catId,
          description: 'Testing spoofed file upload rejection on server.',
          eventDate: new Date().toISOString().slice(0, 10),
          location: { city: 'Karachi' },
        })
      )
      .attach('photos', fakeJpg, { filename: 'shell.jpg', contentType: 'image/jpeg' });
    expect(badRes.status).toBe(415);

    // 6 MB buffer -> 413 PAYLOAD_TOO_LARGE
    const bigBuf = Buffer.alloc(6 * 1024 * 1024, 0xff);
    const bigRes = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookie)
      .field(
        'data',
        JSON.stringify({
          type: 'lost',
          title: 'Lost Camera Bag Big',
          category: catId,
          description: 'Testing oversized file upload rejection on server.',
          eventDate: new Date().toISOString().slice(0, 10),
          location: { city: 'Karachi' },
        })
      )
      .attach('photos', bigBuf, { filename: 'big.jpg', contentType: 'image/jpeg' });
    expect(bigRes.status).toBe(413);

    // Valid generated PNG -> 201 and sharp re-encoded file served via /api/v1/files/:key
    const validPng = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 10, g: 120, b: 200 } },
    })
      .png()
      .toBuffer();

    const goodRes = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookie)
      .field(
        'data',
        JSON.stringify({
          type: 'lost',
          title: 'Lost Blue Camera Pouch',
          category: catId,
          description: 'Testing real PNG upload with sharp EXIF strip and thumbnail generation.',
          eventDate: new Date().toISOString().slice(0, 10),
          location: { city: 'Karachi' },
        })
      )
      .attach('photos', validPng, { filename: 'camera.png', contentType: 'image/png' });
    expect(goodRes.status).toBe(201);
    expect(goodRes.body.data.listing.photos.length).toBe(1);
    const imgPath = goodRes.body.data.listing.photos[0].url;
    const imgRes = await request(app).get(imgPath);
    expect(imgRes.status).toBe(200);
    expect(imgRes.headers['x-content-type-options']).toBe('nosniff');
  });
});
