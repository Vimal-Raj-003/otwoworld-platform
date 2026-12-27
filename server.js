const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const https = require('https');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = Number(process.env.PORT) || 3456;

// Load Razorpay credentials strictly server-side from configured .env (never exposed to client)
function loadEnvFile(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

const rzpEnv = loadEnvFile('c:\\Users\\CT\\Desktop\\automation\\ai_automation_portal\\.env');
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || rzpEnv.RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || rzpEnv.RAZORPAY_KEY_SECRET || '';

function sha256Hex(input) {
  return crypto.createHash('sha256').update(String(input)).digest('hex');
}

// Initialize SQLite database (built-in node:sqlite in Node 24)
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'otwo.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    country TEXT,
    group_size TEXT,
    message TEXT,
    source_page TEXT,
    ip TEXT,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    source_page TEXT,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_slug TEXT NOT NULL,
    trip_title TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    group_size INTEGER DEFAULT 1,
    travel_date TEXT,
    notes TEXT,
    amount_inr INTEGER DEFAULT 0,
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    payment_status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    region TEXT NOT NULL,
    default_days INTEGER DEFAULT 5,
    base_price_per_day INTEGER DEFAULT 3500,
    bike_rent_per_day INTEGER DEFAULT 1600,
    image_url TEXT,
    description TEXT,
    active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT DEFAULT 'Rider',
    phone TEXT UNIQUE NOT NULL,
    email TEXT DEFAULT '',
    login_count INTEGER DEFAULT 1,
    last_login_at TEXT DEFAULT (datetime('now', 'localtime')),
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    otp_code TEXT NOT NULL,
    sender_number TEXT DEFAULT '',
    status TEXT DEFAULT 'queued',
    expires_at INTEGER NOT NULL,
    verified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS quotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_slug TEXT NOT NULL,
    trip_title TEXT NOT NULL,
    customer_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    days INTEGER DEFAULT 5,
    riders INTEGER DEFAULT 1,
    bike_option TEXT DEFAULT 'own',
    stay_option TEXT DEFAULT 'sharing',
    total_inr INTEGER DEFAULT 0,
    deposit_inr INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS whatsapp_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    sender_number TEXT DEFAULT '+917598130099',
    linked INTEGER DEFAULT 0,
    business_name TEXT DEFAULT 'Otwo World',
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'super_admin'
  );

  CREATE TABLE IF NOT EXISTS custom_quotations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quote_ref TEXT NOT NULL,
    source_quote_id INTEGER,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    trip_title TEXT NOT NULL,
    travel_date TEXT DEFAULT '',
    days INTEGER DEFAULT 5,
    riders INTEGER DEFAULT 1,
    bike_option TEXT DEFAULT 'own',
    stay_option TEXT DEFAULT 'sharing',
    base_cost INTEGER DEFAULT 0,
    bike_cost INTEGER DEFAULT 0,
    stay_cost INTEGER DEFAULT 0,
    extra_cost INTEGER DEFAULT 0,
    discount_inr INTEGER DEFAULT 0,
    gst_percent INTEGER DEFAULT 5,
    total_inr INTEGER DEFAULT 0,
    deposit_inr INTEGER DEFAULT 0,
    inclusions TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    status TEXT DEFAULT 'draft',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    brand_name TEXT DEFAULT 'Otwo World',
    tagline TEXT DEFAULT 'Curated Motorbike Expeditions Across India & Nepal',
    logo_url TEXT DEFAULT '/assets/2024_01_OTWO-Logo-01-1-768x206.png',
    primary_color TEXT DEFAULT '#0c3b4d',
    accent_color TEXT DEFAULT '#edc100',
    hero_headline TEXT DEFAULT 'Ride Beyond The Ordinary',
    support_phone TEXT DEFAULT '+91 99432 00746',
    support_email TEXT DEFAULT 'hello@otwoworld.com',
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS whatsapp_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    customer_name TEXT DEFAULT '',
    msg_type TEXT DEFAULT 'general',
    preview TEXT DEFAULT '',
    status TEXT DEFAULT 'queued',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS blogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Expedition Guide',
    author TEXT DEFAULT 'Otwo World Team',
    cover_image TEXT DEFAULT '/assets/otwo-ladakh-group.jpg',
    excerpt TEXT DEFAULT '',
    content TEXT DEFAULT '',
    published INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS calendar_allocations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    start_day INTEGER NOT NULL,
    end_day INTEGER NOT NULL,
    trip TEXT NOT NULL,
    time TEXT DEFAULT '06:00 AM',
    riders INTEGER DEFAULT 6,
    sales INTEGER DEFAULT 0,
    cost INTEGER DEFAULT 0,
    img TEXT DEFAULT '/assets/otwo-ladakh-group.jpg',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
`);

// Seed realistic multi-day trip allocations for the Analytics Excel Calendar Matrix
const calCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM calendar_allocations`).get();
if (!calCnt || Number(calCnt.cnt) === 0) {
  const insCal = db.prepare(`INSERT INTO calendar_allocations (year, month, start_day, end_day, trip, time, riders, sales, cost, img) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const calSeeds = [
    [2027, 0, 4, 7, 'SAKLESHPUR, KARNATAKA', '06:00 AM', 9, 118400, 74200, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg'],
    [2027, 0, 11, 15, 'DARJEELING, WEST BENGAL', '06:30 AM', 8, 164000, 102000, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-12.30.08-AM-1-qmt3x1zymaferf1eqfz8ze053o57j7metzv90sakks.jpeg'],
    [2027, 0, 20, 27, 'MUSTANG, NEPAL', '05:30 AM', 10, 248000, 156000, '/assets/2024_04_gs4skqpuhhk41-scaled.jpg'],
    [2027, 1, 6, 11, 'BHUBHU, NEPAL', '05:30 AM', 10, 192000, 124000, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg'],
    [2027, 1, 17, 21, 'CHERRAPUNJI, MEGHALAYA', '06:00 AM', 7, 142000, 88000, '/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg'],
    [2027, 2, 5, 11, 'KAHO, ARUNACHAL PRADESH', '05:30 AM', 8, 218000, 142000, '/assets/2024_04_1636477717_evjc847vgaelyp2.jpg'],
    [2027, 2, 18, 20, 'MASINAGUDI, TAMIL NADU', '06:30 AM', 6, 92000, 58000, '/assets/elementor_thumbs_R-7-qmw005q3a3xhm05ua5ecttjcgv5chjd3cfpxmwfc18.jpeg'],
    [2027, 3, 4, 11, 'MUSTANG, NEPAL', '06:00 AM', 10, 264000, 162000, '/assets/2024_04_gs4skqpuhhk41-scaled.jpg'],
    [2027, 3, 16, 20, 'MAJULI, ASSAM', '06:00 AM', 6, 134000, 96000, '/assets/elementor_thumbs_1567509923_illlll-qmvkmc7ej7sj12m779ao82p8cyuu9lqiva5varkw4s.jpg']
  ];
  for (const row of calSeeds) insCal.run(...row);
}

// Safely add automation toggles & customizable message templates to whatsapp_config
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN auto_otp INTEGER DEFAULT 1`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN auto_quote INTEGER DEFAULT 1`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN auto_booking INTEGER DEFAULT 1`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN auto_reminder INTEGER DEFAULT 1`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN tpl_otp TEXT DEFAULT 'Otwo World Login OTP: *{{otp}}*\nValid for 5 minutes. Do not share this code.'`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN tpl_quote TEXT DEFAULT '*Otwo World — Official Quotation ({{ref}})*\nHi {{name}}, your quote for *{{trip}}* ({{days}} Days, {{riders}} Riders) is *{{total}}* (20% Advance: {{deposit}}). Reply YES to confirm!'`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN tpl_booking TEXT DEFAULT '*Otwo World — Booking Confirmed!* 🏍️\nHi {{name}}, your slot for *{{trip}}* on {{date}} ({{riders}} Riders) is confirmed. Amount: *{{total}}*.'`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN tpl_reminder TEXT DEFAULT 'Hi {{name}}! 🏍️ Friendly reminder for your upcoming *{{trip}}* expedition on {{date}}. Keep your driving license & riding gear ready!'`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN tpl_trip_reminder TEXT DEFAULT 'Hi {{name}}! 🏍️ Trip Reminder: Your *{{trip}}* expedition departs on {{date}}. Please carry your driving license, helmet & riding gear. Road Captain will connect 24h prior!'`); } catch (_) {}
try { db.exec(`ALTER TABLE whatsapp_config ADD COLUMN tpl_payment_reminder TEXT DEFAULT 'Hi {{name}}! 💳 Payment Reminder for *{{trip}}* ({{ref}}): Pending balance *{{balance}}* is due before {{date}}. Reply PAID once transferred to confirm your seat!'`); } catch (_) {}

// Expand blogs with full modern CMS & SEO metadata columns
[
  `ALTER TABLE blogs ADD COLUMN tags TEXT DEFAULT ''`,
  `ALTER TABLE blogs ADD COLUMN read_time TEXT DEFAULT '4 min read'`,
  `ALTER TABLE blogs ADD COLUMN meta_title TEXT DEFAULT ''`,
  `ALTER TABLE blogs ADD COLUMN meta_description TEXT DEFAULT ''`,
  `ALTER TABLE blogs ADD COLUMN meta_keywords TEXT DEFAULT ''`,
  `ALTER TABLE blogs ADD COLUMN featured INTEGER DEFAULT 0`,
  `ALTER TABLE blogs ADD COLUMN publish_date TEXT DEFAULT ''`
].forEach(sql => { try { db.exec(sql); } catch (_) {} });

// Backfill starter blogs with clean SEO metadata if empty
try {
  db.prepare(`UPDATE blogs SET tags = 'himalayas, riding-tips, safety', read_time = '4 min read', meta_title = '5 Must-Know Tips Before Your First Himalayan Motorbike Expedition | Otwo World', meta_description = 'Essential high-altitude acclimatization, bike choice, and gear tips before riding Ladakh, Spiti, or Mustang with Otwo World.', meta_keywords = 'himalayan bike trip, motorbike expedition india, ladakh riding tips', featured = 1, publish_date = '2026-12-20' WHERE slug = '5-must-know-tips-himalayan-motorbike-expedition' AND (meta_title IS NULL OR meta_title = '')`).run();
  db.prepare(`UPDATE blogs SET tags = 'mustang, nepal, bucket-list', read_time = '5 min read', meta_title = 'Why Mustang, Nepal Belongs on Every Rider''s Bucket List | Otwo World', meta_description = 'Explore ancient monasteries, Kali Gandaki gorges, and Himalayan trails on our guided 8-day Mustang Nepal motorbike tour.', meta_keywords = 'mustang nepal bike tour, nepal motorbike expedition, upper mustang ride', featured = 0, publish_date = '2026-12-22' WHERE slug = 'why-mustang-nepal-is-a-bucket-list-ride' AND (meta_title IS NULL OR meta_title = '')`).run();
} catch (_) {}

// Safely expand site_settings with full Brand Identity, Hero Banner, Footer & Visibility Toggles
[
  `ALTER TABLE site_settings ADD COLUMN subtitle TEXT DEFAULT 'Guided Motorbike Expeditions'`,
  `ALTER TABLE site_settings ADD COLUMN footer_tagline TEXT DEFAULT 'Ride Beyond The Ordinary — India & Nepal'`,
  `ALTER TABLE site_settings ADD COLUMN hero_banner_url TEXT DEFAULT '/assets/admin-hero-wide.jpg'`,
  `ALTER TABLE site_settings ADD COLUMN whatsapp_number TEXT DEFAULT '919943200746'`,
  `ALTER TABLE site_settings ADD COLUMN office_timings TEXT DEFAULT 'Mon - Sun: 9:00 AM - 8:00 PM'`,
  `ALTER TABLE site_settings ADD COLUMN short_location TEXT DEFAULT 'Chennai & Bengaluru, India'`,
  `ALTER TABLE site_settings ADD COLUMN full_address TEXT DEFAULT 'Otwo World Expeditions HQ, Chennai, Tamil Nadu 600040'`,
  `ALTER TABLE site_settings ADD COLUMN gstin TEXT DEFAULT ''`,
  `ALTER TABLE site_settings ADD COLUMN license_label TEXT DEFAULT 'Registered Adventure Tour Operator'`,
  `ALTER TABLE site_settings ADD COLUMN maps_link TEXT DEFAULT 'https://maps.google.com/?q=Otwo+World'`,
  `ALTER TABLE site_settings ADD COLUMN show_hero INTEGER DEFAULT 1`,
  `ALTER TABLE site_settings ADD COLUMN show_packages INTEGER DEFAULT 1`,
  `ALTER TABLE site_settings ADD COLUMN show_blogs INTEGER DEFAULT 1`,
  `ALTER TABLE site_settings ADD COLUMN show_quote_widget INTEGER DEFAULT 1`,
  `ALTER TABLE site_settings ADD COLUMN show_whatsapp_widget INTEGER DEFAULT 1`,
  `ALTER TABLE site_settings ADD COLUMN show_footer_contact INTEGER DEFAULT 1`
].forEach(sql => { try { db.exec(sql); } catch (_) {} });

// Seed default Site Settings
db.prepare(`INSERT OR IGNORE INTO site_settings (id) VALUES (1)`).run();

// Seed 2 starter blogs if blogs table is empty
const blogCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM blogs`).get();
if (!blogCnt || Number(blogCnt.cnt) === 0) {
  db.prepare(`INSERT INTO blogs (slug, title, category, author, cover_image, excerpt, content, published) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`).run(
    '5-must-know-tips-himalayan-motorbike-expedition',
    '5 Must-Know Tips Before Your First Himalayan Motorbike Expedition',
    'Riding Guide',
    'Otwo Road Captain',
    '/assets/otwo-ladakh-group.jpg',
    'From acclimatization and layering to choosing between the Himalayan 450 and Classic 350, here is everything first-time mountain riders should prepare.',
    'High-altitude motorbiking is one of the most rewarding journeys you can take. Always carry layered windproof gear, stay hydrated above 10,000 ft, check tire pressure every morning, and ride at a steady rhythm with your Road Captain.',
  );
  db.prepare(`INSERT INTO blogs (slug, title, category, author, cover_image, excerpt, content, published) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`).run(
    'why-mustang-nepal-is-a-bucket-list-ride',
    'Why Mustang, Nepal Belongs on Every Rider’s Bucket List',
    'Destination Spotlight',
    'Otwo World Editorial',
    '/assets/2024_04_gs4skqpuhhk41-scaled.jpg',
    'Ancient Tibetan monasteries, dramatic Kali Gandaki gorges, and crisp Himalayan air make Mustang an unforgettable 8-day two-wheel adventure.',
    'Tucked behind the Annapurna and Dhaulagiri massifs, Mustang offers raw gravel trails, centuries-old sky caves, apple orchards, and warm local hospitality that stays with every rider for life.',
  );
}

// Safely add email/travel_date columns to existing quotes table if missing
try { db.exec(`ALTER TABLE quotes ADD COLUMN email TEXT DEFAULT ''`); } catch (_) {}
try { db.exec(`ALTER TABLE quotes ADD COLUMN travel_date TEXT DEFAULT ''`); } catch (_) {}
try { db.exec(`ALTER TABLE quotes ADD COLUMN quote_ref TEXT DEFAULT ''`); } catch (_) {}
try { db.exec(`ALTER TABLE quotes ADD COLUMN whatsapp_sent INTEGER DEFAULT 0`); } catch (_) {}

// Seed default WhatsApp config
db.prepare(
  `INSERT OR IGNORE INTO whatsapp_config (id, sender_number, linked, business_name) VALUES (1, '+917598130099', 0, 'Otwo World')`
).run();

// Seed default Super Admin (admin / otwo@2026)
db.prepare(
  `INSERT OR IGNORE INTO admin_users (username, password_hash, role) VALUES ('admin', ?, 'super_admin')`
).run(sha256Hex('otwo@2026'));

// Seed the 9 Otwo World trips if table is empty
const tripCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM trips`).get();
if (!tripCountRow || Number(tripCountRow.cnt) === 0) {
  const seeds = [
    ['sakleshpur-karnataka', 'SAKLESHPUR, KARNATAKA', 'Western Ghats', 3, 3200, 1500, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg', 'Ride through the scenic beauty of the Western Ghats, coffee and spice plantations, magnificent temple trails, ancient forts, waterfalls and viewpoints.'],
    ['bhubhu-nepal', 'BHUBHU, NEPAL', 'Himalayas', 6, 4200, 1900, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg', 'Traverse through ancient paths marked by thrilling rides, thick forests and rocky terrains, scenic valleys and Himalayan culture.'],
    ['darjeeling-west-bengal', 'DARJEELING, WEST BENGAL', 'North East', 5, 3800, 1700, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-12.30.08-AM-1-qmt3x1zymaferf1eqfz8ze053o57j7metzv90sakks.jpeg', 'Wander through snow peaks and tea gardens with scenic views of Kanchenjunga, monasteries and rugged landscapes.'],
    ['kaho-arunachal-pradesh', 'KAHO, ARUNACHAL PRADESH', 'North East', 7, 4500, 2000, '/assets/2024_04_1636477717_evjc847vgaelyp2.jpg', 'Nestled in a picturesque valley amidst pine-clad mountains, India’s first village from the China border studded with hanging bridges.'],
    ['majuli-assam', 'MAJULI, ASSAM', 'North East', 5, 3600, 1600, '/assets/elementor_thumbs_1567509923_illlll-qmvkmc7ej7sj12m779ao82p8cyuu9lqiva5varkw4s.jpg', 'A large verdant freshwater river island ideal for a pristine biking expedition with rich tribal culture and unexplored paths.'],
    ['mustang-nepal', 'MUSTANG, NEPAL', 'Himalayas', 8, 5200, 2400, '/assets/2024_04_gs4skqpuhhk41-scaled.jpg', 'High altitudes merging with hidden landscapes, silent monasteries, caves, apple fields and Buddhist culture in Nepal.'],
    ['kaziranga-assam', 'KAZIRANGA, ASSAM', 'North East', 4, 3500, 1600, '/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-1.10.08-AM-5-qmt5t7aq3vpsho1uswfir6x7jc97l85u7akjkz91gs.jpeg', 'Explore Assam’s iconic wilderness corridor, lush grasslands, riverine trails and wildlife sanctuaries on two wheels.'],
    ['cherrapunji-meghalaya', 'CHERRAPUNJI, MEGHALAYA', 'North East', 5, 3900, 1700, '/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg', 'Undulating misty hills, roaring waterfalls and thrilling mountain switchbacks in one of the wettest places on earth.'],
    ['masinagudi-tamil-nadu', 'MASINAGUDI, TAMIL NADU', 'Western Ghats', 3, 3000, 1400, '/assets/elementor_thumbs_R-7-qmw005q3a3xhm05ua5ecttjcgv5chjd3cfpxmwfc18.jpeg', 'Part of Mudumalai National Park between Mysore and Ooty, offering serene forest riding and wildlife sightings.']
  ];
  const insertTrip = db.prepare(
    `INSERT OR IGNORE INTO trips (slug, title, region, default_days, base_price_per_day, bike_rent_per_day, image_url, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const s of seeds) insertTrip.run(...s);
}

// Seed realistic demo data if bookings & customers are empty (so Dashboard is rich & alive!)
const bCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM bookings`).get();
if (!bCnt || Number(bCnt.cnt) === 0) {
  const now = new Date();
  const fmtDay = (offsetDays) => {
    const d = new Date(now.getTime() - offsetDays * 86400000);
    return d.toISOString().slice(0, 10) + ' 11:30:00';
  };
  const demoBookings = [
    ['bhubhu-nepal', 'BHUBHU, NEPAL', 'Karthik Subramanian', 'karthik.r@gmail.com', '+919840112233', 2, '2027-01-18', 'RE Himalayan 450 · Twin Sharing', 52920, 'paid', fmtDay(0)],
    ['sakleshpur-karnataka', 'SAKLESHPUR, KARNATAKA', 'Priya Dharshini', 'priya.d@gmail.com', '+919789445566', 3, '2027-01-10', 'Own Bike · Weekend Batch', 30240, 'paid', fmtDay(0)],
    ['darjeeling-west-bengal', 'DARJEELING, WEST BENGAL', 'Arjun Menon', 'arjun.m@gmail.com', '+919884223344', 2, '2027-02-02', 'RE Classic 350 · Private Room', 44100, 'paid', fmtDay(1)],
    ['mustang-nepal', 'MUSTANG, NEPAL', 'Deepak Nair', 'deepak.nair@gmail.com', '+919940778899', 2, '2027-03-05', 'RE Himalayan 450 · Guided', 87360, 'paid', fmtDay(2)],
    ['kaho-arunachal-pradesh', 'KAHO, ARUNACHAL PRADESH', 'Sneha Krishnan', 'sneha.k@gmail.com', '+919600334455', 1, '2027-02-14', 'RE Himalayan 450 · Twin Sharing', 33075, 'confirmed_enquiry', fmtDay(3)],
    ['cherrapunji-meghalaya', 'CHERRAPUNJI, MEGHALAYA', 'Rohan Verma', 'rohan.v@gmail.com', '+919820556677', 2, '2027-01-25', 'SUV / Car Rental · Family', 40950, 'paid', fmtDay(4)],
    ['masinagudi-tamil-nadu', 'MASINAGUDI, TAMIL NADU', 'Vikramaditya S', 'vikram.s@gmail.com', '+919444667788', 4, '2027-01-15', 'Own Motorcycle · Group Ride', 37800, 'paid', fmtDay(5)]
  ];
  const insB = db.prepare(`INSERT INTO bookings (trip_slug, trip_title, full_name, email, phone, group_size, travel_date, notes, amount_inr, payment_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const b of demoBookings) insB.run(...b);
}

const cCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM customers`).get();
if (!cCnt || Number(cCnt.cnt) === 0) {
  const demoCust = [
    ['Karthik Subramanian', '+919840112233', 'karthik.r@gmail.com', 4],
    ['Priya Dharshini', '+919789445566', 'priya.d@gmail.com', 2],
    ['Arjun Menon', '+919884223344', 'arjun.m@gmail.com', 3],
    ['Deepak Nair', '+919940778899', 'deepak.nair@gmail.com', 1],
    ['Sneha Krishnan', '+919600334455', 'sneha.k@gmail.com', 2]
  ];
  const insC = db.prepare(`INSERT OR IGNORE INTO customers (name, phone, email, login_count) VALUES (?, ?, ?, ?)`);
  for (const c of demoCust) insC.run(...c);
}

const ctCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM contacts`).get();
if (!ctCnt || Number(ctCnt.cnt) === 0) {
  db.prepare(`INSERT INTO contacts (name, email, phone, country, group_size, message, source_page) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    'Surya Prakash', 'surya.p@gmail.com', '+919841234567', 'India', '6 Riders', 'Planning a corporate motorbike ride to Sakleshpur in February. Please share group discount.', '/contact-us'
  );
  db.prepare(`INSERT INTO contacts (name, email, phone, country, group_size, message, source_page) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    'Meera Joseph', 'meera.j@gmail.com', '+919745678901', 'India', '2 Riders', 'Is pillion rider allowed for Mustang Nepal trip?', '/mustang-nepal'
  );
}

const subCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM newsletter_subscribers`).get();
if (!subCnt || Number(subCnt.cnt) === 0) {
  ['karthik.r@gmail.com', 'priya.d@gmail.com', 'arjun.m@gmail.com'].forEach(e => {
    db.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (email, source_page) VALUES (?, '/')`).run(e);
  });
}

const wmCnt = db.prepare(`SELECT COUNT(*) AS cnt FROM whatsapp_messages`).get();
if (!wmCnt || Number(wmCnt.cnt) === 0) {
  const insW = db.prepare(`INSERT INTO whatsapp_messages (phone, customer_name, msg_type, preview, status) VALUES (?, ?, ?, ?, ?)`);
  insW.run('+919840112233', 'Karthik Subramanian', 'booking_confirmation', 'Booking Confirmed: BHUBHU, NEPAL (2027-01-18) · ₹52,920 Paid', 'sent_whatsapp');
  insW.run('+919789445566', 'Priya Dharshini', 'trip_reminder', 'Reminder: Sakleshpur Expedition departs on 2027-01-10. Carry DL & riding gear!', 'sent_whatsapp');
  insW.run('+919884223344', 'Arjun Menon', 'quotation', 'Official Quotation OTWO-Q-128861 sent for DARJEELING, WEST BENGAL', 'sent_whatsapp');
}

// Helper: Fill {{placeholders}} in custom WhatsApp message templates
function renderWaTemplate(tpl, vars) {
  let out = String(tpl || '');
  for (const [k, v] of Object.entries(vars || {})) {
    out = out.replaceAll(`{{${k}}}`, String(v ?? ''));
  }
  return out;
}

// Helper: Dispatch WhatsApp message via local bridge + log in whatsapp_messages
async function dispatchWhatsApp(phone, customerName, msgType, text) {
  let sent = false;
  if (phone && String(phone).replace(/\D/g, '').length >= 10) {
    try {
      const r = await fetch('http://127.0.0.1:3457/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, message: text })
      });
      if (r.ok) sent = true;
    } catch (_) {}
  }
  const status = sent ? 'sent_whatsapp' : 'queued_web';
  db.prepare(`INSERT INTO whatsapp_messages (phone, customer_name, msg_type, preview, status) VALUES (?, ?, ?, ?, ?)`).run(
    phone || '—', customerName || '', msgType, String(text || '').slice(0, 140), status
  );
  const digits = String(phone || '').replace(/\D/g, '');
  const waNum = digits.length === 10 ? '91' + digits : digits;
  const waLink = `https://web.whatsapp.com/send?phone=${waNum}&text=${encodeURIComponent(text)}`;
  return { sent, status, waLink };
}

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Powered-By', 'Node-Express-SQLite');
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Simple in-memory rate limiter for public form POSTs
const rateBuckets = new Map();
function rateLimit(maxReqs, windowMs) {
  return (req, res, next) => {
    const key = req.ip || 'local';
    const now = Date.now();
    const bucket = (rateBuckets.get(key) || []).filter(t => now - t < windowMs);
    if (bucket.length >= maxReqs) {
      return res.status(429).json({ ok: false, error: 'Too many requests. Please wait a moment.' });
    }
    bucket.push(now);
    rateBuckets.set(key, bucket);
    next();
  };
}

function sanitize(str, max = 1000) {
  return String(str ?? '').trim().slice(0, max);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// Serve static local assets
app.use('/assets', express.static(path.join(__dirname, 'public', 'assets'), { maxAge: '7d' }));
app.use('/mirror', express.static(path.join(__dirname, 'public', 'mirror'), { maxAge: '7d' }));
app.use('/static', express.static(path.join(__dirname, 'public', 'static')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Otwo World Super Admin Backend',
    engine: 'Node.js (Express + SQLite)',
    razorpayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
    timestamp: Math.floor(Date.now() / 1000)
  });
});

// Public Razorpay Key ID only (NEVER send secret!)
app.get('/api/config', (req, res) => {
  res.json({
    razorpayKeyId: RAZORPAY_KEY_ID || null,
    razorpayEnabled: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
    engine: 'node-express'
  });
});

// ---------- TRIPS CRUD ----------
app.get('/api/trips', (req, res) => {
  const trips = db.prepare(
    `SELECT id, slug, title, region, default_days, base_price_per_day, bike_rent_per_day, COALESCE(image_url,'') AS image_url, COALESCE(description,'') AS description, active FROM trips ORDER BY id ASC`
  ).all();
  res.json({ ok: true, trips });
});

app.post('/api/trips', (req, res) => {
  try {
    const title = sanitize(req.body.title, 140);
    if (!title) return res.status(400).json({ ok: false, error: 'Trip title is required.' });
    let slug = sanitize(req.body.slug, 120).toLowerCase().replace(/\s+/g, '-');
    if (!slug) slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const region = sanitize(req.body.region, 80) || 'India';
    const defaultDays = clamp(parseInt(req.body.default_days, 10) || 5, 1, 30);
    const basePrice = Math.max(500, parseInt(req.body.base_price_per_day, 10) || 3500);
    const bikeRent = Math.max(0, parseInt(req.body.bike_rent_per_day, 10) || 1600);
    const imageUrl = sanitize(req.body.image_url, 400);
    const description = sanitize(req.body.description, 1000);

    const info = db.prepare(
      `INSERT INTO trips (slug, title, region, default_days, base_price_per_day, bike_rent_per_day, image_url, description, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(slug, title, region, defaultDays, basePrice, bikeRent, imageUrl, description);
    res.json({ ok: true, id: Number(info.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Could not add trip.' });
  }
});

app.put('/api/trips/:id', (req, res) => {
  const id = Number(req.params.id);
  const title = sanitize(req.body.title, 140);
  const region = sanitize(req.body.region, 80);
  const defaultDays = clamp(parseInt(req.body.default_days, 10) || 5, 1, 30);
  const basePrice = Math.max(500, parseInt(req.body.base_price_per_day, 10) || 3500);
  const bikeRent = Math.max(0, parseInt(req.body.bike_rent_per_day, 10) || 1600);
  const imageUrl = sanitize(req.body.image_url, 400);
  const description = sanitize(req.body.description, 1000);
  if (imageUrl) {
    db.prepare(
      `UPDATE trips SET title = ?, region = ?, default_days = ?, base_price_per_day = ?, bike_rent_per_day = ?, image_url = ?, description = ? WHERE id = ?`
    ).run(title, region, defaultDays, basePrice, bikeRent, imageUrl, description, id);
  } else {
    db.prepare(
      `UPDATE trips SET title = ?, region = ?, default_days = ?, base_price_per_day = ?, bike_rent_per_day = ?, description = ? WHERE id = ?`
    ).run(title, region, defaultDays, basePrice, bikeRent, description, id);
  }
  res.json({ ok: true });
});

// Upload Trip Package Image (base64 data URL -> public/assets/)
app.post('/api/admin/upload-image', (req, res) => {
  try {
    const dataUrl = String(req.body.dataUrl || '');
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) return res.status(400).json({ ok: false, error: 'Invalid image format (use PNG, JPG, or WEBP).' });
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const fname = `trip-${Date.now()}.${ext}`;
    const outPath = path.join(__dirname, 'public', 'assets', fname);
    fs.writeFileSync(outPath, Buffer.from(match[2], 'base64'));
    res.json({ ok: true, imageUrl: `/assets/${fname}` });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Image upload failed.' });
  }
});

app.delete('/api/trips/:id', (req, res) => {
  db.prepare(`DELETE FROM trips WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- QUOTE CALCULATOR + AUTO-QUOTATION + WHATSAPP DISPATCH ----------
app.post('/api/quotes', async (req, res) => {
  const tripSlug = sanitize(req.body.trip_slug, 120);
  const customerName = sanitize(req.body.customer_name, 120) || 'Rider';
  const phone = sanitize(req.body.phone, 40);
  const email = sanitize(req.body.email, 160);
  const travelDate = sanitize(req.body.travel_date, 40);
  const departureCity = sanitize(req.body.departure_city, 80) || 'Chennai (MAA)';
  const pace = sanitize(req.body.pace, 60) || 'Balanced Explorer';
  const userNotes = sanitize(req.body.notes, 400);
  const rawAddons = Array.isArray(req.body.addons) ? req.body.addons.map(a => sanitize(a, 60)).filter(Boolean) : [];
  const days = clamp(parseInt(req.body.days, 10) || 5, 1, 30);
  const nights = Math.max(1, days - 1);
  const riders = clamp(parseInt(req.body.riders, 10) || 1, 1, 30);
  const bikeOption = sanitize(req.body.bike_option, 40) || 'own';
  const stayOption = sanitize(req.body.stay_option, 40) || 'sharing';

  const trip = db.prepare(`SELECT title, region, base_price_per_day, bike_rent_per_day, description FROM trips WHERE slug = ? LIMIT 1`).get(tripSlug);
  const siteSettings = db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get() || {};
  const waCfg = db.prepare(`SELECT * FROM whatsapp_config WHERE id = 1`).get() || {};

  const tripTitle = trip ? trip.title : 'Custom Expedition';
  const tripRegion = trip ? trip.region : 'India & Nepal';
  const basePerDay = trip ? Number(trip.base_price_per_day) : 3500;
  const defaultBikeRent = trip ? Number(trip.bike_rent_per_day) : 1600;

  let bikeDaily = 0;
  let bikeLabel = 'Own Motorcycle';
  if (bikeOption === 'classic350') {
    bikeDaily = Math.max(1000, defaultBikeRent - 200);
    bikeLabel = 'RE Classic 350';
  } else if (bikeOption === 'himalayan') {
    bikeDaily = defaultBikeRent;
    bikeLabel = 'RE Himalayan 450';
  } else if (bikeOption === 'bmw310') {
    bikeDaily = defaultBikeRent + 1000;
    bikeLabel = 'BMW G 310 GS';
  }

  const baseCost = basePerDay * days * riders;
  const bikeCost = bikeDaily * days * riders;
  const stayUpgrade = stayOption === 'private' ? 1800 * nights * riders : 0;

  // Calculate transparent optional add-ons pricing
  const addonItems = [];
  let extraCost = 0;
  for (const addon of rawAddons) {
    if (/riding gear/i.test(addon)) {
      const amt = 350 * days * riders;
      extraCost += amt;
      addonItems.push({ name: 'Riding Gear Kit (Jacket, Gloves, Knee Guards)', amount: amt });
    } else if (/photographer/i.test(addon)) {
      const amt = 2500;
      extraCost += amt;
      addonItems.push({ name: 'Dedicated Trip Photographer & Reel Pack', amount: amt });
    } else if (/airport pickup/i.test(addon)) {
      const amt = 1500;
      extraCost += amt;
      addonItems.push({ name: 'Airport / Station Pickup & Drop Transfer', amount: amt });
    }
  }

  const gstPercent = 5;
  const subtotal = baseCost + bikeCost + stayUpgrade + extraCost;
  const gst = Math.round((subtotal * gstPercent) / 100);
  const totalInr = subtotal + gst;
  const depositInr = Math.round((totalInr * 20) / 100);
  const balanceInr = Math.max(0, totalInr - depositInr);
  const quoteRef = `OTWO-Q-${String(Date.now()).slice(-6)}`;

  const inclusionsList = [
    'Experienced Otwo Road Captain & Route Marshall',
    'Backup Support Vehicle & Dedicated On-Ground Mechanic',
    `${nights} Nights Handpicked Stays (${stayOption === 'private' ? 'Private Single Room' : 'Twin Sharing'}) with Breakfast & Dinner`,
    'Inner-Line & Protected Area Permits, First-Aid & Oxygen Kit',
    ...addonItems.map(a => a.name)
  ];
  const inclusionsText = inclusionsList.join(', ');
  const combinedNotes = [
    `Departure: ${departureCity}`,
    `Style: ${pace}`,
    rawAddons.length ? `Add-ons: ${rawAddons.join(', ')}` : null,
    userNotes ? `Request: ${userNotes}` : null
  ].filter(Boolean).join(' | ');

  // Auto-send quotation via WhatsApp Bridge using Super Admin's custom template if enabled
  let whatsappSent = false;
  if (waCfg.auto_quote !== 0 && phone && phone.replace(/\D/g, '').length >= 10) {
    const defaultTpl = `*Otwo World — Official Quotation ({{ref}})*\nHi {{name}}, your quote for *{{trip}}* ({{days}} Days, {{riders}} Riders) is *{{total}}* (20% Advance: {{deposit}}). Reply YES to confirm!`;
    const renderedHeader = renderWaTemplate(waCfg.tpl_quote || defaultTpl, {
      ref: quoteRef,
      name: customerName,
      trip: tripTitle,
      days,
      riders,
      date: travelDate || 'Flexible',
      total: `₹${totalInr.toLocaleString('en-IN')}`,
      deposit: `₹${depositInr.toLocaleString('en-IN')}`
    });
    const waMsg = [
      renderedHeader,
      `--------------------------------`,
      `Package (${days}d × ${riders}r @ ₹${basePerDay.toLocaleString('en-IN')}/d): ₹${baseCost.toLocaleString('en-IN')}`,
      bikeCost > 0 ? `${bikeLabel} Rental: ₹${bikeCost.toLocaleString('en-IN')}` : `Motorcycle: Own Bike`,
      stayUpgrade > 0 ? `Private Room Upgrade (${nights}N): ₹${stayUpgrade.toLocaleString('en-IN')}` : `Stay: Twin Sharing (Included)`,
      extraCost > 0 ? `Selected Add-ons: ₹${extraCost.toLocaleString('en-IN')}` : null,
      `GST (${gstPercent}%): ₹${gst.toLocaleString('en-IN')}`,
      `*Grand Total: ₹${totalInr.toLocaleString('en-IN')}*`,
      `*20% Advance: ₹${depositInr.toLocaleString('en-IN')}* | Balance: ₹${balanceInr.toLocaleString('en-IN')}`
    ].filter(Boolean).join('\n');
    whatsappSent = await dispatchWhatsApp(phone, customerName, 'quotation', waMsg);
  }

  const info = db.prepare(
    `INSERT INTO quotes (trip_slug, trip_title, customer_name, phone, email, travel_date, quote_ref, whatsapp_sent, days, riders, bike_option, stay_option, total_inr, deposit_inr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(tripSlug, tripTitle, customerName, phone, email, travelDate, quoteRef, whatsappSent ? 1 : 0, days, riders, bikeOption, stayOption, totalInr, depositInr);
  const quoteId = Number(info.lastInsertRowid);

  // Sync identically into Super Admin's custom_quotations table
  const cqInfo = db.prepare(`
    INSERT INTO custom_quotations (
      quote_ref, source_quote_id, customer_name, phone, email, trip_title, travel_date,
      days, riders, bike_option, stay_option, base_cost, bike_cost, stay_cost, extra_cost,
      discount_inr, gst_percent, total_inr, deposit_inr, inclusions, notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
  `).run(
    quoteRef, quoteId, customerName, phone || '—', email, tripTitle, travelDate,
    days, riders, bikeLabel, stayOption === 'private' ? 'Private Single Room' : 'Twin Sharing',
    baseCost, bikeCost, stayUpgrade, extraCost,
    gstPercent, totalInr, depositInr,
    inclusionsText,
    combinedNotes || 'Auto-generated from Frontend Get a Quote',
    whatsappSent ? 'sent_whatsapp' : 'auto_created'
  );

  const issueDate = new Date();
  const validUntil = new Date(issueDate.getTime() + 7 * 86400000);

  res.json({
    ok: true,
    quoteId,
    customQuotationId: Number(cqInfo.lastInsertRowid),
    quoteRef,
    whatsappSent,
    tripTitle,
    tripRegion,
    days,
    nights,
    riders,
    customerName,
    phone,
    email,
    travelDate,
    departureCity,
    pace,
    bikeOption,
    bikeLabel,
    stayOption,
    stayLabel: stayOption === 'private' ? 'Private Single Room' : 'Twin Sharing Stay',
    ratePerDay: basePerDay,
    bikeDaily,
    addons: addonItems,
    inclusions: inclusionsList,
    notes: combinedNotes,
    issueDate: issueDate.toISOString(),
    validUntil: validUntil.toISOString(),
    brand: {
      name: siteSettings.brand_name || 'Otwo World',
      subtitle: siteSettings.subtitle || 'Guided Motorbike Expeditions',
      logoUrl: siteSettings.logo_url || '/assets/2024_01_OTWO-Logo-01-1-768x206.png',
      phone: siteSettings.support_phone || '+91 99432 00746',
      whatsappNumber: String(siteSettings.whatsapp_number || '919943200746').replace(/\D/g, ''),
      email: siteSettings.support_email || 'hello@otwoworld.com',
      address: siteSettings.full_address || 'Otwo World Expeditions HQ, Chennai, India',
      gstin: siteSettings.gstin || ''
    },
    breakdown: {
      basePackage: baseCost,
      bikeRental: bikeCost,
      stayUpgrade,
      addonsTotal: extraCost,
      supportAndPermits: 0,
      subtotal,
      gstPercent,
      gst5: gst,
      totalInr,
      depositInr,
      balanceInr
    }
  });
});

// ---------- WHATSAPP OTP LOGIN FLOW ----------
app.post('/api/auth/send-otp', async (req, res) => {
  const phone = sanitize(req.body.phone, 30);
  if (phone.length < 10) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid WhatsApp number.' });
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const expiresAt = Math.floor(Date.now() / 1000) + 300;
  const cfg = db.prepare(`SELECT sender_number, linked FROM whatsapp_config WHERE id = 1`).get() || {
    sender_number: '+919943200746',
    linked: 0
  };

  let bridgeSent = false;
  const waText = `Otwo World Login OTP: *${otp}*\nValid for 5 minutes.\nDo not share this code with anyone.`;
  try {
    const r = await fetch('http://127.0.0.1:3457/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, message: waText })
    });
    if (r.ok) bridgeSent = true;
  } catch (_) {
    bridgeSent = false;
  }

  const status = bridgeSent ? 'sent_whatsapp' : (Number(cfg.linked) === 1 ? 'sent_whatsapp' : 'demo_pending_qr');
  db.prepare(
    `INSERT INTO otp_codes (phone, otp_code, sender_number, status, expires_at) VALUES (?, ?, ?, ?, ?)`
  ).run(phone, otp, cfg.sender_number, status, expiresAt);

  res.json({
    ok: true,
    phone,
    senderNumber: cfg.sender_number,
    whatsappLinked: Number(cfg.linked) === 1 || bridgeSent,
    whatsappSent: bridgeSent,
    demoOtp: bridgeSent ? null : otp,
    message: bridgeSent
      ? `OTP sent to WhatsApp ${phone} from ${cfg.sender_number}!`
      : `OTP generated (check WhatsApp bridge / Admin OTP log). Sender: ${cfg.sender_number}`
  });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const phone = sanitize(req.body.phone, 30);
  const otp = sanitize(req.body.otp, 10);
  const name = sanitize(req.body.name, 120);
  const email = sanitize(req.body.email, 160);
  const nowSecs = Math.floor(Date.now() / 1000);

  const matched = db.prepare(
    `SELECT id FROM otp_codes WHERE phone = ? AND otp_code = ? AND verified = 0 AND expires_at >= ? ORDER BY id DESC LIMIT 1`
  ).get(phone, otp, nowSecs);

  if (!matched) {
    return res.status(400).json({ ok: false, error: 'Invalid or expired OTP code.' });
  }

  db.prepare(`UPDATE otp_codes SET verified = 1, status = 'verified' WHERE id = ?`).run(Number(matched.id));
  const existing = db.prepare(`SELECT id FROM customers WHERE phone = ?`).get(phone);
  if (existing) {
    db.prepare(
      `UPDATE customers SET login_count = login_count + 1, last_login_at = datetime('now','localtime'), name = CASE WHEN ? != '' THEN ? ELSE name END, email = CASE WHEN ? != '' THEN ? ELSE email END WHERE phone = ?`
    ).run(name, name, email, email, phone);
  } else {
    db.prepare(`INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)`).run(name || 'Rider', phone, email);
  }

  const token = sha256Hex(`${phone}|${matched.id}|otwo_session`);
  res.json({
    ok: true,
    token,
    customer: { phone, name: name || 'Rider', email },
    message: 'WhatsApp OTP verified! You are now logged in.'
  });
});

// ---------- SUPER ADMIN LOGIN & WHATSAPP CONFIG ----------
app.post('/api/admin/login', (req, res) => {
  const username = sanitize(req.body.username, 80);
  const password = sanitize(req.body.password, 120);
  const hash = sha256Hex(password);

  const user = db.prepare(`SELECT role FROM admin_users WHERE username = ? AND password_hash = ? LIMIT 1`).get(username, hash);
  if (!user) {
    return res.status(401).json({ ok: false, error: 'Invalid admin credentials.' });
  }
  res.json({
    ok: true,
    role: user.role,
    token: sha256Hex(`admin:${username}:${hash}`)
  });
});

app.post('/api/admin/whatsapp', (req, res) => {
  const sender = sanitize(req.body.sender_number, 40) || '+917598130099';
  const linked = req.body.linked ? 1 : 0;
  const business = sanitize(req.body.business_name, 120) || 'Otwo World';
  const autoOtp = req.body.auto_otp !== undefined ? (req.body.auto_otp ? 1 : 0) : 1;
  const autoQuote = req.body.auto_quote !== undefined ? (req.body.auto_quote ? 1 : 0) : 1;
  const autoBooking = req.body.auto_booking !== undefined ? (req.body.auto_booking ? 1 : 0) : 1;
  const autoReminder = req.body.auto_reminder !== undefined ? (req.body.auto_reminder ? 1 : 0) : 1;
  const cur = db.prepare(`SELECT tpl_otp, tpl_quote, tpl_booking, tpl_reminder, tpl_trip_reminder, tpl_payment_reminder FROM whatsapp_config WHERE id = 1`).get() || {};
  const tplOtp = req.body.tpl_otp !== undefined ? sanitize(req.body.tpl_otp, 1000) : (cur.tpl_otp || '');
  const tplQuote = req.body.tpl_quote !== undefined ? sanitize(req.body.tpl_quote, 1200) : (cur.tpl_quote || '');
  const tplBooking = req.body.tpl_booking !== undefined ? sanitize(req.body.tpl_booking, 1200) : (cur.tpl_booking || '');
  const tplTripReminder = req.body.tpl_trip_reminder !== undefined ? sanitize(req.body.tpl_trip_reminder, 1200) : (cur.tpl_trip_reminder || cur.tpl_reminder || '');
  const tplPaymentReminder = req.body.tpl_payment_reminder !== undefined ? sanitize(req.body.tpl_payment_reminder, 1200) : (cur.tpl_payment_reminder || '');
  const tplReminder = req.body.tpl_reminder !== undefined ? sanitize(req.body.tpl_reminder, 1200) : tplTripReminder;
  db.prepare(`
    UPDATE whatsapp_config SET
      sender_number = ?, linked = ?, business_name = ?,
      auto_otp = ?, auto_quote = ?, auto_booking = ?, auto_reminder = ?,
      tpl_otp = ?, tpl_quote = ?, tpl_booking = ?, tpl_reminder = ?,
      tpl_trip_reminder = ?, tpl_payment_reminder = ?,
      updated_at = datetime('now','localtime')
    WHERE id = 1
  `).run(sender, linked, business, autoOtp, autoQuote, autoBooking, autoReminder, tplOtp, tplQuote, tplBooking, tplReminder, tplTripReminder, tplPaymentReminder);
  res.json({ ok: true });
});

// ---------- BLOGS CRUD (SUPER ADMIN -> LIVE FRONTEND WITH FULL SEO METADATA) ----------
app.get('/api/blogs', (req, res) => {
  const onlyPublished = req.query.all !== '1';
  const sql = onlyPublished
    ? `SELECT * FROM blogs WHERE published = 1 ORDER BY featured DESC, id DESC`
    : `SELECT * FROM blogs ORDER BY featured DESC, id DESC`;
  res.json({ ok: true, blogs: db.prepare(sql).all() });
});

app.post('/api/admin/blogs', (req, res) => {
  try {
    const title = sanitize(req.body.title, 180);
    if (!title) return res.status(400).json({ ok: false, error: 'Blog title is required.' });
    const rawSlug = (sanitize(req.body.slug, 140) || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const existsSlug = db.prepare(`SELECT id FROM blogs WHERE slug = ?`).get(rawSlug);
    const slug = existsSlug ? `${rawSlug}-${String(Date.now()).slice(-4)}` : rawSlug;
    const category = sanitize(req.body.category, 60) || 'Riding Guide';
    const author = sanitize(req.body.author, 80) || 'Otwo World Team';
    const coverImage = sanitize(req.body.cover_image, 400) || '/assets/otwo-ladakh-group.jpg';
    const excerpt = sanitize(req.body.excerpt, 400);
    const content = sanitize(req.body.content, 12000);
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    const readTime = sanitize(req.body.read_time, 30) || `${Math.max(1, Math.ceil(words / 180))} min read`;
    const tags = sanitize(req.body.tags, 240);
    const metaTitle = sanitize(req.body.meta_title, 120) || `${title} | Otwo World`;
    const metaDesc = sanitize(req.body.meta_description, 240) || excerpt || content.slice(0, 155);
    const metaKeywords = sanitize(req.body.meta_keywords, 240) || tags;
    const featured = req.body.featured ? 1 : 0;
    const publishDate = sanitize(req.body.publish_date, 30) || new Date().toISOString().slice(0, 10);
    const published = req.body.published === false ? 0 : 1;

    const info = db.prepare(
      `INSERT INTO blogs (slug, title, category, author, cover_image, excerpt, content, tags, read_time, meta_title, meta_description, meta_keywords, featured, publish_date, published) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(slug, title, category, author, coverImage, excerpt, content, tags, readTime, metaTitle, metaDesc, metaKeywords, featured, publishDate, published);
    res.json({ ok: true, id: Number(info.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Could not publish blog.' });
  }
});

app.put('/api/admin/blogs/:id', (req, res) => {
  const id = Number(req.params.id);
  const title = sanitize(req.body.title, 180);
  const slug = sanitize(req.body.slug, 140).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
  const category = sanitize(req.body.category, 60) || 'Riding Guide';
  const author = sanitize(req.body.author, 80) || 'Otwo World Team';
  const coverImage = sanitize(req.body.cover_image, 400);
  const excerpt = sanitize(req.body.excerpt, 400);
  const content = sanitize(req.body.content, 12000);
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readTime = sanitize(req.body.read_time, 30) || `${Math.max(1, Math.ceil(words / 180))} min read`;
  const tags = sanitize(req.body.tags, 240);
  const metaTitle = sanitize(req.body.meta_title, 120);
  const metaDesc = sanitize(req.body.meta_description, 240);
  const metaKeywords = sanitize(req.body.meta_keywords, 240);
  const featured = req.body.featured ? 1 : 0;
  const publishDate = sanitize(req.body.publish_date, 30) || new Date().toISOString().slice(0, 10);
  const published = req.body.published === false ? 0 : 1;
  try {
    db.prepare(`
      UPDATE blogs SET
        title=?, slug=CASE WHEN ?!='' THEN ? ELSE slug END, category=?, author=?,
        cover_image=CASE WHEN ?!='' THEN ? ELSE cover_image END,
        excerpt=?, content=?, tags=?, read_time=?, meta_title=?, meta_description=?, meta_keywords=?, featured=?, publish_date=?, published=?
      WHERE id=?
    `).run(title, slug, slug, category, author, coverImage, coverImage, excerpt, content, tags, readTime, metaTitle, metaDesc, metaKeywords, featured, publishDate, published, id);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Could not update blog.' });
  }
});

app.delete('/api/admin/blogs/:id', (req, res) => {
  db.prepare(`DELETE FROM blogs WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// Send Trip Reminder / Payment Reminder / Custom WhatsApp Message
app.post('/api/admin/whatsapp/send-reminder', async (req, res) => {
  const phone = sanitize(req.body.phone, 40);
  const customerName = sanitize(req.body.customer_name, 120) || 'Rider';
  const msgType = sanitize(req.body.msg_type, 40) || 'trip_reminder';
  const customMessage = sanitize(req.body.message, 1500);
  if (!phone || !customMessage) {
    return res.status(400).json({ ok: false, error: 'Phone and message are required.' });
  }
  const result = await dispatchWhatsApp(phone, customerName, msgType, customMessage);
  res.json({ ok: true, sentViaBridge: result.sent, waLink: result.waLink, status: result.status });
});

// Public & Admin Website Settings (Logo, Brand Name, Theme Colors, Hero Text)
app.get('/api/site-settings', (req, res) => {
  const s = db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get();
  res.json({ ok: true, settings: s || {} });
});

app.post('/api/admin/site-settings', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE site_settings SET
      brand_name = ?, subtitle = ?, tagline = ?, footer_tagline = ?,
      logo_url = ?, hero_banner_url = ?, primary_color = ?, accent_color = ?,
      hero_headline = ?, support_phone = ?, whatsapp_number = ?, support_email = ?,
      office_timings = ?, short_location = ?, full_address = ?, gstin = ?,
      license_label = ?, maps_link = ?,
      show_hero = ?, show_packages = ?, show_blogs = ?,
      show_quote_widget = ?, show_whatsapp_widget = ?, show_footer_contact = ?,
      updated_at = datetime('now','localtime')
    WHERE id = 1
  `).run(
    sanitize(b.brand_name, 80) || 'Otwo World',
    sanitize(b.subtitle, 120) || 'Guided Motorbike Expeditions',
    sanitize(b.tagline, 200) || 'Curated Motorbike Expeditions Across India & Nepal',
    sanitize(b.footer_tagline, 200) || 'Ride Beyond The Ordinary — India & Nepal',
    sanitize(b.logo_url, 400) || '/assets/2024_01_OTWO-Logo-01-1-768x206.png',
    sanitize(b.hero_banner_url, 400) || '/assets/admin-hero-wide.jpg',
    sanitize(b.primary_color, 30) || '#0c3b4d',
    sanitize(b.accent_color, 30) || '#edc100',
    sanitize(b.hero_headline, 160) || 'Ride Beyond The Ordinary',
    sanitize(b.support_phone, 40) || '+91 99432 00746',
    sanitize(b.whatsapp_number, 30) || '919943200746',
    sanitize(b.support_email, 120) || 'hello@otwoworld.com',
    sanitize(b.office_timings, 100) || 'Mon - Sun: 9:00 AM - 8:00 PM',
    sanitize(b.short_location, 120) || 'Chennai & Bengaluru, India',
    sanitize(b.full_address, 300) || 'Otwo World Expeditions HQ, Chennai, Tamil Nadu 600040',
    sanitize(b.gstin, 40) || '',
    sanitize(b.license_label, 120) || 'Registered Adventure Tour Operator',
    sanitize(b.maps_link, 300) || 'https://maps.google.com/?q=Otwo+World',
    b.show_hero === false ? 0 : 1,
    b.show_packages === false ? 0 : 1,
    b.show_blogs === false ? 0 : 1,
    b.show_quote_widget === false ? 0 : 1,
    b.show_whatsapp_widget === false ? 0 : 1,
    b.show_footer_contact === false ? 0 : 1
  );
  res.json({ ok: true, settings: db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get() });
});

app.post('/api/admin/site-settings/reset', (req, res) => {
  db.prepare(`DELETE FROM site_settings WHERE id = 1`).run();
  db.prepare(`INSERT INTO site_settings (id) VALUES (1)`).run();
  res.json({ ok: true, settings: db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get() });
});

// ---------- CONTACT & NEWSLETTER ----------
app.post('/api/contact', rateLimit(20, 60_000), (req, res) => {
  try {
    if (req.body.website || req.body._honeypot) {
      return res.json({ ok: true, message: 'Thank you for reaching out!' });
    }
    const name = sanitize(req.body.name || req.body['mf-text'] || req.body['your-name'], 120);
    const email = sanitize(req.body.email || req.body['mf-email'] || req.body['your-email'], 160);
    const phone = sanitize(req.body.phone || req.body['mf-telephone'] || req.body['your-phone'], 40);
    const country = sanitize(req.body.country || req.body['mf-select'] || '', 80);
    const groupSize = sanitize(req.body.group_size || req.body['group-size'] || req.body['mf-number'] || '', 40);
    const message = sanitize(req.body.message || req.body['mf-textarea'] || req.body['your-message'], 2000);
    const sourcePage = sanitize(req.body.source_page || req.headers.referer || '/', 200);

    if (!name || !email) {
      return res.status(400).json({ ok: false, error: 'Name and email are required.' });
    }

    const info = db.prepare(
      `INSERT INTO contacts (name, email, phone, country, group_size, message, source_page, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(name, email, phone, country, groupSize, message, sourcePage, req.ip || 'local');
    res.json({ ok: true, id: Number(info.lastInsertRowid), message: 'Thank you! Your enquiry has been saved.' });
  } catch (err) {
    console.error('Contact error:', err);
    res.status(500).json({ ok: false, error: 'Could not save enquiry.' });
  }
});

app.post('/api/newsletter', rateLimit(20, 60_000), (req, res) => {
  try {
    const email = sanitize(req.body.email || req.body['mf-email'] || req.body['your-email'], 160).toLowerCase();
    const sourcePage = sanitize(req.body.source_page || req.headers.referer || '/', 200);
    if (!email || !email.includes('@')) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
    }
    db.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (email, source_page) VALUES (?, ?)`).run(email, sourcePage);
    res.json({ ok: true, message: 'Subscribed successfully!' });
  } catch (err) {
    console.error('Newsletter error:', err);
    res.status(500).json({ ok: false, error: 'Could not subscribe.' });
  }
});

// ---------- BOOKINGS & RAZORPAY ----------
function createRazorpayOrder(amountInr, receipt, notes) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      amount: Math.round(amountInr * 100),
      currency: 'INR',
      receipt: String(receipt).slice(0, 40),
      notes: notes || {}
    });
    const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    const req = https.request({
      hostname: 'api.razorpay.com',
      path: '/v1/orders',
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (resp) => {
      let data = '';
      resp.on('data', chunk => { data += chunk; });
      resp.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (resp.statusCode >= 200 && resp.statusCode < 300) return resolve(parsed);
          return reject(new Error(parsed.error?.description || `Razorpay HTTP ${resp.statusCode}`));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

app.post('/api/bookings/create', rateLimit(15, 60_000), async (req, res) => {
  try {
    const tripSlug = sanitize(req.body.trip_slug || 'custom-itinerary', 100);
    const tripTitle = sanitize(req.body.trip_title || 'Custom Motorcycle Tour', 160);
    const fullName = sanitize(req.body.full_name, 120);
    const email = sanitize(req.body.email, 160);
    const phone = sanitize(req.body.phone, 40);
    const groupSize = clamp(parseInt(req.body.group_size, 10) || 1, 1, 50);
    const travelDate = sanitize(req.body.travel_date, 40);
    const notes = sanitize(req.body.notes, 1000);
    const amountInr = Math.max(0, parseInt(req.body.amount_inr, 10) || 15000);

    if (!fullName || !email || !phone) {
      return res.status(400).json({ ok: false, error: 'Full name, email, and WhatsApp phone are required.' });
    }

    let rzpOrderId = null;
    if (req.body.pay_online && RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET && amountInr > 0) {
      const order = await createRazorpayOrder(amountInr, `otwo_${Date.now()}`, { tripTitle, fullName, email });
      rzpOrderId = order.id;
    }

    const paymentStatus = rzpOrderId ? 'awaiting_payment' : 'confirmed_enquiry';
    const info = db.prepare(
      `INSERT INTO bookings (trip_slug, trip_title, full_name, email, phone, group_size, travel_date, notes, amount_inr, razorpay_order_id, payment_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(tripSlug, tripTitle, fullName, email, phone, groupSize, travelDate, notes, amountInr, rzpOrderId, paymentStatus);

    // Auto-send Booking Confirmation via WhatsApp
    const confirmMsg = `*Otwo World — Booking Received!* 🏍️\nHi ${fullName},\nYour booking for *${tripTitle}* (${groupSize} Rider(s)${travelDate ? `, Date: ${travelDate}` : ''}) is registered.\nAmount: *₹${Number(amountInr).toLocaleString('en-IN')}*\nOur Road Captain will share your itinerary & checklist shortly!`;
    dispatchWhatsApp(phone, fullName, 'booking_confirmation', confirmMsg).catch(() => {});

    res.json({
      ok: true,
      bookingId: Number(info.lastInsertRowid),
      amountInr,
      razorpayOrderId: rzpOrderId,
      razorpayKeyId: rzpOrderId ? RAZORPAY_KEY_ID : null,
      message: rzpOrderId ? 'Order created. Complete Razorpay Checkout.' : 'Booking confirmed! Our Road Captain will contact you on WhatsApp.'
    });
  } catch (err) {
    console.error('Booking error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Could not create booking.' });
  }
});

app.post('/api/bookings/verify-payment', (req, res) => {
  try {
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ ok: false, error: 'Payment gateway secret not configured.' });
    }
    const expected = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expected !== razorpay_signature) {
      return res.status(400).json({ ok: false, error: 'Invalid payment signature.' });
    }

    db.prepare(
      `UPDATE bookings SET razorpay_payment_id = ?, payment_status = 'paid' WHERE id = ? AND razorpay_order_id = ?`
    ).run(sanitize(razorpay_payment_id, 100), Number(bookingId), sanitize(razorpay_order_id, 100));

    res.json({ ok: true, message: 'Payment verified successfully!' });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ ok: false, error: 'Verification failed.' });
  }
});

// ---------- SUPER ADMIN OVERVIEW & DELETES ----------
app.get('/api/admin/overview', (req, res) => {
  const trips = db.prepare(`SELECT id, slug, title, region, default_days, base_price_per_day, bike_rent_per_day, COALESCE(image_url,'') AS image_url, COALESCE(description,'') AS description, active FROM trips ORDER BY id ASC`).all();
  const contacts = db.prepare(`SELECT id, name, email, COALESCE(phone,'') AS phone, COALESCE(country,'') AS country, COALESCE(group_size,'') AS group_size, COALESCE(message,'') AS message, COALESCE(source_page,'') AS source_page, COALESCE(created_at,'') AS created_at FROM contacts ORDER BY id DESC LIMIT 200`).all();
  const subscribers = db.prepare(`SELECT id, email, COALESCE(source_page,'') AS source_page, COALESCE(created_at,'') AS created_at FROM newsletter_subscribers ORDER BY id DESC LIMIT 200`).all();
  const bookings = db.prepare(`SELECT id, trip_slug, trip_title, full_name, email, phone, group_size, COALESCE(travel_date,'') AS travel_date, COALESCE(notes,'') AS notes, amount_inr, razorpay_order_id, razorpay_payment_id, payment_status, COALESCE(created_at,'') AS created_at FROM bookings ORDER BY id DESC LIMIT 200`).all();
  const quotes = db.prepare(`SELECT id, trip_slug, trip_title, COALESCE(customer_name,'') AS customer_name, COALESCE(phone,'') AS phone, COALESCE(email,'') AS email, COALESCE(travel_date,'') AS travel_date, COALESCE(quote_ref,'') AS quote_ref, COALESCE(whatsapp_sent,0) AS whatsapp_sent, days, riders, bike_option, stay_option, total_inr, deposit_inr, COALESCE(created_at,'') AS created_at FROM quotes ORDER BY id DESC LIMIT 200`).all();
  const customers = db.prepare(`SELECT id, name, phone, COALESCE(email,'') AS email, login_count, COALESCE(last_login_at,'') AS last_login_at, COALESCE(created_at,'') AS created_at FROM customers ORDER BY id DESC LIMIT 200`).all();
  const otpLogs = db.prepare(`SELECT id, phone, otp_code, COALESCE(sender_number,'') AS sender_number, status, COALESCE(created_at,'') AS created_at FROM otp_codes ORDER BY id DESC LIMIT 100`).all();
  const customQuotations = db.prepare(`SELECT * FROM custom_quotations ORDER BY id DESC LIMIT 200`).all();
  const whatsappMessages = db.prepare(`SELECT * FROM whatsapp_messages ORDER BY id DESC LIMIT 100`).all();
  const blogs = db.prepare(`SELECT * FROM blogs ORDER BY id DESC`).all();
  const calendarAllocations = db.prepare(`SELECT * FROM calendar_allocations ORDER BY year ASC, month ASC, start_day ASC`).all();
  const siteSettings = db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get() || {};
  const wa = db.prepare(`SELECT sender_number, linked, business_name, COALESCE(auto_otp,1) AS auto_otp, COALESCE(auto_quote,1) AS auto_quote, COALESCE(auto_booking,1) AS auto_booking, COALESCE(auto_reminder,1) AS auto_reminder, COALESCE(tpl_otp,'') AS tpl_otp, COALESCE(tpl_quote,'') AS tpl_quote, COALESCE(tpl_booking,'') AS tpl_booking, COALESCE(tpl_reminder,'') AS tpl_reminder, COALESCE(tpl_trip_reminder,'') AS tpl_trip_reminder, COALESCE(tpl_payment_reminder,'') AS tpl_payment_reminder FROM whatsapp_config WHERE id = 1`).get() || {
    sender_number: '+917598130099',
    linked: 0,
    business_name: 'Otwo World',
    auto_otp: 1,
    auto_quote: 1,
    auto_booking: 1,
    auto_reminder: 1,
    tpl_otp: '',
    tpl_quote: '',
    tpl_booking: '',
    tpl_reminder: '',
    tpl_trip_reminder: '',
    tpl_payment_reminder: ''
  };

  res.json({
    ok: true,
    engine: 'Node.js (Express + SQLite)',
    whatsapp: {
      sender_number: wa.sender_number,
      linked: Number(wa.linked) === 1,
      business_name: wa.business_name,
      auto_otp: Number(wa.auto_otp) === 1,
      auto_quote: Number(wa.auto_quote) === 1,
      auto_booking: Number(wa.auto_booking) === 1,
      auto_reminder: Number(wa.auto_reminder) === 1,
      tpl_otp: wa.tpl_otp,
      tpl_quote: wa.tpl_quote,
      tpl_booking: wa.tpl_booking,
      tpl_reminder: wa.tpl_reminder,
      tpl_trip_reminder: wa.tpl_trip_reminder || wa.tpl_reminder,
      tpl_payment_reminder: wa.tpl_payment_reminder
    },
    site_settings: siteSettings,
    counts: {
      trips: trips.length,
      bookings: bookings.length,
      quotes: quotes.length,
      custom_quotations: customQuotations.length,
      customers: customers.length,
      contacts: contacts.length,
      subscribers: subscribers.length,
      otp_logs: otpLogs.length,
      whatsapp_messages: whatsappMessages.length,
      blogs: blogs.length
    },
    trips,
    bookings,
    quotes,
    custom_quotations: customQuotations,
    customers,
    otp_logs: otpLogs,
    whatsapp_messages: whatsappMessages,
    blogs,
    calendar_allocations: calendarAllocations,
    contacts,
    subscribers
  });
});

// ---------- ANALYTICS EXCEL CALENDAR ALLOCATIONS (SQLITE PERSISTENT) ----------
app.post('/api/admin/calendar', (req, res) => {
  try {
    const year = clamp(parseInt(req.body.year, 10) || 2027, 2024, 2035);
    const month = clamp(parseInt(req.body.month, 10) || 0, 0, 11);
    const s = clamp(parseInt(req.body.start_day, 10) || 1, 1, 31);
    const e = clamp(parseInt(req.body.end_day, 10) || s, 1, 31);
    const startDay = Math.min(s, e);
    const endDay = Math.max(s, e);
    const trip = sanitize(req.body.trip, 140).toUpperCase();
    if (!trip) return res.status(400).json({ ok: false, error: 'Trip name is required.' });
    const time = sanitize(req.body.time, 40) || '06:00 AM';
    const riders = clamp(parseInt(req.body.riders, 10) || 6, 1, 100);
    const sales = Math.max(0, parseInt(req.body.sales, 10) || 0);
    const cost = Math.max(0, parseInt(req.body.cost, 10) || 0);
    const matchedTrip = db.prepare(`SELECT image_url FROM trips WHERE UPPER(title) = ? LIMIT 1`).get(trip);
    const img = sanitize(req.body.img, 400) || (matchedTrip && matchedTrip.image_url) || '/assets/otwo-ladakh-group.jpg';

    const info = db.prepare(
      `INSERT INTO calendar_allocations (year, month, start_day, end_day, trip, time, riders, sales, cost, img) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(year, month, startDay, endDay, trip, time, riders, sales, cost, img);
    const created = db.prepare(`SELECT * FROM calendar_allocations WHERE id = ?`).get(Number(info.lastInsertRowid));
    res.json({ ok: true, allocation: created });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Could not save calendar allocation.' });
  }
});

app.delete('/api/admin/calendar/:id', (req, res) => {
  db.prepare(`DELETE FROM calendar_allocations WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/admin/calendar/import', (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!items.length) return res.status(400).json({ ok: false, error: 'No rows found to import.' });
    const ins = db.prepare(`INSERT INTO calendar_allocations (year, month, start_day, end_day, trip, time, riders, sales, cost, img) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    let imported = 0;
    for (const raw of items) {
      const trip = sanitize(raw.trip, 140).toUpperCase();
      if (!trip) continue;
      const year = clamp(parseInt(raw.year, 10) || 2027, 2024, 2035);
      const month = clamp(parseInt(raw.month, 10) || 0, 0, 11);
      const s = clamp(parseInt(raw.start_day, 10) || 1, 1, 31);
      const e = clamp(parseInt(raw.end_day, 10) || s, 1, 31);
      const matched = db.prepare(`SELECT image_url FROM trips WHERE UPPER(title) = ? LIMIT 1`).get(trip);
      ins.run(year, month, Math.min(s, e), Math.max(s, e), trip, sanitize(raw.time, 40) || '06:00 AM', clamp(parseInt(raw.riders, 10) || 6, 1, 100), Math.max(0, parseInt(raw.sales, 10) || 0), Math.max(0, parseInt(raw.cost, 10) || 0), (matched && matched.image_url) || '/assets/otwo-ladakh-group.jpg');
      imported++;
    }
    res.json({ ok: true, imported });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Import failed.' });
  }
});

// ---------- CUSTOM QUOTATIONS (SUPER ADMIN) ----------
app.post('/api/admin/quotations', (req, res) => {
  try {
    const customerName = sanitize(req.body.customer_name, 120);
    const phone = sanitize(req.body.phone, 40);
    const email = sanitize(req.body.email, 160);
    const tripTitle = sanitize(req.body.trip_title, 160) || 'Custom Expedition';
    if (!customerName || !phone) {
      return res.status(400).json({ ok: false, error: 'Customer name and WhatsApp phone are required.' });
    }
    const sourceQuoteId = req.body.source_quote_id ? Number(req.body.source_quote_id) : null;
    const travelDate = sanitize(req.body.travel_date, 40);
    const days = clamp(parseInt(req.body.days, 10) || 5, 1, 60);
    const riders = clamp(parseInt(req.body.riders, 10) || 1, 1, 50);
    const bikeOption = sanitize(req.body.bike_option, 60) || 'own';
    const stayOption = sanitize(req.body.stay_option, 60) || 'sharing';
    const baseCost = Math.max(0, parseInt(req.body.base_cost, 10) || 0);
    const bikeCost = Math.max(0, parseInt(req.body.bike_cost, 10) || 0);
    const stayCost = Math.max(0, parseInt(req.body.stay_cost, 10) || 0);
    const extraCost = Math.max(0, parseInt(req.body.extra_cost, 10) || 0);
    const discountInr = Math.max(0, parseInt(req.body.discount_inr, 10) || 0);
    const gstPercent = clamp(parseInt(req.body.gst_percent, 10) || 5, 0, 28);
    const subtotal = Math.max(0, baseCost + bikeCost + stayCost + extraCost - discountInr);
    const gstAmt = Math.round((subtotal * gstPercent) / 100);
    const totalInr = subtotal + gstAmt;
    const depositInr = Math.max(0, parseInt(req.body.deposit_inr, 10) || Math.round(totalInr * 0.2));
    const inclusions = sanitize(req.body.inclusions, 1500);
    const notes = sanitize(req.body.notes, 1500);
    const status = sanitize(req.body.status, 30) || 'created';
    const quoteRef = `OTWO-Q-${String(Date.now()).slice(-6)}`;

    const info = db.prepare(`
      INSERT INTO custom_quotations (
        quote_ref, source_quote_id, customer_name, phone, email, trip_title, travel_date,
        days, riders, bike_option, stay_option, base_cost, bike_cost, stay_cost, extra_cost,
        discount_inr, gst_percent, total_inr, deposit_inr, inclusions, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      quoteRef, sourceQuoteId, customerName, phone, email, tripTitle, travelDate,
      days, riders, bikeOption, stayOption, baseCost, bikeCost, stayCost, extraCost,
      discountInr, gstPercent, totalInr, depositInr, inclusions, notes, status
    );

    const saved = db.prepare(`SELECT * FROM custom_quotations WHERE id = ?`).get(Number(info.lastInsertRowid));
    res.json({ ok: true, quotation: saved });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Could not save quotation.' });
  }
});

app.post('/api/admin/quotations/:id/send-whatsapp', async (req, res) => {
  const q = db.prepare(`SELECT * FROM custom_quotations WHERE id = ?`).get(Number(req.params.id));
  if (!q) return res.status(404).json({ ok: false, error: 'Quotation not found.' });

  const msg = [
    `*Otwo World — Official Expedition Quotation*`,
    `Ref: *${q.quote_ref}*`,
    `Rider: ${q.customer_name}`,
    `Destination: *${q.trip_title}*`,
    `Duration: ${q.days} Days | Riders: ${q.riders}${q.travel_date ? ` | Date: ${q.travel_date}` : ''}`,
    `Bike: ${q.bike_option} | Stay: ${q.stay_option}`,
    `--------------------------------`,
    `Total Amount (incl. ${q.gst_percent}% GST): *₹${Number(q.total_inr).toLocaleString('en-IN')}*`,
    `Booking Advance (20%): *₹${Number(q.deposit_inr).toLocaleString('en-IN')}*`,
    q.inclusions ? `\nInclusions:\n${q.inclusions}` : '',
    q.notes ? `\nNotes: ${q.notes}` : '',
    `\nReply YES to confirm your slot! 🏍️`
  ].filter(Boolean).join('\n');

  let sentViaBridge = false;
  try {
    const r = await fetch('http://127.0.0.1:3457/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: q.phone, message: msg })
    });
    if (r.ok) sentViaBridge = true;
  } catch (_) {}

  db.prepare(`UPDATE custom_quotations SET status = ? WHERE id = ?`).run(sentViaBridge ? 'sent_whatsapp' : 'ready_to_share', q.id);
  const digits = String(q.phone || '').replace(/\D/g, '');
  const waNum = digits.length === 10 ? '91' + digits : digits;
  const waLink = `https://web.whatsapp.com/send?phone=${waNum}&text=${encodeURIComponent(msg)}`;
  res.json({ ok: true, sentViaBridge, waLink, message: sentViaBridge ? 'Quotation sent on WhatsApp!' : 'Opening WhatsApp Web with quotation ready to send.' });
});

app.delete('/api/admin/quotations/:id', (req, res) => {
  db.prepare(`DELETE FROM custom_quotations WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

app.delete('/api/admin/contacts/:id', (req, res) => {
  db.prepare(`DELETE FROM contacts WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

app.delete('/api/admin/bookings/:id', (req, res) => {
  db.prepare(`DELETE FROM bookings WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

app.delete('/api/admin/quotes/:id', (req, res) => {
  db.prepare(`DELETE FROM quotes WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// Admin & Booking UI Pages
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'static', 'admin.html'));
});

app.get('/booking', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'static', 'booking.html'));
});

// Website pages routing table
const pagesDir = path.join(__dirname, 'public', 'pages');
const pageRoutes = {
  '/': 'home.html',
  '/home': 'home.html',
  '/know-our-story': 'know-our-story.html',
  '/destinations': 'destinations.html',
  '/destination': 'destinations.html',
  '/customised-itineraries': 'customised-itineraries.html',
  '/all-about-motorbiking': 'all-about-motorbiking.html',
  '/blogs': 'all-about-motorbiking.html',
  '/contact-us': 'contact-us.html',
  '/sakleshpur-karnataka': 'sakleshpur-karnataka.html',
  '/bhubhu-nepal': 'bhubhu-nepal.html',
  '/darjeeling-west-bengal': 'darjeeling-west-bengal.html',
  '/kaho-arunachal-pradesh': 'kaho-arunachal-pradesh.html',
  '/majuli-assam': 'majuli-assam.html',
  '/mustang-nepal': 'mustang-nepal.html',
  '/kaziranga-assam': 'kaziranga-assam.html',
  '/cherrapunji-meghalaya': 'cherrapunji-meghalaya.html',
  '/masinagudi-tamil-nadu': 'masinagudi-tamil-nadu.html',
  '/5-must-know-details-when-planning-a-motorbiking-expedition': 'blog-post-1.html',
  '/guided-trips': 'guided-trips.html',
  '/curated-travel': 'curated-travel.html',
  '/terms-and-conditions': 'terms-and-conditions.html'
};

app.get('*', (req, res) => {
  const cleanPath = req.path.replace(/\/+$/, '') || '/';
  const file = pageRoutes[cleanPath];
  const serveWithSync = (fullPath, statusCode = 200) => {
    let html = fs.readFileSync(fullPath, 'utf8');
    if (!html.includes('/static/live-sync.js')) {
      html = html.replace('</body>', '<script src="/static/live-sync.js" defer></script></body>');
    }
    return res.status(statusCode).type('html').send(html);
  };
  if (file) {
    const full = path.join(pagesDir, file);
    if (fs.existsSync(full)) return serveWithSync(full, 200);
  }
  const home = path.join(pagesDir, 'home.html');
  if (fs.existsSync(home)) return serveWithSync(home, 404);
  res.status(404).send('Page not found');
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n======================================================`);
  console.log(` Otwo World — Node.js (Express + SQLite + Super Admin)`);
  console.log(` Local Website : http://localhost:${PORT}`);
  console.log(` Booking Page  : http://localhost:${PORT}/booking`);
  console.log(` Super Admin   : http://localhost:${PORT}/admin`);
  console.log(` Razorpay      : ${RAZORPAY_KEY_ID ? 'Configured (server-side)' : 'Not configured'}`);
  console.log(`======================================================\n`);
});
