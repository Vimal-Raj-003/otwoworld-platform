// Live Frontend Sync for Otwo World (Site Settings + Published Blogs from Super Admin)
(async function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 1. Apply Live Website Settings (Logo, Colors, Section Visibility, Footer Tagline)
  let settings = null;
  try {
    const r = await fetch('/api/site-settings');
    const j = await r.json();
    if (j.ok && j.settings) {
      settings = j.settings;
      if (settings.primary_color) document.documentElement.style.setProperty('--otwo-primary', settings.primary_color);
      if (settings.accent_color) document.documentElement.style.setProperty('--otwo-accent', settings.accent_color);
      if (settings.logo_url) {
        document.querySelectorAll('header img[src*="OTWO-Logo"], .site-logo img, .navbar-brand img').forEach(img => {
          img.src = settings.logo_url;
        });
      }
      if (settings.show_whatsapp_widget === 0) {
        document.querySelectorAll('a[href*="wa.me"], .wa-float, .whatsapp-float').forEach(el => { el.style.display = 'none'; });
      }
      if (settings.show_footer_contact === 0) {
        document.querySelectorAll('footer').forEach(el => { el.style.display = 'none'; });
      }
    }
  } catch (_) {}

  // 2. Render Live Blogs Published from Super Admin on /blogs, /all-about-motorbiking, and /home
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const shouldShowBlogs = (path === '/blogs' || path === '/all-about-motorbiking' || path === '/' || path === '/home');
  if (shouldShowBlogs && (!settings || settings.show_blogs !== 0)) {
    try {
      const br = await fetch('/api/blogs');
      const bj = await br.json();
      if (bj.ok && Array.isArray(bj.blogs) && bj.blogs.length > 0) {
        const sec = document.createElement('section');
        sec.id = 'otwo-live-blogs';
        sec.style.cssText = 'max-width:1180px;margin:40px auto;padding:28px 20px;font-family:Inter,Arial,sans-serif;';
        sec.innerHTML = `
          <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:20px;flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#0ea5a4;">OTWO WORLD JOURNAL</div>
              <h2 style="margin:4px 0 0;font-size:26px;font-weight:800;color:#0d2b38;">Latest Expedition Blogs</h2>
            </div>
            <a href="/booking" style="background:#0c3b4d;color:#fff;text-decoration:none;padding:9px 18px;border-radius:999px;font-size:13px;font-weight:700;">Plan Your Ride →</a>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px;">
            ${bj.blogs.map(b => `
              <article style="background:#fff;border:1px solid #e1ecf2;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(12,59,77,0.07);display:flex;flex-direction:column;">
                <img src="${esc(b.cover_image || '/assets/otwo-ladakh-group.jpg')}" alt="${esc(b.title)}" style="width:100%;height:190px;object-fit:cover;display:block;" />
                <div style="padding:16px 18px;display:flex;flex-direction:column;gap:8px;flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;color:#0ea5a4;gap:6px;flex-wrap:wrap;">
                    <span>${esc(b.category)}${b.featured ? ' · ★ Featured' : ''}</span>
                    <span style="color:#6b8291;">${esc(b.read_time || '4 min read')} · ${esc(b.author)}</span>
                  </div>
                  <h3 style="margin:0;font-size:17px;font-weight:800;color:#0d2b38;line-height:1.3;">${esc(b.title)}</h3>
                  <p style="margin:0;font-size:13px;color:#526978;line-height:1.5;">${esc(b.excerpt || String(b.content || '').slice(0, 140) + '...')}</p>
                  ${b.tags ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:auto;padding-top:6px;">${String(b.tags).split(',').map(t => t.trim()).filter(Boolean).slice(0, 4).map(t => `<span style="background:#edf6fa;color:#0c3b4d;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;">#${esc(t)}</span>`).join('')}</div>` : ''}
                </div>
              </article>
            `).join('')}
          </div>
        `;
        const footer = document.querySelector('footer');
        if (footer && footer.parentNode) footer.parentNode.insertBefore(sec, footer);
        else document.body.appendChild(sec);
      }
    } catch (_) {}
  }
})();
