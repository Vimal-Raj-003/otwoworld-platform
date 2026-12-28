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

    // Dynamic scroll-aware glass header + smooth scroll-reveal animations
    const hdr = document.querySelector('.om-header');
    function onScroll() {
      const y = window.scrollY || 0;
      if (hdr) hdr.classList.toggle('scrolled', y > 50);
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

      // Upgrade all destination / itinerary pages with Hero Quick Facts + Hero CTA + Sticky Right Quote Card
    }

    if (document.body.classList.contains('om-immersive-bg')) {
      const urlParams = new URLSearchParams(window.location.search);
      const slug = urlParams.get('place') || path.replace(/^\//, '') || 'customised';
      const quoteHref = '/booking?trip=' + encodeURIComponent(slug);

      // 1. Add At-a-Glance Quick Facts + Instant Hero Quote Button inside the Hero Banner
      const heroInner = document.querySelector('.om-page-hero-inner');
      if (heroInner && !heroInner.querySelector('.om-hero-quote-btn')) {
        const leftWrap = document.createElement('div');
        while (heroInner.firstChild) leftWrap.appendChild(heroInner.firstChild);
        leftWrap.insertAdjacentHTML('beforeend',
          '<div class="om-hero-pills">' +
            '<span class="om-hero-pill">Road Captain Led</span>' +
            '<span class="om-hero-pill">Backup Van &amp; Mechanic</span>' +
            '<span class="om-hero-pill">Fleet or Own Bike</span>' +
            '<span class="om-hero-pill">Customisable Dates</span>' +
          '</div>'
        );
        heroInner.appendChild(leftWrap);
        heroInner.insertAdjacentHTML('beforeend',
          `<a href="${quoteHref}" class="om-hero-quote-btn">Get Instant Quote &rarr;</a>`
        );
      }

      // 2. Ensure a clean, polished Sticky Right-Rail Booking Card exists on ALL destination pages (including expedition.html)
      const layout = document.querySelector('.om-itin-layout');
      if (layout) {
        let sticky = layout.querySelector('.om-sticky-card');
        if (!sticky) {
          sticky = document.createElement('aside');
          sticky.className = 'om-sticky-card';
          layout.appendChild(sticky);
        }
        sticky.innerHTML =
          '<span class="om-sticky-badge">Customisable Expedition</span>' +
          '<h3>Plan This Expedition</h3>' +
          '<p class="sub">Pick your travel dates, group size, motorcycle &amp; stay tier — receive your official itemized quote directly on email.</p>' +
          '<ul class="om-facts">' +
            '<li>Experienced Road Captain Led</li>' +
            '<li>Backup Vehicle &amp; Trained Mechanic</li>' +
            '<li>Own Bike or Fleet Rental Available</li>' +
            '<li>All Permits &amp; First-Aid Kit Included</li>' +
          '</ul>' +
          `<a href="${quoteHref}" class="om-btn om-btn-yellow">Get Instant Quote &rarr;</a>` +
          '<p class="om-sticky-trust">Official quote emailed instantly &middot; Zero hidden fees</p>' +
          '<a href="/contact-us" class="om-sticky-help">Have a question? Talk to our Road Captains &rarr;</a>';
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

    var toyLauncherHtml =
      '<div class="om-toy-stage" id="omToyStage" aria-hidden="true">' +
        '<span class="om-toy-ground-shadow"></span>' +
        '<span class="om-toy-puff p1"></span>' +
        '<span class="om-toy-puff p2"></span>' +
        '<span class="om-toy-puff p3"></span>' +
        '<span class="om-toy-speed s1"></span>' +
        '<span class="om-toy-speed s2"></span>' +
        '<div class="om-toy-chassis">' +
          '<img class="om-toy-rider-img" src="/assets/chatbot-rider-toy.png?v=2" alt="Otwo Ride Assistant" />' +
          '<svg class="om-toy-fx-svg" viewBox="0 0 244 320" overflow="visible">' +
            '<defs>' +
              '<linearGradient id="omBeamGrad" x1="0" y1="0.5" x2="1" y2="0.5">' +
                '<stop offset="0%" stop-color="#FEF08A" stop-opacity="0.72"/>' +
                '<stop offset="100%" stop-color="#FEF08A" stop-opacity="0"/>' +
              '</linearGradient>' +
            '</defs>' +
            /* Headlight Driving Beam */
            '<polygon class="om-toy-beam" points="196,178 292,146 292,232 196,202" fill="url(#omBeamGrad)"/>' +
            /* Spinning Rear Wheel Spokes Overlay (exact center 70, 248) */
            '<g transform="translate(70,248) scale(0.84,1)">' +
              '<g class="om-toy-wheel-spin">' +
                '<circle r="19" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-dasharray="6 6"/>' +
                '<line x1="-16" y1="0" x2="16" y2="0" stroke="rgba(255,255,255,0.58)" stroke-width="1.8"/>' +
                '<line x1="0" y1="-16" x2="0" y2="16" stroke="rgba(255,255,255,0.58)" stroke-width="1.8"/>' +
                '<line x1="-11" y1="-11" x2="11" y2="11" stroke="rgba(255,255,255,0.42)" stroke-width="1.5"/>' +
                '<line x1="11" y1="-11" x2="-11" y2="11" stroke="rgba(255,255,255,0.42)" stroke-width="1.5"/>' +
              '</g>' +
            '</g>' +
            /* Spinning Front Wheel Spokes Overlay (exact center 196, 268) */
            '<g transform="translate(196,268) scale(0.84,1)">' +
              '<g class="om-toy-wheel-spin">' +
                '<circle r="24" fill="none" stroke="rgba(255,255,255,0.26)" stroke-width="2.2" stroke-dasharray="7 7"/>' +
                '<line x1="-21" y1="0" x2="21" y2="0" stroke="rgba(255,255,255,0.62)" stroke-width="2"/>' +
                '<line x1="0" y1="-21" x2="0" y2="21" stroke="rgba(255,255,255,0.62)" stroke-width="2"/>' +
                '<line x1="-15" y1="-15" x2="15" y2="15" stroke="rgba(255,255,255,0.45)" stroke-width="1.6"/>' +
                '<line x1="15" y1="-15" x2="-15" y2="15" stroke="rgba(255,255,255,0.45)" stroke-width="1.6"/>' +
              '</g>' +
            '</g>' +
          '</svg>' +
        '</div>' +
      '</div>';
    var toyAvatarHtml = '<img class="om-chat-avatar-img" src="/assets/chatbot-rider-toy.png" alt="Otwo" />';
    var sendSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>';

    var wrap = document.createElement("div");
    wrap.innerHTML =
      '<div class="om-peek-wrap" id="omPeekWrap">' +
        '<div class="om-peek-bubble" id="omPeekBubble">Need a ride? Ask me!</div>' +
        '<button type="button" class="om-chat-fab" id="omChatFab" aria-label="Open Otwo Ride Assistant">' +
          toyLauncherHtml +
        '</button>' +
      '</div>' +
      '<div class="om-chat-win" id="omChatWin" role="dialog" aria-label="Otwo 24x7 Ride Assistant">' +
        '<div class="om-chat-head">' +
          '<div class="om-chat-brand">' +
            '<div class="om-chat-avatar">' + toyAvatarHtml + '</div>' +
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

    var chatSid = '';
    try {
      chatSid = sessionStorage.getItem('otwo_chat_sid') || ('CHAT-' + Math.random().toString(36).slice(2, 7).toUpperCase());
      sessionStorage.setItem('otwo_chat_sid', chatSid);
    } catch (_) {
      chatSid = 'CHAT-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    }

    function getChatUserInfo(msgText) {
      var name = 'Guest Visitor', phone = '', email = '';
      try {
        var c = JSON.parse(localStorage.getItem('otwo_customer') || 'null');
        if (c) {
          if (c.name) name = c.name;
          if (c.phone) phone = c.phone;
          if (c.email) email = c.email;
        }
        var savedPhone = sessionStorage.getItem('otwo_chat_phone') || '';
        var savedEmail = sessionStorage.getItem('otwo_chat_email') || '';
        if (!phone && savedPhone) phone = savedPhone;
        if (!email && savedEmail) email = savedEmail;
      } catch (_) {}
      var emMatch = (msgText || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      if (emMatch) {
        email = emMatch[0];
        try { sessionStorage.setItem('otwo_chat_email', email); } catch (_) {}
      }
      var phMatch = (msgText || '').match(/(?:\+?91[\s-]?)?[6-9]\d{9}/);
      if (phMatch) {
        phone = phMatch[0].replace(/\s+/g, '');
        try { sessionStorage.setItem('otwo_chat_phone', phone); } catch (_) {}
      }
      return { name: name, phone: phone, email: email };
    }

    function handleUserQuery(text) {
      var clean = (text || "").trim();
      if (!clean) return;
      addMsg("user", clean);
      var r = getReply(clean);
      var who = getChatUserInfo(clean);
      fetch('/api/chat/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: chatSid,
          user_name: who.name,
          user_phone: who.phone,
          user_email: who.email,
          user_message: clean,
          bot_reply: r.text,
          source_page: window.location.pathname || '/'
        })
      }).catch(function () {});
      setTimeout(function () {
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

    // Keep the 3D bike boy cleanly parked & gently cruising in place at the bottom-right corner
    var toyStage = document.getElementById("omToyStage");
    if (toyStage) {
      toyStage.style.setProperty("--toy-flip", "-1");
      toyStage.classList.add("riding");
    }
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
