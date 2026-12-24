(function () {
  function initUI() {
    // Reading progress bar
    if (!document.getElementById('otwo26-progress')) {
      const bar = document.createElement('div');
      bar.id = 'otwo26-progress';
      document.body.appendChild(bar);

      const topBtn = document.createElement('button');
      topBtn.id = 'otwo26-top';
      topBtn.title = 'Back to top';
      topBtn.innerHTML = '&#8593;';
      topBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
      document.body.appendChild(topBtn);

      window.addEventListener('scroll', () => {
        const y = window.scrollY || 0;
        const h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.width = h > 0 ? Math.min(100, (y / h) * 100) + '%' : '0%';
        topBtn.classList.toggle('show', y > 380);
        const hdr = document.querySelector('header');
        if (hdr) hdr.classList.toggle('otwo26-scrolled', y > 36);
      }, { passive: true });
    }

    // Floating Top-Right Header Login Icon (like Sarath Cabs user icon!) + Real WhatsApp OTP Login Modal
    function initHeaderLogin() {
      if (document.getElementById('otwo-login-icon')) return;
      const getCust = () => {
        try { return JSON.parse(localStorage.getItem('otwo_customer') || 'null'); } catch (_) { return null; }
      };

      // Style for icon + modal
      const st = document.createElement('style');
      st.textContent = `
        #otwo-login-icon {
          position: fixed; top: 18px; right: 20px; z-index: 99990;
          height: 36px; min-width: 36px; padding: 0 4px;
          border: none; border-radius: 0;
          background: transparent;
          color: #ffffff;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          font-weight: 600; font-size: 13px;
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          cursor: pointer; box-shadow: none;
          text-shadow: 0 1px 6px rgba(0,0,0,0.45);
          transition: opacity 0.2s ease, transform 0.2s ease;
        }
        #otwo-login-icon:hover { opacity: 0.78; transform: scale(1.06); }
        #otwo-login-icon.logged { background: transparent; color: #ffffff; }
        #otwo-auth-bg {
          position: fixed; inset: 0; z-index: 99998; background: rgba(15,23,42,0.68);
          display: none; align-items: center; justify-content: center; padding: 16px;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        #otwo-auth-bg.open { display: flex; }
        #otwo-auth-card {
          background: #fff; color: #0f172a; border-radius: 18px;
          max-width: 400px; width: 100%; padding: 26px; position: relative;
          box-shadow: 0 24px 60px rgba(0,0,0,0.4);
        }
        #otwo-auth-card h3 { margin: 0 0 6px; font-family: 'Montserrat', sans-serif; font-weight: 700; font-size: 21px; color: #0f172a; letter-spacing: -0.02em; }
        #otwo-auth-card p { margin: 0 0 16px; font-size: 13px; color: #64748b; }
        #otwo-auth-card label { display: block; font-size: 12px; font-weight: 700; color: #334155; margin: 10px 0 5px; }
        #otwo-auth-card input {
          width: 100%; padding: 11px 12px; border: 1px solid #cbd5e1; border-radius: 10px;
          font-size: 14px; font-family: inherit; box-sizing: border-box;
        }
        #otwo-auth-card .oa-btn {
          width: 100%; margin-top: 14px; padding: 12px; border: none; border-radius: 999px;
          background: linear-gradient(135deg, #0f5132, #047857); color: #fff;
          font-weight: 700; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer;
        }
        #otwo-auth-card .oa-btn.amber { background: linear-gradient(135deg, #f59e0b, #d97706); color: #0f172a; }
        #otwo-auth-card .oa-btn.ghost { background: #f1f5f9; color: #334155; }
        #otwo-auth-close { position: absolute; right: 14px; top: 10px; background: none; border: none; font-size: 24px; cursor: pointer; color: #64748b; }
        #otwo-auth-msg { font-size: 12.5px; margin-top: 10px; padding: 8px 10px; border-radius: 8px; display: none; }
        #otwo-auth-msg.ok { display: block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
        #otwo-auth-msg.err { display: block; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
      `;
      document.head.appendChild(st);

      const btn = document.createElement('button');
      btn.id = 'otwo-login-icon';
      btn.type = 'button';
      btn.title = 'Login / Account';
      document.body.appendChild(btn);

      const bg = document.createElement('div');
      bg.id = 'otwo-auth-bg';
      bg.innerHTML = `
        <div id="otwo-auth-card">
          <button id="otwo-auth-close" type="button">&times;</button>
          <div id="otwo-auth-loggedout">
            <h3>Login to Continue</h3>
            <p>Enter your WhatsApp number to receive a one-time password (OTP).</p>
            <label>Name (optional)</label>
            <input id="oa-name" type="text" placeholder="Your name" />
            <label>WhatsApp Number</label>
            <input id="oa-phone" type="tel" placeholder="+91 9876543210" />
            <button id="oa-send" class="oa-btn" type="button">Send OTP</button>
            <div id="oa-step2" style="display:none;margin-top:10px;">
              <label>Enter 6-digit OTP</label>
              <input id="oa-otp" type="text" maxlength="6" placeholder="123456" />
              <button id="oa-verify" class="oa-btn amber" type="button">Verify &amp; Login</button>
            </div>
            <div id="otwo-auth-msg"></div>
            <div style="text-align:center;margin-top:14px;font-size:12px;">
              <a href="/admin" style="color:#0f5132;font-weight:700;text-decoration:none;">Super Admin Login &rarr;</a>
            </div>
          </div>
          <div id="otwo-auth-loggedin" style="display:none;">
            <h3 id="oa-user-title">Welcome!</h3>
            <p id="oa-user-phone"></p>
            <a href="/booking" class="oa-btn" style="display:block;text-align:center;text-decoration:none;">Book a Trip</a>
            <a href="/admin" class="oa-btn ghost" style="display:block;text-align:center;text-decoration:none;margin-top:8px;">Super Admin Panel</a>
            <button id="oa-logout" class="oa-btn ghost" type="button" style="color:#b91c1c;">Logout</button>
          </div>
        </div>
      `;
      document.body.appendChild(bg);

      const userSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
      function refreshBtn() {
        const c = getCust();
        if (c && c.token) {
          btn.classList.add('logged');
          btn.innerHTML = `${userSvg}`;
          btn.title = `Logged in as ${c.name || 'Rider'} (${c.phone})`;
          document.getElementById('otwo-auth-loggedout').style.display = 'none';
          document.getElementById('otwo-auth-loggedin').style.display = 'block';
          document.getElementById('oa-user-title').textContent = `Hi, ${c.name || 'Rider'}!`;
          document.getElementById('oa-user-phone').textContent = `Verified WhatsApp: ${c.phone}`;
        } else {
          btn.classList.remove('logged');
          btn.innerHTML = `${userSvg}`;
          document.getElementById('otwo-auth-loggedout').style.display = 'block';
          document.getElementById('otwo-auth-loggedin').style.display = 'none';
        }
      }
      refreshBtn();

      const msgEl = document.getElementById('otwo-auth-msg');
      const showMsg = (txt, isErr) => { msgEl.textContent = txt; msgEl.className = isErr ? 'err' : 'ok'; };

      btn.onclick = () => { refreshBtn(); bg.classList.add('open'); };
      document.getElementById('otwo-auth-close').onclick = () => bg.classList.remove('open');
      bg.onclick = (e) => { if (e.target === bg) bg.classList.remove('open'); };

      document.getElementById('oa-send').onclick = async () => {
        const phone = document.getElementById('oa-phone').value.trim();
        if (phone.length < 10) return showMsg('Enter a valid WhatsApp number.', true);
        const r = await fetch('/api/auth/send-otp', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone })
        });
        const j = await r.json();
        if (!j.ok) return showMsg(j.error || 'Could not send OTP.', true);
        document.getElementById('oa-step2').style.display = 'block';
        showMsg(j.whatsappSent ? `OTP sent to ${phone} on WhatsApp!` : (j.demoOtp ? `Demo OTP: ${j.demoOtp}` : j.message), false);
      };

      document.getElementById('oa-verify').onclick = async () => {
        const phone = document.getElementById('oa-phone').value.trim();
        const otp = document.getElementById('oa-otp').value.trim();
        const name = document.getElementById('oa-name').value.trim();
        const r = await fetch('/api/auth/verify-otp', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, otp, name })
        });
        const j = await r.json();
        if (!j.ok) return showMsg(j.error || 'Invalid OTP.', true);
        localStorage.setItem('otwo_customer', JSON.stringify({ token: j.token, ...j.customer }));
        refreshBtn();
        showMsg('Logged in successfully!', false);
        setTimeout(() => bg.classList.remove('open'), 700);
      };

      document.getElementById('oa-logout').onclick = () => {
        localStorage.removeItem('otwo_customer');
        refreshBtn();
      };
    }

    initHeaderLogin();

    // Smooth scroll reveal on all content sections & cards (NEVER touch header or hero video!)
    if ('IntersectionObserver' in window) {
      const els = document.querySelectorAll(
        '.elementor:not(header .elementor) .elementor-column > .elementor-widget-wrap, ' +
        '.elementor:not(header .elementor) .elementor-icon-box-wrapper, ' +
        '.elementor:not(header .elementor) .elementor-cta'
      );
      const io = new IntersectionObserver((entries) => {
        entries.forEach((ent) => {
          if (ent.isIntersecting) {
            ent.target.classList.add('in');
            io.unobserve(ent.target);
          }
        });
      }, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });

      els.forEach((el) => {
        if (el.closest('header') || el.closest('.elementor-section:has(.elementor-background-video-container)')) return;
        el.classList.add('otwo26-reveal');
        io.observe(el);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }
})();
