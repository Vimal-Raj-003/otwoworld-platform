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

    // Full-Page Living 4K Ambient Video Background on all 9 Itinerary Pages (immersive feel while scrolling to Book Now!)
    const ITIN_VIDEOS = {
      '/mustang-nepal':         { vid: 'E5_ywHYkp2A', start: 35 },
      '/bhubhu-nepal':          { vid: '6Y-ttPRvwq8', start: 30 },
      '/darjeeling-west-bengal':{ vid: 'E5_ywHYkp2A', start: 110 },
      '/cherrapunji-meghalaya': { vid: 'VvIDfxrtcG8', start: 25 },
      '/kaho-arunachal-pradesh':{ vid: 'unMH0lnIZJM', start: 45 },
      '/majuli-assam':          { vid: 'unMH0lnIZJM', start: 130 },
      '/kaziranga-assam':       { vid: 'VvIDfxrtcG8', start: 80 },
      '/sakleshpur-karnataka':  { vid: 'VvIDfxrtcG8', start: 40 },
      '/masinagudi-tamil-nadu': { vid: 'VvIDfxrtcG8', start: 120 }
    };
    const matchedItin = ITIN_VIDEOS[path];
    if (matchedItin && !document.getElementById('omLiveBgWrap')) {
      document.body.classList.add('om-immersive-bg');
      const bgWrap = document.createElement('div');
      bgWrap.id = 'omLiveBgWrap';
      bgWrap.className = 'om-live-bg-wrap';
      bgWrap.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${matchedItin.vid}?autoplay=1&mute=1&loop=1&playlist=${matchedItin.vid}&start=${matchedItin.start}&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&rel=0&playsinline=1&showinfo=0" title="Live destination ride backdrop" allow="autoplay; encrypted-media"></iframe>`;
      document.body.prepend(bgWrap);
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
