(function () {
  function toast(msg, err) {
    let t = document.getElementById('om-toast');
    if (!t) { t = document.createElement('div'); t.id = 'om-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.className = 'show' + (err ? ' err' : '');
    clearTimeout(window.__omt);
    window.__omt = setTimeout(() => t.className = '', 4000);
  }

  function initChrome() {
    const path = location.pathname.replace(/\/+$/, '') || '/';
    document.querySelectorAll('.om-nav a').forEach(a => {
      const h = (a.getAttribute('href') || '').replace(/\/+$/, '') || '/';
      if (h === path) a.classList.add('active');
    });

    const dr = document.getElementById('omDrawer');
    const bgBtn = document.getElementById('omBurger');
    const clBtn = document.getElementById('omDrawerClose');
    if (bgBtn && dr) bgBtn.onclick = () => dr.classList.add('open');
    if (clBtn && dr) clBtn.onclick = () => dr.classList.remove('open');

    // Destinations Filter Pills
    const filterWrap = document.getElementById('omFilters');
    if (filterWrap) {
      const cards = document.querySelectorAll('[data-region-cat]');
      filterWrap.querySelectorAll('.om-filter-btn').forEach(btn => {
        btn.onclick = () => {
          filterWrap.querySelectorAll('.om-filter-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const want = btn.dataset.filter;
          cards.forEach(c => {
            c.style.display = (want === 'all' || c.dataset.regionCat === want) ? '' : 'none';
          });
        };
      });
    }

    // Lightbox for itinerary gallery images
    const galleryImgs = document.querySelectorAll('.om-gallery img');
    if (galleryImgs.length) {
      const lb = document.createElement('div');
      lb.id = 'om-lightbox';
      lb.innerHTML = '<img src="" alt="Gallery Preview" />';
      lb.onclick = () => lb.classList.remove('open');
      document.body.appendChild(lb);
      galleryImgs.forEach(im => {
        im.onclick = () => { lb.querySelector('img').src = im.src; lb.classList.add('open'); };
      });
    }

    // Newsletter form
    document.querySelectorAll('.om-news-form').forEach(f => {
      f.onsubmit = async (e) => {
        e.preventDefault();
        const email = f.querySelector('input[type="email"]').value.trim();
        const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, source_page: path }) });
        const j = await r.json();
        toast(j.ok ? 'Subscribed to Otwo World updates!' : (j.error || 'Error'), !j.ok);
        if (j.ok) f.reset();
      };
    });

    // Contact form
    const cf = document.getElementById('omContactForm');
    if (cf) {
      cf.onsubmit = async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(cf).entries());
        body.source_page = path;
        const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json();
        toast(j.ok ? (j.message || 'Enquiry saved!') : (j.error || 'Error'), !j.ok);
        if (j.ok) cf.reset();
      };
    }

    // Dynamic scroll-aware glass header + top reading progress hairline + smooth scroll-reveal animations
    const hdr = document.querySelector('.om-header');
    const bar = document.createElement('div');
    bar.className = 'om-scroll-bar';
    document.body.prepend(bar);
    function onScroll() {
      const y = window.scrollY || 0;
      if (hdr) hdr.classList.toggle('scrolled', y > 50);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      bar.style.width = Math.min(100, (y / max) * 100) + '%';
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(en => {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
      document.querySelectorAll('.om-pillar, .om-lux-card, .om-trip-card, .om-founder, .om-stat, .om-vm-card, .om-step-card, .om-testi, .om-group-frame').forEach((el, idx) => {
        el.classList.add('om-reveal');
        el.style.transitionDelay = ((idx % 4) * 55) + 'ms';
        io.observe(el);
      });
    }

    // Full-Page Living Multi-Scene Crisp HD Motion Background on all 9 Itinerary Pages (ZERO blurry thumbnails, ZERO YouTube!)
    const ITIN_SCENES = {
      '/mustang-nepal':         ['/assets/2024_04_Things-to-do-in-Mustang-Nepal-1.jpg', '/assets/2024_04_gs4skqpuhhk41-scaled.jpg', '/assets/hero-ride-snow.jpg', '/assets/prep-expedition-bike.jpg'],
      '/bhubhu-nepal':          ['/assets/dest-hero-ladakh.jpg', '/assets/prep-expedition-bike.jpg', '/assets/2024_04_gs4skqpuhhk41-scaled.jpg'],
      '/darjeeling-west-bengal':['/assets/dest-hero-alps.jpg', '/assets/2024_04_gs4skqpuhhk41-scaled.jpg', '/assets/dest-hero-valley.jpg'],
      '/cherrapunji-meghalaya': ['/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg', '/assets/dest-hero-valley.jpg', '/assets/2024_12_IMG_5107-1536x1024.jpg'],
      '/kaho-arunachal-pradesh':['/assets/2024_04_walong-market-sudipta-sagar-kalita-scaled-1.jpg', '/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg', '/assets/dest-hero-valley.jpg'],
      '/majuli-assam':          ['/assets/2024_12_IMG_5107-1536x1024.jpg', '/assets/dest-hero-road.jpg', '/assets/2024_04_120151129044132192259-1536x1024-1.jpg'],
      '/kaziranga-assam':       ['/assets/2024_04_120151129044132192259-1536x1024-1.jpg', '/assets/2024_12_IMG_5107-1536x1024.jpg', '/assets/dest-hero-valley.jpg'],
      '/sakleshpur-karnataka':  ['/assets/dest-hero-valley.jpg', '/assets/hero-ride-valley.jpg', '/assets/2024_12_IMG_5107-1536x1024.jpg'],
      '/masinagudi-tamil-nadu': ['/assets/2024_04_MASINAGUDI.jpg', '/assets/hero-ride-valley.jpg', '/assets/2024_04_120151129044132192259-1536x1024-1.jpg']
    };
    const matchedScenes = ITIN_SCENES[path];
    if (matchedScenes && !document.getElementById('omLiveBgWrap')) {
      document.body.classList.add('om-immersive-bg');
      const bgWrap = document.createElement('div');
      bgWrap.id = 'omLiveBgWrap';
      bgWrap.className = 'om-live-bg-wrap';
      const frames = matchedScenes.map((src, i) => {
        const div = document.createElement('div');
        div.style.cssText = 'position:absolute;inset:0;transition:opacity 1.4s ease;opacity:' + (i === 0 ? '1' : '0') + ';';
        div.innerHTML = `<img src="${src}" alt="" style="width:100%;height:100%;object-fit:cover;filter:contrast(1.05) saturate(1.08);animation:omExpGlide 14s ease-in-out infinite alternate;" />`;
        bgWrap.appendChild(div);
        return div;
      });
      document.body.prepend(bgWrap);
      if (frames.length > 1) {
        let fIdx = 0;
        setInterval(() => {
          fIdx = (fIdx + 1) % frames.length;
          frames.forEach((f, i) => f.style.opacity = i === fIdx ? '1' : '0');
        }, 4600);
      }

      // Deduplicate any repeated resized gallery thumbnails & keep 4 crisp unique photos
      const gal = document.querySelector('.om-gallery');
      if (gal) {
        const seen = new Set();
        const unique = [];
        gal.querySelectorAll('img').forEach(img => {
          const base = (img.getAttribute('src') || '').replace(/-\d+x\d+(?=\.[a-z]+$)/i, '').replace(/-scaled(?=\.[a-z]+$)/i, '');
          if (!seen.has(base)) { seen.add(base); unique.push(img.getAttribute('src')); }
        });
        matchedScenes.forEach(src => {
          const base = src.replace(/-\d+x\d+(?=\.[a-z]+$)/i, '').replace(/-scaled(?=\.[a-z]+$)/i, '');
          if (unique.length < 4 && !seen.has(base)) { seen.add(base); unique.push(src); }
        });
        gal.innerHTML = unique.slice(0, 4).map(src => `<img src="${src}" alt="Expedition View" loading="lazy" />`).join('');
      }

      // Place ONE single crisp Get Quote button inside the right content card
      const card = document.querySelector('.om-content-card');
      const slug = path.replace(/^\//, '');
      if (card && !card.querySelector('.om-itin-cta-row')) {
        card.insertAdjacentHTML('beforeend', `<div class="om-itin-cta-row"><span class="om-itin-cta-note">Road Captain Led &middot; Backup Support Included</span><a href="/booking?trip=${encodeURIComponent(slug)}" class="om-btn om-btn-yellow">Get Quote</a></div>`);
      }
    }

    // Top-right floating Back Arrow on all inner pages (returns to previous page or Home)
    if (path !== '/' && path !== '/home' && !document.getElementById('omBackArrow')) {
      const backBtn = document.createElement('button');
      backBtn.id = 'omBackArrow';
      backBtn.type = 'button';
      backBtn.className = 'om-back-arrow';
      backBtn.title = 'Go Back';
      backBtn.setAttribute('aria-label', 'Go back to previous page');
      backBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>';
      backBtn.onclick = () => {
        if (window.history.length > 1 && document.referrer && document.referrer.indexOf(window.location.origin) === 0) {
          window.history.back();
        } else {
          window.location.href = '/';
        }
      };
      document.body.appendChild(backBtn);
    }

    // Minimal White Header Login Icon + Real WhatsApp OTP (+919943200746)
    const loginBtn = document.getElementById('omLoginBtn');
    const modalBg = document.getElementById('omModalBg');
    if (loginBtn && modalBg) {
      const getCust = () => { try { return JSON.parse(localStorage.getItem('otwo_customer') || 'null'); } catch (_) { return null; } };
      const msgEl = document.getElementById('omMsg');
      const showMsg = (txt, err) => { msgEl.textContent = txt; msgEl.className = 'om-m-msg ' + (err ? 'err' : 'ok'); };
      function sync() {
        const c = getCust();
        document.getElementById('omOut').style.display = c?.token ? 'none' : 'block';
        document.getElementById('omIn').style.display = c?.token ? 'block' : 'none';
        if (c?.token) {
          loginBtn.title = `Logged in as ${c.name || 'Rider'}`;
          document.getElementById('omHi').textContent = `Hi, ${c.name || 'Rider'}!`;
          document.getElementById('omSub').textContent = `Verified WhatsApp: ${c.phone}`;
        }
      }
      sync();
      loginBtn.onclick = () => { sync(); modalBg.classList.add('open'); };
      document.getElementById('omModalClose').onclick = () => modalBg.classList.remove('open');
      modalBg.onclick = (e) => { if (e.target === modalBg) modalBg.classList.remove('open'); };
      document.getElementById('omSendOtp').onclick = async () => {
        const phone = document.getElementById('omPhone').value.trim();
        if (phone.length < 10) return showMsg('Enter a valid WhatsApp number.', true);
        const r = await fetch('/api/auth/send-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }) });
        const j = await r.json();
        if (!j.ok) return showMsg(j.error || 'OTP failed', true);
        document.getElementById('omStep2').style.display = 'block';
        showMsg(j.whatsappSent ? `OTP sent to WhatsApp ${phone}!` : j.message, false);
      };
      document.getElementById('omVerifyOtp').onclick = async () => {
        const phone = document.getElementById('omPhone').value.trim();
        const otp = document.getElementById('omOtp').value.trim();
        const name = document.getElementById('omName').value.trim();
        const r = await fetch('/api/auth/verify-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, otp, name }) });
        const j = await r.json();
        if (!j.ok) return showMsg(j.error || 'Invalid OTP', true);
        localStorage.setItem('otwo_customer', JSON.stringify({ token: j.token, ...j.customer }));
        sync();
        showMsg('Logged in successfully!', false);
        setTimeout(() => modalBg.classList.remove('open'), 700);
      };
      document.getElementById('omLogout').onclick = () => { localStorage.removeItem('otwo_customer'); sync(); };
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initChrome);
  else initChrome();

  /* ---------- Floating Motorcycle Travel Concierge Chatbot ---------- */
  function initMotoChatbot() {
    if (document.getElementById("omChatFab")) return;
    if (location.pathname.startsWith("/admin")) return;

    var ridingBikeSvg =
      '<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        /* Subtle Mountain Horizon Silhouette */
        '<path d="M0 64 L18 44 L34 57 L54 36 L74 54 L96 42 L96 68 L0 68 Z" fill="rgba(94,234,212,0.12)"/>' +
        /* Infinite Scrolling Road Lines */
        '<line x1="0" y1="71" x2="96" y2="71" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>' +
        '<g class="om-moto-road">' +
          '<line x1="4" y1="75" x2="18" y2="75" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
          '<line x1="32" y1="75" x2="46" y2="75" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
          '<line x1="60" y1="75" x2="74" y2="75" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
          '<line x1="88" y1="75" x2="102" y2="75" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
          '<line x1="116" y1="75" x2="130" y2="75" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
        '</g>' +
        /* Speed Wind Lines */
        '<line class="om-moto-wind-1" x1="14" y1="30" x2="30" y2="30" stroke="rgba(255,255,255,0.6)" stroke-width="1.6" stroke-linecap="round"/>' +
        '<line class="om-moto-wind-2" x1="8" y1="44" x2="22" y2="44" stroke="rgba(94,234,212,0.75)" stroke-width="1.6" stroke-linecap="round"/>' +
        /* Headlight Cone */
        '<polygon points="72,44 96,36 96,54 72,49" fill="rgba(254,240,138,0.28)"/>' +
        /* Spinning Rear & Front Wheels */
        '<g class="om-moto-wheel-l">' +
          '<circle cx="29" cy="60" r="10" fill="none" stroke="#E2E8F0" stroke-width="3"/>' +
          '<line x1="29" y1="51" x2="29" y2="69" stroke="#5EEAD4" stroke-width="1.4"/>' +
          '<line x1="20" y1="60" x2="38" y2="60" stroke="#5EEAD4" stroke-width="1.4"/>' +
        '</g>' +
        '<g class="om-moto-wheel-r">' +
          '<circle cx="71" cy="60" r="10" fill="none" stroke="#E2E8F0" stroke-width="3"/>' +
          '<line x1="71" y1="51" x2="71" y2="69" stroke="#5EEAD4" stroke-width="1.4"/>' +
          '<line x1="62" y1="60" x2="80" y2="60" stroke="#5EEAD4" stroke-width="1.4"/>' +
        '</g>' +
        /* Bouncing Adventure Motorcycle + Rider */
        '<g class="om-moto-chassis">' +
          /* Rear Luggage Box */
          '<rect x="19" y="42" width="11" height="8" rx="2" fill="#334155" stroke="#94A3B8" stroke-width="1.2"/>' +
          /* Frame & Engine */
          '<path d="M29 60 L46 58 L59 44 L41 47 Z" fill="#1E293B" stroke="#CBD5E1" stroke-width="1.8" stroke-linejoin="round"/>' +
          /* Fuel Tank (Expedition Teal Accent) */
          '<path d="M44 46 C49 40 59 40 64 45 L58 51 L45 50 Z" fill="#14B8A6"/>' +
          /* Front Fork & Handlebar */
          '<path d="M61 38 L71 60" stroke="#E2E8F0" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M59 39 L55 35" stroke="#E2E8F0" stroke-width="2.2" stroke-linecap="round"/>' +
          /* Headlight */
          '<circle cx="70" cy="46" r="3" fill="#FEF08A"/>' +
          /* Rider Body & Helmet */
          '<path d="M41 46 L46 33 L56 36" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<circle cx="48" cy="26" r="5.5" fill="#FFFFFF"/>' +
          '<path d="M49 24 L54 25 L52 28 L49 27 Z" fill="#0F766E"/>' +
        '</g>' +
      '</svg>';
    var sendSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>';

    var wrap = document.createElement("div");
    wrap.innerHTML =
      '<div class="om-peek-wrap" id="omPeekWrap">' +
        '<div class="om-peek-bubble" id="omPeekBubble">Need a ride? Ask me!</div>' +
        '<button type="button" class="om-chat-fab" id="omChatFab" aria-label="Open Otwo Ride Assistant">' +
          ridingBikeSvg +
        '</button>' +
      '</div>' +
      '<div class="om-chat-win" id="omChatWin" role="dialog" aria-label="Otwo 24x7 Ride Assistant">' +
        '<div class="om-chat-head">' +
          '<div class="om-chat-brand">' +
            '<div class="om-chat-avatar">' + ridingBikeSvg + '</div>' +
            '<div><strong>24&times;7 Ride Assistant</strong><span>Online</span></div>' +
          '</div>' +
          '<button type="button" class="om-chat-close" id="omChatClose" aria-label="Close chat">&times;</button>' +
        '</div>' +
        '<div class="om-chat-body" id="omChatBody"></div>' +
        '<div class="om-chat-chips" id="omChatChips">' +
          '<button type="button" class="om-chat-chip" data-q="Popular India trips">Popular Trips</button>' +
          '<button type="button" class="om-chat-chip" data-q="International motorbike tours">International</button>' +
          '<button type="button" class="om-chat-chip" data-q="Which bikes do you provide?">Bike Fleet</button>' +
          '<button type="button" class="om-chat-chip" data-q="How to get a custom quote?">Get Quote</button>' +
        '</div>' +
        '<form class="om-chat-form" id="omChatForm">' +
          '<input type="text" id="omChatInput" placeholder="Type your question..." autocomplete="off" />' +
          '<button type="submit" aria-label="Send message">' + sendSvg + '</button>' +
        '</form>' +
      '</div>';
    document.body.appendChild(wrap);

    var peekWrap = document.getElementById("omPeekWrap");
    var peekBubble = document.getElementById("omPeekBubble");
    var pikaRig = document.getElementById("omPikaRig");
    var fab = document.getElementById("omChatFab");
    var win = document.getElementById("omChatWin");
    var closeBtn = document.getElementById("omChatClose");
    var body = document.getElementById("omChatBody");
    var form = document.getElementById("omChatForm");
    var input = document.getElementById("omChatInput");

    function addMsg(role, text, links) {
      var div = document.createElement("div");
      div.className = "om-chat-msg " + role;
      div.textContent = text;
      if (links && links.length) {
        var acts = document.createElement("div");
        acts.className = "om-chat-actions";
        links.forEach(function (l, idx) {
          var a = document.createElement("a");
          a.href = l.href;
          a.className = "om-chat-act-link" + (idx > 0 ? " alt" : "");
          a.textContent = l.label;
          if (l.external) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
          acts.appendChild(a);
        });
        div.appendChild(acts);
      }
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    function getReply(q) {
      var s = q.toLowerCase();
      if (/(paris|france)/.test(s)) {
        return {
          text: "Our Paris & Loire Valley expedition lets you cruise iconic French boulevards, Eiffel Tower viewpoints, and scenic chateaux routes with full touring support.",
          links: [{ label: "View Paris Trip", href: "/static/expedition.html?place=paris-france" }, { label: "Get Quote", href: "/booking?trip=paris-france" }]
        };
      }
      if (/(malaysia|kuala|cameron)/.test(s)) {
        return {
          text: "Malaysia Highlands combines Kuala Lumpur's Petronas skyline with misty Cameron Highlands tea curves and coastal highways — ideal for 5 to 7 days!",
          links: [{ label: "View Malaysia", href: "/static/expedition.html?place=malaysia-highlands" }, { label: "Get Quote", href: "/booking?trip=malaysia-highlands" }]
        };
      }
      if (/(swiss|switzerland|alps|europe)/.test(s)) {
        return {
          text: "Conquer legendary Swiss Alpine passes (Furka, Grimsel & Matterhorn loops) on fully supported European touring motorcycles.",
          links: [{ label: "View Swiss Alps", href: "/static/expedition.html?place=switzerland-alps" }, { label: "Get Quote", href: "/booking?trip=switzerland-alps" }]
        };
      }
      if (/(mustang|nepal|himalaya|ladakh|spiti|kashmir)/.test(s)) {
        return {
          text: "Our Himalayan & Mustang Nepal expeditions include road captains, oxygen cylinders, backup luggage vehicle, trained mechanic, and all restricted permits.",
          links: [{ label: "Mustang Nepal", href: "/mustang-nepal" }, { label: "Get Quote", href: "/booking?trip=mustang-nepal" }]
        };
      }
      if (/(cherrapunji|meghalaya|north east|northeast|sakleshpur|western ghats|rajasthan)/.test(s)) {
        return {
          text: "We run scouted India circuits across Cherrapunji (North East), Sakleshpur (Western Ghats), Rajasthan desert highways, and Kashmir!",
          links: [{ label: "All Destinations", href: "/destinations" }, { label: "Get Quote", href: "/booking" }]
        };
      }
      if (/(international|abroad|foreign|bhutan|thailand|sri lanka|spain)/.test(s)) {
        return {
          text: "We curate 8 International motorbike expeditions: Paris, Malaysia Highlands, Switzerland Alps, Mustang Nepal, Bhutan, Sri Lanka, Thailand & Spain!",
          links: [{ label: "Explore International", href: "/destinations" }, { label: "Get Quote", href: "/booking" }]
        };
      }
      if (/(bike|fleet|himalayan|bmw|classic|royal enfield|rental)/.test(s)) {
        return {
          text: "You can ride our maintained fleet — Royal Enfield Himalayan 450, BMW G 310 GS, or RE Classic 350 — or bring your own motorcycle. Every bike passes a 42-point check!",
          links: [{ label: "Get Quote", href: "/booking" }, { label: "Custom Tours", href: "/customised-itineraries" }]
        };
      }
      if (/(price|cost|quote|book|rate|budget|package|custom)/.test(s)) {
        return {
          text: "Every Otwo expedition is custom-priced by destination, days, group size, and bike choice. Build your instant itemized quote in 30 seconds!",
          links: [{ label: "Get Instant Quote →", href: "/booking" }]
        };
      }
      if (/(safety|backup|support|mechanic|women|family|solo|group)/.test(s)) {
        return {
          text: "Every tour includes an experienced Road Captain, backup luggage & sweep vehicle, trained mechanic, spare parts, and medical kits. We also run Women-Only, Youth, Family & Senior-paced rides!",
          links: [{ label: "Customised Itineraries", href: "/customised-itineraries" }, { label: "Get Quote", href: "/booking" }]
        };
      }
      if (/(contact|phone|call|whatsapp|office|number|email)/.test(s)) {
        return {
          text: "Reach our Road Captains directly at +91 7598130099 / +91 7598130022 or info@otwoworld.com — or message us on WhatsApp anytime!",
          links: [{ label: "Contact Page", href: "/contact-us" }, { label: "WhatsApp Us", href: "https://wa.me/917598130099", external: true }]
        };
      }
      if (/(popular|trip|destination|india|place|tour)/.test(s)) {
        return {
          text: "Our top rider favourites are Himalayas, Mustang Nepal, Cherrapunji Meghalaya, Sakleshpur Western Ghats, plus International loops in Paris, Malaysia & Swiss Alps!",
          links: [{ label: "Explore 13 Destinations", href: "/destinations" }, { label: "Get Quote", href: "/booking" }]
        };
      }
      return {
        text: "Vanakkam! I can help you explore our 13 India & International motorbike expeditions, choose a bike from our fleet, or build an instant custom quote. Where would you love to ride next?",
        links: [{ label: "Explore Destinations", href: "/destinations" }, { label: "Get Instant Quote", href: "/booking" }]
      };
    }

    addMsg("bot", "Hey Rider! Welcome to Otwo World. Tap a topic below or ask me about Himalayas, Nepal, Paris, Malaysia, bikes, or custom quotes!", [
      { label: "Get Quote", href: "/booking" },
      { label: "13 Destinations", href: "/destinations" }
    ]);

    function toggleChat(forceOpen) {
      var isOpen = typeof forceOpen === "boolean" ? forceOpen : !win.classList.contains("open");
      win.classList.toggle("open", isOpen);
      if (peekWrap) peekWrap.style.display = isOpen ? "none" : "flex";
      if (isOpen) setTimeout(function () { input.focus(); }, 180);
    }

    fab.addEventListener("click", function () { toggleChat(true); });
    closeBtn.addEventListener("click", function () { toggleChat(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && win.classList.contains("open")) toggleChat(false);
    });

    var bubbles = ["Need a ride? Ask me!", "Plan Ladakh or Paris!", "Instant Quote in 30s"];
    var bIdx = 0;
    setInterval(function () {
      if (peekBubble && peekWrap && !peekWrap.matches(":hover")) {
        bIdx = (bIdx + 1) % bubbles.length;
        peekBubble.textContent = bubbles[bIdx];
      }
    }, 5200);
    fab.addEventListener("mouseenter", function () {
      if (peekBubble) peekBubble.textContent = "Click to chat with Otwo!";
    });

    function handleUserQuery(text) {
      var clean = (text || "").trim();
      if (!clean) return;
      addMsg("user", clean);
      setTimeout(function () {
        var r = getReply(clean);
        addMsg("bot", r.text, r.links);
      }, 240);
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = input.value;
      input.value = "";
      handleUserQuery(val);
    });

    document.querySelectorAll("#omChatChips .om-chat-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        handleUserQuery(btn.getAttribute("data-q"));
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initMotoChatbot);
  else initMotoChatbot();

  /* ---------- Destinations Clean Vertical Card Deck -> Split into Grid (Zero Rotation) ---------- */
  function runOrbitToGrid(grid) {
    if (!grid || grid.dataset.orbitRunning === "1") return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".om-lux-card"));
    if (cards.length < 3 || window.innerWidth < 680) return;

    grid.dataset.orbitRunning = "1";
    grid.classList.remove("om-splitting");
    grid.classList.add("om-orbiting");

    var gridRect = grid.getBoundingClientRect();
    // Anchor the neat vertical deck slightly to the left-side / center without rotation
    var deckX = Math.min(gridRect.width * 0.22, 220);
    var deckY = 190;

    var origins = cards.map(function (c) {
      var r = c.getBoundingClientRect();
      return {
        cx: (r.left - gridRect.left) + r.width / 2,
        cy: (r.top - gridRect.top) + r.height / 2
      };
    });

    // Step 1: Stack cleanly like a vertical side deck (0deg rotation, slight staggered offset)
    cards.forEach(function (card, i) {
      var stackOffsetX = i * 14;
      var stackOffsetY = i * 6;
      var dx = (deckX + stackOffsetX) - origins[i].cx;
      var dy = (deckY + stackOffsetY) - origins[i].cy;
      card.style.transition = "none";
      card.style.zIndex = String(cards.length + 10 - i);
      card.style.opacity = String(Math.max(0.72, 1 - i * 0.04));
      card.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0) scale(0.92)";
    });

    // Force layout flush
    void grid.offsetWidth;

    // Step 2: Brief smooth slide across, then split cleanly into normal 4-column grid (~1.4s total)
    setTimeout(function () {
      grid.classList.add("om-splitting");
      cards.forEach(function (card, i) {
        card.style.transition = "transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) " + (i * 55) + "ms, opacity 0.6s ease " + (i * 55) + "ms";
        card.style.transform = "translate3d(0,0,0) scale(1)";
        card.style.opacity = "1";
      });
      setTimeout(function () {
        cards.forEach(function (card) {
          card.style.transition = "";
          card.style.transform = "";
          card.style.opacity = "";
          card.style.zIndex = "";
        });
        grid.classList.remove("om-orbiting", "om-splitting");
        grid.dataset.orbitRunning = "0";
      }, 1050 + cards.length * 55);
    }, 420);
  }

  function initDestOrbit() {
    var grids = Array.prototype.slice.call(document.querySelectorAll(".om-lux-grid"));
    if (!grids.length) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !e.target.dataset.orbitPlayed) {
          e.target.dataset.orbitPlayed = "1";
          setTimeout(function () { runOrbitToGrid(e.target); }, 180);
        }
      });
    }, { threshold: 0.14 });

    grids.forEach(function (g) {
      io.observe(g);
      // Also trigger a crisp orbit-to-grid whenever filter tabs are clicked!
      var sec = g.closest(".om-lux-dest-sec");
      if (sec) {
        sec.querySelectorAll(".om-lux-tab").forEach(function (tab) {
          tab.addEventListener("click", function () {
            g.dataset.orbitRunning = "0";
            setTimeout(function () { runOrbitToGrid(g); }, 40);
          });
        });
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initDestOrbit);
  else initDestOrbit();
})();
