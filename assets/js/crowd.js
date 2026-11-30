/* =========================================================
   Footer crowd scene.
   Chayan's character stands in the middle of the street. If
   pedestrian artwork is listed in PEOPLE below, those cutouts
   walk past him on two canvases: one behind him, one in front.
   With no artwork listed, the scene shows Chayan on his own.

   To add people: upload full-body cutouts (transparent PNG/WebP,
   facing the viewer, feet touching the bottom edge) in the admin
   portal under Footer > Footer scene > People.
   ========================================================= */
(function () {
    'use strict';

    // Pedestrian cutouts are managed in the admin portal (Footer > Footer scene > People).
    const PEOPLE = (window.SITE_CONFIG && window.SITE_CONFIG.people) || [];

    const scene = document.querySelector('.crowd-scene');
    if (!scene) return;
    const backCanvas = scene.querySelector('.crowd-back');
    const frontCanvas = scene.querySelector('.crowd-front');
    const portrait = scene.querySelector('.crowd-portrait');
    const backCtx = backCanvas.getContext('2d');
    const frontCtx = frontCanvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ME_Z = 0.75;                                  // Chayan's depth (matches .crowd-me in CSS)
    const groundY = (z) => H * 0.6 + z * H * 0.37;      // where feet touch the street at depth z
    const personHeight = (z) => H * (0.36 + 0.4 * z);   // nearer people look taller

    let W = 0, H = 0, dpr = 1;
    let sprites = [];
    let walkers = [];
    let running = false;
    let paused = reduceMotion;
    let visible = false;
    let last = 0;
    let time = 0;

    const rand = (a, b) => a + Math.random() * (b - a);

    /* ---------- Walkers ---------- */
    function makeWalker(spread) {
        const img = sprites[(Math.random() * sprites.length) | 0];
        let z = Math.random();
        if (Math.abs(z - ME_Z) < 0.05) z += z < ME_Z ? -0.06 : 0.06;   // nobody stands exactly on Chayan
        z = Math.max(0, Math.min(1, z));
        const h = personHeight(z) * rand(0.92, 1.06);
        const w = h * (img.naturalWidth / img.naturalHeight);
        const dir = Math.random() < 0.5 ? 1 : -1;
        return {
            img, z, h, w, dir,
            speed: H * rand(0.07, 0.12) * (0.7 + 0.5 * z),
            phase: Math.random() * Math.PI * 2,
            x: spread ? rand(-w, W + w) : (dir === 1 ? -w : W + w),
        };
    }

    function populate() {
        if (!sprites.length) { walkers = []; return; }
        const count = Math.max(8, Math.min(60, Math.round(W / 34)));
        walkers = Array.from({ length: count }, () => makeWalker(true));
    }

    function drawWalker(ctx, p) {
        const ground = groundY(p.z);
        const bob = Math.abs(Math.sin(p.phase)) * p.h * 0.012;   // a small lift on each step
        const sway = Math.sin(p.phase) * 0.018;

        ctx.fillStyle = 'rgba(20, 20, 20, .12)';                 // ground shadow
        ctx.beginPath();
        ctx.ellipse(p.x, ground, p.w * 0.42, p.h * 0.018, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(p.x, ground - bob);
        ctx.rotate(sway);
        ctx.scale(p.dir, 1);                                     // mirror people walking left
        ctx.drawImage(p.img, -p.w / 2, -p.h, p.w, p.h);
        ctx.restore();
    }

    /* ---------- Frame ---------- */
    function render() {
        [backCtx, frontCtx].forEach((c) => {
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.clearRect(0, 0, W, H);
        });
        walkers.slice().sort((a, b) => a.z - b.z)
            .forEach((p) => drawWalker(p.z < ME_Z ? backCtx : frontCtx, p));
        if (portrait) portrait.style.setProperty('--breathe', (Math.sin(time * 1.4) * 0.004).toFixed(4));
    }

    function step(dt) {
        time += dt;
        walkers.forEach((p, i) => {
            p.x += p.dir * p.speed * dt;
            p.phase += (p.speed / (p.h * 0.16)) * dt;
            if ((p.dir === 1 && p.x > W + p.w) || (p.dir === -1 && p.x < -p.w)) walkers[i] = makeWalker(false);
        });
    }

    function loop(now) {
        if (!running) return;
        const dt = Math.min(0.05, (now - last) / 1000 || 0);
        last = now;
        step(dt);
        render();
        requestAnimationFrame(loop);
    }

    function updateRunning() {
        const shouldRun = visible && !paused;
        if (shouldRun && !running) {
            running = true;
            last = performance.now();
            requestAnimationFrame(loop);
        } else if (!shouldRun) {
            running = false;
        }
    }

    function resize() {
        const r = backCanvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const changed = Math.abs(r.width - W) > 40 || Math.abs(r.height - H) > 20;
        W = r.width;
        H = r.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        [backCanvas, frontCanvas].forEach((c) => {
            c.width = Math.round(W * dpr);
            c.height = Math.round(H * dpr);
        });
        if (changed || !walkers.length) populate();
        render();
    }

    /* ---------- Controls ---------- */
    function setPaused(value) {
        paused = value;
        if (sprites.length) {
            scene.setAttribute('aria-pressed', String(paused));
            scene.setAttribute('aria-label', 'CHAYAN. ' + (paused ? 'Play' : 'Pause') + ' animation');
        }
        scene.classList.toggle('is-paused', paused);
        updateRunning();
    }

    scene.addEventListener('click', () => { if (sprites.length) setPaused(!paused); });

    // Chayan leans slightly toward the pointer.
    scene.addEventListener('pointermove', (e) => {
        if (reduceMotion || !portrait) return;
        const r = scene.getBoundingClientRect();
        portrait.parentElement.style.setProperty('--lean', (((e.clientX - r.left) / r.width - 0.5) * 10).toFixed(2) + 'px');
    });
    scene.addEventListener('pointerleave', () => { if (portrait) portrait.parentElement.style.setProperty('--lean', '0px'); });

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(backCanvas);
    else window.addEventListener('resize', resize);

    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
            updateRunning();
        }).observe(scene);
    } else {
        visible = true;
    }

    /* ---------- Load pedestrian artwork (if any) ---------- */
    Promise.all(PEOPLE.map((src) => new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);   // skip missing files
        img.src = src;
    }))).then((loaded) => {
        sprites = loaded.filter(Boolean);
        scene.classList.toggle('has-crowd', sprites.length > 0);
        if (!sprites.length) {
            // Nothing to pause: keep the scene out of the tab order and don't announce it as a toggle.
            scene.setAttribute('tabindex', '-1');
            scene.removeAttribute('aria-pressed');
            scene.setAttribute('aria-label', 'CHAYAN.');
        }
        populate();
        render();
    });

    resize();
    setPaused(paused);
})();
