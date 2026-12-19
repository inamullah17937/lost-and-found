import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { DEFAULT_SETTINGS, SEED_CATEGORIES } from '../config/constants.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Setting from '../models/Setting.js';
import Listing from '../models/Listing.js';
import Claim from '../models/Claim.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import { makeListingSlug } from '../utils/sanitize.js';
import { matchService } from '../services/matchService.js';

const withDemo = process.argv.includes('--demo');

const runSeed = async () => {
  await connectDB(env.mongodbUri);
  console.log('Connected to MongoDB for seeding...');

  // 1. Seed 11 official SRS categories (FR-ADM-13)
  const catMap = {};
  for (const c of SEED_CATEGORIES) {
    const doc = await Category.findOneAndUpdate({ slug: c.slug }, c, { upsert: true, new: true });
    catMap[c.slug] = doc;
  }
  console.log(`Seeded ${Object.keys(catMap).length} categories.`);

  // 2. Seed default settings (FR-ADM-14)
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await Setting.findOneAndUpdate({ key }, { $setOnInsert: { key, value } }, { upsert: true });
  }
  console.log('Seeded default settings.');

  // 3. Seed first Admin account (ASM-3, SEC-17, OPS-01)
  const adminEmail = env.adminSeedEmail.toLowerCase();
  let adminUser = await User.findOne({ email: adminEmail });
  if (!adminUser) {
    const passwordHash = await bcrypt.hash(env.adminSeedPassword, env.bcryptCost);
    adminUser = await User.create({
      displayName: 'Platform Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
      status: 'active',
      emailVerified: true,
      mustChangePassword: true,
      profile: { city: 'Karachi', bio: 'System administrator' },
    });
    console.log(`Created seed admin: ${adminEmail} (mustChangePassword: true)`);
  } else {
    console.log(`Admin already exists: ${adminEmail}`);
  }

  if (!withDemo) {
    console.log('Base seed complete. Pass --demo to also seed sample members and listings.');
    await mongoose.disconnect();
    return;
  }

  // 4. Demo accounts & sample data (--demo)
  const demoPassHash = await bcrypt.hash('Demo@12345!', env.bcryptCost);
  const demoAccounts = [
    {
      displayName: 'Ayesha Khan',
      email: 'ayesha@demo.local',
      role: 'member',
      city: 'Hyderabad',
      bio: 'University student — careful finder and community helper.',
    },
    {
      displayName: 'Bilal Ahmed',
      email: 'bilal@demo.local',
      role: 'member',
      city: 'Hyderabad',
      bio: 'Commuter around Latifabad & Qasimabad.',
    },
    {
      displayName: 'Sara Malik',
      email: 'sara@demo.local',
      role: 'member',
      city: 'Karachi',
      bio: 'Campus library volunteer.',
    },
    {
      displayName: 'Omar Moderator',
      email: 'mod@demo.local',
      role: 'moderator',
      city: 'Karachi',
      bio: 'Community safety moderator.',
    },
  ];

  const userMap = {};
  for (const u of demoAccounts) {
    let doc = await User.findOne({ email: u.email });
    if (!doc) {
      doc = await User.create({
        displayName: u.displayName,
        email: u.email,
        passwordHash: demoPassHash,
        role: u.role,
        status: 'active',
        emailVerified: true,
        profile: { city: u.city, bio: u.bio },
      });
    }
    userMap[u.email] = doc;
  }

  const ayesha = userMap['ayesha@demo.local'];
  const bilal = userMap['bilal@demo.local'];
  const sara = userMap['sara@demo.local'];

  // Remove prior demo listings for these users before re-seeding clean demo set
  await Listing.deleteMany({ owner: { $in: [ayesha._id, bilal._id, sara._id] } });

  const daysAgo = (d) => new Date(Date.now() - d * 86400000);
  const expiresIn90 = new Date(Date.now() + 90 * 86400000);

  const sampleListings = [
    {
      type: 'lost',
      title: '[Demo] Lost Black Leather Wallet near Hyderabad Bus Stop',
      category: catMap['wallets-and-cards']._id,
      description: 'Lost my black leather bifold wallet while boarding the evening bus near Latifabad Unit 7. Contains a university library card and transit pass.',
      brand: 'Hidesign',
      colors: ['black'],
      distinguishingFeatures: 'Silver clasp and a slight scratch on the front bottom corner.',
      privateClues: ['Contains a blue gym membership card and a passport photo of a child'],
      eventDate: daysAgo(3),
      location: { city: 'Hyderabad', area: 'Latifabad' },
      exactLocationNote: 'Near Unit 7 main bus shelter opposite the pharmacy.',
      owner: bilal._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Found Black Leather Wallet at Latifabad Bus Stop',
      category: catMap['wallets-and-cards']._id,
      description: 'Found a black leather wallet on the pavement near the bus stop. Kept safely — owner can claim with private identifying details.',
      brand: 'Hidesign',
      colors: ['black'],
      distinguishingFeatures: 'Has a small silver clasp and slight wear on the front corner.',
      privateClues: ['Blue membership card inside', 'Small child photograph tucked in inner slot'],
      eventDate: daysAgo(2),
      location: { city: 'Hyderabad', area: 'Latifabad' },
      exactLocationNote: 'Picked up next to the Latifabad Unit 7 bench at 6 PM.',
      owner: ayesha._id,
      status: 'active',
    },
    {
      type: 'lost',
      title: '[Demo] Silver MacBook Air 13-inch in Grey Sleeve',
      category: catMap['electronics']._id,
      description: 'Left my silver MacBook Air M2 inside a padded grey fabric sleeve at the central study hall desk after afternoon lecture.',
      brand: 'Apple',
      colors: ['silver', 'grey'],
      distinguishingFeatures: 'Small crescent sticker near the hinge and a tiny dent on the left edge.',
      privateClues: ['Wallpaper is a night skyline photo of Lahore', 'USB-C hub in side pocket'],
      eventDate: daysAgo(4),
      location: { city: 'Karachi', area: 'Gulshan-e-Iqbal' },
      owner: sara._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Found Silver Apple Laptop in Padded Grey Case',
      category: catMap['electronics']._id,
      description: 'Handed a silver laptop in a grey sleeve into the campus security desk after finding it on a table in Block B study hall.',
      brand: 'Apple',
      colors: ['silver', 'grey'],
      distinguishingFeatures: 'Has a sticker on the lid near the hinge.',
      privateClues: ['Left side has a small dent and side pocket holds a silver USB-C adapter'],
      eventDate: daysAgo(3),
      location: { city: 'Karachi', area: 'Gulshan-e-Iqbal' },
      owner: ayesha._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Set of House Keys on Blue University Lanyard',
      category: catMap['keys']._id,
      description: 'Found a ring of 4 brass and silver keys attached to a royal blue woven lanyard near the park jogging track.',
      brand: '',
      colors: ['blue', 'silver'],
      distinguishingFeatures: 'Includes a small round plastic fob with worn lettering.',
      privateClues: ['Keyring has a tiny brass compass charm attached'],
      eventDate: daysAgo(1),
      location: { city: 'Hyderabad', area: 'Qasimabad' },
      owner: bilal._id,
      status: 'active',
    },
    {
      type: 'lost',
      title: '[Demo] Navy Blue Canvas Backpack with Engineering Textbooks',
      category: catMap['bags']._id,
      description: 'Lost my navy blue backpack between the main auditorium and parking gate. Contains two hardcover software engineering books and a pencil pouch.',
      brand: 'Herschel',
      colors: ['navy', 'brown'],
      distinguishingFeatures: 'Brown faux-leather straps with magnetic buckles.',
      privateClues: ['Name written inside the front cover of the Algorithms textbook'],
      eventDate: daysAgo(5),
      location: { city: 'Karachi', area: 'Clifton' },
      owner: sara._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Found Tortoiseshell Prescription Glasses in Hard Case',
      category: catMap['accessories']._id,
      description: 'Found a pair of round tortoiseshell prescription eyeglasses inside a brown clamshell hard case at the coffee kiosk.',
      brand: 'Ray-Ban',
      colors: ['brown'],
      distinguishingFeatures: 'Brown textured case with soft microfibre cloth inside.',
      privateClues: ['Cloth inside is bright orange with an optician logo'],
      eventDate: daysAgo(2),
      location: { city: 'Karachi', area: 'Saddar' },
      owner: ayesha._id,
      status: 'active',
    },
    {
      type: 'lost',
      title: '[Demo] Gold Pendant Necklace with Tiny Star Charm',
      category: catMap['jewellery']._id,
      description: 'Lost a delicate gold chain necklace during the outdoor convocation ceremony near the main lawn seating.',
      brand: '',
      colors: ['gold'],
      distinguishingFeatures: 'Thin chain with a small matte star pendant.',
      privateClues: ['Clasp has a tiny heart tag stamped with initials'],
      eventDate: daysAgo(6),
      location: { city: 'Hyderabad', area: 'Saddar' },
      owner: ayesha._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Found Student Transit & Library Folder (Blue)',
      category: catMap['documents']._id,
      description: 'Found a clear-front blue plastic folder containing printed lecture notes and a student library pass near the main gate.',
      brand: '',
      colors: ['blue'],
      distinguishingFeatures: 'Blue spine with handwritten course code on a sticky label.',
      privateClues: ['Course code written on sticker is CS-402 and owner first name starts with Z'],
      eventDate: daysAgo(1),
      location: { city: 'Karachi', area: 'Nazimabad' },
      owner: bilal._id,
      status: 'active',
    },
    {
      type: 'lost',
      title: '[Demo] Red Hardcover Sketchbook and Fountain Pen',
      category: catMap['books']._id,
      description: 'Lost an A5 red cloth-bound sketchbook with an elastic strap at the waterfront walkway benches.',
      brand: 'Moleskine',
      colors: ['red'],
      distinguishingFeatures: 'Elastic band is slightly frayed; bookmark ribbon is dark green.',
      privateClues: ['Last page contains a charcoal sketch of a sailboat'],
      eventDate: daysAgo(7),
      location: { city: 'Karachi', area: 'Clifton' },
      owner: bilal._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Found Grey Fleece Zip Hoodie (Size Medium)',
      category: catMap['clothing']._id,
      description: 'Left behind on the bleachers at the university sports complex after Friday evening match.',
      brand: 'Uniqlo',
      colors: ['grey'],
      distinguishingFeatures: 'Has a small embroidered mountain patch on the left sleeve.',
      privateClues: ['Inside pocket contains a folded cinema ticket stub'],
      eventDate: daysAgo(3),
      location: { city: 'Hyderabad', area: 'Qasimabad' },
      owner: sara._id,
      status: 'active',
    },
    {
      type: 'lost',
      title: '[Demo] Red Reflective Dog Collar with Brass Bell',
      category: catMap['pets-items']._id,
      description: 'Our pet slipped out of his red nylon reflective collar while playing at the community park. Looking to recover the collar and tag.',
      brand: '',
      colors: ['red'],
      distinguishingFeatures: 'Reflective stitching and small brass bell.',
      privateClues: ['Back of the tag has our family pet nickname engraved'],
      eventDate: daysAgo(2),
      location: { city: 'Karachi', area: 'PECHS' },
      owner: ayesha._id,
      status: 'active',
    },
    {
      type: 'found',
      title: '[Demo] Found Wireless Earbuds Charging Case (White)',
      category: catMap['electronics']._id,
      description: 'Found a white wireless earbuds charging case on the reading room desk. Already returned to rightful owner via claim verification.',
      brand: 'Samsung',
      colors: ['white'],
      distinguishingFeatures: 'Inside a mint-green silicone protective cover.',
      privateClues: ['Bottom of silicone case has a tiny smiley sticker'],
      eventDate: daysAgo(12),
      location: { city: 'Karachi', area: 'Gulshan-e-Iqbal' },
      owner: bilal._id,
      status: 'resolved',
      resolvedAt: daysAgo(8),
    },
  ];

  const createdListings = [];
  for (const item of sampleListings) {
    const doc = await Listing.create({
      ...item,
      slug: makeListingSlug(item.title),
      expiresAt: expiresIn90,
    });
    createdListings.push(doc);
  }

  // Trigger rule-based matches on the created active listings
  for (const l of createdListings) {
    if (l.status === 'active') {
      await matchService.evaluateForListing(l._id);
    }
  }

  // Seed one demo claim + conversation on the resolved/active items
  const resolvedListing = createdListings.find((l) => l.status === 'resolved');
  if (resolvedListing) {
    const conv = await Conversation.create({
      context: 'claim',
      listing: resolvedListing._id,
      participants: [sara._id, bilal._id],
      lastMessageAt: daysAgo(8),
      lastMessagePreview: 'Thank you so much for returning my earbuds case!',
    });
    const claim = await Claim.create({
      listing: resolvedListing._id,
      claimant: sara._id,
      finder: bilal._id,
      direction: 'claim',
      statement: '[Demo] These are my white Galaxy Buds in the mint silicone sleeve I left in the reading room.',
      answers: [{ prompt: 'Any mark or sticker?', answer: 'A tiny smiley sticker on the bottom of the silicone case.' }],
      privateCluesSnapshot: resolvedListing.privateClues,
      status: 'completed',
      handover: { finderConfirmedAt: daysAgo(8), claimantConfirmedAt: daysAgo(8) },
      conversation: conv._id,
      history: [
        { actor: sara._id, action: 'claim_submitted', from: null, to: 'submitted', note: 'Demo claim submitted', at: daysAgo(10) },
        { actor: bilal._id, action: 'accept_claim', from: 'submitted', to: 'accepted', note: 'Details matched', at: daysAgo(9) },
        { actor: sara._id, action: 'handover_completed', from: 'accepted', to: 'completed', note: 'Handover confirmed', at: daysAgo(8) },
      ],
    });
    conv.claim = claim._id;
    await conv.save();
    await Listing.updateOne({ _id: resolvedListing._id }, { $set: { resolvedClaim: claim._id } });
    await Message.create([
      { conversation: conv._id, sender: bilal._id, body: '[Demo] Hi Sara, your details matched! Can we meet at the library main desk at 2 PM?', readAt: daysAgo(9), createdAt: daysAgo(9) },
      { conversation: conv._id, sender: sara._id, body: '[Demo] Thank you so much for returning my earbuds case! See you at 2 PM.', readAt: daysAgo(8), createdAt: daysAgo(8) },
    ]);
  }

  await Notification.create({
    recipient: bilal._id,
    type: 'possible_match',
    title: 'Possible match found (unconfirmed)',
    body: '[Demo] A found black leather wallet may relate to your lost wallet listing.',
    link: `/my-listings/${createdListings[0]._id}`,
    refs: { listingId: createdListings[0]._id },
  });

  console.log(`Seeded ${createdListings.length} demo listings + match suggestions + demo claim/chat.`);
  console.log('\n=== Demo Credentials (Local Development Only) ===');
  console.log(`Admin:     ${adminEmail} / ${env.adminSeedPassword}`);
  console.log('Moderator: mod@demo.local / Demo@12345!');
  console.log('Member 1:  ayesha@demo.local / Demo@12345!');
  console.log('Member 2:  bilal@demo.local / Demo@12345!');
  console.log('Member 3:  sara@demo.local / Demo@12345!');
  console.log('=================================================\n');

  await mongoose.disconnect();
};

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
