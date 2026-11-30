/* =========================================================
   Site renderer: content/site.json -> index.html
   Used by the admin portal (in the browser) to build the page on
   publish and for the live preview, and by admin/build.js (Node) for
   local builds. It's a pure function: no DOM, no network.

   Every piece of text is HTML-escaped. Longer texts ("rich" fields)
   support **bold**, [links](https://...) and line breaks.
   ========================================================= */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.PortfolioRender = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* ---------- helpers ---------- */
    const esc = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    // Text with line breaks (headings like "Featured\nProjects").
    const lines = (s) => esc(s).split('\n').map((x) => x.trim()).join('<br>');
    const safeUrl = (u) => {
        const s = String(u || '').trim();
        if (/^(https?:|mailto:|tel:|#)/i.test(s)) return s;
        if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '#';          // javascript:, data: etc. are refused
        return s;                                                // relative path, e.g. assets/file.pdf
    };
    // Longer text: **bold**, [label](url) and line breaks, everything else escaped.
    const rich = (s) => esc(s)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) =>
            '<a href="' + esc(safeUrl(url.replace(/&amp;/g, '&'))) + '" target="_blank" rel="noopener">' + label + '</a>')
        .replace(/\n/g, '<br>');
    const isExternal = (href) => /^https?:/i.test(href);
    const isFile = (href) => /\.(pdf|docx?)$/i.test(href);
    const pad2 = (n) => (n < 10 ? '0' : '') + n;
    const validColor = (c) => (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || '').trim()) ? String(c).trim() : '#d8ff3e');

    // "{github}", "{resume}", "{email}", "{linkedin}" in links point at the person's details.
    function resolve(href, person) {
        const h = String(href || '').trim();
        if (h === '{email}') return person.email ? 'mailto:' + person.email : '';
        return h.replace(/\{(github|linkedin|resume|email)\}/g, (m, k) => person[k] || '');
    }
    function linkAttrs(href) {
        if (isExternal(href)) return ' target="_blank" rel="noopener noreferrer"';
        if (isFile(href)) return ' target="_blank" rel="noopener"';
        return '';
    }
    const telHref = (phone) => String(phone || '').replace(/[^\d+]/g, '');
    const visibleSection = (c, id) => !c[id] || c[id].visible !== false;
    // Links to hidden sections are dropped automatically.
    function usableLink(c, href) {
        const m = /^#([a-z-]+)$/.exec(href);
        return !m || visibleSection(c, m[1]);
    }
    function heroAria(h) {
        if (h.aria_label) return h.aria_label;
        return (h.line1 + ' ' + h.line2).replace(/&/g, 'and').split(/\s+/)
            .map((w) => (w.length > 3 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
    }
    const ident = (name) => (String(name || 'me').split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9_$]/g, '') || 'me');
    const jsStr = (s) => JSON.stringify(String(s == null ? '' : s));

    /* ---------- the decorative code in the hero, built from the content ---------- */
    function codeText(c) {
        if (c.hero.code_text && c.hero.code_text.trim()) return c.hero.code_text;
        const p = c.person, v = ident(p.name), out = [];
        out.push('const ' + v + ' = {');
        out.push('  name: ' + jsStr(p.name) + ',');
        out.push('  role: ' + jsStr(p.job_title) + ',');
        if ((p.knows_about || []).length) out.push('  focus: [' + p.knows_about.slice(0, 4).map(jsStr).join(', ') + '],');
        const jobs = (c.experience.items || []);
        if (jobs.length) {
            out.push('  experience: [');
            jobs.forEach((j, i) => out.push('    { role: ' + jsStr(j.title) + ', company: ' + jsStr(String(j.org || '').split('·')[0].trim()) +
                ',\n      period: ' + jsStr(j.date) + (j.current ? ', status: "Current"' : '') + ' }' + (i < jobs.length - 1 ? ',' : '')));
            out.push('  ],');
        }
        const edu = (c.journey.items || []).filter((x) => /educat/i.test(x.tag || ''));
        if (edu.length) {
            out.push('  education: [');
            edu.forEach((e, i) => out.push('    { degree: ' + jsStr(e.title) + ', years: ' + jsStr(e.date) + ' }' + (i < edu.length - 1 ? ',' : '')));
            out.push('  ],');
        }
        const projects = (c.projects.items || []);
        if (projects.length) {
            out.push('  projects: {');
            projects.forEach((pr, i) => out.push('    ' + jsStr(pr.title) + ': ' + jsStr(String(pr.category || pr.caption || '').split('·')[0].trim()) + (i < projects.length - 1 ? ',' : '')));
            out.push('  },');
        }
        const awards = (c.journey.items || []).filter((x) => /award/i.test(x.tag || ''));
        if (awards.length) {
            out.push('  awards: [');
            awards.forEach((a, i) => out.push('    ' + jsStr(a.title) + (i < awards.length - 1 ? ',' : '')));
            out.push('  ],');
        }
        const groups = (c.skills.groups || []).filter((g) => !/soft/i.test(g.name));
        if (groups.length) {
            out.push('  skills: {');
            groups.forEach((g, i) => out.push('    ' + jsStr(g.name.toLowerCase()) + ': [' + (g.items || []).map(jsStr).join(', ') + ']' + (i < groups.length - 1 ? ',' : '')));
            out.push('  },');
        }
        out.push('  based: ' + jsStr(p.location) + ',');
        out.push('  email: ' + jsStr(p.email) + ',');
        if (p.github) out.push('  github: ' + jsStr(p.github) + ',');
        if (p.linkedin) out.push('  linkedin: ' + jsStr(p.linkedin) + ',');
        if (p.resume) out.push('  resume: ' + jsStr(p.resume) + ',');
        if (c.assistant && c.assistant.enabled !== false) out.push('  assistant: "Python bot running on MicroPython in your browser",');
        out.push('  openTo: ' + jsStr(p.open_to || ''));
        out.push('};');
        out.push('');
        out.push('export default function Portfolio() {');
        out.push('  return <main>');
        out.push('    <h1>{' + v + '.name}</h1><p>{' + v + '.role}</p>');
        out.push('    {Object.entries(' + v + '.projects).map(([name, detail]) =>');
        out.push('      <article key={name}><h3>{name}</h3><p>{detail}</p></article>)}');
        out.push('    <footer><a href={"mailto:" + ' + v + '.email}>Let\'s talk.</a></footer>');
        out.push('  </main>;');
        out.push('}');
        return out.join('\n');
    }

    /* ---------- sections ---------- */
    function head(c, o) {
        const s = c.site, p = c.person, t = c.theme, v = c.meta.assets_version;
        const shareImage = /^https?:/i.test(s.share_image) ? s.share_image : s.url + s.share_image;
        const ld = {
            '@context': 'https://schema.org', '@type': 'Person', name: p.name, url: s.url, image: shareImage,
            jobTitle: p.job_title, email: 'mailto:' + p.email,
            address: { '@type': 'PostalAddress', addressLocality: p.city, addressRegion: p.region, addressCountry: p.country },
        };
        if (p.university) ld.alumniOf = { '@type': 'CollegeOrUniversity', name: p.university };
        if (p.employer) ld.worksFor = { '@type': 'Organization', name: p.employer };
        if ((p.knows_about || []).length) ld.knowsAbout = p.knows_about;
        ld.sameAs = [p.github, p.linkedin].filter(Boolean);
        const ldText = JSON.stringify(ld, null, 4).replace(/</g, '\\u003c').split('\n').map((l) => '    ' + l).join('\n');
        const mode = ['light', 'dark'].indexOf(t.default_mode) >= 0 ? t.default_mode : 'auto';
        const themeLine = mode === 'auto'
            ? "if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';"
            : "if (!t) t = '" + mode + "';";
        return `<!DOCTYPE html>
<html lang="en"${t.animations && t.animations.intro === false ? ' data-no-intro' : ''}${o.preview ? ' data-preview' : ''}>

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(s.title)}</title>
    <meta name="description"
        content="${esc(s.description)}">
    <meta name="theme-color" content="#f7f4f0">
    <link rel="canonical" href="${esc(s.url)}">
    <link rel="icon" href="${esc(o.asset(s.favicon))}" type="image/svg+xml">

    <!-- Link previews (WhatsApp, LinkedIn, X, Slack...) -->
    <meta property="og:type" content="profile">
    <meta property="og:title" content="${esc(s.share_title || s.title)}">
    <meta property="og:description" content="${esc(s.share_description)}">
    <meta property="og:url" content="${esc(s.url)}">
    <meta property="og:image" content="${esc(shareImage)}">
    <meta property="og:image:alt" content="${esc(s.share_image_alt)}">
    <meta name="twitter:card" content="summary_large_image">

    <!-- Structured data for search engines -->
    <script type="application/ld+json">
${ldText}
    </script>

    <!-- Theme + JS flag before paint (prevents flashes) -->
    <script>
        (function () {
            var d = document.documentElement;
            d.classList.add('js');
            try {
                var t = localStorage.getItem('theme');
                ${themeLine}
                d.setAttribute('data-theme', t);
            } catch (e) { d.setAttribute('data-theme', 'light'); }
        })();
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&family=JetBrains+Mono:wght@400;500&display=swap"
        rel="stylesheet">
    <link rel="stylesheet" href="assets/css/style.css?v=${esc(v)}">
    <style>:root { --accent: ${validColor(t.accent)}; }</style>
</head>
`;
    }

    const SPRITE = `    <!-- SVG icon sprite -->
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
        <symbol id="i-arrow-down" viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
        <symbol id="i-arrow-up" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
        <symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
        <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 9h16M4 15h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
        <symbol id="i-sun" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g></symbol>
        <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></symbol>
        <symbol id="i-doc" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></g></symbol>
        <symbol id="i-github" viewBox="0 0 24 24"><path fill="currentColor" d="M12 .5a12 12 0 0 0-3.79 23.4c.6.11.82-.26.82-.58v-2.1c-3.34.73-4.04-1.6-4.04-1.6-.55-1.4-1.34-1.77-1.34-1.77-1.1-.75.08-.74.08-.74 1.2.09 1.83 1.24 1.83 1.24 1.08 1.84 2.83 1.31 3.52 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.91 0-1.31.47-2.38 1.23-3.22-.12-.3-.53-1.52.12-3.17 0 0 1-.33 3.3 1.23a11.4 11.4 0 0 1 6.01 0c2.29-1.56 3.29-1.23 3.29-1.23.65 1.65.24 2.87.12 3.17.77.84 1.23 1.91 1.23 3.22 0 4.6-2.82 5.6-5.5 5.9.43.37.81 1.1.81 2.22v3.29c0 .32.21.7.83.58A12 12 0 0 0 12 .5Z"/></symbol>
        <symbol id="i-linkedin" viewBox="0 0 24 24"><path fill="currentColor" d="M6.94 8.5A1.56 1.56 0 1 1 6.9 5.38a1.56 1.56 0 0 1 .04 3.12ZM5.5 9.7h2.8v8.8H5.5V9.7Zm4.7 0h2.68v1.2h.04c.37-.7 1.28-1.44 2.64-1.44 2.83 0 3.35 1.86 3.35 4.28v4.76h-2.8v-4.46c0-1.06-.02-2.42-1.47-2.42-1.48 0-1.7 1.15-1.7 2.34v4.54H10.2V9.7Z"/></symbol>
        <symbol id="i-mail" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></g></symbol>
    </svg>
`;

    function header(c) {
        const t = c.theme, p = c.person;
        const toggle = t.show_theme_toggle === false ? '' : `
                <button class="icon-button theme-toggle" type="button" aria-label="Toggle dark mode" aria-pressed="false">
                    <svg class="icon-sun"><use href="#i-sun"/></svg>
                    <svg class="icon-moon"><use href="#i-moon"/></svg>
                </button>`;
        const links = (c.nav.links || []).map((l) => Object.assign({}, l, { href: resolve(l.href, p) }))
            .filter((l) => l.label && l.href && usableLink(c, l.href));
        const navLink = (l) => `                    <a href="${esc(safeUrl(l.href))}"${linkAttrs(l.href)}><span data-split>${esc(l.label)}</span></a>`;
        const primary = links.filter((l) => l.group !== 'secondary').map(navLink).join('\n');
        const secondary = links.filter((l) => l.group === 'secondary').map(navLink).join('\n');
        const socials = (c.contact.socials || []).map((s) => Object.assign({}, s, { url: resolve(s.url, p) })).filter((s) => s.url);
        const socialIcons = socials.map((s) => `                    <a href="${esc(safeUrl(s.url))}" aria-label="${esc(s.label)}" target="_blank" rel="noopener noreferrer"><svg><use href="#i-${s.icon === 'linkedin' ? 'linkedin' : (s.icon === 'github' ? 'github' : 'arrow')}"/></svg></a>`).join('\n');
        return `
    <!-- ==================== HEADER ==================== -->
    <header class="site-header">
        <div class="header-inner">
            <a class="wordmark" href="#about" aria-label="${esc(p.name)}, home">${esc(c.nav.wordmark)}</a>
            <div class="header-actions">${toggle}
                <button class="icon-button nav-menu-trigger" type="button" aria-label="Open navigation menu"
                    aria-expanded="false" aria-controls="navigation-panel" aria-haspopup="dialog">
                    <svg><use href="#i-menu"/></svg>
                </button>
            </div>
        </div>
    </header>

    <!-- ==================== NAV PANEL ==================== -->
    <dialog id="navigation-panel" class="nav-dialog" aria-label="Navigation menu">
        <div class="nav-panel">
            <div class="nav-panel-top">
                <button type="button" class="nav-panel-close" aria-label="Close navigation menu">
                    <span data-split>close</span>
                    <span class="nav-close-circle"><svg><use href="#i-close"/></svg></span>
                </button>
            </div>
            <nav class="nav-panel-links" aria-label="Site navigation">
                <div class="nav-menu-primary">
${primary}
                </div>
                <div class="nav-menu-secondary">
${secondary}
                </div>
            </nav>
            <div class="nav-panel-footer">
                <a class="nav-panel-email" href="mailto:${esc(p.email)}"><span data-split>${esc(p.email)}</span></a>
                <div class="nav-panel-socials">
${socialIcons}
                    <a href="mailto:${esc(p.email)}" aria-label="Email"><svg><use href="#i-mail"/></svg></a>
                </div>
            </div>
        </div>
    </dialog>
`;
    }

    function about(c, o) {
        const h = c.hero, a = c.about, p = c.person;
        const mark = (ch) => (h.brackets === false ? '' : `<span class="hero-mark">${ch}</span>`);
        const cvButton = a.show_cv_button !== false && p.resume ? `
                        <a class="text-link" href="${esc(safeUrl(p.resume))}" target="_blank" rel="noopener"><svg class="lead-icon"><use href="#i-doc"/></svg><span data-wave>${esc(a.cv_label)}</span><svg><use href="#i-arrow-down"/></svg></a>` : '';
        const status = a.show_status !== false && a.status ? `
                    <figcaption><span class="status-dot"></span>${esc(a.status)}</figcaption>` : '';
        const currentSub = a.current_sub ? `<br><span>${esc(a.current_sub)}</span>` : '';
        const currentLine = a.current_line ? `<br>${esc(a.current_line)}` : '';
        return `
    <main id="main">
        <!-- ==================== HERO / ABOUT ==================== -->
        <section id="about" class="about-section">
            <div class="hero wrap">
${c.theme.animations && c.theme.animations.code_background === false ? '' : `                <div class="glyph-background" aria-hidden="true">
<pre class="glyph-code">${esc(codeText(c))}</pre>
                </div>
`}
                <h1 class="hero-title" aria-label="${esc(heroAria(h))}">
                    <span class="title-line" aria-hidden="true">${mark('{')}<span data-letters>${esc(h.line1)}</span></span>
                    <span class="title-line" aria-hidden="true"><span data-letters>${esc(h.line2)}</span>${mark('}')}</span>
                </h1>

                <a href="#biography" class="hero-portrait" aria-label="About ${esc(p.name)}">
                    <img src="${esc(o.asset(h.photo))}" alt="${esc(h.photo_alt)}" width="${esc(h.photo_width)}" height="${esc(h.photo_height)}">
                </a>

                <div class="hero-footer">
                    <span class="hero-year">©<span data-year>${o.year}</span></span>
                    <span class="hero-scroll"><svg><use href="#i-arrow-down"/></svg> ${esc(h.scroll_label)}</span>
                    <span class="terminal-text"><span aria-hidden="true">{{ </span>${esc(h.terminal_text)}<span class="terminal-caret" aria-hidden="true"></span><span aria-hidden="true"> }}</span></span>
                </div>
            </div>

            <div id="biography" class="biography wrap" data-reveal>
                <div class="bio-introduction">
                    <h2>${esc(a.greeting)}<br> ${esc(a.name)}</h2>
                    <p class="bio-role">${esc(a.role)}${a.role_suffix ? ` <span>${esc(a.role_suffix)}</span>` : ''}</p>
                    <div class="bio-current">
                        <span>${esc(a.current_label)}</span>
                        <p><strong>${esc(a.current_title)}</strong>${currentLine}${currentSub}</p>
                    </div>
                </div>
                <figure class="bio-portrait">
                    <img src="${esc(o.asset(a.photo))}" alt="${esc(a.photo_alt)}" loading="lazy" width="${esc(a.photo_width)}" height="${esc(a.photo_height)}">${status}
                </figure>
                <div class="bio-description">
                    <p class="bio-lead">${rich(a.lead)}</p>
                    <p class="bio-body">${rich(a.body)}</p>
                    <div class="bio-actions">
                        <a class="pill-link" href="${esc(safeUrl(a.button_href))}"><span data-wave>${esc(a.button_label)}</span><svg><use href="#i-arrow"/></svg></a>${cvButton}
                    </div>
                </div>
            </div>
        </section>
`;
    }

    function splitHeading(heading, sub) {
        return `                <div class="section-heading split-heading" data-reveal>
                    <h2>${lines(heading)}</h2>
                    <p>${lines(sub).replace(/<br>/g, '<br> ')}</p>
                </div>`;
    }

    function skills(c) {
        const s = c.skills;
        const groups = (s.groups || []).map((g, i) => `                    <article class="skills-specimen" data-reveal>
                        <div class="specimen-meta">
                            <span class="specimen-index">${pad2(i + 1)}</span>
                            <h3>${esc(g.name)}</h3>
                            <p class="specimen-note">${esc(g.note)}</p>
                        </div>
                        <ul class="skills-type-mosaic">
                            ${(g.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}
                        </ul>
                    </article>`).join('\n');
        return `
        <!-- ==================== SKILLS ==================== -->
        <section id="skills" class="skills-section section-pad">
            <div class="wrap">
${splitHeading(s.heading, s.subheading)}
                <div class="skills-specimens">
${groups}
                </div>
            </div>
        </section>
`;
    }

    function projects(c) {
        const s = c.projects, p = c.person;
        const items = s.items || [];
        const folders = items.map((pr, i) => `                    <!-- Folder ${i + 1} -->
                    <button type="button" class="project-folder" data-folder-id="${esc(pr.id)}" aria-expanded="false" aria-controls="project-details-panel">
                        <span class="sr-only">${esc(pr.title)}</span>
                        <span class="folder-scene" aria-hidden="true">
                            <span class="folder-back"></span>
                            <span class="folder-paper folder-paper-back"><svg><use href="#i-doc"/></svg><span>${esc(pr.paper_back)}</span><span class="folder-paper-lines"></span></span>
                            <span class="folder-paper folder-paper-preview">
                                <span class="folder-preview-card"><span>${pad2(i + 1)} · ${esc(pr.preview_label)}</span><strong>${lines(pr.preview_headline)}</strong><span>${esc(pr.preview_sub)}</span></span>
                            </span>
                            <span class="folder-paper folder-paper-front"><svg><use href="#i-doc"/></svg><span>${esc(pr.paper_front)}</span><span class="folder-paper-lines"></span></span>
                            <span class="folder-front"><span class="folder-front-title">${lines(pr.folder_title || pr.title)}</span><span class="folder-open-icon"><svg><use href="#i-arrow"/></svg></span></span>
                        </span>
                        <span class="folder-caption"><span>${esc(pr.caption)}</span><span class="folder-caption-action">${esc(s.view_label)} <svg><use href="#i-arrow"/></svg></span></span>
                    </button>`).join('\n');
        const studies = items.map((pr, i) => {
            const links = (pr.links || []).filter((l) => l.label && l.url).map((l) => {
                const href = resolve(l.url, p);
                const icon = /github\.com/i.test(href) ? '<svg class="lead-icon"><use href="#i-github"/></svg>' : '';
                return `                                <a class="text-link" href="${esc(safeUrl(href))}"${isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${icon}<span data-wave>${esc(l.label)}</span><svg><use href="#i-arrow"/></svg></a>`;
            }).join('\n');
            const features = (pr.features || []).length ? `
                            <ul class="feature-list">
${pr.features.map((f) => `                                <li>${esc(f)}</li>`).join('\n')}
                            </ul>` : '';
            const stack = (pr.stack || []).length ? `
                            <div class="stack-list">${pr.stack.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
            const linkBlock = links ? `
                            <div class="project-links">
${links}
                            </div>` : '';
            return `
                    <article class="project-study" data-study="${esc(pr.id)}" aria-labelledby="${esc(pr.id)}-title">
                        <div class="study-visual">
                            <span class="study-number">${pad2(i + 1)}</span>
                            <p class="study-big">${lines(pr.highlight_big)}</p>
                            <p class="study-big-note">${esc(pr.highlight_note)}</p>
                        </div>
                        <div class="study-content">
                            <h3 id="${esc(pr.id)}-title">${esc(pr.title)}</h3>
                            <p class="project-category">${esc(pr.category)}</p>
                            <p class="study-description">${rich(pr.description)}</p>${features}${stack}${linkBlock}
                        </div>
                    </article>`;
        }).join('\n');
        const headLink = s.link_label && s.link_url ? `
                    <a href="${esc(safeUrl(resolve(s.link_url, p)))}"${linkAttrs(resolve(s.link_url, p))} class="text-link">
                        <span data-wave>${esc(s.link_label)}</span><svg><use href="#i-arrow"/></svg>
                    </a>` : '';
        return `
        <!-- ==================== PROJECTS ==================== -->
        <section id="projects" class="projects-section section-pad">
            <div class="wrap">
                <div class="section-heading" data-reveal>
                    <h2>${lines(s.heading)}</h2>${headLink}
                </div>
                <p class="projects-intro" data-reveal>${rich(s.intro)}</p>

                <div class="project-folder-grid" data-reveal>
${folders}
                </div>

                <!-- Project details -->
                <div id="project-details-panel" class="project-details-panel" tabindex="-1" role="region" aria-label="${esc(s.panel_label)}">
                    <div class="project-panel-toolbar">
                        <span>${esc(s.panel_label)}</span>
                        <button type="button" class="icon-button panel-close" aria-label="Close project details"><svg><use href="#i-close"/></svg></button>
                    </div>
${studies}
                </div>
            </div>
        </section>
`;
    }

    function timeline(items) {
        return (items || []).map((it) => {
            const points = (it.points || []).length ? `
                            <ul class="role-points">
${it.points.map((x) => `                                <li>${esc(x)}</li>`).join('\n')}
                            </ul>` : '';
            const text = it.text ? `
                            <p>${rich(it.text)}</p>` : '';
            const stack = (it.stack || []).length ? `
                            <div class="stack-list">${it.stack.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
            const org = it.org ? `
                            <p class="timeline-org">${esc(it.org)}</p>` : '';
            const tag = it.tag ? `
                        <span class="timeline-tag">${esc(it.tag)}</span>` : '';
            return `                    <li class="timeline-item${it.current ? ' is-current' : ''}" data-reveal>
                        <span class="timeline-date">${esc(it.date)}</span>
                        <div class="timeline-body">
                            <h3>${esc(it.title)}</h3>${org}${points}${text}${stack}
                        </div>${tag}
                    </li>`;
        }).join('\n');
    }

    function experience(c) {
        const s = c.experience;
        return `
        <!-- ==================== EXPERIENCE ==================== -->
        <section id="experience" class="experience-section section-pad">
            <div class="wrap">
${splitHeading(s.heading, s.subheading)}
                <ol class="timeline">
${timeline(s.items)}
                </ol>
            </div>
        </section>
`;
    }

    function journey(c) {
        const s = c.journey;
        const certs = (s.certs || []).length ? `

                <div class="certs" data-reveal>
                    <h3 class="certs-title">${esc(s.certs_title)}</h3>
                    <ul class="cert-grid">
${s.certs.map((x) => `                        <li><strong>${esc(x.title)}</strong><span>${esc(x.issuer)}</span></li>`).join('\n')}
                    </ul>
                </div>` : '';
        return `
        <!-- ==================== EDUCATION & AWARDS ==================== -->
        <section id="journey" class="journey-section section-pad">
            <div class="wrap">
${splitHeading(s.heading, s.subheading)}
                <ol class="timeline">
${timeline(s.items)}
                </ol>${certs}
            </div>
        </section>
`;
    }

    function contact(c) {
        const s = c.contact, p = c.person, f = s.form || {};
        const phone = s.show_phone !== false && p.phone ? `
                        <a class="contact-phone" href="tel:${esc(telHref(p.phone))}">${esc(p.phone)}</a>` : '';
        const loc = s.show_location !== false && p.location ? `
                        <span class="contact-location">${esc(p.location)}</span>` : '';
        const cv = s.show_cv !== false && p.resume ? `
                        <a class="text-link" href="${esc(safeUrl(p.resume))}" target="_blank" rel="noopener"><svg class="lead-icon"><use href="#i-doc"/></svg><span data-wave>${esc(s.cv_label)}</span><svg><use href="#i-arrow-down"/></svg></a>` : '';
        const socials = (s.socials || []).map((x) => Object.assign({}, x, { url: resolve(x.url, p) })).filter((x) => x.url)
            .map((x) => `                            <a href="${esc(safeUrl(x.url))}" aria-label="${esc(x.label)}" target="_blank" rel="noopener noreferrer"><svg><use href="#i-${x.icon === 'linkedin' ? 'linkedin' : (x.icon === 'github' ? 'github' : 'arrow')}"/></svg></a>`).join('\n');
        return `
        <!-- ==================== CONTACT ==================== -->
        <section id="contact" class="contact-section">
            <div class="wrap contact-layout">
                <div class="contact-opening" data-reveal>
                    <h2>${lines(s.heading)}</h2>
                    <p>${rich(s.text)}</p>
                    <div class="contact-details">
                        <a class="contact-email" href="mailto:${esc(p.email)}"><span data-wave>${esc(p.email)}</span></a>${phone}${loc}${cv}
                        <div class="contact-socials">
${socials}
                        </div>
                    </div>
                </div>

                <form class="contact-form" id="contact-form" data-reveal novalidate data-email="${esc(p.email)}" data-subject-prefix="${esc(f.subject_prefix || 'Hello from ')}">
                    <div class="contact-field">
                        <label for="cf-name">${esc(f.name_label)}</label>
                        <input id="cf-name" name="name" type="text" placeholder="${esc(f.name_placeholder)}" autocomplete="name" required>
                    </div>
                    <div class="contact-field">
                        <label for="cf-email">${esc(f.email_label)}</label>
                        <input id="cf-email" name="email" type="email" placeholder="${esc(f.email_placeholder)}" autocomplete="email" required>
                    </div>
                    <div class="contact-field contact-message">
                        <label for="cf-message">${esc(f.message_label)}</label>
                        <textarea id="cf-message" name="message" placeholder="${esc(f.message_placeholder)}" required></textarea>
                    </div>
                    <div class="contact-submit">
                        <button type="submit" class="pill-button"><span data-wave>${esc(f.button)}</span><svg><use href="#i-arrow"/></svg></button>
                        <p class="form-note" aria-live="polite">${esc(f.note)}</p>
                    </div>
                </form>
            </div>
        </section>
    </main>
`;
    }

    function footer(c, o) {
        const s = c.footer, p = c.person, sc = s.scene || {};
        const links = (s.links || []).map((l) => Object.assign({}, l, { href: resolve(l.href, p) }))
            .filter((l) => l.label && l.href && usableLink(c, l.href))
            .map((l) => `                    <a href="${esc(safeUrl(l.href))}"${linkAttrs(l.href)}>${esc(l.label)}</a>`).join('\n');
        const phone = s.show_phone !== false && p.phone ? `
                <a href="tel:${esc(telHref(p.phone))}">${esc(p.phone)}</a>` : '';
        const loc = s.show_location !== false && p.location ? `
                <span>${esc(p.location)}</span>` : '';
        const bottom = (s.bottom || []).filter(Boolean)
            .map((x) => `                <small>${esc(x).replace('{year}', '<span data-year>' + o.year + '</span>')}</small>`).join('\n');
        const scene = sc.show === false ? '' : `
            <p id="crowd-desc" class="sr-only">${esc(sc.description)}</p>
            <button type="button" class="crowd-scene" aria-pressed="false" aria-label="${esc(sc.giant_name)}" aria-describedby="crowd-desc">
                <span class="crowd-name" aria-hidden="true">${esc(sc.giant_name)}</span>
                <canvas class="crowd-layer crowd-back" aria-hidden="true"></canvas>${sc.image ? `
                <span class="crowd-me" aria-hidden="true">
                    <span class="crowd-me-shadow"></span>
                    <img class="crowd-portrait" src="${esc(o.asset(sc.image))}" alt="" width="${esc(sc.image_width)}" height="${esc(sc.image_height)}" loading="lazy" decoding="async">${sc.tag ? `
                    <span class="crowd-tag">${esc(sc.tag)}</span>` : ''}
                </span>` : ''}
                <canvas class="crowd-layer crowd-front" aria-hidden="true"></canvas>
                <span class="crowd-hint" aria-hidden="true"><span class="crowd-hint-pause">Click to pause</span><span class="crowd-hint-play">Click to play</span></span>
            </button>`;
        return `
    <!-- ==================== FOOTER ==================== -->
    <footer class="site-footer">
        <div class="wrap footer-top">
            <div class="footer-identity">
                <h2>${esc(s.name)}</h2>
                <p>${lines(s.tagline)}</p>
            </div>
            <nav aria-label="Footer">
                <p>${esc(s.explore_label)}</p>
                <div>
${links}
                </div>
            </nav>
            <div class="footer-contact">
                <p>${esc(s.contact_label)}</p>
                <a href="mailto:${esc(p.email)}">${esc(p.email)}</a>${phone}${loc}
            </div>
        </div>
        <div class="footer-finale">
            <div class="wrap footer-finale-heading">
                <p>${esc(s.see_you)}</p>
                <a href="#main" class="back-to-top">${esc(s.back_to_top)} <svg><use href="#i-arrow-up"/></svg></a>
            </div>${scene}
            <div class="wrap footer-bottom">
${bottom}
            </div>
        </div>
    </footer>
`;
    }

    function scripts(c, o) {
        const v = esc(c.meta.assets_version);
        const a = c.assistant || {};
        const config = {
            email: c.person.email,
            animations: Object.assign({ intro: true, portrait_journey: true, code_background: true, section_reveal: true, career_road: true, rolling_icons: true }, c.theme.animations || {}),
            people: ((c.footer.scene || {}).people || []).map((x) => o.asset(x)),
            assistant: { title: a.title, subtitle: a.subtitle, button_label: a.button_label, placeholder: a.placeholder },
            preview: !!o.preview,
        };
        const json = JSON.stringify(config).replace(/</g, '\\u003c');
        return `
    <script>window.SITE_CONFIG = ${json};</script>
    <script src="assets/js/main.js?v=${v}"></script>
    <script src="assets/js/motion.js?v=${v}"></script>
    <script src="assets/js/crowd.js?v=${v}"></script>${a.enabled === false ? '' : `
    <script src="assets/js/chatbot.js?v=${v}"></script>`}
</body>

</html>
`;
    }

    /* ---------- public API ---------- */
    function renderSite(content, options) {
        const c = content;
        const o = Object.assign({ year: new Date().getFullYear(), preview: false, asset: (x) => x }, options || {});
        const middle = { skills, projects, experience, journey };
        const order = (c.layout && c.layout.order) || ['skills', 'projects', 'experience', 'journey'];
        const sections = order.filter((id) => middle[id] && visibleSection(c, id)).map((id) => middle[id](c, o)).join('');
        return head(c, o) + '\n<body>\n    <a class="skip-link" href="#main">Skip to content</a>\n\n' + SPRITE +
            header(c) + about(c, o) + sections + contact(c) + footer(c, o) + scripts(c, o);
    }

    return { renderSite, codeText, esc, rich };
});
