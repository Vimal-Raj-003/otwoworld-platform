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

    // Full-Page Living Multi-Scene Cinematic Motion Background on all 9 Itinerary Pages (ZERO YouTube = ZERO |< || >| icons ever!)
    const ITIN_SCENES = {
      '/mustang-nepal':         ['/assets/2024_04_gs4skqpuhhk41-scaled.jpg', '/assets/hero-ride-snow.jpg', '/assets/prep-expedition-bike.jpg', '/assets/2024_04_62c4e8b87c9c992f021a00f221942692.jpg'],
      '/bhubhu-nepal':          ['/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg', '/assets/prep-expedition-bike.jpg', '/assets/2024_04_gs4skqpuhhk41-scaled.jpg'],
      '/darjeeling-west-bengal':['/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-12.30.08-AM-1-qmt3x1zymaferf1eqfz8ze053o57j7metzv90sakks.jpeg', '/assets/2024_04_gs4skqpuhhk41-scaled.jpg', '/assets/hero-ride-snow.jpg'],
      '/cherrapunji-meghalaya': ['/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg', '/assets/2024_04_1636477717_evjc847vgaelyp2.jpg', '/assets/2024_12_IMG_5107-1536x1024.jpg'],
      '/kaho-arunachal-pradesh':['/assets/2024_04_1636477717_evjc847vgaelyp2.jpg', '/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg', '/assets/prep-expedition-bike.jpg'],
      '/majuli-assam':          ['/assets/elementor_thumbs_1567509923_illlll-qmvkmc7ej7sj12m779ao82p8cyuu9lqiva5varkw4s.jpg', '/assets/2024_12_IMG_5107-1536x1024.jpg', '/assets/2024_04_1636477717_evjc847vgaelyp2.jpg'],
      '/kaziranga-assam':       ['/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-1.10.08-AM-5-qmt5t7aq3vpsho1uswfir6x7jc97l85u7akjkz91gs.jpeg', '/assets/2024_12_IMG_5107-1536x1024.jpg', '/assets/2024_04_120151129044132192259-1536x1024-1.jpg'],
      '/sakleshpur-karnataka':  ['/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg', '/assets/hero-ride-valley.jpg', '/assets/2024_12_IMG_5107-1536x1024.jpg'],
      '/masinagudi-tamil-nadu': ['/assets/elementor_thumbs_R-7-qmw005q3a3xhm05ua5ecttjcgv5chjd3cfpxmwfc18.jpeg', '/assets/2024_04_120151129044132192259-1536x1024-1.jpg', '/assets/hero-ride-valley.jpg']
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
        div.innerHTML = `<img src="${src}" alt="" style="width:100%;height:100%;object-fit:cover;animation:omExpGlide 14s ease-in-out infinite alternate;" />`;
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
})();
