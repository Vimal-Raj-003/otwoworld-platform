(function () {
  function showToast(msg, isError) {
    let el = document.getElementById('otwo-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'otwo-toast';
      el.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:999999;max-width:360px;padding:14px 18px;border-radius:10px;font-family:Roboto,sans-serif;font-size:14px;color:#fff;box-shadow:0 12px 32px rgba(0,0,0,0.35);transition:all 0.25s ease;opacity:0;transform:translateY(10px);';
      document.body.appendChild(el);
    }
    el.style.background = isError ? '#b91c1c' : '#0f766e';
    el.textContent = msg;
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
    clearTimeout(window.__otwoToastTimer);
    window.__otwoToastTimer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
    }, 4500);
  }

  // Inject matching "BOOK NOW" button right next to every "VIEW ITINERARY" button (Image 2!)
  function addBookNowButtons() {
    document.querySelectorAll('a.elementor-button, a').forEach(a => {
      const txt = (a.textContent || '').trim().toUpperCase();
      if (txt !== 'VIEW ITINERARY') return;
      if (a.dataset.otwoBookAdded) return;
      a.dataset.otwoBookAdded = '1';

      const href = (a.getAttribute('href') || '').replace(/^\/+|\/+$/g, '');
      const slug = href || 'sakleshpur-karnataka';

      // Ensure parent aligns buttons side by side cleanly
      const wrap = a.closest('.elementor-button-wrapper') || a.parentElement;
      if (!wrap) return;

      wrap.style.display = 'inline-flex';
      wrap.style.alignItems = 'center';
      wrap.style.justifyContent = 'center';
      wrap.style.gap = '10px';
      wrap.style.flexWrap = 'wrap';
      wrap.style.width = '100%';

      const book = document.createElement('a');
      book.href = `/booking?trip=${encodeURIComponent(slug)}`;
      book.textContent = 'BOOK NOW';
      book.className = 'elementor-button elementor-size-sm otwo-book-btn';
      book.style.cssText = 'background:#2563eb;color:#fff;font-weight:700;font-size:13px;letter-spacing:0.04em;padding:12px 22px;border-radius:4px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;transition:all 0.2s ease;box-shadow:0 4px 12px rgba(37,99,235,0.35);';
      book.onmouseenter = () => { book.style.background = '#1d4ed8'; book.style.transform = 'translateY(-1px)'; };
      book.onmouseleave = () => { book.style.background = '#2563eb'; book.style.transform = 'translateY(0)'; };

      a.insertAdjacentElement('afterend', book);
    });
  }

  // Intercept form submissions -> route to Rust + SQLite backend
  document.addEventListener('submit', async function (e) {
    const form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    if (form.id === 'otwo-booking-form') return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const fd = new FormData(form);
    const data = {};
    for (const [k, v] of fd.entries()) data[k] = v;

    const inputs = form.querySelectorAll('input, textarea, select');
    inputs.forEach(inp => {
      const ph = (inp.placeholder || inp.getAttribute('aria-label') || '').toLowerCase();
      const val = (inp.value || '').trim();
      if (!val) return;
      if (inp.type === 'email' || ph.includes('email')) data.email = data.email || val;
      else if (inp.type === 'tel' || ph.includes('phone') || ph.includes('number')) data.phone = data.phone || val;
      else if (ph.includes('name') && !ph.includes('country')) data.name = data.name || val;
      else if (ph.includes('country')) data.country = data.country || val;
      else if (ph.includes('group') || ph.includes('size')) data.group_size = data.group_size || val;
      else if (inp.tagName === 'TEXTAREA' || ph.includes('message') || ph.includes('comment')) data.message = data.message || val;
    });

    const isNewsletter = inputs.length <= 2 && !data.name && !data.message && Boolean(data.email);
    const endpoint = isNewsletter ? '/api/newsletter' : '/api/contact';
    data.source_page = window.location.pathname;

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const json = await resp.json();
      showToast(json.ok ? (json.message || 'Saved successfully!') : (json.error || 'Please check details.'), !json.ok);
      if (json.ok) form.reset();
    } catch (err) {
      showToast('Server error. Please try again.', true);
    }
  }, true);

  // Route Hero "BOOK NOW" / "Book This Tour" buttons straight to /booking
  document.addEventListener('click', function (e) {
    const a = e.target.closest('a, button');
    if (!a || a.classList.contains('otwo-book-btn')) return;
    const text = (a.textContent || '').trim().toUpperCase();
    const href = (a.getAttribute('href') || '').trim();
    if ((text.startsWith('BOOK NOW') || text === 'BOOK THIS TOUR') && (href === '#' || href === '' || a.tagName === 'BUTTON')) {
      e.preventDefault();
      const slug = window.location.pathname.replace(/^\/+|\/+$/g, '') || 'sakleshpur-karnataka';
      window.location.href = `/booking?trip=${encodeURIComponent(slug)}`;
    }
  });

  // Minimal pure-white Login Icon (exact spot beside CONTACT US — ZERO other frontend changes!)
  function initMinimalLoginIcon() {
    if (document.getElementById('otwo-hdr-login')) return;
    const getCust = () => { try { return JSON.parse(localStorage.getItem('otwo_customer') || 'null'); } catch (_) { return null; } };

    const st = document.createElement('style');
    st.textContent = `
      #otwo-hdr-login {
        position: fixed; top: 20px; right: 26px; z-index: 99990;
        background: transparent; border: none; padding: 4px;
        color: #ffffff; cursor: pointer; display: inline-flex;
        align-items: center; justify-content: center;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      #otwo-hdr-login:hover { opacity: 0.78; transform: scale(1.08); }
      #otwo-auth-bg {
        position: fixed; inset: 0; z-index: 99998; background: rgba(0,0,0,0.68);
        display: none; align-items: center; justify-content: center; padding: 16px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      #otwo-auth-bg.open { display: flex; }
      #otwo-auth-card {
        background: #fff; color: #111; border-radius: 14px; max-width: 390px;
        width: 100%; padding: 24px; position: relative; box-shadow: 0 20px 50px rgba(0,0,0,0.4);
      }
      #otwo-auth-card h3 { margin: 0 0 6px; font-size: 20px; color: #111; }
      #otwo-auth-card p { margin: 0 0 14px; font-size: 13px; color: #555; }
      #otwo-auth-card label { display: block; font-size: 12px; font-weight: 600; margin: 10px 0 4px; color: #333; }
      #otwo-auth-card input { width: 100%; padding: 10px 12px; border: 1px solid #ccc; border-radius: 8px; font-size: 14px; box-sizing: border-box; }
      #otwo-auth-card .oa-btn { width: 100%; margin-top: 12px; padding: 11px; border: none; border-radius: 8px; background: #1a1a1a; color: #fff; font-weight: 700; cursor: pointer; }
      #otwo-auth-card .oa-btn.ylw { background: #edc100; color: #111; }
      #otwo-auth-close { position: absolute; right: 12px; top: 8px; background: none; border: none; font-size: 24px; cursor: pointer; color: #666; }
      #otwo-auth-msg { display: none; margin-top: 10px; padding: 8px 10px; border-radius: 6px; font-size: 12.5px; }
      #otwo-auth-msg.ok { display: block; background: #ecfdf5; color: #065f46; }
      #otwo-auth-msg.err { display: block; background: #fef2f2; color: #b91c1c; }
    `;
    document.head.appendChild(st);

    const btn = document.createElement('button');
    btn.id = 'otwo-hdr-login';
    btn.type = 'button';
    btn.title = 'Login';
    btn.setAttribute('aria-label', 'Login');
    btn.innerHTML = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    document.body.appendChild(btn);

    const bg = document.createElement('div');
    bg.id = 'otwo-auth-bg';
    bg.innerHTML = `
      <div id="otwo-auth-card">
        <button id="otwo-auth-close" type="button">&times;</button>
        <div id="oa-out">
          <h3>Login to Continue</h3>
          <p>Enter your WhatsApp number to receive a one-time password (OTP).</p>
          <label>Name (optional)</label>
          <input id="oa-name" type="text" placeholder="Your name" />
          <label>WhatsApp Number</label>
          <input id="oa-phone" type="tel" placeholder="+91 9876543210" />
          <button id="oa-send" class="oa-btn" type="button">Send OTP</button>
          <div id="oa-s2" style="display:none;">
            <label>Enter 6-digit OTP</label>
            <input id="oa-otp" type="text" maxlength="6" placeholder="123456" />
            <button id="oa-verify" class="oa-btn ylw" type="button">Verify &amp; Login</button>
          </div>
          <div id="otwo-auth-msg"></div>
          <div style="text-align:center;margin-top:12px;font-size:12px;">
            <a href="/admin" style="color:#1a1a1a;font-weight:700;">Super Admin Login &rarr;</a>
          </div>
        </div>
        <div id="oa-in" style="display:none;">
          <h3 id="oa-title">Welcome!</h3>
          <p id="oa-sub"></p>
          <a href="/booking" class="oa-btn ylw" style="display:block;text-align:center;text-decoration:none;">Book a Trip</a>
          <a href="/admin" class="oa-btn" style="display:block;text-align:center;text-decoration:none;">Super Admin Panel</a>
          <button id="oa-logout" class="oa-btn" type="button" style="background:#eee;color:#b91c1c;">Logout</button>
        </div>
      </div>
    `;
    document.body.appendChild(bg);

    const msgEl = document.getElementById('otwo-auth-msg');
    const showMsg = (t, e) => { msgEl.textContent = t; msgEl.className = e ? 'err' : 'ok'; };
    function sync() {
      const c = getCust();
      document.getElementById('oa-out').style.display = c?.token ? 'none' : 'block';
      document.getElementById('oa-in').style.display = c?.token ? 'block' : 'none';
      if (c?.token) {
        btn.title = `Logged in as ${c.name || 'Rider'} (${c.phone})`;
        document.getElementById('oa-title').textContent = `Hi, ${c.name || 'Rider'}!`;
        document.getElementById('oa-sub').textContent = `Verified WhatsApp: ${c.phone}`;
      } else btn.title = 'Login';
    }
    sync();

    btn.onclick = () => { sync(); bg.classList.add('open'); };
    document.getElementById('otwo-auth-close').onclick = () => bg.classList.remove('open');
    bg.onclick = (e) => { if (e.target === bg) bg.classList.remove('open'); };
    document.getElementById('oa-send').onclick = async () => {
      const phone = document.getElementById('oa-phone').value.trim();
      if (phone.length < 10) return showMsg('Enter a valid WhatsApp number.', true);
      const r = await fetch('/api/auth/send-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }) });
      const j = await r.json();
      if (!j.ok) return showMsg(j.error || 'OTP failed', true);
      document.getElementById('oa-s2').style.display = 'block';
      showMsg(j.whatsappSent ? `OTP sent to WhatsApp ${phone}!` : j.message, false);
    };
    document.getElementById('oa-verify').onclick = async () => {
      const phone = document.getElementById('oa-phone').value.trim();
      const otp = document.getElementById('oa-otp').value.trim();
      const name = document.getElementById('oa-name').value.trim();
      const r = await fetch('/api/auth/verify-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, otp, name }) });
      const j = await r.json();
      if (!j.ok) return showMsg(j.error || 'Invalid OTP', true);
      localStorage.setItem('otwo_customer', JSON.stringify({ token: j.token, ...j.customer }));
      sync();
      showMsg('Logged in successfully!', false);
      setTimeout(() => bg.classList.remove('open'), 700);
    };
    document.getElementById('oa-logout').onclick = () => { localStorage.removeItem('otwo_customer'); sync(); };
  }

  // Restyle the 4 Home pillar cards (IMMERSIVE / SUSTAINABLE / CURATED / CUSTOMISED)
  // to the exact diagonal leaf/capsule shape with super-clear bike/leaf/hand/handshake icons!
  function stylePillarLeafCards() {
    if (window.location.pathname !== '/' && window.location.pathname !== '/home') return;
    if (document.getElementById('otwo-pillar-leaf-css')) return;
    const st = document.createElement('style');
    st.id = 'otwo-pillar-leaf-css';
    st.textContent = `
      /* Remove flat white section background behind the 4 cards */
      .elementor-section:has(.elementskit-infobox) {
        background: #141414 !important;
        padding-top: 34px !important;
        padding-bottom: 34px !important;
      }
      .elementor-column:has(.elementskit-infobox) > .elementor-widget-wrap {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        padding: 8px !important;
      }
      /* Exact diagonal leaf/capsule shape (compact, tight alignment, zero extra space!) */
      .elementskit-infobox {
        background: linear-gradient(145deg, #242424 0%, #161616 100%) !important;
        border: 1.5px solid rgba(237, 193, 0, 0.45) !important;
        border-radius: 52px 14px 52px 14px !important;
        padding: 18px 20px 18px 24px !important;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.36) !important;
        transition: transform 0.25s ease, border-color 0.25s ease !important;
        height: 100% !important;
        display: flex !important;
        align-items: center !important;
        gap: 13px !important;
      }
      .elementskit-infobox:hover {
        transform: translateY(-4px) !important;
        border-color: #edc100 !important;
      }
      .elementskit-infobox .elementskit-box-header {
        flex-shrink: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .elementskit-infobox .elementskit-info-box-icon {
        width: 44px !important;
        height: 44px !important;
        min-width: 44px !important;
        border-radius: 50% !important;
        background: #edc100 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-shadow: 0 4px 14px rgba(237, 193, 0, 0.35) !important;
      }
      .elementskit-infobox svg.elementkit-infobox-icon {
        width: 22px !important;
        height: 22px !important;
        fill: #141414 !important;
        color: #141414 !important;
        opacity: 1 !important;
      }
      .elementskit-infobox .box-body { text-align: left !important; }
      .elementskit-infobox .elementskit-info-box-title {
        color: #edc100 !important;
        font-size: 13.5px !important;
        font-weight: 800 !important;
        letter-spacing: 0.08em !important;
        margin: 0 0 4px !important;
        padding: 0 !important;
      }
      .elementskit-infobox .box-body p {
        color: #e5e7eb !important;
        font-size: 12px !important;
        line-height: 1.45 !important;
        margin: 0 !important;
        opacity: 1 !important;
      }

      /* ===== IMAGE 2 DOME / ARCH SHAPE FOR ALL 9 GUIDED TRIP CARDS ===== */
      .elementor-column:has(.elementskit-info-image-box) {
        padding: 10px !important;
        border: none !important;
        background: transparent !important;
        box-shadow: none !important;
      }
      .elementor-column:has(.elementskit-info-image-box) > .elementor-widget-wrap,
      .elementor-widget-elementskit-image-box,
      .elementor-widget-elementskit-image-box .elementor-widget-container {
        border: none !important;
        background: transparent !important;
        box-shadow: none !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .elementskit-info-image-box {
        position: relative !important;
        height: 410px !important;
        border-radius: 220px 220px 18px 18px !important;
        overflow: hidden !important;
        border: 1.5px solid rgba(237, 193, 0, 0.38) !important;
        box-shadow: 0 14px 34px rgba(0, 0, 0, 0.42) !important;
        background: #141414 !important;
        display: block !important;
        padding: 0 !important;
        margin: 0 !important;
        transition: transform 0.3s ease, border-color 0.3s ease !important;
      }
      .elementskit-info-image-box:hover {
        transform: translateY(-6px) !important;
        border-color: #edc100 !important;
      }
      /* Kill ugly blue vertical lines & pseudo-elements */
      .elementskit-info-image-box::before,
      .elementskit-info-image-box::after,
      .elementskit-info-image-box .elementskit-box-body::before,
      .elementskit-info-image-box .elementskit-box-body::after,
      .elementskit-info-image-box .elementskit-box-content::before,
      .elementskit-info-image-box .elementskit-box-content::after,
      .elementskit-info-image-box .ekit-image-box-body::before,
      .elementskit-info-image-box .ekit-image-box-body::after {
        display: none !important;
        content: none !important;
        border: none !important;
        width: 0 !important;
      }
      /* Full-bleed crisp photo inside the arch */
      .elementskit-info-image-box .elementskit-box-header {
        position: absolute !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        z-index: 0 !important;
      }
      .elementskit-info-image-box .elementskit-box-header img {
        width: 100% !important;
        height: 100% !important;
        object-fit: cover !important;
        object-position: center !important;
        border-radius: 0 !important;
        transition: transform 0.6s ease !important;
      }
      .elementskit-info-image-box:hover .elementskit-box-header img {
        transform: scale(1.06) !important;
      }
      /* Smooth bottom dark scrim over photo so white text pops clearly */
      .elementskit-info-image-box .elementskit-box-body {
        position: absolute !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        z-index: 2 !important;
        padding: 68px 16px 18px !important;
        margin: 0 !important;
        background: linear-gradient(180deg, rgba(12,12,12,0) 0%, rgba(12,12,12,0.72) 38%, rgba(12,12,12,0.95) 100%) !important;
        border: none !important;
        text-align: center !important;
      }
      .elementskit-info-image-box .elementskit-info-box-title {
        color: #ffffff !important;
        font-size: 15.5px !important;
        font-weight: 800 !important;
        letter-spacing: 0.05em !important;
        margin: 0 0 6px !important;
        padding: 0 !important;
        text-shadow: 0 2px 10px rgba(0,0,0,0.6) !important;
      }
      /* Compact 2-line description (no wasted space!) */
      .elementskit-info-image-box .elementskit-box-style-content {
        color: rgba(255,255,255,0.85) !important;
        font-size: 12px !important;
        line-height: 1.45 !important;
        margin: 0 0 12px !important;
        padding: 0 4px !important;
        display: -webkit-box !important;
        -webkit-line-clamp: 2 !important;
        -webkit-box-orient: vertical !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      .elementskit-info-image-box .elementskit-box-footer {
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
      }
      /* Compact side-by-side PILL buttons (NOT rectangles!) */
      .elementskit-info-image-box .btn-wraper {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 8px !important;
        width: 100% !important;
      }
      .elementskit-info-image-box a.elementskit-btn,
      .elementskit-info-image-box a.otwo-book-btn {
        flex: 1 1 0 !important;
        min-width: 0 !important;
        padding: 9px 10px !important;
        border-radius: 999px !important;
        font-size: 10px !important;
        font-weight: 800 !important;
        letter-spacing: 0.06em !important;
        text-transform: uppercase !important;
        white-space: nowrap !important;
        line-height: 1 !important;
        text-decoration: none !important;
        border: none !important;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3) !important;
        transition: transform 0.2s ease, filter 0.2s ease !important;
      }
      .elementskit-info-image-box a.elementskit-btn {
        background: #edc100 !important;
        color: #141414 !important;
      }
      .elementskit-info-image-box a.otwo-book-btn {
        background: #ffffff !important;
        color: #141414 !important;
      }
      .elementskit-info-image-box a.elementskit-btn:hover,
      .elementskit-info-image-box a.otwo-book-btn:hover {
        transform: translateY(-2px) !important;
        filter: brightness(1.06) !important;
      }
    `;
    document.head.appendChild(st);
  }

  // Surgical restyle of "GOOD MOTORCYCLE TOURS BEGIN WITH GREAT PREP" section:
  // Full-bleed green mountain background (NO blue!) + clean right-side rectangle car+bikes photo (NO white frame!) + rounded pill CTA
  function stylePrepSection() {
    if (window.location.pathname !== '/' && window.location.pathname !== '/home') return;
    const allSecs = document.querySelectorAll('section.elementor-top-section');
    let targetSec = null;
    for (const s of allSecs) {
      if ((s.textContent || '').toUpperCase().includes('GOOD MOTORCYCLE TOURS BEGIN')) {
        targetSec = s;
        break;
      }
    }
    if (!targetSec || targetSec.dataset.otwoPrepStyled) return;
    targetSec.dataset.otwoPrepStyled = '1';
    targetSec.classList.add('otwo-prep-section');

    const st = document.createElement('style');
    st.id = 'otwo-prep-css';
    st.textContent = `
      .otwo-prep-section {
        position: relative !important;
        background: url('/assets/2024_04_R-9.jpeg') center / cover no-repeat !important;
        padding: 58px 24px !important;
        margin: 0 !important;
        overflow: hidden !important;
      }
      .otwo-prep-section::before {
        content: "" !important;
        position: absolute !important;
        inset: 0 !important;
        background: linear-gradient(90deg, rgba(10,18,12,0.78) 0%, rgba(10,18,12,0.58) 55%, rgba(10,18,12,0.38) 100%) !important;
        z-index: 0 !important;
        pointer-events: none !important;
      }
      .otwo-prep-section > .elementor-container {
        position: relative !important;
        z-index: 2 !important;
        align-items: center !important;
        gap: 32px !important;
      }
      .otwo-prep-section .elementor-background-overlay {
        display: none !important;
      }
      .otwo-prep-section h2,
      .otwo-prep-section .elementor-heading-title {
        color: #ffffff !important;
        text-shadow: 0 3px 16px rgba(0,0,0,0.45) !important;
        margin-bottom: 14px !important;
      }
      .otwo-prep-section p,
      .otwo-prep-section .elementor-widget-text-editor {
        color: rgba(255,255,255,0.92) !important;
        line-height: 1.65 !important;
        text-shadow: 0 2px 10px rgba(0,0,0,0.4) !important;
      }
      /* Round pill yellow button (NO rectangle, NO black border!) */
      .otwo-prep-section a.elementor-button {
        border-radius: 999px !important;
        border: none !important;
        background: #edc100 !important;
        color: #141414 !important;
        font-weight: 800 !important;
        letter-spacing: 0.06em !important;
        padding: 13px 28px !important;
        box-shadow: 0 10px 24px rgba(0,0,0,0.35) !important;
        transition: transform 0.22s ease, filter 0.22s ease !important;
      }
      .otwo-prep-section a.elementor-button:hover {
        transform: translateY(-2px) !important;
        filter: brightness(1.06) !important;
      }
      /* Clean RIGHT column: ONLY the car+bikes forest trail image in a crisp rectangle (NO white frame!) */
      .otwo-prep-section img[src*="2024_04_R-9"],
      .otwo-prep-section img[src*="1636477717_evjc847vgaelyp2"] {
        display: none !important;
      }
      .otwo-prep-section .elementor-widget-image:has(img[src*="2024_04_R-9"]),
      .otwo-prep-section .elementor-widget-image:has(img[src*="1636477717_evjc847vgaelyp2"]) {
        display: none !important;
      }
      .otwo-prep-section .elementor-widget-image:has(img[src*="IMG20231102114358"]) {
        position: static !important;
        margin: 0 !important;
        padding: 0 !important;
        transform: none !important;
      }
      .otwo-prep-section .elementor-widget-image:has(img[src*="IMG20231102114358"]) .elementor-widget-container {
        border: none !important;
        padding: 0 !important;
        background: transparent !important;
        box-shadow: none !important;
      }
      .otwo-prep-section img[src*="IMG20231102114358"] {
        border: none !important;
        border-radius: 14px !important;
        width: 100% !important;
        max-width: 440px !important;
        height: 360px !important;
        object-fit: cover !important;
        object-position: center !important;
        margin-left: auto !important;
        display: block !important;
        box-shadow: 0 20px 46px rgba(0,0,0,0.48) !important;
      }
    `;
    document.head.appendChild(st);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { addBookNowButtons(); initMinimalLoginIcon(); stylePillarLeafCards(); stylePrepSection(); });
  } else {
    addBookNowButtons();
    initMinimalLoginIcon();
    stylePillarLeafCards();
    stylePrepSection();
  }
})();
