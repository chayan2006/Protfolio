/* =========================================================
   Chayan Khatua — Portfolio interactions
   Vanilla JS, no dependencies.
   ========================================================= */
(function () {
    'use strict';

    const root = document.documentElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Current year ---------- */
    document.querySelectorAll('[data-year]').forEach((el) => {
        el.textContent = new Date().getFullYear();
    });

    /* ---------- Theme toggle ---------- */
    const themeBtn = document.querySelector('.theme-toggle');
    const themeMeta = document.querySelector('meta[name="theme-color"]');

    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
        if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#171716' : '#f7f4f0');
    }
    applyTheme(root.getAttribute('data-theme') || 'light');

    themeBtn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
    });

    /* ---------- Text splitting helpers ---------- */
    function srOnly(text) {
        const s = document.createElement('span');
        s.className = 'sr-only';
        s.textContent = text;
        return s;
    }

    // Hero letters: each letter in an overflow window so it can slide up.
    let letterIndex = 0;
    document.querySelectorAll('[data-letters]').forEach((el) => {
        const text = el.textContent;
        el.textContent = '';
        [...text].forEach((ch) => {
            const win = document.createElement('span');
            win.className = 'letter-window';
            const letter = document.createElement('span');
            letter.className = 'letter' + (ch === ' ' ? ' is-space' : '');
            letter.textContent = ch === ' ' ? ' ' : ch;
            letter.style.setProperty('--i', letterIndex++);
            win.appendChild(letter);
            el.appendChild(win);
        });
    });

    // Nav pieces: per-letter stagger when the menu opens.
    document.querySelectorAll('[data-split]').forEach((el, groupIndex) => {
        const text = el.textContent;
        el.textContent = '';
        el.appendChild(srOnly(text));
        [...text].forEach((ch, i) => {
            const s = document.createElement('span');
            s.className = 'piece';
            s.setAttribute('aria-hidden', 'true');
            s.textContent = ch;
            s.style.setProperty('--i', i);
            s.style.setProperty('--d', groupIndex * 40 + 'ms');
            el.appendChild(s);
        });
    });

    // Wave text: each word rolls to a duplicate of itself on hover.
    document.querySelectorAll('[data-wave]').forEach((el) => {
        const words = el.textContent.trim().split(/\s+/);
        el.textContent = '';
        el.appendChild(srOnly(words.join(' ')));
        words.forEach((word, i) => {
            const win = document.createElement('span');
            win.className = 'wave-word';
            win.setAttribute('aria-hidden', 'true');
            const glyph = document.createElement('span');
            glyph.className = 'wave-glyph';
            glyph.dataset.char = word;
            glyph.textContent = word;
            glyph.style.transitionDelay = i * 40 + 'ms';
            win.appendChild(glyph);
            el.appendChild(win);
            if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
        });
    });

    /* ---------- Hero intro ---------- */
    const hero = document.querySelector('.hero');
    const startHero = () => requestAnimationFrame(() => hero.classList.add('is-ready'));
    if (document.fonts && document.fonts.ready) {
        Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(startHero);
    } else {
        startHero();
    }

    /* ---------- Glyph spotlight (follows cursor in hero) ---------- */
    const glyphBg = document.querySelector('.glyph-background');
    const glyphCode = glyphBg && glyphBg.querySelector('.glyph-code');
    if (glyphCode && !reduceMotion && window.matchMedia('(hover: hover)').matches) {
        const spot = glyphCode.cloneNode(true);
        spot.classList.add('is-spot');
        glyphBg.appendChild(spot);
        let raf = 0;
        hero.addEventListener('pointermove', (e) => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                const r = glyphBg.getBoundingClientRect();
                spot.style.setProperty('--mx', e.clientX - r.left + 'px');
                spot.style.setProperty('--my', e.clientY - r.top + 'px');
            });
        });
        hero.addEventListener('pointerleave', () => {
            spot.style.setProperty('--mx', '-400px');
            spot.style.setProperty('--my', '-400px');
        });
    }

    /* ---------- Navigation dialog ---------- */
    const dialog = document.getElementById('navigation-panel');
    const menuBtn = document.querySelector('.nav-menu-trigger');
    const closeBtn = dialog.querySelector('.nav-panel-close');
    const supportsDialog = typeof dialog.showModal === 'function';

    function openMenu() {
        if (supportsDialog) dialog.showModal(); else dialog.setAttribute('open', '');
        menuBtn.setAttribute('aria-expanded', 'true');
        requestAnimationFrame(() => requestAnimationFrame(() => dialog.classList.add('is-open')));
    }

    function closeMenu(afterClose) {
        if (!dialog.open) { if (afterClose) afterClose(); return; }
        dialog.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        const finish = () => {
            if (supportsDialog) dialog.close(); else dialog.removeAttribute('open');
            if (afterClose) afterClose();
        };
        if (reduceMotion) finish(); else setTimeout(finish, 420);
    }

    menuBtn.addEventListener('click', openMenu);
    closeBtn.addEventListener('click', () => closeMenu());
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(); });
    // Click on the backdrop closes the panel.
    dialog.addEventListener('click', (e) => { if (e.target === dialog) closeMenu(); });

    dialog.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.querySelector(link.getAttribute('href'));
            closeMenu(() => target && target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }));
        });
    });

    /* ---------- Active section in nav ---------- */
    const navLinks = [...dialog.querySelectorAll('.nav-panel-links a[href^="#"]')];
    const trackedSections = navLinks
        .map((a) => document.querySelector(a.getAttribute('href')))
        .filter(Boolean);

    if ('IntersectionObserver' in window) {
        const sectionObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const id = '#' + entry.target.id;
                navLinks.forEach((a) => {
                    if (a.getAttribute('href') === id) a.setAttribute('aria-current', 'true');
                    else a.removeAttribute('aria-current');
                });
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        trackedSections.forEach((s) => sectionObserver.observe(s));
    }

    /* ---------- Reveal on scroll ---------- */
    const revealEls = document.querySelectorAll('[data-reveal]');
    if ('IntersectionObserver' in window && !reduceMotion) {
        const revealObserver = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        revealEls.forEach((el) => revealObserver.observe(el));
    } else {
        revealEls.forEach((el) => el.classList.add('is-visible'));
    }

    /* ---------- Project folders ---------- */
    const folders = [...document.querySelectorAll('.project-folder')];
    const panel = document.getElementById('project-details-panel');
    const studies = [...panel.querySelectorAll('.project-study')];
    const panelClose = panel.querySelector('.panel-close');
    let activeFolder = null;

    function closePanel() {
        panel.classList.remove('is-open');
        studies.forEach((s) => s.classList.remove('is-active'));
        folders.forEach((f) => f.setAttribute('aria-expanded', 'false'));
        if (activeFolder) activeFolder.focus({ preventScroll: true });
        activeFolder = null;
    }

    folders.forEach((folder) => {
        folder.addEventListener('click', () => {
            const id = folder.dataset.folderId;
            if (activeFolder === folder) { closePanel(); return; }
            activeFolder = folder;
            folders.forEach((f) => f.setAttribute('aria-expanded', String(f === folder)));
            studies.forEach((s) => s.classList.toggle('is-active', s.dataset.study === id));
            panel.classList.remove('is-open');
            void panel.offsetWidth; // restart entrance animation
            panel.classList.add('is-open');
            panel.focus({ preventScroll: true });
            panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        });
    });

    panelClose.addEventListener('click', closePanel);
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

    /* ---------- Contact form → email draft ---------- */
    const form = document.getElementById('contact-form');
    const note = form.querySelector('.form-note');

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fields = [...form.querySelectorAll('input, textarea')];
        let firstInvalid = null;
        fields.forEach((f) => {
            const ok = f.checkValidity() && f.value.trim() !== '';
            f.classList.toggle('is-invalid', !ok);
            f.setAttribute('aria-invalid', String(!ok));
            if (!ok && !firstInvalid) firstInvalid = f;
        });
        if (firstInvalid) {
            note.textContent = 'Please fill in your name, a valid email and a message.';
            firstInvalid.focus();
            return;
        }
        const name = document.getElementById('cf-name').value.trim();
        const email = document.getElementById('cf-email').value.trim();
        const message = document.getElementById('cf-message').value.trim();
        const subject = encodeURIComponent('Hello from ' + name);
        const body = encodeURIComponent(message + '\n\n— ' + name + ' (' + email + ')');
        window.location.href = 'mailto:chayankhatua2006@gmail.com?subject=' + subject + '&body=' + body;
        note.textContent = 'Your email app should open with the draft ready.';
    });

    form.addEventListener('input', (e) => {
        if (e.target.classList.contains('is-invalid') && e.target.value.trim()) {
            e.target.classList.remove('is-invalid');
            e.target.removeAttribute('aria-invalid');
        }
    });

    /* ---------- Footer name parallax ---------- */
    const footerName = document.querySelector('.footer-name');
    if (footerName && !reduceMotion) {
        let ticking = false;
        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                const r = footerName.getBoundingClientRect();
                const progress = Math.min(Math.max(1 - r.top / window.innerHeight, 0), 1);
                footerName.style.setProperty('--footer-shift', (1 - progress) * 60 + 'px');
                ticking = false;
            });
        }, { passive: true });
    }
})();
