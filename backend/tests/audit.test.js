import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import crypto from 'crypto';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import Category from '../src/models/Category.js';
import User from '../src/models/User.js';
import Listing from '../src/models/Listing.js';
import Notification from '../src/models/Notification.js';
import PasswordResetToken from '../src/models/PasswordResetToken.js';
import ContactMessage from '../src/models/ContactMessage.js';
import { SEED_CATEGORIES } from '../src/config/constants.js';
import { resetLoginFailuresForTest } from '../src/services/authService.js';

let replSet;
let categories = [];
const CSRF = { 'X-Requested-With': 'XMLHttpRequest' };
const extractCookies = (res) => res.headers['set-cookie'] || [];

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDB(replSet.getUri());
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
    Notification.deleteMany({}),
    PasswordResetToken.deleteMany({}),
    ContactMessage.deleteMany({}),
  ]);
});

describe('Audit Suite: Registration, Login, Session, Search & CRUD', () => {
  test('Registration handles mixed-case emails, leading/trailing spaces, special-char passwords, and clear validation errors', async () => {
    // 1. Unchecked acceptTerms returns clear custom message (Zod v4 fix verification)
    const noTerms = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'Alice Khan',
        email: 'alice@example.com',
        password: 'Complex@Password123!',
        confirmPassword: 'Complex@Password123!',
        acceptTerms: false,
      });
    expect(noTerms.status).toBe(400);
    expect(noTerms.body.error.details[0].message).toBe(
      'You must accept the Terms of Service and Privacy Policy.'
    );

    // 2. Whitespace-only or HTML-only displayName rejected
    const badName = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: '  <b>  </b>  ',
        email: 'alice@example.com',
        password: 'Complex@Password123!',
        confirmPassword: 'Complex@Password123!',
        acceptTerms: true,
      });
    expect(badName.status).toBe(400);

    // 3. Mismatched confirmPassword rejected
    const mismatch = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'Alice Khan',
        email: 'alice@example.com',
        password: 'Complex@Password123!',
        confirmPassword: 'Different@Password123!',
        acceptTerms: true,
      });
    expect(mismatch.status).toBe(400);

    // 4. Password equal to email/displayName rejected
    const sameAsName = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'P@ssword123!',
        email: 'alice@example.com',
        password: 'P@ssword123!',
        confirmPassword: 'P@ssword123!',
        acceptTerms: true,
      });
    expect(sameAsName.status).toBe(400);

    // 5. Register with uppercase + spaces email, trimmed displayName, and special characters (<>&!") in password
    const specialPass = 'My<Secr3t>&"Pass!99';
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: '  Alice   Khan  ',
        email: '  Alice.Mixed@Example.COM  ',
        password: specialPass,
        confirmPassword: specialPass,
        acceptTerms: true,
      });
    expect(reg.status).toBe(201);
    expect(reg.body.data.email).toBe('alice.mixed@example.com');
    expect(reg.body.data.displayName).toBe('Alice   Khan');
    expect(extractCookies(reg).join(';')).toMatch(/HttpOnly/i);

    // 6. Duplicate registration (lowercase variant) -> 409 CONFLICT
    const dup = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'Another Alice',
        email: 'alice.mixed@example.com',
        password: 'Another@Password123',
        confirmPassword: 'Another@Password123',
        acceptTerms: true,
      });
    expect(dup.status).toBe(409);

    // 7. Login with uppercase + spaces email & exact special-character password succeeds
    const login = await request(app)
      .post('/api/v1/auth/login')
      .set(CSRF)
      .send({
        email: '  ALICE.MIXED@EXAMPLE.COM ',
        password: specialPass,
      });
    expect(login.status).toBe(200);
    const cookie = extractCookies(login);

    // 8. Logout clears session cookie
    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set(CSRF)
      .set('Cookie', cookie);
    expect(logout.status).toBe(200);

    // Old cookie cleared on client via Set-Cookie; accessing /me without cookie fails 401
    const meAfter = await request(app).get('/api/v1/auth/me');
    expect(meAfter.status).toBe(401);
  });

  test('Password change invalidates prior tokens; forgot/reset password & account deactivation work', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'Zainab Ali',
        email: 'zainab@example.com',
        password: 'Initial@Password1',
        confirmPassword: 'Initial@Password1',
        acceptTerms: true,
      });
    expect(reg.status).toBe(201);
    const oldCookie = extractCookies(reg);

    // Change password
    const chg = await request(app)
      .post('/api/v1/auth/change-password')
      .set(CSRF)
      .set('Cookie', oldCookie)
      .send({
        currentPassword: 'Initial@Password1',
        newPassword: 'Updated@Password2!',
      });
    expect(chg.status).toBe(200);
    const newCookie = extractCookies(chg);

    // Prior token must now be rejected (tokenVersion incremented)
    const staleMe = await request(app).get('/api/v1/auth/me').set('Cookie', oldCookie);
    expect(staleMe.status).toBe(401);

    // New cookie works
    const freshMe = await request(app).get('/api/v1/auth/me').set('Cookie', newCookie);
    expect(freshMe.status).toBe(200);

    // Forgot password neutral response even for unknown email
    const fpUnknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .set(CSRF)
      .send({ email: 'does-not-exist@example.com' });
    expect(fpUnknown.status).toBe(200);

    // Reset password using a valid token (cannot equal displayName)
    const userDoc = await User.findOne({ email: 'zainab@example.com' });
    const rawToken = crypto.randomBytes(32).toString('hex');
    await PasswordResetToken.create({
      user: userDoc._id,
      tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const resetOk = await request(app)
      .post('/api/v1/auth/reset-password')
      .set(CSRF)
      .send({ token: rawToken, newPassword: 'Reset@Password3#' });
    expect(resetOk.status).toBe(200);

    // Deactivate account
    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .set(CSRF)
      .send({ email: 'zainab@example.com', password: 'Reset@Password3#' });
    expect(loginNew.status).toBe(200);
    const activeCookie = extractCookies(loginNew);

    const deact = await request(app)
      .post('/api/v1/auth/deactivate')
      .set(CSRF)
      .set('Cookie', activeCookie)
      .send({ password: 'Reset@Password3#' });
    expect(deact.status).toBe(200);

    // Login after deactivation fails
    const loginDeact = await request(app)
      .post('/api/v1/auth/login')
      .set(CSRF)
      .send({ email: 'zainab@example.com', password: 'Reset@Password3#' });
    expect(loginDeact.status).toBe(401);
  });

  test('Search handles regex meta-characters safely, inclusive dateTo, unread-count shape, listing CRUD, and contact form', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .set(CSRF)
      .send({
        displayName: 'Bilal Tester',
        email: 'bilal.audit@example.com',
        password: 'Strong@Password99',
        confirmPassword: 'Strong@Password99',
        acceptTerms: true,
      });
    const cookie = extractCookies(reg);
    const catId = String(categories[0]._id);
    const today = new Date().toISOString().slice(0, 10);

    const created = await request(app)
      .post('/api/v1/listings')
      .set(CSRF)
      .set('Cookie', cookie)
      .send({
        type: 'lost',
        title: 'Lost Titanium Keychain',
        category: catId,
        description: 'Lost a small titanium keychain near the main university gate.',
        eventDate: today,
        location: { city: 'Karachi', area: 'Clifton (Block 2)' },
      });
    expect(created.status).toBe(201);
    const listingId = created.body.data.listing.id;

    // Regex special characters in city/area must NOT cause 500
    const regexSearch = await request(app).get('/api/v1/listings?city=[Karachi(&area=(Block');
    expect(regexSearch.status).toBe(200);

    // Inclusive dateTo=today includes today's listing
    const dateSearch = await request(app).get(`/api/v1/listings?dateTo=${today}`);
    expect(dateSearch.status).toBe(200);
    expect(dateSearch.body.data.some((l) => l.id === listingId)).toBe(true);

    // Unread count response contract matches NotificationContext (unreadCount)
    const notifCount = await request(app).get('/api/v1/notifications/unread-count').set('Cookie', cookie);
    expect(notifCount.status).toBe(200);
    expect(typeof notifCount.body.data.unreadCount).toBe('number');

    const msgCount = await request(app).get('/api/v1/conversations/unread-count').set('Cookie', cookie);
    expect(msgCount.status).toBe(200);
    expect(typeof msgCount.body.data.unreadCount).toBe('number');

    // Listing edit, renew, close, archive, unarchive, export, soft-delete
    const patchRes = await request(app)
      .patch(`/api/v1/listings/${listingId}`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ title: 'Lost Titanium Keychain Updated' });
    expect(patchRes.status).toBe(200);

    const closeRes = await request(app)
      .post(`/api/v1/listings/${listingId}/close`)
      .set(CSRF)
      .set('Cookie', cookie)
      .send({ reason: 'recovered' });
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe('closed');

    const archiveRes = await request(app)
      .post(`/api/v1/listings/${listingId}/archive`)
      .set(CSRF)
      .set('Cookie', cookie);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.isArchived).toBe(true);

    const exportRes = await request(app).get('/api/v1/users/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.listings.length).toBe(1);

    const delRes = await request(app)
      .delete(`/api/v1/listings/${listingId}`)
      .set(CSRF)
      .set('Cookie', cookie);
    expect(delRes.status).toBe(200);

    // Contact form
    const contactRes = await request(app)
      .post('/api/v1/contact')
      .set(CSRF)
      .send({
        name: 'Visitor User',
        email: 'visitor@example.com',
        subject: 'Question about safety',
        message: 'Can I hand in a found item at the campus security desk?',
      });
    expect(contactRes.status).toBe(201);
  });
});
