import re
import html as htmllib
from pathlib import Path

PAGES_DIR = Path(r"c:\Users\CT\gemini\otwoworld-clone\public\pages")
RAW_DIR = Path(r"C:\Users\CT\.gemini\antigravity\brain\825dba24-bf5e-40d9-9efe-ae9524221af9\scratch\pages_raw")
ASSET_DIR = Path(r"c:\Users\CT\gemini\otwoworld-clone\public\assets")
ASSETS = {p.name for p in ASSET_DIR.iterdir() if p.is_file()}

HEAD_TMPL = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title} — Otwo World</title>
  <link rel="icon" href="/assets/2024_01_OTWO-Logo-01-150x150.png" sizes="32x32" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/static/otwo-modern.css?v=2" />
</head>
<body>
  <header class="om-header">
    <a class="om-logo" href="/"><img src="/assets/2024_01_OTWO-Logo-01-1-300x81.png" alt="Otwo World" /></a>
    <div class="om-right">
      <nav class="om-nav" aria-label="Primary">
        <a href="/">HOME</a>
        <a href="/know-our-story">OUR STORY</a>
        <a href="/destinations">DESTINATION TRAVEL</a>
        <a href="/customised-itineraries">CUSTOMISED ITINERARIES</a>
        <a href="/all-about-motorbiking">MOTORBIKING BLOG</a>
        <a href="/contact-us">CONTACT US</a>
      </nav>
      <button type="button" class="om-login-btn" id="omLoginBtn" title="Login" aria-label="Login">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
      </button>
      <button type="button" class="om-burger" id="omBurger" aria-label="Menu">&#9776;</button>
    </div>
  </header>
  <div class="om-drawer" id="omDrawer">
    <button type="button" class="om-drawer-close" id="omDrawerClose">&times;</button>
    <a href="/">HOME</a>
    <a href="/know-our-story">OUR STORY</a>
    <a href="/destinations">DESTINATION TRAVEL</a>
    <a href="/customised-itineraries">CUSTOMISED ITINERARIES</a>
    <a href="/all-about-motorbiking">MOTORBIKING BLOG</a>
    <a href="/contact-us">CONTACT US</a>
    <a href="/booking">BOOK NOW</a>
  </div>
"""

FOOTER_TMPL = """
  <section class="om-newsletter">
    <img class="bg" src="/assets/2024_04_gs4skqpuhhk41-scaled.jpg" alt="" />
    <div class="om-newsletter-inner">
      <h2>Newsletter</h2>
      <p>Sign up our newsletter to get update information, promotion and insight.</p>
      <form class="om-news-form">
        <input type="email" name="email" required placeholder="Enter your email address" />
        <button type="submit">Subscribe</button>
      </form>
    </div>
  </section>

  <footer class="om-footer">
    <div class="om-footer-grid">
      <div>
        <img class="om-footer-logo" src="/assets/2024_01_OTWO-Logo-01-1-300x81.png" alt="Otwo World" />
        <p>Motorbike Tours and Expeditions customized to your requirements and choices.</p>
      </div>
      <div>
        <h4>Company</h4>
        <ul>
          <li><a href="/know-our-story">About Us</a></li>
          <li><a href="/know-our-story">Our Team</a></li>
          <li><a href="/all-about-motorbiking">Blog</a></li>
        </ul>
      </div>
      <div>
        <h4>Support</h4>
        <ul>
          <li><a href="/terms-and-conditions">Terms &amp; Conditions</a></li>
          <li><a href="/terms-and-conditions#privacy">Privacy &amp; Policy</a></li>
          <li><a href="/customised-itineraries">FAQ</a></li>
          <li><a href="/contact-us">Contact Us</a></li>
        </ul>
      </div>
      <div>
        <h4>Our Office</h4>
        <ul>
          <li>Tamil Nadu</li>
          <li><a href="mailto:info@otwoworld.com">info@otwoworld.com</a></li>
          <li><a href="tel:+917598130099">7598130099</a></li>
          <li><a href="tel:+917598130022">7598130022</a></li>
        </ul>
      </div>
    </div>
    <div class="om-footer-bottom">
      <span>Otwo World &middot; Motorbike Tours &amp; Expeditions</span>
      <span><a href="/terms-and-conditions#privacy">Privacy &amp; Policy</a> &middot; <a href="/admin">Admin</a></span>
    </div>
  </footer>

  <div class="om-modal-bg" id="omModalBg">
    <div class="om-modal">
      <button type="button" class="om-modal-close" id="omModalClose">&times;</button>
      <div id="omOut">
        <h3>Login to Continue</h3>
        <p>Enter your WhatsApp number to receive a one-time password (OTP).</p>
        <label>Name (optional)</label>
        <input id="omName" type="text" placeholder="Your name" />
        <label>WhatsApp Number</label>
        <input id="omPhone" type="tel" placeholder="+91 9876543210" />
        <button type="button" class="om-btn om-btn-dark" style="width:100%;margin-top:14px;" id="omSendOtp">Send OTP</button>
        <div id="omStep2" style="display:none;margin-top:10px;">
          <label>Enter 6-digit OTP</label>
          <input id="omOtp" type="text" maxlength="6" placeholder="123456" />
          <button type="button" class="om-btn om-btn-yellow" style="width:100%;margin-top:12px;" id="omVerifyOtp">Verify &amp; Login</button>
        </div>
        <div class="om-m-msg" id="omMsg"></div>
        <div style="text-align:center;margin-top:12px;font-size:12px;">
          <a href="/admin" style="color:#141414;font-weight:700;">Super Admin Login &rarr;</a>
        </div>
      </div>
      <div id="omIn" style="display:none;">
        <h3 id="omHi">Welcome!</h3>
        <p id="omSub"></p>
        <a href="/booking" class="om-btn om-btn-yellow" style="width:100%;margin-bottom:8px;">Book a Trip</a>
        <a href="/admin" class="om-btn om-btn-dark" style="width:100%;margin-bottom:8px;">Super Admin Panel</a>
        <button type="button" class="om-btn" id="omLogout" style="width:100%;background:#eee;color:#b91c1c;">Logout</button>
      </div>
    </div>
  </div>
  <script src="/static/otwo-modern.js?v=2" defer></script>
</body>
</html>
"""

def local_imgs_from_raw(slug, limit=8):
    p = RAW_DIR / f"{slug}.html"
    if not p.exists():
        return []
    t = p.read_text(encoding="utf-8", errors="ignore")
    out = []
    for im in re.findall(r'wp-content/uploads/([^\s"\')<>]+?\.(?:jpg|jpeg|png|webp))', t, re.I):
        fn = im.replace("/", "_")
        if any(skip in fn for skip in ("OTWO-Logo", "-150x150", "-225x300", "-300x", "-150x")):
            continue
        if fn in ASSETS and f"/assets/{fn}" not in out:
            out.append(f"/assets/{fn}")
        if len(out) >= limit:
            break
    return out

def write_page(slug, title, body):
    (PAGES_DIR / f"{slug}.html").write_text(HEAD_TMPL.format(title=htmllib.escape(title)) + body + FOOTER_TMPL, encoding="utf-8")
    print(f"BUILT: {slug}.html")

# Bump home.html to v2 CSS/JS
home_p = PAGES_DIR / "home.html"
ht = home_p.read_text(encoding="utf-8", errors="ignore")
ht = ht.replace("/static/otwo-modern.css?v=1", "/static/otwo-modern.css?v=2").replace("/static/otwo-modern.js?v=1", "/static/otwo-modern.js?v=2")
home_p.write_text(ht, encoding="utf-8")
print("UPDATED: home.html -> v2")

# -------------------------------------------------------------------
# PAGE 2: KNOW OUR STORY (Stats + Founders Spotlight + Vision/Mission)
# -------------------------------------------------------------------
story_imgs = local_imgs_from_raw("know-our-story", 6)
hero_story = story_imgs[0] if story_imgs else "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.11.45-AM.jpeg"
founder_1 = "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.11.45-AM.jpeg" if "2024_04_WhatsApp-Image-2024-04-17-at-12.11.45-AM.jpeg" in ASSETS else hero_story
founder_2 = "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.11.45-AM-2.jpeg" if "2024_04_WhatsApp-Image-2024-04-17-at-12.11.45-AM-2.jpeg" in ASSETS else hero_story
write_page("know-our-story", "Know Our Story", f"""
  <section class="om-page-hero" style="background-image:url('/assets/2024_04_gs4skqpuhhk41-scaled.jpg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">Our Story</span>
      <h1>Meditation to us is riding a bike. For adventure, for inner peace.</h1>
    </div>
  </section>

  <section class="om-sec white">
    <div class="om-wrap">
      <div class="om-split-2">
        <div>
          <span class="om-eyebrow on-light">Who We Are</span>
          <h2 class="om-h2">Travel the world one place at a time</h2>
          <p class="om-sub">When you travel, you explore yourself. With a motorbike you explore the terrain and how you interact with it. You are not protected by two tons of steel, rubber, foam padding and safety glass. If you are prepared to accept the responsibility of your own actions, then motorcycling exhilarates and thrills you. Exploring ourselves and our interactions with world on a motorbike is an art as well as a craft and no amount of explanation can take the place of experience.</p>
          <a href="/booking" class="om-btn om-btn-yellow">Start Your Journey &rarr;</a>
        </div>
        <div class="om-split-img">
          <img src="/assets/otwo-ladakh-group.jpg" alt="Otwo World Riders" />
        </div>
      </div>

      <div class="om-stats">
        <div class="om-stat"><strong>2001</strong><span>Established</span></div>
        <div class="om-stat"><strong>10L+ km</strong><span>Guruji Riding Exp.</span></div>
        <div class="om-stat"><strong>7L+ km</strong><span>Victor Riding Exp.</span></div>
        <div class="om-stat"><strong>9+</strong><span>Signature Routes</span></div>
      </div>
    </div>
  </section>

  <section class="om-sec">
    <div class="om-wrap">
      <span class="om-eyebrow on-light">Leadership</span>
      <h2 class="om-h2" style="margin-bottom:24px;">Meet the Founders</h2>
      <div class="om-founders-grid">
        <article class="om-founder">
          <img src="{founder_1}" alt="AR. Gurunathan (Guruji)" />
          <div class="om-founder-body">
            <span class="om-founder-tag">Co-Founder &middot; HAM VU3CXZ</span>
            <h3>AR. Gurunathan (“Guruji”)</h3>
            <p>Multifaceted and an inveterate traveler, AR. Gurunathan fondly known as Guruji is an entrepreneur, automobile Enthusiast, adventurer, vintage lover, motorcycle collector and restorer, active HAM (VU3CXZ), nemophilist, influencer and member of various motorcycle clubs and automobile communities. Having riding experience of over 10 lakh+ kms, covering most parts of India and abroad, his interest in adventure riding has taken him to offbeat places, plan detailed expeditions, customize and organize biking tours for large groups of people.</p>
          </div>
        </article>
        <article class="om-founder">
          <img src="{founder_2}" alt="Victor" />
          <div class="om-founder-body">
            <span class="om-founder-tag">Co-Founder &middot; Hospitality</span>
            <h3>Victor</h3>
            <p>Victor has a decade’s experience in hospitality. He is an avid watch collector, adventure traveler, motorcycle collector, who is always seeking new destinations in and around the country to explore culture and cuisine. He has more than 7 lakh+ kms riding experience under his belt and believes that traveling isn’t just for the places to be explored, but to experience unbridled joy, listen to the sounds, feel the breeze and feel happiness that no tangible things give.</p>
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="om-sec white">
    <div class="om-wrap">
      <div class="om-vm-grid">
        <div class="om-vm-card dark">
          <span class="om-eyebrow">Our Vision</span>
          <h3>Travel is the food for the soul</h3>
          <p>Guide everyone experience the joy of biking and the thrill of the ride with friends and family.</p>
        </div>
        <div class="om-vm-card light">
          <span class="om-eyebrow on-light">Our Mission</span>
          <h3>Your expedition, crafted with riders</h3>
          <p>To help everyone across India plan their own expedition and tour itineraries.</p>
        </div>
      </div>
    </div>
  </section>
""")

# -------------------------------------------------------------------
# PAGE 3: DESTINATIONS (Filter Pills + 8 Wide Split Cards + 3-Step + Testimonials)
# -------------------------------------------------------------------
DESTS = [
    ("NORTH EAST", "india", "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg", "Discover North East India previously known as the Seven Sisters, but with the addition of Sikkim, Eight today. Assam, Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland and Tripura each feature snowclad mountains, rocky terrain, waterfalls and scenic landscapes.", "cherrapunji-meghalaya"),
    ("RAJASTHAN", "india", "/assets/2024_12_IMG20231102114358-scaled.jpg", "Ride through Rajasthan, the largest state in India, known for its rich history, vibrant culture, stunning architecture, and natural beauty — the Land of Kings.", "sakleshpur-karnataka"),
    ("WESTERN GHATS", "india", "/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg", "With some of the greenest, hilliest terrain, riding in a biodiversity hotspot like the Western Ghats is the trip of a lifetime.", "sakleshpur-karnataka"),
    ("HIMALAYAS", "india", "/assets/2024_04_gs4skqpuhhk41-scaled.jpg", "The Himalayas are a once-in-a-lifetime visit, a snowclad mountain range with nature, wilderness, yak pastures, harsh terrain and more, bursting with life and adventure.", "mustang-nepal"),
    ("SRILANKA", "international", "/assets/2024_04_1636477717_evjc847vgaelyp2.jpg", "Endless beaches, timeless ruins, unique cultural ethos, majestic elephants, rolling surf and sea, fun trains and rides through colourful places make Sri Lanka irresistible.", "booking"),
    ("THAILAND", "international", "/assets/2024_12_IMG_5107-1536x1024.jpg", "Virgin forestland, picturesque mountains, lively nightlife, raucous markets and cities with their own unique histories and cultures make Thailand a must-visit riding destination.", "booking"),
    ("BHUTAN", "international", "/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg", "Bhutan is a hidden gem in the Himalayas, where ancient traditions, stunning landscapes, and a peaceful way of life await you among majestic dzongs and monasteries.", "booking"),
    ("KASHMIR", "india", "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-3.jpeg", "A scenic valley with snowclad mountains and serene lakes, Kashmir is the paradise of the North. Bike your way to this extraordinary jewel for the ride of a lifetime.", "booking"),
]
dest_cards_html = "".join(f"""
  <article class="om-dest-card" data-region-cat="{cat}">
    <img src="{img}" alt="{name}" loading="lazy" />
    <div class="om-dest-body">
      <span class="tag">{'India Expedition' if cat == 'india' else 'International Expedition'}</span>
      <h3>{name}</h3>
      <p>{desc}</p>
      <a href="/booking?trip={link if link != 'booking' else 'sakleshpur-karnataka'}" class="om-btn om-btn-yellow om-btn-sm" style="align-self:flex-start;">Explore / Plan Trip &rarr;</a>
    </div>
  </article>
""" for name, cat, img, desc, link in DESTS)

write_page("destinations", "Destinations", f"""
  <section class="om-page-hero" style="background-image:url('/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">Destination Travel</span>
      <h1>DESTINATIONS</h1>
      <p>Carefully curated and previously explored unique destinations for you to plan your expeditions or let us design one for you.</p>
    </div>
  </section>

  <section class="om-sec">
    <div class="om-wrap">
      <div class="om-filters" id="omFilters">
        <button type="button" class="om-filter-btn active" data-filter="all">All Regions (8)</button>
        <button type="button" class="om-filter-btn" data-filter="india">India (5)</button>
        <button type="button" class="om-filter-btn" data-filter="international">International (3)</button>
      </div>
      <div class="om-dest-grid">{dest_cards_html}</div>
    </div>
  </section>

  <section class="om-sec white">
    <div class="om-wrap">
      <span class="om-eyebrow on-light">Curated Travels</span>
      <h2 class="om-h2" style="margin-bottom:22px;">Customize Your Own Destination Tour</h2>
      <div class="om-steps-3">
        <div class="om-step-card"><div class="om-step-num">01</div><h3>Plan Your Destination</h3><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Enquire</a></div>
        <div class="om-step-card"><div class="om-step-num">02</div><h3>Plan Your Group Size</h3><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Enquire</a></div>
        <div class="om-step-card"><div class="om-step-num">03</div><h3>Plan Your Budget</h3><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Enquire</a></div>
      </div>
    </div>
  </section>

  <section class="om-sec">
    <div class="om-wrap">
      <span class="om-eyebrow on-light">Testimonials</span>
      <h2 class="om-h2" style="margin-bottom:22px;">What Travellers Say</h2>
      <div class="om-testi-grid">
        <div class="om-testi"><p>“It has been a lifelong dream to travel on a motorbike, and having done several solo trips to nearby places I wanted to go on guided expeditions to places with a group of knowledgeable bikers. Otwo fulfilled that dream, planning my itinerary and gave us many options to choose from!”</p><strong>Lazarus Joy</strong><span>Writer</span></div>
        <div class="om-testi"><p>“Otwo has made riding and traveling so much fun. As a woman biker, I look for places to explore that push my limits in how much I can travel while being in the company of people who know what they're doing. Needless to say all the expeditions that have been curated so far are fabulous.”</p><strong>Laxmi Rai</strong><span>Business Woman</span></div>
      </div>
    </div>
  </section>
""")

# -------------------------------------------------------------------
# PAGE 4: CUSTOMISED ITINERARIES (6-Pillar Bento + 2x2 Rider Categories)
# -------------------------------------------------------------------
write_page("customised-itineraries", "Customised Itineraries", """
  <section class="om-page-hero" style="background-image:url('/assets/2024_01_adventure-in-the-sierra-nevadas-with-mack-the-adventure-pug.jpg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">Tailor-Made Rides</span>
      <h1>Customised Itineraries</h1>
      <p>Craft your own travel itinerary and discover the globe on your terms — experienced guides, trained mechanics, support vehicles &amp; backup team at every step.</p>
    </div>
  </section>

  <section class="om-sec">
    <div class="om-wrap">
      <span class="om-eyebrow on-light">Why Ride With Otwo</span>
      <h2 class="om-h2" style="margin-bottom:22px;">Built by Real Expedition Riders</h2>
      <div class="om-bento-6">
        <div class="om-bento"><h3>EXPERIENCE</h3><p>Conducted guided motorcycle tours since 2001. Travel, eat, sleep in the best locations with people who have experienced them firsthand.</p></div>
        <div class="om-bento"><h3>GREAT PRICES</h3><p>Affordable prices that don’t burn a hole in your pocket while delivering the best motorbike tours without compromise on quality.</p></div>
        <div class="om-bento"><h3>SOLO / GROUPS</h3><p>Whether you want to go for a solo ride or travel in small groups to a destination of your choice, your wishes shape the itinerary.</p></div>
        <div class="om-bento"><h3>SAFETY</h3><p>Your safety is our priority — on-ground support team, safety gear, and a professionally managed backup team always with you.</p></div>
        <div class="om-bento"><h3>TOUR ITINERARIES</h3><p>Every route we design is one we have actually ridden, assessing terrain, difficulty and risk factors based on age and conditions.</p></div>
        <div class="om-bento"><h3>MOTORCYCLES &amp; GEAR</h3><p>Whether riding your own motorbike or choosing one from our fleet, we help design a tour based on your comfort and ease.</p></div>
      </div>
    </div>
  </section>

  <section class="om-sec white">
    <div class="om-wrap">
      <span class="om-eyebrow on-light">Customized Motorbike Tours</span>
      <h2 class="om-h2" style="margin-bottom:22px;">Trips Designed for Every Rider</h2>
      <div class="om-cat-grid">
        <div class="om-cat-card"><img src="/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg" alt="Women Only Biking Trips" /><div class="om-cat-body"><h3>Women Only Biking Trips</h3><p>An empowering adventure that fosters camaraderie, independence, and confidence among female riders in a supportive environment.</p><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Plan This Trip &rarr;</a></div></div>
        <div class="om-cat-card"><img src="/assets/otwo-ladakh-group.jpg" alt="Youth Biking Trips" /><div class="om-cat-body"><h3>Youth Biking Trips</h3><p>An exciting opportunity for young riders to experience freedom, camaraderie, teamwork, and self-confidence across scenic routes.</p><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Plan This Trip &rarr;</a></div></div>
        <div class="om-cat-card"><img src="/assets/2024_12_IMG_5107-1536x1024.jpg" alt="Family Biking Trips" /><div class="om-cat-body"><h3>Family Biking Trips</h3><p>A unique blend of adventure, relaxation, and shared experiences so families bond while exploring nature together.</p><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Plan This Trip &rarr;</a></div></div>
        <div class="om-cat-card"><img src="/assets/2024_04_gs4skqpuhhk41-scaled.jpg" alt="Geriatric Biking Trips" /><div class="om-cat-body"><h3>Geriatric Biking Trips</h3><p>Designed with comfort, pacing and safety in mind — giving senior riders independence, scenic routes and fulfillment at their own pace.</p><a href="/booking" class="om-btn om-btn-yellow om-btn-sm">Plan This Trip &rarr;</a></div></div>
      </div>
    </div>
  </section>
""")

# -------------------------------------------------------------------
# PAGE 5: ALL 9 ITINERARY PAGES (2-Column Sticky CTA + Gallery + Inc/Exc!)
# -------------------------------------------------------------------
ITIN_META = [
    ("sakleshpur-karnataka", "Sakleshpur, Karnataka", "Western Ghats", "/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg", "Ride through the scenic beauty of the Western Ghats, in a land of coffee and spice plantations, magnificent temple trails, ancient forts, shimmering waterfalls and breathtaking viewpoints. Located just 220 km from Bengaluru, including Jenukal Gudda peak."),
    ("bhubhu-nepal", "Bhubhu, Nepal", "Himalayas", "/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg", "Traverse through ancient paths marked by thrilling rides, thick forests and rocky terrains, experiencing Himalayan culture in the midst of unforgettable visuals."),
    ("darjeeling-west-bengal", "Darjeeling, West Bengal", "North East", "/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-12.30.08-AM-1-qmt3x1zymaferf1eqfz8ze053o57j7metzv90sakks.jpeg", "Wander through nature’s gem known for its snow peaks and tea gardens. Breathe in scenic views of the Kanchenjunga, monasteries and rugged landscapes."),
    ("kaho-arunachal-pradesh", "Kaho, Arunachal Pradesh", "North East", "/assets/2024_04_1636477717_evjc847vgaelyp2.jpg", "Situated a short distance from Walong and nestled in a picturesque valley amidst pine-clad mountains, Kaho is India’s first village from the China border studded with hanging bridges."),
    ("majuli-assam", "Majuli, Assam", "North East", "/assets/elementor_thumbs_1567509923_illlll-qmvkmc7ej7sj12m779ao82p8cyuu9lqiva5varkw4s.jpg", "A large verdant freshwater river island, ideal for a pristine biking expedition inhabited by tribal communities and unexplored paths."),
    ("mustang-nepal", "Mustang, Nepal", "Himalayas", "/assets/2024_04_gs4skqpuhhk41-scaled.jpg", "Elevated at 3,840 meters, Mustang blends Lower Mustang’s natural scenery with Upper Mustang’s trekking trails, monasteries, caves, apple fields and Buddhist culture."),
    ("kaziranga-assam", "Kaziranga, Assam", "North East", "/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-1.10.08-AM-5-qmt5t7aq3vpsho1uswfir6x7jc97l85u7akjkz91gs.jpeg", "Explore Assam’s iconic wilderness corridor, lush grasslands, riverine trails and wildlife heritage on two wheels."),
    ("cherrapunji-meghalaya", "Cherrapunji, Meghalaya", "North East", "/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg", "Undulating paths, misty hills and roaring waterfalls await as you ride through one of the wettest and most breathtaking regions in India."),
    ("masinagudi-tamil-nadu", "Masinagudi, Tamil Nadu", "Western Ghats", "/assets/elementor_thumbs_R-7-qmw005q3a3xhm05ua5ecttjcgv5chjd3cfpxmwfc18.jpeg", "Part of Mudumalai National Park situated on the road connecting Mysore and Ooty — ride through serene forest routes with rich flora and fauna."),
]

for slug, title, region, hero_img, overview in ITIN_META:
    gal = local_imgs_from_raw(slug, 6)
    if hero_img not in gal:
        gal.insert(0, hero_img)
    gal_html = "".join(f'<img src="{im}" alt="{htmllib.escape(title)}" loading="lazy" />' for im in gal[:6])
    write_page(slug, title, f"""
  <section class="om-page-hero" style="background-image:url('{hero_img}');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">{htmllib.escape(region)}</span>
      <h1>{htmllib.escape(title)}</h1>
    </div>
  </section>

  <section class="om-sec">
    <div class="om-wrap om-itin-layout">
      <div class="om-content-card">
        <div class="om-gallery">{gal_html}</div>
        <h2>Overview</h2>
        <p>{htmllib.escape(overview)}</p>

        <div class="om-inc-exc">
          <div class="om-box-inc">
            <h3>Inclusions</h3>
            <ul>
              <li>Motorcycle Rentals (or bring your own)</li>
              <li>Accommodation on Sharing basis</li>
              <li>Backup Vehicle with mechanic, spare parts &amp; luggage</li>
              <li>Professional English-speaking Road Captain</li>
              <li>First-Aid medical kits</li>
              <li>Trip related taxes and permits</li>
            </ul>
          </div>
          <div class="om-box-exc">
            <h3>Exclusions</h3>
            <ul>
              <li>Airfare</li>
              <li>Personal expenses (drinks, tips to hotel staff, etc.)</li>
              <li>Costs from natural disaster or political turmoil</li>
              <li>Anything not mentioned in inclusions</li>
            </ul>
          </div>
        </div>

        <h2>Highlights</h2>
        <p>Curated by experienced long-distance riders after scouting every route firsthand — combining scenic riding stretches, authentic local culture, safe pacing, and dedicated on-road mechanical support throughout your journey in {htmllib.escape(title)}.</p>
      </div>

      <aside class="om-sticky-card">
        <h3>Plan This Expedition</h3>
        <p class="sub">Choose your travel days, group size, motorcycle &amp; stay tier to get an instant itemized quote.</p>
        <ul class="om-facts">
          <li>Experienced Road Captain Led</li>
          <li>Backup Vehicle &amp; Trained Mechanic</li>
          <li>Own Bike or Fleet Rental Available</li>
          <li>Permits &amp; First-Aid Kit Included</li>
        </ul>
        <a href="/booking?trip={slug}" class="om-btn om-btn-yellow" style="width:100%;margin-bottom:10px;">BOOK NOW &rarr;</a>
        <a href="/booking?trip={slug}" class="om-btn om-btn-white" style="width:100%;">GET QUOTE</a>
      </aside>
    </div>
  </section>
""")

# -------------------------------------------------------------------
# PAGE 6: BLOG LISTING & ARTICLE
# -------------------------------------------------------------------
write_page("all-about-motorbiking", "Motorbiking Blog", """
  <section class="om-page-hero" style="background-image:url('/assets/2024_12_IMG_5107-1536x1024.jpg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">All About Motorbiking</span>
      <h1>Motorbiking Blog</h1>
      <p>Travel stories, route planning tips and insights gathered through expeditions and explorations.</p>
    </div>
  </section>
  <section class="om-sec">
    <div class="om-wrap">
      <article class="om-blog-feat">
        <img src="/assets/2024_12_IMG_5107-1536x1024.jpg" alt="5 Must-Know Details When Planning a Motorbiking Expedition" />
        <div class="om-blog-body">
          <span class="om-eyebrow on-light">admin &middot; January 7, 2024</span>
          <h2 class="om-h2">5 Must-Know Details When Planning a Motorbiking Expedition</h2>
          <p class="om-sub">Planning a motorbiking expedition is an exhilarating yet challenging task. Here are the essential checks every rider should prepare before hitting the open road.</p>
          <a href="/5-must-know-details-when-planning-a-motorbiking-expedition" class="om-btn om-btn-yellow" style="align-self:flex-start;">Read Article &rarr;</a>
        </div>
      </article>
    </div>
  </section>
""")

# Keep exact scraped body text for blog post 1 inside clean 780px reader layout
raw_blog = (RAW_DIR / "blog-post-1.html").read_text(encoding="utf-8", errors="ignore")
blog_ps = []
for m in re.finditer(r'<(h[2-4]|p)\b[^>]*>([\s\S]*?)</\1>', raw_blog, re.I):
    txt = htmllib.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', m.group(2)))).strip()
    if len(txt) > 35 and "copyright" not in txt.lower() and "newsletter" not in txt.lower():
        blog_ps.append(f"<{m.group(1).lower()}>{htmllib.escape(txt)}</{m.group(1).lower()}>")

write_page("blog-post-1", "5 Must-Know Details When Planning a Motorbiking Expedition", f"""
  <section class="om-page-hero" style="background-image:url('/assets/2024_12_IMG_5107-1536x1024.jpg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">admin &middot; January 7, 2024</span>
      <h1>5 Must-Know Details When Planning a Motorbiking Expedition</h1>
    </div>
  </section>
  <section class="om-sec">
    <div class="om-wrap" style="max-width:820px;">
      <article class="om-content-card">
        {"".join(blog_ps[:18])}
        <div style="margin-top:26px;"><a href="/booking" class="om-btn om-btn-yellow">Plan Your Expedition &rarr;</a></div>
      </article>
    </div>
  </section>
""")

# -------------------------------------------------------------------
# PAGE 7: CONTACT US (2-Col Split: White Form + Dark Charcoal Info Card)
# -------------------------------------------------------------------
write_page("contact-us", "Contact Us", """
  <section class="om-page-hero" style="background-image:url('/assets/2024_01_adventure-in-the-sierra-nevadas-with-mack-the-adventure-pug.jpg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">Get In Touch</span>
      <h1>Contact Us</h1>
      <p>For queries on places, travel plans, planning an itinerary, biking equipment and more, reach us below.</p>
    </div>
  </section>
  <section class="om-sec">
    <div class="om-wrap om-form-grid">
      <div class="om-content-card">
        <h2>Send an Enquiry</h2>
        <form id="omContactForm">
          <div class="om-field"><label>Name</label><input name="name" required placeholder="Your full name" /></div>
          <div class="om-field"><label>Email</label><input name="email" type="email" required placeholder="you@example.com" /></div>
          <div class="om-field"><label>Phone / WhatsApp</label><input name="phone" type="tel" placeholder="+91 9876543210" /></div>
          <div class="om-field"><label>Country</label><input name="country" placeholder="India" /></div>
          <div class="om-field"><label>Group Size</label><input name="group_size" type="number" min="1" value="1" /></div>
          <div class="om-field"><label>Message</label><textarea name="message" rows="4" placeholder="Tell us about your ride plan..."></textarea></div>
          <button type="submit" class="om-btn om-btn-yellow" style="width:100%;">Submit Enquiry</button>
        </form>
      </div>
      <aside class="om-sticky-card" style="position:static;">
        <h3>Contact Details</h3>
        <p class="sub">Have a story to share or a question about your next ride? Reach out to our team directly.</p>
        <ul class="om-facts">
          <li>Address: Tamil Nadu</li>
          <li><a href="tel:+917598130099">+91 75981 30099</a></li>
          <li><a href="tel:+917598130022">+91 75981 30022</a></li>
          <li><a href="mailto:otwotours@gmail.com">otwotours@gmail.com</a></li>
          <li><a href="mailto:info@otwoworld.com">info@otwoworld.com</a></li>
        </ul>
        <a href="/booking" class="om-btn om-btn-yellow" style="width:100%;">Book a Trip &amp; Get Quote</a>
      </aside>
    </div>
  </section>
""")

# -------------------------------------------------------------------
# PAGE 8: TERMS, PRIVACY & EXTRA PAGES
# -------------------------------------------------------------------
write_page("terms-and-conditions", "Terms & Privacy Policy", """
  <section class="om-page-hero" style="background-image:url('/assets/2024_04_gs4skqpuhhk41-scaled.jpg');">
    <div class="om-page-hero-inner">
      <span class="om-eyebrow">Legal &amp; Support</span>
      <h1>Terms &amp; Privacy Policy</h1>
    </div>
  </section>
  <section class="om-sec">
    <div class="om-wrap" style="max-width:860px;">
      <div class="om-content-card">
        <h2>Terms &amp; Conditions</h2>
        <p>All guided and customised motorcycle expeditions conducted by Otwo World require a valid driving license, appropriate riding safety gear, and compliance with Road Captain instructions throughout the trip.</p>
        <p>Bookings are confirmed upon advance deposit payment. Costs arising from natural disasters, landslides, or unforeseen regional disruptions are outside our control.</p>
        <h2 id="privacy">Privacy &amp; Policy</h2>
        <p>Otwo World collects your name, email, phone/WhatsApp number, and trip preferences strictly to deliver login OTP verification, generate quotes, and coordinate your expedition bookings. We do not sell or share personal rider data with third-party marketers.</p>
        <p>For any privacy or booking queries, contact us at <a href="mailto:info@otwoworld.com"><strong>info@otwoworld.com</strong></a> or call <a href="tel:+917598130099"><strong>+91 75981 30099</strong></a>.</p>
      </div>
    </div>
  </section>
""")

# Keep /guided-trips & /curated-travel pointing to clean modern cards
write_page("guided-trips", "Guided Trips", """
  <section class="om-page-hero" style="background-image:url('/assets/2024_04_gs4skqpuhhk41-scaled.jpg');">
    <div class="om-page-hero-inner"><span class="om-eyebrow">Curated Travels</span><h1>Guided Trips</h1><p>Explore all 9 signature guided motorcycle expeditions across India and Nepal.</p></div>
  </section>
  <section class="om-sec"><div class="om-wrap"><div class="om-arch-grid">""" + "".join(
    f'<article class="om-arch"><img src="{h}" alt="{htmllib.escape(t)}" loading="lazy"/><div class="om-arch-body"><h3>{htmllib.escape(t.upper())}</h3><p>{htmllib.escape(ov)}</p><div class="om-arch-btns"><a href="/{s}" class="om-btn om-btn-yellow om-btn-sm">VIEW ITINERARY</a><a href="/booking?trip={s}" class="om-btn om-btn-white om-btn-sm">BOOK NOW</a></div></div></article>'
    for s, t, r, h, ov in ITIN_META
) + """</div></div></section>""")

write_page("curated-travel", "Curated Travel", """
  <section class="om-page-hero" style="background-image:url('/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg');">
    <div class="om-page-hero-inner"><span class="om-eyebrow">Otwo World</span><h1>Curated Travel</h1><p>Handpicked motorcycle routes scouted by experienced riders.</p></div>
  </section>
  <section class="om-sec"><div class="om-wrap"><div class="om-content-card" style="text-align:center;">
    <h2>Ready to plan your curated expedition?</h2>
    <p style="margin:0 auto 22px;max-width:60ch;">Choose your destination, duration, motorcycle and stay preferences to get a transparent itemized quote.</p>
    <a href="/booking" class="om-btn om-btn-yellow">Open Quote &amp; Booking Builder &rarr;</a>
  </div></div></section>""")

print("\nALL 19 PAGES BUILT TO PLAN!")
