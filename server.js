const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const https = require('https');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3456;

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
`);

// Security headers (relaxed CSP only to allow mirrored Elementor inline styles/scripts & YouTube embeds)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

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

// Serve static local assets (images, downloaded CSS/JS, favicon, bridge script)
app.use('/assets', express.static(path.join(__dirname, 'public', 'assets'), { maxAge: '7d' }));
app.use('/mirror', express.static(path.join(__dirname, 'public', 'mirror'), { maxAge: '7d' }));
app.use('/static', express.static(path.join(__dirname, 'public', 'static')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Otwo World Replica Backend',
    razorpayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
    timestamp: new Date().toISOString()
  });
});

// Public Razorpay Key ID only (NEVER send secret!)
app.get('/api/config', (req, res) => {
  res.json({
    razorpayKeyId: RAZORPAY_KEY_ID || null,
    razorpayEnabled: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET)
  });
});

// Contact / Enquiry API
app.post('/api/contact', rateLimit(20, 60_000), (req, res) => {
  try {
    // Honeypot check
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

    const stmt = db.prepare(`
      INSERT INTO contacts (name, email, phone, country, group_size, message, source_page, ip)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(name, email, phone, country, groupSize, message, sourcePage, req.ip || 'local');
    res.json({ ok: true, id: Number(info.lastInsertRowid), message: 'Thank you! Your enquiry has been saved. Our team will contact you shortly.' });
  } catch (err) {
    console.error('Contact error:', err);
    res.status(500).json({ ok: false, error: 'Could not save enquiry.' });
  }
});

// Newsletter API
app.post('/api/newsletter', rateLimit(20, 60_000), (req, res) => {
  try {
    const email = sanitize(req.body.email || req.body['mf-email'] || req.body['your-email'], 160).toLowerCase();
    const sourcePage = sanitize(req.body.source_page || req.headers.referer || '/', 200);
    if (!email || !email.includes('@')) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
    }
    const stmt = db.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (email, source_page) VALUES (?, ?)`);
    stmt.run(email, sourcePage);
    res.json({ ok: true, message: 'Subscribed to Otwo World updates successfully!' });
  } catch (err) {
    console.error('Newsletter error:', err);
    res.status(500).json({ ok: false, error: 'Could not subscribe.' });
  }
});

// Helper: create Razorpay Order via HTTPS API using server-side credentials
function createRazorpayOrder(amountInr, receipt, notes) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      amount: Math.round(amountInr * 100), // paise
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
        'Authorization': `Basic ${auth}`,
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

// Create Trip Booking + optional Razorpay Order
app.post('/api/bookings/create', rateLimit(15, 60_000), async (req, res) => {
  try {
    const tripSlug = sanitize(req.body.trip_slug || 'custom-itinerary', 100);
    const tripTitle = sanitize(req.body.trip_title || 'Custom Motorcycle Tour', 160);
    const fullName = sanitize(req.body.full_name, 120);
    const email = sanitize(req.body.email, 160);
    const phone = sanitize(req.body.phone, 40);
    const groupSize = Math.max(1, Math.min(50, parseInt(req.body.group_size, 10) || 1));
    const travelDate = sanitize(req.body.travel_date, 40);
    const notes = sanitize(req.body.notes, 1000);
    const amountInr = Math.max(0, parseInt(req.body.amount_inr, 10) || 15000);

    if (!fullName || !email || !phone) {
      return res.status(400).json({ ok: false, error: 'Full name, email, and phone are required.' });
    }

    let rzpOrderId = null;
    if (req.body.pay_online && RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET && amountInr > 0) {
      const order = await createRazorpayOrder(amountInr, `otwo_${Date.now()}`, { tripTitle, fullName, email });
      rzpOrderId = order.id;
    }

    const stmt = db.prepare(`
      INSERT INTO bookings (trip_slug, trip_title, full_name, email, phone, group_size, travel_date, notes, amount_inr, razorpay_order_id, payment_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(tripSlug, tripTitle, fullName, email, phone, groupSize, travelDate, notes, amountInr, rzpOrderId, rzpOrderId ? 'awaiting_payment' : 'enquiry');

    res.json({
      ok: true,
      bookingId: Number(info.lastInsertRowid),
      amountInr,
      razorpayOrderId: rzpOrderId,
      razorpayKeyId: rzpOrderId ? RAZORPAY_KEY_ID : null,
      message: rzpOrderId ? 'Order created. Complete Razorpay Checkout.' : 'Booking request saved! Our Road Captain will contact you shortly.'
    });
  } catch (err) {
    console.error('Booking error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Could not create booking.' });
  }
});

// Strict HMAC-SHA256 Razorpay Signature Verification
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

    db.prepare(`
      UPDATE bookings
      SET razorpay_payment_id = ?, payment_status = 'paid'
      WHERE id = ? AND razorpay_order_id = ?
    `).run(sanitize(razorpay_payment_id, 100), Number(bookingId), sanitize(razorpay_order_id, 100));

    res.json({ ok: true, message: 'Payment verified successfully!' });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ ok: false, error: 'Verification failed.' });
  }
});

// Admin API (stats + records)
app.get('/api/admin/overview', (req, res) => {
  const contacts = db.prepare(`SELECT * FROM contacts ORDER BY id DESC LIMIT 200`).all();
  const subscribers = db.prepare(`SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT 200`).all();
  const bookings = db.prepare(`SELECT * FROM bookings ORDER BY id DESC LIMIT 200`).all();
  res.json({
    ok: true,
    counts: {
      contacts: contacts.length,
      subscribers: subscribers.length,
      bookings: bookings.length
    },
    contacts,
    subscribers,
    bookings
  });
});

app.delete('/api/admin/contacts/:id', (req, res) => {
  db.prepare(`DELETE FROM contacts WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

app.delete('/api/admin/bookings/:id', (req, res) => {
  db.prepare(`DELETE FROM bookings WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// Admin Dashboard UI
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'static', 'admin.html'));
});

// Mirrored pages routing table (100% word-for-word replica)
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
  if (file) {
    const full = path.join(pagesDir, file);
    if (fs.existsSync(full)) return res.sendFile(full);
  }
  // Fallback to home for unknown routes
  const home = path.join(pagesDir, 'home.html');
  if (fs.existsSync(home)) return res.status(404).sendFile(home);
  res.status(404).send('Page not found');
});

app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(` Otwo World Replica Running Locally`);
  console.log(` Local URL : http://localhost:${PORT}`);
  console.log(` Admin DB  : http://localhost:${PORT}/admin`);
  console.log(` Razorpay  : ${RAZORPAY_KEY_ID ? 'Configured (server-side)' : 'Not configured'}`);
  console.log(`========================================\n`);
});
