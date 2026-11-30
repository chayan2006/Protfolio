/* =========================================================
   Motion: scroll and interaction animations.
   1. Section reveal: content fades in as it scrolls into view
   2. Portrait journey: hero photo flies, grows and flips into
      the biography photo as you scroll
   3. Glyph background: drifting code that lights up under the
      cursor, leaves a trail and ripples on click
   4. Rolling icons: icon buttons roll to a fresh copy on hover
   5. Career road: timelines draw a road with stops on scroll
   All of it is skipped when the visitor prefers reduced motion.
   ========================================================= */
(function () {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* =====================================================
       1. Section reveal
       ===================================================== */
    function initReveal() {
        const els = [...document.querySelectorAll('[data-reveal]')];
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                io.unobserve(el);
                const anim = el.animate([{ opacity: 0 }, { opacity: 1 }], {
                    duration: 1400, easing: 'cubic-bezier(.33, 0, .2, 1)', fill: 'both',
                });
                anim.onfinish = () => { el.style.removeProperty('opacity'); anim.cancel(); };
            });
        }, { threshold: 0, rootMargin: '0px 0px 48px 0px' });
        els.forEach((el) => {
            if (el.getBoundingClientRect().top < window.innerHeight) return;   // already on screen
            el.style.opacity = '0';
            io.observe(el);
        });
    }

    /* =====================================================
       2. Portrait journey
       ===================================================== */
    function initPortraitJourney() {
        const section = document.querySelector('.about-section');
        const heroLink = document.querySelector('.hero-portrait');
        const bioImg = document.querySelector('.bio-portrait img');
        if (reduceMotion || !section || !heroLink || !bioImg) return;

        const src = bioImg.getAttribute('src');
        const journey = document.createElement('div');
        journey.className = 'portrait-journey';
        journey.setAttribute('aria-hidden', 'true');
        journey.innerHTML =
            '<div class="portrait-sticky-stage"><div class="portrait-card">' +
            '<div class="portrait-face portrait-face-front"><img alt="" src="' + src + '"></div>' +
            '<div class="portrait-face portrait-face-back"><img alt="" src="' + src + '"></div>' +
            '</div></div>';
        section.prepend(journey);
        const card = journey.querySelector('.portrait-card');

        let start = 0, distance = 1;           // scroll range of the journey
        let target = 0, current = 0;           // progress 0 → 1 (target from scroll, current smoothed)
        let fromScaleX = 0.5, fromScaleY = 0.5, fromX = 0, fromY = 0;
        let fromRadius = 9, toRadius = 9;
        let raf = 0, lastT = 0, ready = false;

        function apply() {
            const h = current;
            const sx = fromScaleX + (1 - fromScaleX) * h;
            const sy = fromScaleY + (1 - fromScaleY) * h;
            const turn = h * h * (3 - 2 * h);  // smoothstep for the flip
            card.style.transform = 'perspective(1200px) translate(' + (fromX * (1 - h)) + 'px, ' + (fromY * (1 - h)) +
                'px) scale(' + sx + ', ' + sy + ') rotateY(' + (180 * turn) + 'deg)';
            card.style.borderRadius = (fromRadius + (toRadius - fromRadius) * h) + 'px';
            card.style.willChange = h > 0 && h < 1 ? 'transform' : 'auto';
            section.classList.toggle('portrait-motion-active', target > 0 || current > 0);
        }

        function tick(t) {
            const dt = lastT ? Math.min(t - lastT, 64) : 16.67;
            lastT = t;
            current += (target - current) * (1 - Math.exp(-dt / 65));
            const settled = Math.abs(target - current) < 1e-4;
            if (settled) current = target;
            apply();
            raf = settled ? 0 : requestAnimationFrame(tick);
            if (settled) lastT = 0;
        }

        function onScroll() {
            if (!ready) return;
            target = Math.max(0, Math.min(1, (window.scrollY - start) / distance));
            section.classList.toggle('portrait-motion-active', target > 0 || current > 0);
            if (!raf && target !== current) raf = requestAnimationFrame(tick);
        }

        function measure() {
            ready = false;
            section.classList.remove('portrait-motion-ready', 'portrait-motion-active');
            const s = section.getBoundingClientRect();
            const hero = heroLink.getBoundingClientRect();
            const bio = bioImg.getBoundingClientRect();
            const vh = document.documentElement.clientHeight;
            const restTop = vh - 20 - bio.height;            // where the card rests inside the pinned stage
            start = s.top + window.scrollY;
            distance = bio.top + window.scrollY - start - restTop;
            if (distance <= 0 || !bio.width) return;          // layout doesn't allow the journey

            fromScaleX = hero.width / bio.width;
            fromScaleY = hero.height / bio.height;
            fromY = hero.top + window.scrollY - start - restTop - (bio.height - hero.height) / 2;
            fromX = hero.left + hero.width / 2 - (bio.left + bio.width / 2);
            fromRadius = parseFloat(getComputedStyle(heroLink).borderTopLeftRadius) / Math.min(fromScaleX, fromScaleY);
            toRadius = parseFloat(getComputedStyle(bioImg).borderTopLeftRadius);

            journey.style.height = (distance + vh) + 'px';
            card.style.width = bio.width + 'px';
            card.style.height = bio.height + 'px';
            card.style.left = (bio.left - s.left) + 'px';
            card.style.top = restTop + 'px';

            section.classList.add('portrait-motion-ready');
            ready = true;
            target = current = Math.max(0, Math.min(1, (window.scrollY - start) / distance));
            apply();
        }

        // Measure once the hero intro has settled (the photo animates in), then on resize.
        const begin = () => { measure(); window.addEventListener('scroll', onScroll, { passive: true }); };
        setTimeout(begin, 2600);
        let resizeTimer = 0;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(measure, 150);
        });
    }

    /* =====================================================
       3. Glyph background
       ===================================================== */
    function initGlyphs() {
        const host = document.querySelector('.glyph-background');
        const source = host && host.querySelector('.glyph-code');
        if (!host || !source) return;

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const textCanvas = document.createElement('canvas');
        const tctx = textCanvas.getContext('2d');
        const mask = document.createElement('canvas');
        const mctx = mask.getContext('2d');
        host.appendChild(canvas);
        host.dataset.renderer = 'canvas';

        const code = source.textContent;
        let W = 0, H = 0, dpr = 1, pattern = null;
        let pointer = null;          // {x, y} inside the hero
        let trail = [];              // recent pointer points, fade in .45s
        let waves = [];              // click ripples, live 4s
        let time = 0, last = 0, raf = 0, visible = false;

        function ink() { return getComputedStyle(document.body).color; }

        function renderText() {
            const fontSize = W < 700 ? 9 : 12;
            const lineH = fontSize * 1.7;
            textCanvas.width = Math.round(W * dpr);
            textCanvas.height = Math.round(H * dpr);
            tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            tctx.clearRect(0, 0, W, H);
            tctx.fillStyle = ink();
            tctx.font = '400 ' + fontSize + 'px "JetBrains Mono", ui-monospace, monospace';
            tctx.textBaseline = 'top';
            const cols = Math.max(1, Math.floor(W / 370));
            const colW = W / cols;
            const maxW = Math.max(1, colW - 40);
            // Wrap long lines to the column width, indenting continuations.
            const lines = code.split('\n').flatMap((line) => {
                const out = [];
                let cont = false;
                while (line && tctx.measureText((cont ? '  ' : '') + line).width > maxW) {
                    const pre = cont ? '  ' : '';
                    let i = line.length;
                    while (i > 1 && tctx.measureText(pre + line.slice(0, i)).width > maxW) i--;
                    const sp = line.lastIndexOf(' ', i);
                    if (sp > i / 2) i = sp;
                    out.push(pre + line.slice(0, i));
                    line = line.slice(i).trimStart();
                    cont = true;
                }
                out.push((cont && line ? '  ' : '') + line);
                return out;
            });
            const rows = Math.ceil(H / lineH);
            const top = W <= 700 ? 96 : 12;
            for (let c = 0; c < cols; c++) {
                tctx.save();
                tctx.beginPath();
                tctx.rect(c * colW + 20, 0, colW - 40, H);
                tctx.clip();
                for (let r = 0; r < rows; r++) tctx.fillText(lines[(r + c * rows) % lines.length], c * colW + 20, top + r * lineH);
                tctx.restore();
            }
            pattern = ctx.createPattern(textCanvas, 'repeat');
        }

        function resize() {
            const r = host.getBoundingClientRect();
            W = r.width; H = r.height;
            dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            [canvas, mask].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
            renderText();
            draw();
        }

        function glow(c, x, y, radius, alpha) {
            const g = c.createRadialGradient(x, y, 0, x, y, radius);
            g.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = g;
            c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }

        function draw() {
            if (!pattern) return;
            const dx = (-8 * time) % W, dy = (4 * time) % H;    // slow drift
            const fill = (c) => {
                c.save();
                c.translate(dx * dpr, dy * dpr);
                c.fillStyle = pattern;
                c.fillRect(-dx * dpr - W * dpr, -dy * dpr - H * dpr, W * dpr * 3, H * dpr * 3);
                c.restore();
            };

            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.globalAlpha = 0.07;                               // resting text
            fill(ctx);
            ctx.globalAlpha = 1;

            // Light mask: pointer glow, trail and click ripples.
            mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            mctx.globalCompositeOperation = 'source-over';
            mctx.clearRect(0, 0, W, H);
            if (pointer) glow(mctx, pointer.x, pointer.y, 170, 0.85);
            trail = trail.filter((p) => time - p.at < 0.45);
            trail.forEach((p) => {
                const a = (time - p.at) / 0.45;
                glow(mctx, p.x, p.y, 70, 0.55 * (1 - a) * (1 - a));
            });
            waves = waves.filter((w) => time - w.at < 4);
            waves.forEach((w) => {
                const a = time - w.at;
                const radius = 420 * a / (1 + 0.4 * a);
                const strength = Math.min(1, a / 0.08) * Math.exp(-a / 1.3) * Math.min(1, (4 - a) / 0.5);
                const g = mctx.createRadialGradient(w.x, w.y, Math.max(0, radius - 36), w.x, w.y, radius + 36);
                g.addColorStop(0, 'rgba(0,0,0,0)');
                g.addColorStop(0.5, 'rgba(0,0,0,' + strength + ')');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                mctx.fillStyle = g;
                mctx.fillRect(w.x - radius - 40, w.y - radius - 40, (radius + 40) * 2, (radius + 40) * 2);
            });
            mctx.setTransform(1, 0, 0, 1, 0, 0);
            mctx.globalCompositeOperation = 'source-in';
            fill(mctx);
            ctx.globalAlpha = 0.6;
            ctx.drawImage(mask, 0, 0);
            ctx.globalAlpha = 1;
        }

        function loop(t) {
            if (t - last >= 1000 / 30) {                          // 30fps is plenty for a background
                time += last ? Math.min((t - last) / 1000, 0.064) : 0;
                last = t;
                draw();
            }
            raf = requestAnimationFrame(loop);
        }

        function updateLoop() {
            cancelAnimationFrame(raf);
            raf = 0; last = 0;
            const run = visible && !document.hidden && !reduceMotion;
            if (run) raf = requestAnimationFrame(loop);
            else { trail = []; waves = []; draw(); }
        }

        function local(e) {
            const r = host.getBoundingClientRect();
            const p = { x: e.clientX - r.left, y: e.clientY - r.top, at: time };
            return p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H ? p : null;
        }

        if (!reduceMotion) {
            window.addEventListener('pointermove', (e) => {
                if (e.pointerType === 'touch') return;
                const p = local(e);
                pointer = p;
                const prev = trail[trail.length - 1];
                if (p && (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) >= 14)) trail = [...trail.slice(-7), p];
            }, { passive: true });
            window.addEventListener('pointerdown', (e) => {
                const p = local(e);
                if (p) waves = [...waves.slice(-5), p];
            }, { passive: true });
            document.documentElement.addEventListener('pointerleave', () => { pointer = null; });
        }

        new ResizeObserver(resize).observe(host);
        new IntersectionObserver(([e]) => { visible = e.isIntersecting; updateLoop(); }).observe(host);
        document.addEventListener('visibilitychange', updateLoop);
        new MutationObserver(() => { renderText(); draw(); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        if (document.fonts) document.fonts.ready.then(() => { renderText(); draw(); });
    }

    /* =====================================================
       4. Rolling icons
       ===================================================== */
    function initWaveIcons() {
        document.querySelectorAll('.icon-button').forEach((btn) => {
            if (btn.querySelector('.wave-icon')) return;
            const inner = btn.innerHTML;
            btn.innerHTML = '<span class="wave-icon" aria-hidden="true"><span class="wave-icon-track">' +
                '<span>' + inner + '</span><span>' + inner + '</span></span></span>';
        });
    }

    /* =====================================================
       5. Career road
       ===================================================== */
    function initCareerRoad() {
        const NS = 'http://www.w3.org/2000/svg';
        document.querySelectorAll('.timeline').forEach((list) => {
            const items = [...list.querySelectorAll('.timeline-item')];
            if (!items.length) return;
            list.classList.add('journey-roadmap');

            const svg = document.createElementNS(NS, 'svg');
            svg.setAttribute('class', 'journey-road');
            svg.setAttribute('aria-hidden', 'true');
            const base = document.createElementNS(NS, 'path');
            base.setAttribute('class', 'journey-road-base');
            const inkPath = document.createElementNS(NS, 'path');
            inkPath.setAttribute('class', 'journey-road-ink');
            inkPath.setAttribute('pathLength', '1');
            svg.append(base, inkPath);
            list.prepend(svg);

            const stops = items.map((item) => {
                const g = document.createElementNS(NS, 'g');
                const isNow = item.classList.contains('is-current');
                g.setAttribute('class', 'journey-stop' + (isNow ? ' journey-now' : ''));
                const marker = document.createElementNS(NS, 'circle');
                marker.setAttribute('class', 'journey-stop-marker');
                marker.setAttribute('r', isNow ? '8' : '5.5');
                g.appendChild(marker);
                svg.appendChild(g);
                return { item, g, marker };
            });

            function layout() {
                const h = list.offsetHeight;
                svg.setAttribute('viewBox', '0 0 28 ' + h);
                svg.style.height = h + 'px';
                const pts = stops.map(({ item }, i) => ({ x: i % 2 ? 18 : 10, y: item.offsetTop + 55 }));
                pts.forEach((p, i) => stops[i].g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')'));
                // A gently winding road through every stop.
                let d = 'M ' + pts[0].x + ' ' + Math.max(0, pts[0].y - 30);
                d += ' L ' + pts[0].x + ' ' + pts[0].y;
                for (let i = 1; i < pts.length; i++) {
                    const a = pts[i - 1], b = pts[i], my = (a.y + b.y) / 2;
                    d += ' C ' + a.x + ' ' + my + ', ' + b.x + ' ' + my + ', ' + b.x + ' ' + b.y;
                }
                const last = pts[pts.length - 1];
                d += ' L ' + last.x + ' ' + (last.y + 30);
                base.setAttribute('d', d);
                inkPath.setAttribute('d', d);
            }

            layout();
            new ResizeObserver(layout).observe(list);
            if (reduceMotion || !('IntersectionObserver' in window)) { list.dataset.drawn = 'true'; return; }
            const io = new IntersectionObserver(([e]) => {
                if (!e.isIntersecting) return;
                list.dataset.drawn = 'true';
                io.disconnect();
            }, { threshold: 0.2 });
            io.observe(list);
        });
    }

    // Each animation can be switched off in the admin portal (Theme & animations).
    const on = (name) => !(window.SITE_CONFIG && window.SITE_CONFIG.animations && window.SITE_CONFIG.animations[name] === false);
    if (on('section_reveal')) initReveal();
    if (on('rolling_icons')) initWaveIcons();
    if (on('career_road')) initCareerRoad();
    if (on('code_background')) initGlyphs();
    if (on('portrait_journey')) initPortraitJourney();
})();
