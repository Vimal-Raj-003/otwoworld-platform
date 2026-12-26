// Otwo World — 60fps "Way of the Wind" Anime Motorbike Motion Hero Engine
(function () {
  function initHeroMotion(canvas) {
    const ctx = canvas.getContext('2d');
    const mode = canvas.dataset.heroMotion || 'home'; // 'home' | 'admin'
    const parent = canvas.parentElement;
    const img = new Image();
    img.src = '/assets/rider-anime-motion.jpg';
    let imgReady = false;
    img.onload = () => { imgReady = true; };

    let W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      if (!parent) return;
      const cw = parent.clientWidth;
      const ch = parent.clientHeight;
      if (cw <= 0 || ch <= 0) return;
      W = cw;
      H = ch;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // Subtle cursor parallax for client demo polish (bind to enclosing section so pointer-events:none layers still respond)
    let mx = 0, my = 0, tx = 0, ty = 0;
    const parallaxTarget = (parent && parent.closest('section')) || parent;
    if (parallaxTarget) {
      parallaxTarget.addEventListener('mousemove', (e) => {
        const r = parallaxTarget.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        tx = ((e.clientX - r.left) / r.width - 0.5) * 18;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 10;
      });
      parallaxTarget.addEventListener('mouseleave', () => { tx = 0; ty = 0; });
    }

    // Perspective radial speed lines (rushing asphalt & roadside foliage streaks)
    const speedLines = Array.from({ length: 64 }, () => resetSpeedLine({}));
    function resetSpeedLine(l) {
      const side = Math.random() < 0.5 ? -1 : 1;
      l.angle = Math.PI * 0.5 + side * (0.18 + Math.random() * 0.88);
      l.dist = 30 + Math.random() * 480;
      l.speed = 9 + Math.random() * 19;
      l.len = 40 + Math.random() * 120;
      l.alpha = 0.14 + Math.random() * 0.34;
      l.width = 1.1 + Math.random() * 2.4;
      l.hue = Math.random() < 0.25 ? '185, 240, 195' : '255, 255, 255';
      return l;
    }

    // Flowing anime wind ribbons ("The Way of the Wind")
    const windRibbons = Array.from({ length: 9 }, (_, i) => ({
      x: Math.random() * 1400,
      y: 0.18 + (i / 9) * 0.65,
      len: 90 + Math.random() * 150,
      speed: 4.5 + Math.random() * 5.5,
      amp: 6 + Math.random() * 12,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.18
    }));

    // Drifting sunlit cumulus cloud wisps
    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) * 1500,
      y: 0.08 + (i % 3) * 0.12,
      rx: 130 + (i % 3) * 65,
      ry: 28 + (i % 2) * 18,
      speed: 0.35 + (i % 3) * 0.25
    }));

    // Sunlit alpine air sparkles
    const motes = Array.from({ length: 46 }, () => ({
      x: Math.random() * 1600,
      y: Math.random() * 800,
      r: 1.0 + Math.random() * 2.3,
      vx: -0.6 + Math.random() * 1.2,
      vy: 1.2 + Math.random() * 3.0,
      a: 0.22 + Math.random() * 0.55
    }));

    let t = 0;

    function drawFrame() {
      // Handle deferred layout (e.g. /admin #app starts display:none until login)
      if (parent) {
        const cw = parent.clientWidth;
        const ch = parent.clientHeight;
        if (cw <= 0 || ch <= 0) {
          requestAnimationFrame(drawFrame);
          return;
        }
        if (cw !== W || ch !== H) resize();
      } else {
        return;
      }

      t += 0.016;
      mx += (tx - mx) * 0.07;
      my += (ty - my) * 0.07;

      // Vanishing point aligned with the winding alpine road center
      const focusX = mode === 'admin' ? W * 0.68 : W * 0.54;
      const focusY = H * 0.52;

      // 1. Radiant cerulean alpine sky backdrop fallback
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#0a3357');
      bgGrad.addColorStop(0.45, '#1967a8');
      bgGrad.addColorStop(1, '#123d32');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      if (imgReady) {
        // Dynamic chase-camera zoom, S-curve banking tilt & subtle motorbike engine micro-vibration
        const rushWave = (Math.sin(t * 0.62) + 1) * 0.5;
        const zoom = 1.05 + rushWave * 0.11;
        const bankTilt = Math.sin(t * 0.92) * 0.013;
        const swayX = Math.sin(t * 1.05) * 11 - mx;
        const vibY = Math.sin(t * 28) * 1.15 + Math.cos(t * 0.85) * 5 - my;

        const bgAspect = img.width / img.height;

        // Layer A: Full-bleed atmospheric extended anime background (fills widescreen seamlessly)
        ctx.save();
        ctx.filter = 'blur(14px) saturate(1.2) brightness(0.92)';
        ctx.translate(W / 2 + swayX * 0.45, H / 2 + vibY * 0.45);
        ctx.scale(zoom * 1.14, zoom * 1.14);
        const coverW = Math.max(W, H * bgAspect);
        const coverH = coverW / bgAspect;
        ctx.drawImage(img, -coverW / 2, -coverH * 0.52, coverW, coverH);
        ctx.restore();

        // Layer B: Razor-sharp foreground anime motorbike + mountain peak focal stage
        ctx.save();
        ctx.translate(focusX + swayX, H / 2 + vibY);
        ctx.rotate(bankTilt);
        ctx.scale(zoom, zoom);

        let drawW, drawH, offsetY;
        if (mode === 'admin') {
          drawW = Math.min(W * 0.72, 760);
          drawH = drawW / bgAspect;
          offsetY = -drawH * 0.56;
        } else {
          drawW = Math.max(W * 0.86, H * bgAspect * 1.18);
          drawH = drawW / bgAspect;
          offsetY = -drawH * 0.56;
        }

        ctx.drawImage(img, -drawW / 2, offsetY, drawW, drawH);

        // Soft side blend gradient on focal left edge (keeps white typography legible on admin)
        if (mode === 'admin') {
          const edgeL = ctx.createLinearGradient(-drawW / 2, 0, -drawW / 2 + 140, 0);
          edgeL.addColorStop(0, 'rgba(10, 48, 76, 0.9)');
          edgeL.addColorStop(1, 'rgba(10, 48, 76, 0)');
          ctx.fillStyle = edgeL;
          ctx.fillRect(-drawW / 2 - 2, offsetY, 144, drawH);
        }
        ctx.restore();
      }

      // 2. Drifting sunlit cumulus cloud wisps across upper sky
      clouds.forEach(c => {
        c.x += c.speed;
        if (c.x > W + c.rx) c.x = -c.rx;
        const cy = c.y * H;
        const cg = ctx.createRadialGradient(c.x, cy, 8, c.x, cy, c.rx);
        cg.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
        cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(c.x, cy, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Radiant golden-sky sunbeam flare near alpine mountain peak
      const flarePulse = 0.75 + Math.sin(t * 1.9) * 0.25;
      const sx = focusX + 20, sy = H * 0.22;
      const sunGrad = ctx.createRadialGradient(sx, sy, 6, sx, sy, Math.min(W, H) * 0.55);
      sunGrad.addColorStop(0, `rgba(255, 252, 226, ${0.32 * flarePulse})`);
      sunGrad.addColorStop(0.45, `rgba(125, 211, 252, ${0.14 * flarePulse})`);
      sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);

      // 4. High-speed radial road & foliage motion-blur streaks
      ctx.save();
      speedLines.forEach(l => {
        l.dist += l.speed;
        if (l.dist > Math.max(W, H) * 0.85) resetSpeedLine(l);
        const x1 = focusX + Math.cos(l.angle) * l.dist;
        const y1 = focusY + Math.sin(l.angle) * l.dist;
        const x2 = focusX + Math.cos(l.angle) * (l.dist + l.len);
        const y2 = focusY + Math.sin(l.angle) * (l.dist + l.len);
        if (y1 > H * 0.42) {
          const lg = ctx.createLinearGradient(x1, y1, x2, y2);
          lg.addColorStop(0, `rgba(${l.hue}, 0)`);
          lg.addColorStop(1, `rgba(${l.hue}, ${l.alpha})`);
          ctx.strokeStyle = lg;
          ctx.lineWidth = l.width;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      });
      ctx.restore();

      // 5. Flowing anime wind ribbons ("The Way of the Wind")
      ctx.save();
      windRibbons.forEach(r => {
        r.x -= r.speed;
        if (r.x < -r.len - 40) { r.x = W + 40; r.y = 0.16 + Math.random() * 0.68; }
        const ry = r.y * H;
        const wg = ctx.createLinearGradient(r.x, ry, r.x + r.len, ry);
        wg.addColorStop(0, 'rgba(255,255,255,0)');
        wg.addColorStop(0.5, `rgba(255,255,255,${r.alpha})`);
        wg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = wg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r.x, ry);
        ctx.quadraticCurveTo(
          r.x + r.len * 0.5,
          ry + Math.sin(t * 2.4 + r.phase) * r.amp,
          r.x + r.len,
          ry - Math.cos(t * 2.0 + r.phase) * (r.amp * 0.5)
        );
        ctx.stroke();
      });
      ctx.restore();

      // 6. Rushing sunlit alpine particles
      motes.forEach(m => {
        m.x = (m.x + m.vx + W) % W;
        m.y += m.vy;
        if (m.y > H + 8) { m.y = -8; m.x = Math.random() * W; }
        ctx.fillStyle = `rgba(255, 252, 232, ${m.a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      });

      requestAnimationFrame(drawFrame);
    }

    requestAnimationFrame(drawFrame);
  }

  function bootAll() {
    document.querySelectorAll('canvas[data-hero-motion]').forEach(initHeroMotion);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootAll);
  else bootAll();
})();
