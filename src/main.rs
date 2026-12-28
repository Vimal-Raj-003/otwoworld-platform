use axum::{
    extract::{Path, State},
    http::{header, HeaderValue, StatusCode, Uri},
    response::{Html, IntoResponse, Response},
    routing::{delete, get, post, put},
    Json, Router,
};
use hmac::{Hmac, Mac};
use rusqlite::{params, Connection};
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs,
    net::SocketAddr,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{SystemTime, UNIX_EPOCH},
};
use tower_http::services::ServeDir;

type HmacSha256 = Hmac<Sha256>;

#[derive(Clone)]
struct AppState {
    db: Arc<Mutex<Connection>>,
    rzp_key_id: String,
    rzp_key_secret: String,
    billionmail_url: String,
    billionmail_api_key: String,
    billionmail_from: String,
    http: reqwest::Client,
    pages_dir: PathBuf,
    static_dir: PathBuf,
}

#[derive(Serialize)]
struct TripRow {
    id: i64,
    slug: String,
    title: String,
    region: String,
    default_days: i64,
    base_price_per_day: i64,
    bike_rent_per_day: i64,
    image_url: String,
    description: String,
    active: i64,
}

#[derive(Serialize)]
struct ContactRow {
    id: i64,
    name: String,
    email: String,
    phone: String,
    country: String,
    group_size: String,
    message: String,
    source_page: String,
    created_at: String,
}

#[derive(Serialize)]
struct SubscriberRow {
    id: i64,
    email: String,
    source_page: String,
    created_at: String,
}

#[derive(Serialize)]
struct ChatLogRow {
    id: i64,
    session_id: String,
    user_name: String,
    user_phone: String,
    user_email: String,
    user_message: String,
    bot_reply: String,
    source_page: String,
    created_at: String,
}

#[derive(Serialize)]
struct BookingRow {
    id: i64,
    trip_slug: String,
    trip_title: String,
    full_name: String,
    email: String,
    phone: String,
    group_size: i64,
    travel_date: String,
    notes: String,
    amount_inr: i64,
    razorpay_order_id: Option<String>,
    razorpay_payment_id: Option<String>,
    payment_status: String,
    created_at: String,
}

#[derive(Serialize)]
struct QuoteRow {
    id: i64,
    trip_slug: String,
    trip_title: String,
    customer_name: String,
    phone: String,
    days: i64,
    riders: i64,
    bike_option: String,
    stay_option: String,
    total_inr: i64,
    deposit_inr: i64,
    created_at: String,
}

#[derive(Serialize)]
struct CustomerRow {
    id: i64,
    name: String,
    phone: String,
    email: String,
    login_count: i64,
    last_login_at: String,
    created_at: String,
}

#[derive(Serialize)]
struct OtpLogRow {
    id: i64,
    phone: String,
    otp_code: String,
    sender_number: String,
    status: String,
    created_at: String,
}

fn sha256_hex(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

fn load_env_file(path: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    if let Ok(content) = fs::read_to_string(path) {
        for line in content.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            if let Some((k, v)) = trimmed.split_once('=') {
                let key = k.trim().to_string();
                let mut val = v.trim().to_string();
                if (val.starts_with('"') && val.ends_with('"'))
                    || (val.starts_with('\'') && val.ends_with('\''))
                {
                    if val.len() >= 2 {
                        val = val[1..val.len() - 1].to_string();
                    }
                }
                map.insert(key, val);
            }
        }
    }
    map
}

fn sanitize(val: Option<&Value>, max_len: usize) -> String {
    let s = match val {
        Some(Value::String(x)) => x.trim().to_string(),
        Some(Value::Number(n)) => n.to_string(),
        Some(Value::Bool(b)) => b.to_string(),
        _ => String::new(),
    };
    s.chars().take(max_len).collect()
}

fn pick_str(body: &Value, keys: &[&str], max_len: usize) -> String {
    for k in keys {
        if let Some(v) = body.get(*k) {
            let s = sanitize(Some(v), max_len);
            if !s.is_empty() {
                return s;
            }
        }
    }
    String::new()
}

fn pick_i64(body: &Value, key: &str, default_val: i64) -> i64 {
    body.get(key)
        .and_then(|v| v.as_i64().or_else(|| v.as_str().and_then(|s| s.parse().ok())))
        .unwrap_or(default_val)
}

fn init_db(db_path: &PathBuf) -> Connection {
    let conn = Connection::open(db_path).expect("Failed to open SQLite database");
    conn.execute_batch(
        "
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

        CREATE TABLE IF NOT EXISTS chatbot_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            user_name TEXT,
            user_phone TEXT,
            user_email TEXT,
            user_message TEXT NOT NULL,
            bot_reply TEXT,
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
        ",
    )
    .expect("Failed to initialize SQLite tables");

    // Seed default WhatsApp config row
    let _ = conn.execute(
        "INSERT OR IGNORE INTO whatsapp_config (id, sender_number, linked, business_name) VALUES (1, '+917598130099', 0, 'Otwo World')",
        [],
    );

    // Seed default Super Admin (admin / otwo@2026)
    let admin_hash = sha256_hex("otwo@2026");
    let _ = conn.execute(
        "INSERT OR IGNORE INTO admin_users (username, password_hash, role) VALUES ('admin', ?1, 'super_admin')",
        params![admin_hash],
    );

    // Seed the 9 real Otwo World trips if table is empty
    let trip_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM trips", [], |r| r.get(0))
        .unwrap_or(0);
    if trip_count == 0 {
        let seeds: [(&str, &str, &str, i64, i64, i64, &str, &str); 9] = [
            (
                "sakleshpur-karnataka",
                "SAKLESHPUR, KARNATAKA",
                "Western Ghats",
                3, 3200, 1500,
                "/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg",
                "Ride through the scenic beauty of the Western Ghats, coffee and spice plantations, magnificent temple trails, ancient forts, waterfalls and viewpoints."
            ),
            (
                "bhubhu-nepal",
                "BHUBHU, NEPAL",
                "Himalayas",
                6, 4200, 1900,
                "/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg",
                "Traverse through ancient paths marked by thrilling rides, thick forests and rocky terrains, scenic valleys and Himalayan culture."
            ),
            (
                "darjeeling-west-bengal",
                "DARJEELING, WEST BENGAL",
                "North East",
                5, 3800, 1700,
                "/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-12.30.08-AM-1-qmt3x1zymaferf1eqfz8ze053o57j7metzv90sakks.jpeg",
                "Wander through snow peaks and tea gardens with scenic views of Kanchenjunga, monasteries and rugged landscapes."
            ),
            (
                "kaho-arunachal-pradesh",
                "KAHO, ARUNACHAL PRADESH",
                "North East",
                7, 4500, 2000,
                "/assets/2024_04_1636477717_evjc847vgaelyp2.jpg",
                "Nestled in a picturesque valley amidst pine-clad mountains, India’s first village from the China border studded with hanging bridges."
            ),
            (
                "majuli-assam",
                "MAJULI, ASSAM",
                "North East",
                5, 3600, 1600,
                "/assets/elementor_thumbs_1567509923_illlll-qmvkmc7ej7sj12m779ao82p8cyuu9lqiva5varkw4s.jpg",
                "A large verdant freshwater river island ideal for a pristine biking expedition with rich tribal culture and unexplored paths."
            ),
            (
                "mustang-nepal",
                "MUSTANG, NEPAL",
                "Himalayas",
                8, 5200, 2400,
                "/assets/2024_04_gs4skqpuhhk41-scaled.jpg",
                "High altitudes merging with hidden landscapes, silent monasteries, caves, apple fields and Buddhist culture in Nepal."
            ),
            (
                "kaziranga-assam",
                "KAZIRANGA, ASSAM",
                "North East",
                4, 3500, 1600,
                "/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-1.10.08-AM-5-qmt5t7aq3vpsho1uswfir6x7jc97l85u7akjkz91gs.jpeg",
                "Explore Assam’s iconic wilderness corridor, lush grasslands, riverine trails and wildlife sanctuaries on two wheels."
            ),
            (
                "cherrapunji-meghalaya",
                "CHERRAPUNJI, MEGHALAYA",
                "North East",
                5, 3900, 1700,
                "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg",
                "Undulating misty hills, roaring waterfalls and thrilling mountain switchbacks in one of the wettest places on earth."
            ),
            (
                "masinagudi-tamil-nadu",
                "MASINAGUDI, TAMIL NADU",
                "Western Ghats",
                3, 3000, 1400,
                "/assets/elementor_thumbs_R-7-qmw005q3a3xhm05ua5ecttjcgv5chjd3cfpxmwfc18.jpeg",
                "Part of Mudumalai National Park between Mysore and Ooty, offering serene forest riding and wildlife sightings."
            ),
        ];
        for (slug, title, region, days, base, bike, img, desc) in seeds {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO trips (slug, title, region, default_days, base_price_per_day, bike_rent_per_day, image_url, description) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
                params![slug, title, region, days, base, bike, img, desc],
            );
        }
    }

    conn
}

fn with_security_headers(mut resp: Response) -> Response {
    let headers = resp.headers_mut();
    headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("SAMEORIGIN"));
    headers.insert(header::REFERRER_POLICY, HeaderValue::from_static("strict-origin-when-cross-origin"));
    headers.insert(header::HeaderName::from_static("x-powered-by"), HeaderValue::from_static("Rust-Axum"));
    resp
}

async fn health(State(state): State<AppState>) -> impl IntoResponse {
    let configured = !state.rzp_key_id.is_empty() && !state.rzp_key_secret.is_empty();
    let ts = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    with_security_headers(Json(json!({
        "ok": true,
        "service": "Otwo World Super Admin Backend",
        "engine": "Rust (Axum + Tokio + SQLite)",
        "razorpayConfigured": configured,
        "timestamp": ts
    })).into_response())
}

async fn config(State(state): State<AppState>) -> impl IntoResponse {
    let enabled = !state.rzp_key_id.is_empty() && !state.rzp_key_secret.is_empty();
    with_security_headers(Json(json!({
        "razorpayKeyId": if state.rzp_key_id.is_empty() { Value::Null } else { Value::String(state.rzp_key_id.clone()) },
        "razorpayEnabled": enabled,
        "engine": "rust-axum"
    })).into_response())
}

// ---------- TRIPS CRUD (Live from SQLite) ----------
async fn list_trips(State(state): State<AppState>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let mut trips = Vec::new();
    if let Ok(mut stmt) = conn.prepare(
        "SELECT id, slug, title, region, default_days, base_price_per_day, bike_rent_per_day, COALESCE(image_url,''), COALESCE(description,''), active FROM trips ORDER BY id ASC",
    ) {
        if let Ok(rows) = stmt.query_map([], |r| {
            Ok(TripRow {
                id: r.get(0)?,
                slug: r.get(1)?,
                title: r.get(2)?,
                region: r.get(3)?,
                default_days: r.get(4)?,
                base_price_per_day: r.get(5)?,
                bike_rent_per_day: r.get(6)?,
                image_url: r.get(7)?,
                description: r.get(8)?,
                active: r.get(9)?,
            })
        }) {
            for row in rows.flatten() {
                trips.push(row);
            }
        }
    }
    with_security_headers(Json(json!({ "ok": true, "trips": trips })).into_response())
}

async fn create_trip(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let title = pick_str(&body, &["title"], 140);
    let mut slug = pick_str(&body, &["slug"], 120).to_lowercase().replace(' ', "-");
    if slug.is_empty() {
        slug = title.to_lowercase().chars().map(|c| if c.is_alphanumeric() { c } else { '-' }).collect::<String>();
    }
    let region = pick_str(&body, &["region"], 80);
    let default_days = pick_i64(&body, "default_days", 5).clamp(1, 30);
    let base_price = pick_i64(&body, "base_price_per_day", 3500).max(500);
    let bike_rent = pick_i64(&body, "bike_rent_per_day", 1600).max(0);
    let image_url = pick_str(&body, &["image_url"], 400);
    let description = pick_str(&body, &["description"], 1000);

    if title.is_empty() {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Trip title is required." }))).into_response());
    }

    let conn = state.db.lock().unwrap();
    match conn.execute(
        "INSERT INTO trips (slug, title, region, default_days, base_price_per_day, bike_rent_per_day, image_url, description, active) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,1)",
        params![slug, title, if region.is_empty() { "India" } else { &region }, default_days, base_price, bike_rent, image_url, description],
    ) {
        Ok(_) => with_security_headers(Json(json!({ "ok": true, "id": conn.last_insert_rowid() })).into_response()),
        Err(e) => with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": e.to_string() }))).into_response()),
    }
}

async fn update_trip(State(state): State<AppState>, Path(id): Path<i64>, Json(body): Json<Value>) -> impl IntoResponse {
    let title = pick_str(&body, &["title"], 140);
    let region = pick_str(&body, &["region"], 80);
    let default_days = pick_i64(&body, "default_days", 5).clamp(1, 30);
    let base_price = pick_i64(&body, "base_price_per_day", 3500).max(500);
    let bike_rent = pick_i64(&body, "bike_rent_per_day", 1600).max(0);
    let description = pick_str(&body, &["description"], 1000);

    let conn = state.db.lock().unwrap();
    let _ = conn.execute(
        "UPDATE trips SET title=?1, region=?2, default_days=?3, base_price_per_day=?4, bike_rent_per_day=?5, description=?6 WHERE id=?7",
        params![title, region, default_days, base_price, bike_rent, description, id],
    );
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

async fn delete_trip(State(state): State<AppState>, Path(id): Path<i64>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("DELETE FROM trips WHERE id = ?1", params![id]);
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

// ---------- QUOTE CALCULATOR + SAVE ----------
fn fmt_inr(n: i64) -> String {
    let s = n.abs().to_string();
    let chars: Vec<char> = s.chars().collect();
    let len = chars.len();
    let formatted = if len <= 3 {
        s
    } else {
        let mut out = String::new();
        let prefix = len - 3;
        for (i, ch) in chars[..prefix].iter().enumerate() {
            if i > 0 && (prefix - i) % 2 == 0 { out.push(','); }
            out.push(*ch);
        }
        out.push(',');
        for ch in &chars[prefix..] { out.push(*ch); }
        out
    };
    if n < 0 { format!("-₹{formatted}") } else { format!("₹{formatted}") }
}

fn esc_html(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

async fn create_quote(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let trip_slug = pick_str(&body, &["trip_slug"], 120);
    let customer_name = pick_str(&body, &["customer_name"], 120);
    let phone = pick_str(&body, &["phone"], 40);
    let email = pick_str(&body, &["email"], 160);
    let departure_city = pick_str(&body, &["departure_city"], 80);
    let travel_date = pick_str(&body, &["travel_date"], 40);
    let pace = pick_str(&body, &["pace"], 60);
    let notes = pick_str(&body, &["notes"], 400);
    let days = pick_i64(&body, "days", 5).clamp(1, 30);
    let nights = (days - 1).max(1);
    let riders = pick_i64(&body, "riders", 1).clamp(1, 30);
    let bike_option = pick_str(&body, &["bike_option"], 40); // own | classic350 | himalayan | bmw310
    let stay_option = pick_str(&body, &["stay_option"], 40); // sharing | private

    if !email.contains('@') || !email.contains('.') {
        return with_security_headers((
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": "Please enter a valid Email Address to receive your quotation." })),
        ).into_response());
    }

    let (trip_title, base_per_day, default_bike_rent, quote_id) = {
        let conn = state.db.lock().unwrap();
        let (title, base_day, bike_day): (String, i64, i64) = conn
            .query_row(
                "SELECT title, base_price_per_day, bike_rent_per_day FROM trips WHERE slug = ?1 LIMIT 1",
                params![trip_slug],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .unwrap_or(("Custom Expedition".to_string(), 3500, 1600));

        let bike_daily_tmp = match bike_option.as_str() {
            "classic350" => bike_day.saturating_sub(200).max(1200),
            "himalayan" => bike_day,
            "bmw310" => bike_day + 1100,
            _ => 0,
        };
        let base_c = base_day * days * riders;
        let bike_c = bike_daily_tmp * days * riders;
        let stay_u = if stay_option == "private" { 1800 * nights * riders } else { 0 };
        let supp_c = 2500 * riders;
        let sub_c = base_c + bike_c + stay_u + supp_c;
        let gst_c = (sub_c * 5) / 100;
        let tot_c = sub_c + gst_c;
        let dep_c = (tot_c * 20) / 100;

        let _ = conn.execute(
            "INSERT INTO quotes (trip_slug, trip_title, customer_name, phone, days, riders, bike_option, stay_option, total_inr, deposit_inr)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
            params![trip_slug, title, customer_name, phone, days, riders, bike_option, stay_option, tot_c, dep_c],
        );
        let qid = conn.last_insert_rowid();
        if !notes.is_empty() {
            let note_msg = format!("[Quote: {}] {}", title, notes);
            let _ = conn.execute(
                "INSERT INTO contacts (name, email, phone, country, group_size, message, source_page, ip) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
                params![
                    if customer_name.is_empty() { "Quote Visitor" } else { &customer_name },
                    email,
                    phone,
                    departure_city,
                    riders.to_string(),
                    note_msg,
                    "Quote Note",
                    "local"
                ],
            );
        }
        (title, base_day, bike_day, qid)
    };

    let bike_daily = match bike_option.as_str() {
        "classic350" => default_bike_rent.saturating_sub(200).max(1200),
        "himalayan" => default_bike_rent,
        "bmw310" => default_bike_rent + 1100,
        _ => 0,
    };
    let bike_label = match bike_option.as_str() {
        "classic350" => "Royal Enfield Classic 350",
        "himalayan" => "Royal Enfield Himalayan 450",
        "bmw310" => "BMW G 310 GS",
        _ => "Own Motorcycle",
    };
    let stay_label = if stay_option == "private" { "Private Single Room" } else { "Twin Sharing Boutique Stay" };

    let base_cost = base_per_day * days * riders;
    let bike_cost = bike_daily * days * riders;
    let stay_upgrade = if stay_option == "private" { 1800 * nights * riders } else { 0 };
    let support_permits = 2500 * riders;
    let subtotal = base_cost + bike_cost + stay_upgrade + support_permits;
    let gst = (subtotal * 5) / 100;
    let total_inr = subtotal + gst;
    let deposit_inr = (total_inr * 20) / 100;
    let balance_inr = total_inr - deposit_inr;

    let quote_ref = format!("OTWO-Q-{:06}", 100000 + quote_id);
    let clean_name = if customer_name.is_empty() { "Traveller".to_string() } else { customer_name.clone() };
    let clean_city = if departure_city.is_empty() { "Chennai (MAA)".to_string() } else { departure_city.clone() };
    let clean_date = if travel_date.is_empty() { "Flexible / To Be Confirmed".to_string() } else { travel_date.clone() };
    let clean_pace = if pace.is_empty() { "Balanced Explorer".to_string() } else { pace.clone() };

    let email_subject = format!("Official Otwo World Quotation ({}) — {}", quote_ref, trip_title);
    let plain_text = format!(
        "Hello {},\n\nThank you for requesting a custom quotation with Otwo World!\n\nQuotation Ref: {}\nDestination: {}\nDuration: {} Nights / {} Days\nTravelers: {} Rider(s)\nDeparture: {}\nTravel Date: {}\nBike: {}\nStay: {}\n\n--- ITEMIZED QUOTATION ---\nBase Expedition Package: {}\nMotorcycle Rental: {}\nAccommodation Upgrade: {}\nSupport Van, Mechanic & Permits: {}\nSubtotal: {}\nGST (5%): {}\nGRAND TOTAL PAYABLE: {}\n\n20% Booking Advance: {}\n80% Balance (7 days before departure): {}\n\nFor instant confirmation or customization, reply to this email or WhatsApp us at +91 75981 30099.\n\nWarm regards,\nOtwo World Expeditions",
        clean_name, quote_ref, trip_title, nights, days, riders, clean_city, clean_date, bike_label, stay_label,
        fmt_inr(base_cost),
        if bike_cost > 0 { fmt_inr(bike_cost) } else { "Own Bike (₹0)".to_string() },
        if stay_upgrade > 0 { fmt_inr(stay_upgrade) } else { "Included".to_string() },
        fmt_inr(support_permits),
        fmt_inr(subtotal),
        fmt_inr(gst),
        fmt_inr(total_inr),
        fmt_inr(deposit_inr),
        fmt_inr(balance_inr),
    );

    let notes_html = if notes.is_empty() {
        String::new()
    } else {
        format!(r#"<p style="margin:10px 0 0;font-size:12px;color:#475569;"><strong>Notes:</strong> {}</p>"#, esc_html(&notes))
    };

    let html_body = format!(
        r#"<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#F4F7FA;font-family:Segoe UI,Arial,sans-serif;color:#132230;">
<div style="max-width:640px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DCE5EE;box-shadow:0 12px 32px rgba(19,34,48,0.08);">
  <div style="height:6px;background:linear-gradient(90deg,#132230 0%,#0F766E 60%,#14B8A6 100%);"></div>
  <div style="padding:26px 28px;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #E6EEF5;padding-bottom:14px;margin-bottom:18px;">
      <div>
        <div style="font-size:20px;font-weight:800;letter-spacing:0.04em;color:#132230;">OTWO WORLD</div>
        <div style="font-size:11px;color:#64748B;">Guided Motorbike Expeditions &amp; International Holidays</div>
      </div>
      <div style="text-align:right;">
        <div style="display:inline-block;background:#132230;color:#5EEAD4;font-size:10px;font-weight:800;letter-spacing:0.08em;padding:4px 10px;border-radius:999px;">OFFICIAL QUOTATION</div>
        <div style="font-size:13px;font-weight:800;color:#0F766E;margin-top:5px;">{quote_ref}</div>
      </div>
    </div>

    <p style="margin:0 0 14px;font-size:14px;color:#334155;">Hi <strong>{name}</strong>, here is your custom itemized travel quotation from <strong>Otwo World</strong>:</p>

    <div style="background:linear-gradient(135deg,#132230 0%,#0F4C5C 100%);color:#FFFFFF;border-radius:12px;padding:16px 18px;margin-bottom:16px;">
      <div style="font-size:18px;font-weight:800;margin-bottom:6px;">{title}</div>
      <div style="font-size:12px;color:rgba(255,255,255,0.88);">{nights} Nights / {days} Days &nbsp;&middot;&nbsp; {riders} Rider(s) &nbsp;&middot;&nbsp; From {city} &nbsp;&middot;&nbsp; {date}</div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <thead>
        <tr style="background:#F1F6FA;color:#475569;font-size:11px;text-transform:uppercase;">
          <th style="padding:9px 10px;text-align:left;border-bottom:1px solid #DCE5EE;">Description</th>
          <th style="padding:9px 10px;text-align:right;border-bottom:1px solid #DCE5EE;">Rate / Basis</th>
          <th style="padding:9px 10px;text-align:right;border-bottom:1px solid #DCE5EE;">Amount (INR)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:10px;border-bottom:1px solid #EDF2F7;"><strong>Base Expedition Package</strong><br/><span style="font-size:11px;color:#64748B;">{title} &middot; {pace}</span></td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;color:#475569;">{rate}/d &times; {days}d &times; {riders}r</td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;font-weight:700;">{base_amt}</td>
        </tr>
        <tr>
          <td style="padding:10px;border-bottom:1px solid #EDF2F7;"><strong>Motorcycle — {bike_lbl}</strong></td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;color:#475569;">{bike_basis}</td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;font-weight:700;">{bike_amt}</td>
        </tr>
        <tr>
          <td style="padding:10px;border-bottom:1px solid #EDF2F7;"><strong>Accommodation — {stay_lbl}</strong></td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;color:#475569;">{stay_basis}</td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;font-weight:700;">{stay_amt}</td>
        </tr>
        <tr>
          <td style="padding:10px;border-bottom:1px solid #EDF2F7;"><strong>Support Vehicle, Road Captain, Mechanic &amp; Permits</strong></td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;color:#475569;">₹2,500 &times; {riders}r</td>
          <td style="padding:10px;text-align:right;border-bottom:1px solid #EDF2F7;font-weight:700;">{supp_amt}</td>
        </tr>
        <tr style="background:#FAFBFD;">
          <td colspan="2" style="padding:9px 10px;border-bottom:1px solid #EDF2F7;font-weight:600;">Subtotal</td>
          <td style="padding:9px 10px;text-align:right;border-bottom:1px solid #EDF2F7;font-weight:700;">{sub_amt}</td>
        </tr>
        <tr style="background:#FAFBFD;">
          <td colspan="2" style="padding:9px 10px;border-bottom:1px solid #EDF2F7;font-weight:600;">GST (5%)</td>
          <td style="padding:9px 10px;text-align:right;border-bottom:1px solid #EDF2F7;font-weight:700;">{gst_amt}</td>
        </tr>
        <tr style="background:#132230;color:#FFFFFF;">
          <td colspan="2" style="padding:12px 10px;font-size:14px;font-weight:800;">GRAND TOTAL PAYABLE (INR)</td>
          <td style="padding:12px 10px;text-align:right;font-size:15px;font-weight:800;color:#5EEAD4;">{tot_amt}</td>
        </tr>
      </tbody>
    </table>

    <table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:0 -8px 16px;">
      <tr>
        <td style="width:50%;background:#F0FDFA;border:1px solid #99F6E4;border-radius:10px;padding:11px 13px;">
          <div style="font-size:11px;font-weight:800;color:#0F766E;text-transform:uppercase;">20% Booking Advance</div>
          <div style="font-size:17px;font-weight:800;color:#132230;margin-top:2px;">{dep_amt}</div>
          <div style="font-size:11px;color:#64748B;">To lock slots &amp; bikes</div>
        </td>
        <td style="width:50%;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:11px 13px;">
          <div style="font-size:11px;font-weight:800;color:#334155;text-transform:uppercase;">80% Balance Payable</div>
          <div style="font-size:17px;font-weight:800;color:#132230;margin-top:2px;">{bal_amt}</div>
          <div style="font-size:11px;color:#64748B;">7 days prior to departure</div>
        </td>
      </tr>
    </table>

    {notes_html}

    <div style="margin-top:18px;padding-top:14px;border-top:1px solid #E6EEF5;font-size:12px;color:#64748B;line-height:1.6;">
      Quotation valid for 7 days &middot; Questions or custom tweaks? Call/WhatsApp <strong>+91 75981 30099</strong> or reply directly to this email.
    </div>
  </div>
</div>
</body></html>"#,
        quote_ref = esc_html(&quote_ref),
        name = esc_html(&clean_name),
        title = esc_html(&trip_title),
        nights = nights,
        days = days,
        riders = riders,
        city = esc_html(&clean_city),
        date = esc_html(&clean_date),
        pace = esc_html(&clean_pace),
        rate = fmt_inr(base_per_day),
        base_amt = fmt_inr(base_cost),
        bike_lbl = esc_html(bike_label),
        bike_basis = if bike_cost > 0 { format!("{}/d &times; {}d &times; {}r", fmt_inr(bike_daily), days, riders) } else { "Own Bike".to_string() },
        bike_amt = if bike_cost > 0 { fmt_inr(bike_cost) } else { "₹0".to_string() },
        stay_lbl = esc_html(stay_label),
        stay_basis = if stay_upgrade > 0 { format!("₹1,800/n &times; {}n &times; {}r", nights, riders) } else { "Included".to_string() },
        stay_amt = if stay_upgrade > 0 { fmt_inr(stay_upgrade) } else { "Included".to_string() },
        supp_amt = fmt_inr(support_permits),
        sub_amt = fmt_inr(subtotal),
        gst_amt = fmt_inr(gst),
        tot_amt = fmt_inr(total_inr),
        dep_amt = fmt_inr(deposit_inr),
        bal_amt = fmt_inr(balance_inr),
        notes_html = notes_html,
    );

    // Send Official Quotation directly to customer's email via BillionMail HTTPS API
    let mut email_sent = false;
    let mut email_error: Option<String> = None;
    if !state.billionmail_api_key.is_empty() && !state.billionmail_url.is_empty() {
        let bm_endpoint = format!("{}/api/batch_mail/api/send", state.billionmail_url.trim_end_matches('/'));
        let bm_payload = json!({
            "recipient": email,
            "addresser": state.billionmail_from,
            "attribs": {
                "subject": email_subject,
                "content": plain_text,
                "body_html": html_body
            }
        });
        match state.http
            .post(&bm_endpoint)
            .header("X-API-Key", &state.billionmail_api_key)
            .header("Content-Type", "application/json")
            .json(&bm_payload)
            .send()
            .await
        {
            Ok(resp) => {
                let status = resp.status();
                let txt = resp.text().await.unwrap_or_default();
                if let Ok(parsed) = serde_json::from_str::<Value>(&txt) {
                    let ok_flag = parsed.get("success").and_then(|v| v.as_bool()).unwrap_or(false)
                        || parsed.get("code").and_then(|v| v.as_i64()).map(|c| c == 0 || c == 200).unwrap_or(false);
                    if ok_flag {
                        email_sent = true;
                    } else {
                        let msg = parsed.get("msg").and_then(|v| v.as_str()).unwrap_or(&txt);
                        email_error = Some(format!("BillionMail ({}): {}", status, msg));
                    }
                } else if status.is_success() {
                    email_sent = true;
                } else {
                    email_error = Some(format!("BillionMail HTTP {}: {}", status, txt));
                }
            }
            Err(e) => {
                email_error = Some(format!("BillionMail request failed: {}", e));
            }
        }
    } else {
        email_error = Some("BillionMail API key not configured on server.".to_string());
    }

    with_security_headers(Json(json!({
        "ok": true,
        "quoteId": quote_id,
        "quoteRef": quote_ref,
        "tripTitle": trip_title,
        "days": days,
        "nights": nights,
        "riders": riders,
        "departureCity": clean_city,
        "travelDate": clean_date,
        "bikeLabel": bike_label,
        "stayLabel": stay_label,
        "customerName": clean_name,
        "recipientEmail": email,
        "emailSent": email_sent,
        "emailError": email_error,
        "message": if email_sent {
            format!("Official quotation {} has been emailed to {}!", quote_ref, email)
        } else {
            format!("Quotation {} saved! Our team will email you at {} shortly.", quote_ref, email)
        }
    })).into_response())
}

// ---------- WHATSAPP OTP LOGIN FLOW ----------
async fn send_otp(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let phone = pick_str(&body, &["phone"], 30);
    if phone.len() < 10 {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Please enter a valid WhatsApp number." }))).into_response());
    }

    // Generate deterministic-free 6-digit OTP from nanos timestamp
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let otp = format!("{:06}", (nanos % 900_000) + 100_000);
    let expires_at = (SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs() + 300) as i64;

    let (sender, linked): (String, i64) = {
        let conn = state.db.lock().unwrap();
        let cfg = conn
            .query_row("SELECT sender_number, linked FROM whatsapp_config WHERE id = 1", [], |r| Ok((r.get(0)?, r.get(1)?)))
            .unwrap_or(("+919943200746".to_string(), 0));
        let status = if cfg.1 == 1 { "sent_whatsapp" } else { "demo_pending_qr" };
        let _ = conn.execute(
            "INSERT INTO otp_codes (phone, otp_code, sender_number, status, expires_at) VALUES (?1,?2,?3,?4,?5)",
            params![phone, otp, cfg.0, status, expires_at],
        );
        cfg
    };

    // Directly dispatch REAL WhatsApp OTP via local Baileys Bridge (127.0.0.1:3457)
    let mut bridge_sent = false;
    let wa_text = format!(
        "Otwo World Login OTP: *{}*\nValid for 5 minutes.\nDo not share this code with anyone.",
        otp
    );
    if let Ok(r) = state
        .http
        .post("http://127.0.0.1:3457/send")
        .json(&json!({ "phone": phone, "message": wa_text }))
        .send()
        .await
    {
        if r.status().is_success() {
            bridge_sent = true;
        }
    }

    if !bridge_sent {
        return with_security_headers((
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({
                "ok": false,
                "whatsappSent": false,
                "error": "WhatsApp OTP sender is not connected. Please link your WhatsApp number via QR in Super Admin → WhatsApp Hub."
            }))
        ).into_response());
    }

    with_security_headers(Json(json!({
        "ok": true,
        "phone": phone,
        "senderNumber": sender,
        "whatsappLinked": true,
        "whatsappSent": true,
        "message": format!("OTP sent to WhatsApp {phone} from {sender}!")
    })).into_response())
}

// ---------- WHATSAPP BRIDGE REVERSE PROXY (127.0.0.1:3457) ----------
async fn wa_proxy_get(State(state): State<AppState>, Path(ep): Path<String>) -> impl IntoResponse {
    if !matches!(ep.as_str(), "status" | "qr") {
        return with_security_headers((StatusCode::NOT_FOUND, Json(json!({ "ok": false, "error": "Unknown endpoint" }))).into_response());
    }
    let url = format!("http://127.0.0.1:3457/{ep}");
    match state.http.get(&url).send().await {
        Ok(r) => {
            let status = StatusCode::from_u16(r.status().as_u16()).unwrap_or(StatusCode::OK);
            let val: Value = r.json().await.unwrap_or_else(|_| json!({ "ok": false }));
            with_security_headers((status, Json(val)).into_response())
        }
        Err(_) => with_security_headers((StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "ok": false, "connected": false, "state": "offline" }))).into_response()),
    }
}

async fn wa_proxy_post(State(state): State<AppState>, Path(ep): Path<String>, body: Option<Json<Value>>) -> impl IntoResponse {
    if !matches!(ep.as_str(), "connect" | "logout" | "send") {
        return with_security_headers((StatusCode::NOT_FOUND, Json(json!({ "ok": false, "error": "Unknown endpoint" }))).into_response());
    }
    let url = format!("http://127.0.0.1:3457/{ep}");
    let payload = body.map(|b| b.0).unwrap_or_else(|| json!({}));
    match state.http.post(&url).json(&payload).send().await {
        Ok(r) => {
            let status = StatusCode::from_u16(r.status().as_u16()).unwrap_or(StatusCode::OK);
            let val: Value = r.json().await.unwrap_or_else(|_| json!({ "ok": true }));
            with_security_headers((status, Json(val)).into_response())
        }
        Err(_) => with_security_headers((StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "ok": false, "error": "WhatsApp bridge offline" }))).into_response()),
    }
}

async fn verify_otp(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let phone = pick_str(&body, &["phone"], 30);
    let otp = pick_str(&body, &["otp"], 10);
    let name = pick_str(&body, &["name"], 120);
    let email = pick_str(&body, &["email"], 160);
    let now_secs = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs() as i64;

    let conn = state.db.lock().unwrap();
    let matched: Result<i64, _> = conn.query_row(
        "SELECT id FROM otp_codes WHERE phone = ?1 AND otp_code = ?2 AND verified = 0 AND expires_at >= ?3 ORDER BY id DESC LIMIT 1",
        params![phone, otp, now_secs],
        |r| r.get(0),
    );

    match matched {
        Ok(otp_id) => {
            let _ = conn.execute("UPDATE otp_codes SET verified = 1, status = 'verified' WHERE id = ?1", params![otp_id]);
            let exists: i64 = conn
                .query_row("SELECT COUNT(*) FROM customers WHERE phone = ?1", params![phone], |r| r.get(0))
                .unwrap_or(0);
            if exists > 0 {
                let _ = conn.execute(
                    "UPDATE customers SET login_count = login_count + 1, last_login_at = datetime('now','localtime'), name = CASE WHEN ?1 != '' THEN ?1 ELSE name END, email = CASE WHEN ?2 != '' THEN ?2 ELSE email END WHERE phone = ?3",
                    params![name, email, phone],
                );
            } else {
                let _ = conn.execute(
                    "INSERT INTO customers (name, phone, email) VALUES (?1, ?2, ?3)",
                    params![if name.is_empty() { "Rider" } else { &name }, phone, email],
                );
            }
            let token = sha256_hex(&format!("{phone}|{otp_id}|otwo_session"));
            with_security_headers(Json(json!({
                "ok": true,
                "token": token,
                "customer": { "phone": phone, "name": if name.is_empty() { "Rider" } else { &name }, "email": email },
                "message": "WhatsApp OTP verified! You are now logged in."
            })).into_response())
        }
        Err(_) => with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Invalid or expired OTP code." }))).into_response()),
    }
}

// ---------- SUPER ADMIN LOGIN & WHATSAPP CONFIG ----------
async fn admin_login(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let username = pick_str(&body, &["username"], 80);
    let password = pick_str(&body, &["password"], 120);
    let hash = sha256_hex(&password);

    let conn = state.db.lock().unwrap();
    let ok: Result<String, _> = conn.query_row(
        "SELECT role FROM admin_users WHERE username = ?1 AND password_hash = ?2 LIMIT 1",
        params![username, hash],
        |r| r.get(0),
    );
    match ok {
        Ok(role) => with_security_headers(Json(json!({
            "ok": true,
            "role": role,
            "token": sha256_hex(&format!("admin:{username}:{hash}"))
        })).into_response()),
        Err(_) => with_security_headers((StatusCode::UNAUTHORIZED, Json(json!({ "ok": false, "error": "Invalid admin credentials." }))).into_response()),
    }
}

async fn save_whatsapp(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let sender = pick_str(&body, &["sender_number"], 40);
    let linked = if body.get("linked").and_then(|v| v.as_bool()).unwrap_or(false) { 1 } else { 0 };
    let business = pick_str(&body, &["business_name"], 120);

    let conn = state.db.lock().unwrap();
    let _ = conn.execute(
        "UPDATE whatsapp_config SET sender_number = ?1, linked = ?2, business_name = ?3, updated_at = datetime('now','localtime') WHERE id = 1",
        params![if sender.is_empty() { "+917598130099" } else { &sender }, linked, if business.is_empty() { "Otwo World" } else { &business }],
    );
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

// ---------- CONTACT & NEWSLETTER ----------
async fn post_contact(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    if !pick_str(&body, &["website", "_honeypot"], 100).is_empty() {
        return with_security_headers(Json(json!({ "ok": true, "message": "Thank you for reaching out!" })).into_response());
    }
    let name = pick_str(&body, &["name", "mf-text", "your-name"], 120);
    let email = pick_str(&body, &["email", "mf-email", "your-email"], 160);
    let phone = pick_str(&body, &["phone", "mf-telephone", "your-phone"], 40);
    let country = pick_str(&body, &["country", "mf-select"], 80);
    let group_size = pick_str(&body, &["group_size", "group-size", "mf-number"], 40);
    let message = pick_str(&body, &["message", "mf-textarea", "your-message"], 2000);
    let source_page = { let s = pick_str(&body, &["source_page"], 200); if s.is_empty() { "/".to_string() } else { s } };

    if name.is_empty() || email.is_empty() {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Name and email are required." }))).into_response());
    }

    let conn = state.db.lock().unwrap();
    let _ = conn.execute(
        "INSERT INTO contacts (name, email, phone, country, group_size, message, source_page, ip) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
        params![name, email, phone, country, group_size, message, source_page, "local"],
    );
    with_security_headers(Json(json!({ "ok": true, "id": conn.last_insert_rowid(), "message": "Thank you! Your enquiry has been saved." })).into_response())
}

async fn post_newsletter(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let email = pick_str(&body, &["email", "mf-email", "your-email"], 160).to_lowercase();
    let source_page = { let s = pick_str(&body, &["source_page"], 200); if s.is_empty() { "/".to_string() } else { s } };
    if email.is_empty() || !email.contains('@') {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Please enter a valid email." }))).into_response());
    }
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("INSERT OR IGNORE INTO newsletter_subscribers (email, source_page) VALUES (?1,?2)", params![email, source_page]);
    with_security_headers(Json(json!({ "ok": true, "message": "Subscribed successfully!" })).into_response())
}

async fn post_chat_log(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let session_id = pick_str(&body, &["session_id"], 80);
    let user_name = {
        let s = pick_str(&body, &["user_name", "name"], 120);
        if s.is_empty() { "Guest Visitor".to_string() } else { s }
    };
    let user_phone = pick_str(&body, &["user_phone", "phone"], 40);
    let user_email = pick_str(&body, &["user_email", "email"], 160);
    let user_message = pick_str(&body, &["user_message", "message"], 2000);
    let bot_reply = pick_str(&body, &["bot_reply", "reply"], 2000);
    let source_page = {
        let s = pick_str(&body, &["source_page"], 200);
        if s.is_empty() { "/".to_string() } else { s }
    };
    if user_message.is_empty() {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Message is empty." }))).into_response());
    }
    let conn = state.db.lock().unwrap();
    let _ = conn.execute(
        "INSERT INTO chatbot_messages (session_id, user_name, user_phone, user_email, user_message, bot_reply, source_page)
         VALUES (?1,?2,?3,?4,?5,?6,?7)",
        params![session_id, user_name, user_phone, user_email, user_message, bot_reply, source_page],
    );
    with_security_headers(Json(json!({ "ok": true, "id": conn.last_insert_rowid() })).into_response())
}

// ---------- BOOKINGS & RAZORPAY ----------
async fn create_booking(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    let trip_slug = { let s = pick_str(&body, &["trip_slug"], 100); if s.is_empty() { "custom-itinerary".to_string() } else { s } };
    let trip_title = { let s = pick_str(&body, &["trip_title"], 160); if s.is_empty() { "Custom Motorcycle Tour".to_string() } else { s } };
    let full_name = pick_str(&body, &["full_name"], 120);
    let email = pick_str(&body, &["email"], 160);
    let phone = pick_str(&body, &["phone"], 40);
    let group_size = pick_i64(&body, "group_size", 1).clamp(1, 50);
    let travel_date = pick_str(&body, &["travel_date"], 40);
    let notes = pick_str(&body, &["notes"], 1000);
    let amount_inr = pick_i64(&body, "amount_inr", 15000).max(0);
    let pay_online = body.get("pay_online").and_then(|v| v.as_bool()).unwrap_or(false);

    if full_name.is_empty() || email.is_empty() || phone.is_empty() {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Full name, email, and WhatsApp phone are required." }))).into_response());
    }

    let mut rzp_order_id: Option<String> = None;
    if pay_online && !state.rzp_key_id.is_empty() && !state.rzp_key_secret.is_empty() && amount_inr > 0 {
        let receipt = format!("otwo_{}", SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis());
        let payload = json!({
            "amount": amount_inr * 100,
            "currency": "INR",
            "receipt": receipt,
            "notes": { "tripTitle": trip_title, "fullName": full_name, "email": email }
        });
        if let Ok(r) = state.http.post("https://api.razorpay.com/v1/orders").basic_auth(&state.rzp_key_id, Some(&state.rzp_key_secret)).json(&payload).send().await {
            if r.status().is_success() {
                if let Ok(parsed) = r.json::<Value>().await {
                    rzp_order_id = parsed.get("id").and_then(|v| v.as_str()).map(|s| s.to_string());
                }
            }
        }
    }

    let payment_status = if rzp_order_id.is_some() { "awaiting_payment" } else { "confirmed_enquiry" };
    let conn = state.db.lock().unwrap();
    let _ = conn.execute(
        "INSERT INTO bookings (trip_slug, trip_title, full_name, email, phone, group_size, travel_date, notes, amount_inr, razorpay_order_id, payment_status)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
        params![trip_slug, trip_title, full_name, email, phone, group_size, travel_date, notes, amount_inr, rzp_order_id, payment_status],
    );
    let booking_id = conn.last_insert_rowid();
    if !notes.is_empty() {
        let note_msg = format!("[Booking: {}] {}", trip_title, notes);
        let _ = conn.execute(
            "INSERT INTO contacts (name, email, phone, country, group_size, message, source_page, ip) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![full_name, email, phone, "", group_size.to_string(), note_msg, "Booking Note", "local"],
        );
    }
    with_security_headers(Json(json!({
        "ok": true,
        "bookingId": booking_id,
        "amountInr": amount_inr,
        "razorpayOrderId": rzp_order_id,
        "razorpayKeyId": if rzp_order_id.is_some() { Value::String(state.rzp_key_id.clone()) } else { Value::Null },
        "message": if rzp_order_id.is_some() { "Order created. Complete Razorpay Checkout." } else { "Booking confirmed! Our Road Captain will contact you on WhatsApp." }
    })).into_response())
}

async fn verify_payment(State(state): State<AppState>, Json(body): Json<Value>) -> impl IntoResponse {
    if state.rzp_key_secret.is_empty() {
        return with_security_headers((StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "ok": false, "error": "Secret missing." }))).into_response());
    }
    let booking_id = pick_i64(&body, "bookingId", 0);
    let order_id = pick_str(&body, &["razorpay_order_id"], 120);
    let payment_id = pick_str(&body, &["razorpay_payment_id"], 120);
    let signature = pick_str(&body, &["razorpay_signature"], 200);

    let mut mac = HmacSha256::new_from_slice(state.rzp_key_secret.as_bytes()).unwrap();
    mac.update(format!("{order_id}|{payment_id}").as_bytes());
    if hex::encode(mac.finalize().into_bytes()) != signature {
        return with_security_headers((StatusCode::BAD_REQUEST, Json(json!({ "ok": false, "error": "Invalid signature." }))).into_response());
    }
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("UPDATE bookings SET razorpay_payment_id = ?1, payment_status = 'paid' WHERE id = ?2 AND razorpay_order_id = ?3", params![payment_id, booking_id, order_id]);
    with_security_headers(Json(json!({ "ok": true, "message": "Payment verified successfully!" })).into_response())
}

// ---------- SUPER ADMIN OVERVIEW ----------
async fn admin_overview(State(state): State<AppState>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();

    let mut trips = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, slug, title, region, default_days, base_price_per_day, bike_rent_per_day, COALESCE(image_url,''), COALESCE(description,''), active FROM trips ORDER BY id ASC") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(TripRow { id: r.get(0)?, slug: r.get(1)?, title: r.get(2)?, region: r.get(3)?, default_days: r.get(4)?, base_price_per_day: r.get(5)?, bike_rent_per_day: r.get(6)?, image_url: r.get(7)?, description: r.get(8)?, active: r.get(9)? })) {
            for row in rows.flatten() { trips.push(row); }
        }
    }

    let mut contacts = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, name, email, COALESCE(phone,''), COALESCE(country,''), COALESCE(group_size,''), COALESCE(message,''), COALESCE(source_page,''), COALESCE(created_at,'') FROM contacts ORDER BY id DESC LIMIT 200") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(ContactRow { id: r.get(0)?, name: r.get(1)?, email: r.get(2)?, phone: r.get(3)?, country: r.get(4)?, group_size: r.get(5)?, message: r.get(6)?, source_page: r.get(7)?, created_at: r.get(8)? })) {
            for row in rows.flatten() { contacts.push(row); }
        }
    }

    let mut subscribers = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, email, COALESCE(source_page,''), COALESCE(created_at,'') FROM newsletter_subscribers ORDER BY id DESC LIMIT 200") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(SubscriberRow { id: r.get(0)?, email: r.get(1)?, source_page: r.get(2)?, created_at: r.get(3)? })) {
            for row in rows.flatten() { subscribers.push(row); }
        }
    }

    let mut chat_logs = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, COALESCE(session_id,''), COALESCE(user_name,'Guest Visitor'), COALESCE(user_phone,''), COALESCE(user_email,''), user_message, COALESCE(bot_reply,''), COALESCE(source_page,'/'), COALESCE(created_at,'') FROM chatbot_messages ORDER BY id DESC LIMIT 300") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(ChatLogRow { id: r.get(0)?, session_id: r.get(1)?, user_name: r.get(2)?, user_phone: r.get(3)?, user_email: r.get(4)?, user_message: r.get(5)?, bot_reply: r.get(6)?, source_page: r.get(7)?, created_at: r.get(8)? })) {
            for row in rows.flatten() { chat_logs.push(row); }
        }
    }

    let mut bookings = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, trip_slug, trip_title, full_name, email, phone, group_size, COALESCE(travel_date,''), COALESCE(notes,''), amount_inr, razorpay_order_id, razorpay_payment_id, payment_status, COALESCE(created_at,'') FROM bookings ORDER BY id DESC LIMIT 200") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(BookingRow { id: r.get(0)?, trip_slug: r.get(1)?, trip_title: r.get(2)?, full_name: r.get(3)?, email: r.get(4)?, phone: r.get(5)?, group_size: r.get(6)?, travel_date: r.get(7)?, notes: r.get(8)?, amount_inr: r.get(9)?, razorpay_order_id: r.get(10)?, razorpay_payment_id: r.get(11)?, payment_status: r.get(12)?, created_at: r.get(13)? })) {
            for row in rows.flatten() { bookings.push(row); }
        }
    }

    let mut quotes = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, trip_slug, trip_title, COALESCE(customer_name,''), COALESCE(phone,''), days, riders, bike_option, stay_option, total_inr, deposit_inr, COALESCE(created_at,'') FROM quotes ORDER BY id DESC LIMIT 200") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(QuoteRow { id: r.get(0)?, trip_slug: r.get(1)?, trip_title: r.get(2)?, customer_name: r.get(3)?, phone: r.get(4)?, days: r.get(5)?, riders: r.get(6)?, bike_option: r.get(7)?, stay_option: r.get(8)?, total_inr: r.get(9)?, deposit_inr: r.get(10)?, created_at: r.get(11)? })) {
            for row in rows.flatten() { quotes.push(row); }
        }
    }

    let mut customers = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, name, phone, COALESCE(email,''), login_count, COALESCE(last_login_at,''), COALESCE(created_at,'') FROM customers ORDER BY id DESC LIMIT 200") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(CustomerRow { id: r.get(0)?, name: r.get(1)?, phone: r.get(2)?, email: r.get(3)?, login_count: r.get(4)?, last_login_at: r.get(5)?, created_at: r.get(6)? })) {
            for row in rows.flatten() { customers.push(row); }
        }
    }

    let mut otp_logs = Vec::new();
    if let Ok(mut stmt) = conn.prepare("SELECT id, phone, otp_code, COALESCE(sender_number,''), status, COALESCE(created_at,'') FROM otp_codes ORDER BY id DESC LIMIT 100") {
        if let Ok(rows) = stmt.query_map([], |r| Ok(OtpLogRow { id: r.get(0)?, phone: r.get(1)?, otp_code: r.get(2)?, sender_number: r.get(3)?, status: r.get(4)?, created_at: r.get(5)? })) {
            for row in rows.flatten() { otp_logs.push(row); }
        }
    }

    let (wa_sender, wa_linked, wa_business): (String, i64, String) = conn
        .query_row("SELECT sender_number, linked, business_name FROM whatsapp_config WHERE id = 1", [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
        .unwrap_or(("+917598130099".to_string(), 0, "Otwo World".to_string()));

    with_security_headers(Json(json!({
        "ok": true,
        "engine": "Rust (Axum + SQLite)",
        "whatsapp": { "sender_number": wa_sender, "linked": wa_linked == 1, "business_name": wa_business },
        "counts": {
            "trips": trips.len(),
            "bookings": bookings.len(),
            "quotes": quotes.len(),
            "customers": customers.len(),
            "contacts": contacts.len(),
            "subscribers": subscribers.len(),
            "chat_logs": chat_logs.len(),
            "otp_logs": otp_logs.len()
        },
        "trips": trips,
        "bookings": bookings,
        "quotes": quotes,
        "customers": customers,
        "otp_logs": otp_logs,
        "contacts": contacts,
        "subscribers": subscribers,
        "chat_logs": chat_logs
    })).into_response())
}

async fn delete_contact(State(state): State<AppState>, Path(id): Path<i64>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("DELETE FROM contacts WHERE id = ?1", params![id]);
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

async fn delete_chat_log(State(state): State<AppState>, Path(id): Path<i64>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("DELETE FROM chatbot_messages WHERE id = ?1", params![id]);
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

async fn delete_subscriber(State(state): State<AppState>, Path(id): Path<i64>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("DELETE FROM newsletter_subscribers WHERE id = ?1", params![id]);
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

async fn delete_booking(State(state): State<AppState>, Path(id): Path<i64>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("DELETE FROM bookings WHERE id = ?1", params![id]);
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

async fn delete_quote(State(state): State<AppState>, Path(id): Path<i64>) -> impl IntoResponse {
    let conn = state.db.lock().unwrap();
    let _ = conn.execute("DELETE FROM quotes WHERE id = ?1", params![id]);
    with_security_headers(Json(json!({ "ok": true })).into_response())
}

async fn admin_page(State(state): State<AppState>) -> impl IntoResponse {
    match fs::read_to_string(state.static_dir.join("admin.html")) {
        Ok(content) => with_security_headers(Html(content).into_response()),
        Err(_) => (StatusCode::NOT_FOUND, "Admin page not found").into_response(),
    }
}

async fn booking_page(State(state): State<AppState>) -> impl IntoResponse {
    match fs::read_to_string(state.static_dir.join("booking.html")) {
        Ok(content) => with_security_headers(Html(content).into_response()),
        Err(_) => (StatusCode::NOT_FOUND, "Booking page not found").into_response(),
    }
}

fn route_to_file(path: &str) -> Option<&'static str> {
    let clean = path.trim_end_matches('/');
    match if clean.is_empty() { "/" } else { clean } {
        "/" | "/home" => Some("home.html"),
        "/know-our-story" => Some("know-our-story.html"),
        "/destinations" | "/destination" => Some("destinations.html"),
        "/customised-itineraries" => Some("customised-itineraries.html"),
        "/all-about-motorbiking" | "/blogs" => Some("all-about-motorbiking.html"),
        "/contact-us" => Some("contact-us.html"),
        "/sakleshpur-karnataka" => Some("sakleshpur-karnataka.html"),
        "/bhubhu-nepal" => Some("bhubhu-nepal.html"),
        "/darjeeling-west-bengal" => Some("darjeeling-west-bengal.html"),
        "/kaho-arunachal-pradesh" => Some("kaho-arunachal-pradesh.html"),
        "/majuli-assam" => Some("majuli-assam.html"),
        "/mustang-nepal" => Some("mustang-nepal.html"),
        "/kaziranga-assam" => Some("kaziranga-assam.html"),
        "/cherrapunji-meghalaya" => Some("cherrapunji-meghalaya.html"),
        "/masinagudi-tamil-nadu" => Some("masinagudi-tamil-nadu.html"),
        "/5-must-know-details-when-planning-a-motorbiking-expedition" => Some("blog-post-1.html"),
        "/guided-trips" => Some("guided-trips.html"),
        "/curated-travel" => Some("curated-travel.html"),
        "/terms-and-conditions" => Some("terms-and-conditions.html"),
        _ => None,
    }
}

async fn page_fallback(State(state): State<AppState>, uri: Uri) -> impl IntoResponse {
    if let Some(fname) = route_to_file(uri.path()) {
        if let Ok(html) = fs::read_to_string(state.pages_dir.join(fname)) {
            return with_security_headers(Html(html).into_response());
        }
    }
    if let Ok(html) = fs::read_to_string(state.pages_dir.join("home.html")) {
        return with_security_headers((StatusCode::NOT_FOUND, Html(html)).into_response());
    }
    (StatusCode::NOT_FOUND, "Page not found").into_response()
}

#[tokio::main]
async fn main() {
    let base_dir = std::env::current_dir().expect("Cannot read current directory");
    let data_dir = base_dir.join("data");
    let _ = fs::create_dir_all(&data_dir);
    let conn = init_db(&data_dir.join("otwo.db"));

    let local_env = load_env_file(base_dir.join(".env").to_str().unwrap_or(".env"));
    let portal_env = load_env_file(r"c:\Users\CT\Desktop\automation\ai_automation_portal\.env");
    let get_env = |key: &str| -> String {
        std::env::var(key)
            .ok()
            .or_else(|| local_env.get(key).cloned())
            .or_else(|| portal_env.get(key).cloned())
            .unwrap_or_default()
    };
    let rzp_key_id = get_env("RAZORPAY_KEY_ID");
    let rzp_key_secret = get_env("RAZORPAY_KEY_SECRET");
    let billionmail_url = {
        let u = get_env("BILLIONMAIL_URL");
        if u.is_empty() { "https://billionmail.vimsenterprise.com".to_string() } else { u }
    };
    let billionmail_api_key = get_env("BILLIONMAIL_API_KEY");
    let billionmail_from = {
        let f = get_env("BILLIONMAIL_FROM");
        if f.is_empty() {
            let u = get_env("BILLIONMAIL_USER");
            if u.is_empty() { "vimal@vimsenterprise.com".to_string() } else { u }
        } else { f }
    };

    let state = AppState {
        db: Arc::new(Mutex::new(conn)),
        rzp_key_id: rzp_key_id.clone(),
        rzp_key_secret,
        billionmail_url,
        billionmail_api_key: billionmail_api_key.clone(),
        billionmail_from,
        http: reqwest::Client::builder()
            .danger_accept_invalid_certs(true)
            .timeout(std::time::Duration::from_secs(15))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new()),
        pages_dir: base_dir.join("public").join("pages"),
        static_dir: base_dir.join("public").join("static"),
    };

    let port: u16 = std::env::var("PORT").ok().and_then(|s| s.parse().ok()).unwrap_or(3456);
    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/config", get(config))
        .route("/api/trips", get(list_trips).post(create_trip))
        .route("/api/trips/:id", put(update_trip).delete(delete_trip))
        .route("/api/quotes", post(create_quote))
        .route("/api/auth/send-otp", post(send_otp))
        .route("/api/auth/verify-otp", post(verify_otp))
        .route("/api/wa/:ep", get(wa_proxy_get).post(wa_proxy_post))
        .route("/api/contact", post(post_contact))
        .route("/api/newsletter", post(post_newsletter))
        .route("/api/chat/log", post(post_chat_log))
        .route("/api/bookings/create", post(create_booking))
        .route("/api/bookings/verify-payment", post(verify_payment))
        .route("/api/admin/login", post(admin_login))
        .route("/api/admin/whatsapp", post(save_whatsapp))
        .route("/api/admin/overview", get(admin_overview))
        .route("/api/admin/contacts/:id", delete(delete_contact))
        .route("/api/admin/chat/:id", delete(delete_chat_log))
        .route("/api/admin/subscribers/:id", delete(delete_subscriber))
        .route("/api/admin/bookings/:id", delete(delete_booking))
        .route("/api/admin/quotes/:id", delete(delete_quote))
        .route("/admin", get(admin_page))
        .route("/booking", get(booking_page))
        .nest_service("/assets", ServeDir::new(base_dir.join("public").join("assets")))
        .nest_service("/mirror", ServeDir::new(base_dir.join("public").join("mirror")))
        .nest_service("/static", ServeDir::new(base_dir.join("public").join("static")))
        .fallback(page_fallback)
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    println!("\n======================================================");
    println!(" Otwo World — RUST (Axum + SQLite + Super Admin + OTP)");
    println!(" Local Website : http://localhost:{port}");
    println!(" Booking Page  : http://localhost:{port}/booking");
    println!(" Super Admin   : http://localhost:{port}/admin");
    println!(" Razorpay      : {}", if !rzp_key_id.is_empty() { "Configured (server-side)" } else { "Not configured" });
    println!("======================================================\n");

    let listener = tokio::net::TcpListener::bind(addr).await.expect("Failed to bind port");
    axum::serve(listener, app).await.expect("Server error");
}
