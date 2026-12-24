(function () {
  // 1. Scroll progress bar + sticky glass header + back-to-top button
  function initChromeUI() {
    const bar = document.createElement('div');
    bar.id = 'otwo-progress';
    document.body.appendChild(bar);

    const topBtn = document.createElement('button');
    topBtn.id = 'otwo-top-btn';
    topBtn.title = 'Back to top';
    topBtn.setAttribute('aria-label', 'Back to top');
    topBtn.innerHTML = '&#8593;';
    topBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.appendChild(topBtn);

    const header = document.querySelector('header');
    function onScroll() {
      const y = window.scrollY || 0;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = docH > 0 ? Math.min(100, (y / docH) * 100) + '%' : '0%';
      if (header) header.classList.toggle('otwo-scrolled', y > 36);
      topBtn.classList.toggle('is-shown', y > 420);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Mark active nav item
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    document.querySelectorAll('header nav a, .hfe-nav-menu a, .elementor-nav-menu a').forEach(a => {
      const href = (a.getAttribute('href') || '').replace(/\/+$/, '') || '/';
      if (href === path) a.classList.add('otwo-nav-active');
    });
  }

  // 2. Smooth scroll-reveal animation across all pages
  function initScrollReveal() {
    if (!('IntersectionObserver' in window)) return;
    const targets = document.querySelectorAll('.elementor-section, .elementor-image-box-wrapper, .elementor-icon-box-wrapper, .elementor-cta');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(ent => {
        if (ent.isIntersecting) {
          ent.target.classList.add('otwo-visible');
          io.unobserve(ent.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    targets.forEach((el, idx) => {
      // Never hide the first hero/video section!
      if (idx <= 1 || el.querySelector('.elementor-background-video-container')) return;
      el.classList.add('otwo-reveal');
      io.observe(el);
    });
  }

  // 3. TripTitan-style Interactive Full-Bleed Location Background Crossfade Showcase
  //    Extracts the EXACT title, description, link, and highest-res local image from the DOM!
  const HIGH_RES_MAP = {
    'sakleshpur-karnataka': '/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.36.51-AM-qmhl14f1k09flabc3ayxtf3tndgfhj05zzqh6hy7cc.jpeg',
    'bhubhu-nepal': '/assets/elementor_thumbs_WhatsApp-Image-2024-04-10-at-9.56.38-AM-qmhlsvlhcw98erzz0svcxwyt3ynlrs6u5d7mbmspm4.jpeg',
    'darjeeling-west-bengal': '/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-12.30.08-AM-1-qmt3x1zymaferf1eqfz8ze053o57j7metzv90sakks.jpeg',
    'kaho-arunachal-pradesh': '/assets/2024_04_1636477717_evjc847vgaelyp2.jpg',
    'majuli-assam': '/assets/elementor_thumbs_1567509923_illlll-qmvkmc7ej7sj12m779ao82p8cyuu9lqiva5varkw4s.jpg',
    'mustang-nepal': '/assets/2024_04_gs4skqpuhhk41-scaled.jpg',
    'kaziranga-assam': '/assets/elementor_thumbs_WhatsApp-Image-2024-04-17-at-1.10.08-AM-5-qmt5t7aq3vpsho1uswfir6x7jc97l85u7akjkz91gs.jpeg',
    'cherrapunji-meghalaya': '/assets/2024_04_WhatsApp-Image-2024-04-17-at-12.44.27-AM-1.jpeg',
    'masinagudi-tamil-nadu': '/assets/elementor_thumbs_R-7-qmw005q3a3xhm05ua5ecttjcgv5chjd3cfpxmwfc18.jpeg'
  };

  function initLocationShowcase() {
    const slugs = Object.keys(HIGH_RES_MAP);
    const items = [];
    let anchorSection = null;

    slugs.forEach(slug => {
      const link = document.querySelector(`a[href="/${slug}"], a[href="/${slug}/"]`);
      if (!link) return;
      const card = link.closest('.elementor-column, .e-con, .elementor-widget-wrap') || link.parentElement;
      if (!anchorSection) {
        anchorSection = link.closest('section.elementor-top-section, .e-parent');
      }
      const titleEl = card ? card.querySelector('h1, h2, h3, h4, .elementor-heading-title, .elementor-image-box-title') : null;
      const descEl = card ? card.querySelector('.elementor-widget-text-editor p, .elementor-widget-text-editor, .elementor-image-box-description, p') : null;
      const imgEl = card ? card.querySelector('img') : null;

      const title = titleEl ? titleEl.textContent.trim().replace(/\s+/g, ' ') : slug.replace(/-/g, ' ').toUpperCase();
      const desc = descEl ? descEl.textContent.trim().replace(/\s+/g, ' ') : '';
      const img = HIGH_RES_MAP[slug] || (imgEl ? imgEl.getAttribute('src') : '');

      items.push({ slug, title, desc, img, href: `/${slug}` });
    });

    // Only build the interactive showcase on the homepage where all itineraries live
    if (items.length < 4 || !anchorSection) return;

    const stage = document.createElement('section');
    stage.id = 'otwo-cinema-stage';
    stage.setAttribute('aria-label', 'Interactive Expedition Destinations Showcase');

    // Layered background divs for smooth crossfade + Ken Burns zoom
    const bgLayers = items.map((it, i) => {
      const d = document.createElement('div');
      d.className = 'otwo-bg-layer' + (i === 0 ? ' is-active' : '');
      d.style.backgroundImage = `url("${it.img}")`;
      return d;
    });
    bgLayers.forEach(d => stage.appendChild(d));

    const overlay = document.createElement('div');
    overlay.className = 'otwo-bg-overlay';
    stage.appendChild(overlay);

    const inner = document.createElement('div');
    inner.className = 'otwo-stage-inner';

    const listCol = document.createElement('div');
    listCol.className = 'otwo-loc-list';
    items.forEach((it, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'otwo-loc-btn' + (i === 0 ? ' is-active' : '');
      btn.innerHTML = `<span class="otwo-loc-num">${String(i + 1).padStart(2, '0')}</span><span>${it.title}</span>`;
      btn.addEventListener('click', () => setActive(i, true));
      btn.addEventListener('mouseenter', () => setActive(i, true));
      listCol.appendChild(btn);
    });

    const detail = document.createElement('div');
    detail.className = 'otwo-stage-detail';
    detail.innerHTML = `
      <div class="otwo-stage-eyebrow">CURATED TRAVELS &middot; GUIDED TRIPS</div>
      <h2 class="otwo-stage-title">${items[0].title}</h2>
      <p class="otwo-stage-desc">${items[0].desc}</p>
      <div class="otwo-stage-actions">
        <a class="otwo-stage-cta" href="${items[0].href}">VIEW ITINERARY <span>&rarr;</span></a>
        <button type="button" class="otwo-stage-nav-btn" data-dir="-1" aria-label="Previous location">&#8592;</button>
        <button type="button" class="otwo-stage-nav-btn" data-dir="1" aria-label="Next location">&#8594;</button>
        <span class="otwo-stage-counter">01 / ${String(items.length).padStart(2, '0')}</span>
      </div>
    `;

    inner.appendChild(listCol);
    inner.appendChild(detail);
    stage.appendChild(inner);

    // Insert right BEFORE the original 9-card grid section so ZERO original content is removed!
    anchorSection.parentNode.insertBefore(stage, anchorSection);

    let current = 0;
    let switchTimer = null;
    let autoTimer = null;
    const titleNode = detail.querySelector('.otwo-stage-title');
    const descNode = detail.querySelector('.otwo-stage-desc');
    const ctaNode = detail.querySelector('.otwo-stage-cta');
    const counterNode = detail.querySelector('.otwo-stage-counter');
    const btns = Array.from(listCol.querySelectorAll('.otwo-loc-btn'));

    function setActive(index, userTriggered) {
      const next = (index + items.length) % items.length;
      if (next === current && userTriggered) return;
      current = next;

      bgLayers.forEach((l, i) => l.classList.toggle('is-active', i === current));
      btns.forEach((b, i) => b.classList.toggle('is-active', i === current));

      detail.classList.add('is-switching');
      clearTimeout(switchTimer);
      switchTimer = setTimeout(() => {
        const it = items[current];
        titleNode.textContent = it.title;
        descNode.textContent = it.desc;
        ctaNode.setAttribute('href', it.href);
        counterNode.textContent = `${String(current + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
        detail.classList.remove('is-switching');
      }, 170);

      if (userTriggered) {
        clearInterval(autoTimer);
        startAuto();
      }
    }

    detail.querySelectorAll('.otwo-stage-nav-btn').forEach(nb => {
      nb.addEventListener('click', () => setActive(current + Number(nb.dataset.dir), true));
    });

    function startAuto() {
      clearInterval(autoTimer);
      autoTimer = setInterval(() => setActive(current + 1, false), 6500);
    }

    stage.addEventListener('mouseenter', () => clearInterval(autoTimer));
    stage.addEventListener('mouseleave', () => startAuto());
    startAuto();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initChromeUI();
      initScrollReveal();
      initLocationShowcase();
    });
  } else {
    initChromeUI();
    initScrollReveal();
    initLocationShowcase();
  }
})();
