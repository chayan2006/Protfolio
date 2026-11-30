/* =========================================================
   Portfolio admin portal
   Edits content/site.json (+ assets/ai/knowledge.json), shows a live
   preview, and publishes by committing to GitHub through its API.
   GitHub Pages then rebuilds the site (about a minute).
   ========================================================= */
(function () {
    'use strict';

    const SCHEMA = window.ADMIN_SCHEMA;
    const R = window.PortfolioRender;
    const CONTENT_PATH = 'content/site.json';
    const KNOWLEDGE_PATH = 'assets/ai/knowledge.json';
    const UPLOAD_DIR = 'assets/uploads/';
    const LS = { cfg: 'admin.cfg', token: 'admin.token', draft: 'admin.draft', last: 'admin.lastPublish', device: 'admin.device' };

    /* =====================================================
       Small helpers
       ===================================================== */
    const $ = (sel, root) => (root || document).querySelector(sel);
    function el(tag, attrs, ...kids) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k === 'class') n.className = v;
            else if (k === 'text') n.textContent = v;
            else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
            else if (k in n && typeof v !== 'string') n[k] = v;
            else n.setAttribute(k, v === true ? '' : v);
        }
        kids.flat().forEach((c) => { if (c != null && c !== false) n.append(c.nodeType ? c : String(c)); });
        return n;
    }
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const toPath = (p) => (Array.isArray(p) ? p : String(p).split('.').filter((x) => x !== ''));
    function getAt(obj, path) {
        return toPath(path).reduce((o, k) => (o == null ? undefined : o[k]), obj);
    }
    function setAt(obj, path, value) {
        const p = toPath(path);
        let o = obj;
        for (let i = 0; i < p.length - 1; i++) {
            if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = typeof p[i + 1] === 'number' ? [] : {};
            o = o[p[i]];
        }
        o[p[p.length - 1]] = value;
    }
    const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
    const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    function debounce(fn, ms) {
        let t = 0;
        return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
    }
    const fmtBytes = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
    const isAbsUrl = (u) => /^(https?:|blob:|data:)/i.test(u || '');

    function toast(msg, kind) {
        const t = el('div', { class: 'toast' + (kind ? ' is-' + kind : ''), role: kind === 'error' ? 'alert' : 'status', text: msg });
        $('#toasts').append(t);
        setTimeout(() => t.remove(), kind === 'error' ? 8000 : 4000);
    }

    // Promise-based dialog. buttons: [{label, value, kind}]
    function ask(title, bodyNodes, buttons) {
        const dlg = $('#dialog');
        $('#dialog-title').textContent = title;
        const body = $('#dialog-body');
        body.textContent = '';
        (Array.isArray(bodyNodes) ? bodyNodes : [bodyNodes]).forEach((n) => body.append(typeof n === 'string' ? el('p', { text: n }) : n));
        const actions = $('#dialog-actions');
        actions.textContent = '';
        return new Promise((resolve) => {
            buttons.forEach((b) => actions.append(el('button', {
                type: 'button', class: 'btn ' + (b.kind === 'primary' ? 'btn-primary' : b.kind === 'danger' ? 'btn-danger' : 'btn-ghost'),
                text: b.label, onclick: () => { dlg.close(); resolve(b.value); },
            })));
            dlg.onclose = () => resolve(null);
            dlg.showModal();
        });
    }

    /* =====================================================
       State
       ===================================================== */
    const state = {
        cfg: Object.assign({ owner: 'chayan2006', repo: 'Protfolio', branch: 'main', api: 'https://api.github.com' },
            JSON.parse(localStorage.getItem(LS.cfg) || '{}')),
        token: sessionStorage.getItem(LS.token) || localStorage.getItem(LS.token) || '',
        user: null,
        mode: 'github',            // or 'local' (preview only)
        published: { content: null, knowledge: null, shas: {} },
        draft: { content: null, knowledge: null },
        uploads: new Map(),        // path -> { blob, type, url, name, size }
        tab: 'start',
        open: new Set(),           // open list cards, by path
        errors: new Map(),         // path -> message (validation)
        deploy: null,              // { stamp, state, commitUrl }
        publishing: false,
    };

    /* =====================================================
       Uploads waiting to be published (kept in IndexedDB)
       ===================================================== */
    const store = {
        db: null,
        open() {
            if (this.db) return Promise.resolve(this.db);
            return new Promise((resolve, reject) => {
                const r = indexedDB.open('portfolio-admin', 1);
                r.onupgradeneeded = () => r.result.createObjectStore('uploads');
                r.onsuccess = () => resolve((this.db = r.result));
                r.onerror = () => reject(r.error);
            });
        },
        async tx(mode, fn) {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const t = db.transaction('uploads', mode);
                const req = fn(t.objectStore('uploads'));
                t.oncomplete = () => resolve(req && req.result);
                t.onerror = () => reject(t.error);
            });
        },
        put(key, val) { return this.tx('readwrite', (s) => s.put(val, key)); },
        del(key) { return this.tx('readwrite', (s) => s.delete(key)); },
        clear() { return this.tx('readwrite', (s) => s.clear()); },
        async all() {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const out = [];
                const req = db.transaction('uploads').objectStore('uploads').openCursor();
                req.onsuccess = () => { const c = req.result; if (c) { out.push([c.key, c.value]); c.continue(); } else resolve(out); };
                req.onerror = () => reject(req.error);
            });
        },
    };
    function addUpload(path, blob, name) {
        const old = state.uploads.get(path);
        if (old) URL.revokeObjectURL(old.url);
        const rec = { blob, type: blob.type, url: URL.createObjectURL(blob), name: name || path.split('/').pop(), size: blob.size };
        state.uploads.set(path, rec);
        store.put(path, { blob, name: rec.name }).catch(() => toast('Could not keep the upload in this browser; publish before closing the tab.', 'error'));
        return rec;
    }
    function removeUpload(path) {
        const old = state.uploads.get(path);
        if (old) URL.revokeObjectURL(old.url);
        state.uploads.delete(path);
        store.del(path).catch(() => {});
    }
    // Preview/thumbnail address for a path in the content.
    const previewAsset = (p) => (state.uploads.get(p) ? state.uploads.get(p).url : p);
    const adminAsset = (p) => (!p ? '' : state.uploads.get(p) ? state.uploads.get(p).url : isAbsUrl(p) ? p : '../' + p);

    async function processImage(file, f) {
        if (/svg|gif/.test(file.type)) return { blob: file, ext: file.type.includes('svg') ? 'svg' : 'gif' };
        const bmp = await createImageBitmap(file);
        const maxW = f.maxWidth || 1600, maxH = f.maxHeight || 1600;
        const scale = Math.min(1, maxW / bmp.width, maxH / bmp.height);
        const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bmp, 0, 0, w, h);
        let type = 'image/jpeg', ext = 'jpg';
        if (f.keepAlpha) {
            const webp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
            type = webp ? 'image/webp' : 'image/png';
            ext = webp ? 'webp' : 'png';
        }
        const blob = await new Promise((res) => canvas.toBlob(res, type, 0.85));
        return { blob, ext, width: w, height: h };
    }

    /* =====================================================
       GitHub API
       ===================================================== */
    const gh = {
        base() { return state.cfg.api.replace(/\/$/, '') + '/repos/' + state.cfg.owner + '/' + state.cfg.repo; },
        async req(method, url, body) {
            const res = await fetch(url.startsWith('http') ? url : state.cfg.api.replace(/\/$/, '') + url, {
                method, cache: 'no-store',
                headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + state.token,
                    'X-GitHub-Api-Version': '2022-11-28' }, body ? { 'Content-Type': 'application/json' } : {}),
                body: body ? JSON.stringify(body) : undefined,
            });
            let data = null;
            try { data = await res.json(); } catch (e) { /* empty body */ }
            if (!res.ok) {
                const msg = (data && data.message) || res.statusText;
                const friendly = res.status === 401 ? 'GitHub didn\'t accept the token (it may be wrong or expired).'
                    : res.status === 403 ? 'The token isn\'t allowed to do that. It needs Contents: Read and write on this repository. (' + msg + ')'
                    : res.status === 404 ? 'Not found on GitHub. Check the repository name and that the token can access it.'
                    : res.status === 409 || res.status === 422 ? 'GitHub reported a conflict: ' + msg
                    : 'GitHub error ' + res.status + ': ' + msg;
                const err = new Error(friendly);
                err.status = res.status;
                throw err;
            }
            return data;
        },
        user() { return this.req('GET', '/user'); },
        repo() { return this.req('GET', this.base()); },
        async file(path) {
            const d = await this.req('GET', this.base() + '/contents/' + path.split('/').map(encodeURIComponent).join('/') + '?ref=' + encodeURIComponent(state.cfg.branch));
            const bytes = Uint8Array.from(atob((d.content || '').replace(/\s/g, '')), (c) => c.charCodeAt(0));
            return { sha: d.sha, text: new TextDecoder().decode(bytes) };
        },
        async list(path) {
            try {
                return await this.req('GET', this.base() + '/contents/' + path + '?ref=' + encodeURIComponent(state.cfg.branch));
            } catch (e) { if (e.status === 404) return []; throw e; }
        },
        // All files in one commit: blobs -> tree -> commit -> move the branch.
        async commit(files, message, onStep) {
            const b = this.base();
            onStep('Reading the latest version…');
            const ref = await this.req('GET', b + '/git/ref/heads/' + encodeURIComponent(state.cfg.branch));
            const head = await this.req('GET', b + '/git/commits/' + ref.object.sha);
            const tree = [];
            for (let i = 0; i < files.length; i++) {
                const f = files[i];
                onStep('Uploading ' + (i + 1) + ' of ' + files.length + ': ' + f.path);
                const blob = await this.req('POST', b + '/git/blobs', f.base64 != null
                    ? { content: f.base64, encoding: 'base64' } : { content: f.text, encoding: 'utf-8' });
                tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
                f.sha = blob.sha;
            }
            onStep('Saving…');
            const newTree = await this.req('POST', b + '/git/trees', { base_tree: head.tree.sha, tree });
            const commit = await this.req('POST', b + '/git/commits', { message, tree: newTree.sha, parents: [ref.object.sha] });
            await this.req('PATCH', b + '/git/refs/heads/' + encodeURIComponent(state.cfg.branch), { sha: commit.sha });
            return commit;
        },
    };
    const blobToBase64 = (blob) => new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1]);
        r.onerror = () => reject(r.error);
        r.readAsDataURL(blob);
    });

    /* =====================================================
       Loading content
       ===================================================== */
    async function loadPublished() {
        if (state.mode === 'github') {
            const [c, k] = await Promise.all([gh.file(CONTENT_PATH), gh.file(KNOWLEDGE_PATH)]);
            state.published = { content: JSON.parse(c.text), knowledge: JSON.parse(k.text), shas: { content: c.sha, knowledge: k.sha } };
        } else {
            const get = (p) => fetch('../' + p + '?cb=' + Date.now(), { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); });
            const [c, k] = await Promise.all([get(CONTENT_PATH), get(KNOWLEDGE_PATH)]);
            state.published = { content: c, knowledge: k, shas: {} };
        }
        state.draft = { content: clone(state.published.content), knowledge: clone(state.published.knowledge) };
    }

    async function restoreDraft() {
        // uploads first, so restored paths have previews
        try {
            (await store.all()).forEach(([path, v]) => {
                const rec = { blob: v.blob, type: v.blob.type, url: URL.createObjectURL(v.blob), name: v.name, size: v.blob.size };
                state.uploads.set(path, rec);
            });
        } catch (e) { /* IndexedDB unavailable */ }
        const saved = JSON.parse(localStorage.getItem(LS.draft) || 'null');
        if (!saved || (same(saved.content, state.published.content) && same(saved.knowledge, state.published.knowledge))) return;
        const based = saved.shas && state.published.shas.content && saved.shas.content === state.published.shas.content &&
            saved.shas.knowledge === state.published.shas.knowledge;
        if (based || state.mode === 'local') {
            state.draft = { content: saved.content, knowledge: saved.knowledge };
            toast('Restored your unpublished changes.', 'ok');
            return;
        }
        const choice = await ask('Restore your draft?', [
            'You have unpublished changes from ' + new Date(saved.savedAt).toLocaleString() + '.',
            'The site has been updated on GitHub since then. Restoring your draft and publishing would replace those newer changes.',
        ], [{ label: 'Discard draft', value: 'discard', kind: 'danger' }, { label: 'Restore draft', value: 'restore', kind: 'primary' }]);
        if (choice === 'restore') state.draft = { content: saved.content, knowledge: saved.knowledge };
        else localStorage.removeItem(LS.draft);
    }

    const saveDraft = debounce(() => {
        const dirty = changedTabs().length > 0 || state.uploads.size > 0;
        if (!dirty) { localStorage.removeItem(LS.draft); return; }
        localStorage.setItem(LS.draft, JSON.stringify({ content: state.draft.content, knowledge: state.draft.knowledge, shas: state.published.shas, savedAt: Date.now() }));
    }, 500);

    /* =====================================================
       Change tracking
       ===================================================== */
    function tabKeys(tab) {
        const keys = [];
        const walk = (fields) => (fields || []).forEach((f) => {
            if (f.fields && (f.type === 'row')) return walk(f.fields);
            if (f.type === 'order') Object.keys(f.sections).forEach((id) => keys.push({ doc: 'content', key: id + '.visible' }));
            if (f.key) keys.push({ doc: f.doc || 'content', key: f.key.split('.').slice(0, f.doc === 'knowledge' ? 1 : 2).join('.') });
        });
        walk(tab.fields);
        return keys;
    }
    function changedTabs() {
        return SCHEMA.filter((t) => t.fields && tabKeys(t).some(({ doc, key }) =>
            !same(getAt(state.draft[doc], key), getAt(state.published[doc], key)))).map((t) => t.id);
    }
    // Things the forms don't show (ids, meta) still count as changes.
    const hasChanges = () => !same(state.draft.content, state.published.content) || !same(state.draft.knowledge, state.published.knowledge) || state.uploads.size > 0;

    function refreshChrome() {
        const changed = changedTabs();
        document.querySelectorAll('.nav-item').forEach((b) => {
            const dot = b.querySelector('.nav-dot');
            if (dot) dot.hidden = !changed.includes(b.dataset.tab);
        });
        const n = changed.length, u = state.uploads.size;
        const status = $('#status');
        status.textContent = '';
        if (state.publishing) status.append(el('strong', { text: 'Publishing…' }));
        else if (!hasChanges()) status.append('Everything is published.');
        else status.append(el('strong', { text: 'Unpublished changes' }), ' in ' + (n || 1) + ' section' + (n === 1 ? '' : 's') +
            (u ? ' · ' + u + ' upload' + (u === 1 ? '' : 's') : '') + '. Saved as a draft in this browser.');
        const pub = $('#publish');
        pub.classList.toggle('has-changes', hasChanges());
        pub.textContent = state.mode === 'local' ? 'Download files' : 'Publish';
        pub.disabled = state.publishing;
        if (state.tab === 'start') renderStart(true);
    }

    function onEdit() {
        saveDraft();
        schedulePreview();
        refreshChrome();
        refreshSummaries();
    }

    /* =====================================================
       Form builder
       ===================================================== */
    let fieldSeq = 0;
    function fieldPath(scope, key) {
        if (key === '') return scope.base.slice();
        return scope.base.concat(toPath(key));
    }
    function getVal(scope, f) {
        const doc = state.draft[scope.doc];
        if (f.key === '@followup') {
            const id = getAt(doc, scope.base.concat('id'));
            return (doc.follow_up || {})[id] || '';
        }
        return getAt(doc, fieldPath(scope, f.key));
    }
    function setVal(scope, f, value) {
        const doc = state.draft[scope.doc];
        if (f.key === '@followup') {
            const id = getAt(doc, scope.base.concat('id'));
            doc.follow_up = doc.follow_up || {};
            if (value) doc.follow_up[id] = value; else delete doc.follow_up[id];
        } else {
            setAt(doc, fieldPath(scope, f.key), value);
        }
        const pathStr = fieldPath(scope, f.key).join('.');
        if (state.errors.has(pathStr)) {
            state.errors.delete(pathStr);
            const wrap = document.querySelector('[data-path="' + CSS.escape(scope.doc + ':' + pathStr) + '"]');
            if (wrap) { wrap.classList.remove('has-error'); const e = wrap.querySelector('.field-error'); if (e) e.remove(); }
        }
        onEdit();
    }

    function renderFields(container, fields, scope) {
        fields.forEach((f) => {
            const s = f.doc ? { doc: f.doc, base: [] } : scope;
            if (f.type === 'heading') return container.append(el('h3', { class: 'form-heading', text: f.label }));
            if (f.type === 'row') { const row = el('div', { class: 'row' }); renderFields(row, f.fields, s); return container.append(row); }
            if (f.type === 'list') return container.append(renderList(f, s));
            if (f.type === 'order') return container.append(renderOrder(f, s));
            container.append(renderInput(f, s));
        });
    }

    function renderInput(f, scope) {
        const id = 'f' + (++fieldSeq);
        const path = fieldPath(scope, f.key);
        const wrap = el('div', { class: 'field', 'data-path': scope.doc + ':' + path.join('.') });
        const value = getVal(scope, f);
        const label = el('label', { for: id }, f.label, f.required ? el('span', { class: 'req', 'aria-hidden': 'true', text: '*' }) : null);
        let input;

        switch (f.type) {
            case 'toggle': {
                const checked = value === undefined ? f.key !== 'current' : value !== false;
                input = el('input', { id, type: 'checkbox', checked, onchange: (e) => setVal(scope, f, e.target.checked) });
                wrap.append(el('label', { class: 'switch' }, input, el('span', { class: 'switch-track', 'aria-hidden': 'true' }), f.label));
                break;
            }
            case 'select':
                input = el('select', { id, onchange: (e) => setVal(scope, f, e.target.value) },
                    f.options.map((o) => el('option', { value: o.value, selected: o.value === value, text: o.label })));
                wrap.append(label, input);
                break;
            case 'color': {
                const text = el('input', { class: 'input mono', id, type: 'text', value: value || '', placeholder: '#d8ff3e', maxlength: 7,
                    oninput: (e) => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) { picker.value = e.target.value; setVal(scope, f, e.target.value); } } });
                const picker = el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#d8ff3e', 'aria-label': f.label + ' picker',
                    oninput: (e) => { text.value = e.target.value; setVal(scope, f, e.target.value); } });
                wrap.append(label, el('div', { class: 'color-row' }, picker, text));
                break;
            }
            case 'textarea': case 'rich': case 'html': case 'lines': {
                const isLines = f.type === 'lines';
                input = el('textarea', { id, rows: f.rows || (isLines ? 4 : 3), class: (f.type === 'html' || f.mono) ? 'mono' : '', placeholder: f.placeholder || '',
                    spellcheck: f.type === 'html' || f.mono ? 'false' : 'true',
                    oninput: (e) => setVal(scope, f, isLines ? e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) : e.target.value) });
                input.value = isLines ? (value || []).join('\n') : (value || '');
                wrap.append(label, input);
                break;
            }
            case 'tags':
                input = el('input', { class: 'input', id, type: 'text', value: (value || []).join(', '),
                    oninput: (e) => setVal(scope, f, e.target.value.split(',').map((x) => x.trim()).filter(Boolean)) });
                wrap.append(label, input);
                break;
            case 'number':
                input = el('input', { class: 'input', id, type: 'number', value: value == null ? '' : value,
                    oninput: (e) => setVal(scope, f, e.target.value === '' ? null : Number(e.target.value)) });
                wrap.append(label, input);
                break;
            case 'image': case 'file':
                wrap.append(label, renderMedia(f, scope, id, value));
                break;
            default: {
                const type = f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text';
                input = el('input', { class: 'input', id, type, value: value == null ? '' : value, placeholder: f.placeholder || '',
                    list: f.type === 'href' ? 'href-suggestions' : null, spellcheck: /url|href|email/.test(f.type) ? 'false' : null,
                    oninput: (e) => setVal(scope, f, e.target.value) });
                wrap.append(label, input);
            }
        }
        if (f.help) wrap.append(el('p', { class: 'help', text: f.help }));
        const err = state.errors.get(path.join('.'));
        if (err) { wrap.classList.add('has-error'); wrap.append(el('p', { class: 'field-error', text: err })); }
        return wrap;
    }

    function renderMedia(f, scope, id, value) {
        const isImage = f.type === 'image';
        const thumb = isImage ? el('img', { class: 'thumb', alt: '' }) : el('div', { class: 'thumb is-empty', text: 'PDF' });
        const pathInput = el('input', { class: 'input mono', id, type: 'text', value: value || '', placeholder: 'assets/…', spellcheck: 'false',
            oninput: (e) => { setVal(scope, f, e.target.value); update(); } });
        const status = el('span', { class: 'small muted' });
        const fileInput = el('input', { type: 'file', accept: f.accept || (isImage ? 'image/*' : '*/*'), hidden: true, onchange: onFile });
        const openLink = el('a', { class: 'btn btn-ghost btn-small', target: '_blank', rel: 'noopener', text: 'Open' });
        function update() {
            const v = getVal(scope, f) || '';
            pathInput.value = v;
            if (isImage) { thumb.src = adminAsset(v); thumb.hidden = !v; }
            openLink.href = adminAsset(v) || '#';
            openLink.hidden = !v;
            status.textContent = '';
            if (state.uploads.has(v)) status.append(el('span', { class: 'badge', text: 'Not published yet' }), ' ' + fmtBytes(state.uploads.get(v).size));
        }
        async function onFile() {
            const file = fileInput.files[0];
            fileInput.value = '';
            if (!file) return;
            if (file.size > 25 * 1048576) return toast('That file is over 25 MB. Please pick a smaller one.', 'error');
            try {
                status.textContent = 'Preparing…';
                const base = slug(file.name.replace(/\.[^.]+$/, '')) || 'file';
                let blob = file, ext = (file.name.split('.').pop() || 'bin').toLowerCase(), dims = null;
                if (isImage) {
                    const out = await processImage(file, f);
                    blob = out.blob; ext = out.ext;
                    if (out.width) dims = [out.width, out.height];
                }
                const path = UPLOAD_DIR + base + '-' + uid() + '.' + ext;
                addUpload(path, blob, file.name);
                setVal(scope, f, path);
                if (dims && f.dims) {
                    setAt(state.draft[scope.doc], f.dims[0], dims[0]);
                    setAt(state.draft[scope.doc], f.dims[1], dims[1]);
                }
                update();
                onEdit();
                toast('Added ' + file.name + (blob !== file ? ' (optimised to ' + fmtBytes(blob.size) + ')' : '') + '. It goes live when you publish.', 'ok');
            } catch (e) {
                status.textContent = '';
                toast('Couldn\'t read that file: ' + e.message, 'error');
            }
        }
        update();
        return el('div', { class: 'media-field' }, thumb,
            el('div', {}, pathInput,
                el('div', { class: 'media-actions' },
                    el('button', { type: 'button', class: 'btn btn-small', text: isImage ? 'Upload image…' : 'Upload file…', onclick: () => fileInput.click() }),
                    openLink,
                    f.key ? el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Clear', onclick: () => { setVal(scope, f, ''); update(); } }) : null,
                    status, fileInput)));
    }

    function renderList(f, scope) {
        const path = fieldPath(scope, f.key);
        const pathStr = scope.doc + ':' + path.join('.');
        const wrap = el('div', { class: 'list field' });
        wrap.append(el('div', { class: 'field-label', text: f.label }));
        if (f.help) wrap.append(el('p', { class: 'help', text: f.help, style: 'margin:-2px 0 8px' }));
        const items = getAt(state.draft[scope.doc], path) || [];
        const box = el('div', { class: 'list-items' });
        const rerender = () => { const fresh = renderList(f, scope); wrap.replaceWith(fresh); };
        const move = (from, to) => {
            const arr = getAt(state.draft[scope.doc], path);
            const [x] = arr.splice(from, 1);
            arr.splice(to, 0, x);
            const wasOpen = state.open.has(pathStr + '.' + from);
            state.open.delete(pathStr + '.' + from);
            if (wasOpen) state.open.add(pathStr + '.' + to);
            onEdit(); rerender();
        };
        items.forEach((item, i) => {
            const key = pathStr + '.' + i;
            const isOpen = state.open.has(key);
            const locked = f.locked && item && f.locked.includes(item.id);
            const summary = el('span', { class: 'card-summary', 'data-summary': key, text: f.summary ? f.summary(item || {}) : 'Item ' + (i + 1) });
            const card = el('div', { class: 'card' + (isOpen ? ' is-open' : '') });
            const tools = el('span', { class: 'card-tools', onclick: (e) => e.stopPropagation() },
                el('button', { type: 'button', class: 'icon-btn', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, text: '↑', onclick: () => move(i, i - 1) }),
                el('button', { type: 'button', class: 'icon-btn', title: 'Move down', 'aria-label': 'Move down', disabled: i === items.length - 1, text: '↓', onclick: () => move(i, i + 1) }),
                el('button', { type: 'button', class: 'icon-btn', title: 'Duplicate', 'aria-label': 'Duplicate', text: '⧉', onclick: () => {
                    const arr = getAt(state.draft[scope.doc], path);
                    const copy = clone(arr[i]);
                    if (copy && typeof copy === 'object' && 'id' in copy) copy.id = (scope.doc === 'knowledge' ? 'custom-' : 'project-') + uid();
                    if (copy && typeof copy === 'object' && 'page' in copy) delete copy.page;
                    arr.splice(i + 1, 0, copy);
                    state.open.add(pathStr + '.' + (i + 1));
                    onEdit(); rerender();
                } }),
                locked ? el('span', { class: 'lock', title: 'The assistant needs this topic, so it can\'t be deleted.', text: '🔒' })
                    : el('button', { type: 'button', class: 'icon-btn', title: 'Delete', 'aria-label': 'Delete', text: '✕', onclick: async () => {
                        const name = f.summary ? f.summary(item || {}) : 'this item';
                        const ok = await ask('Delete "' + name + '"?', 'You can undo this by discarding your draft before publishing.',
                            [{ label: 'Cancel', value: false }, { label: 'Delete', value: true, kind: 'danger' }]);
                        if (!ok) return;
                        const arr = getAt(state.draft[scope.doc], path);
                        const [gone] = arr.splice(i, 1);
                        if (scope.doc === 'knowledge' && gone && gone.id && state.draft.knowledge.follow_up) delete state.draft.knowledge.follow_up[gone.id];
                        state.open.delete(key);
                        onEdit(); rerender();
                    } }));
            const head = el('div', { class: 'card-head', role: 'button', tabindex: '0', 'aria-expanded': String(isOpen),
                onclick: () => toggle(), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } } },
                el('span', { class: 'card-caret', 'aria-hidden': 'true', text: '›' }), summary, tools);
            const body = el('div', { class: 'card-body' });
            function toggle() {
                const open = !card.classList.contains('is-open');
                card.classList.toggle('is-open', open);
                head.setAttribute('aria-expanded', String(open));
                if (open) { state.open.add(key); if (!body.childElementCount) fill(); } else state.open.delete(key);
            }
            function fill() {
                renderFields(body, f.fields.filter((x) => !x.advanced), { doc: scope.doc, base: path.concat(i) });
                const adv = f.fields.filter((x) => x.advanced);
                if (adv.length) {
                    const d = el('details', {}, el('summary', { class: 'small muted', text: 'Advanced' }));
                    renderFields(d, adv, { doc: scope.doc, base: path.concat(i) });
                    body.append(d);
                }
            }
            if (isOpen) fill();
            card.append(head, body);
            box.append(card);
        });
        wrap.append(box);
        wrap.append(el('button', { type: 'button', class: 'btn btn-small add-btn', text: '+ ' + (f.addLabel || 'Add'), onclick: () => {
            let arr = getAt(state.draft[scope.doc], path);
            if (!Array.isArray(arr)) { arr = []; setAt(state.draft[scope.doc], path, arr); }
            const item = clone(f.template);
            if (item && typeof item === 'object' && 'id' in item && !item.id) item.id = (scope.doc === 'knowledge' ? 'custom-' : 'project-') + uid();
            arr.push(item);
            state.open.add(pathStr + '.' + (arr.length - 1));
            onEdit(); rerender();
        } }));
        return wrap;
    }

    // Live card titles while typing.
    function refreshSummaries() {
        SCHEMA.forEach((tab) => (function walk(fields, scope) {
            (fields || []).forEach((f) => {
                const s = f.doc ? { doc: f.doc, base: [] } : scope;
                if (f.type === 'row') return walk(f.fields, s);
                if (f.type !== 'list' || !f.summary) return;
                const path = fieldPath(s, f.key);
                const items = getAt(state.draft[s.doc], path) || [];
                items.forEach((item, i) => {
                    const span = document.querySelector('[data-summary="' + CSS.escape(s.doc + ':' + path.join('.') + '.' + i) + '"]');
                    if (span) span.textContent = f.summary(item || {});
                    if (item && typeof item === 'object') walk(f.fields, { doc: s.doc, base: path.concat(i) });
                });
            });
        })(tab.fields, { doc: 'content', base: [] }));
    }

    function renderOrder(f, scope) {
        const c = state.draft.content;
        const wrap = el('div', { class: 'field' }, el('div', { class: 'field-label', text: f.label }));
        const list = el('div', { class: 'order-list' });
        const fixed = (name) => el('div', { class: 'order-item order-fixed' }, el('span', { class: 'order-name', text: name }), el('span', { class: 'small muted', text: 'Always shown' }));
        list.append(fixed('Hero & About'));
        const order = c.layout.order;
        order.forEach((id, i) => {
            const visible = !c[id] || c[id].visible !== false;
            const cb = el('input', { type: 'checkbox', checked: visible, onchange: (e) => { c[id].visible = e.target.checked; onEdit(); wrap.replaceWith(renderOrder(f, scope)); } });
            list.append(el('div', { class: 'order-item' + (visible ? '' : ' is-hidden') },
                el('span', { class: 'order-name', text: f.sections[id] || id }),
                el('label', { class: 'switch', title: visible ? 'Shown' : 'Hidden' }, cb, el('span', { class: 'switch-track', 'aria-hidden': 'true' }), el('span', { class: 'sr-only small', text: visible ? 'Shown' : 'Hidden' })),
                el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Move up', disabled: i === 0, text: '↑', onclick: () => { order.splice(i - 1, 0, order.splice(i, 1)[0]); onEdit(); wrap.replaceWith(renderOrder(f, scope)); } }),
                el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Move down', disabled: i === order.length - 1, text: '↓', onclick: () => { order.splice(i + 1, 0, order.splice(i, 1)[0]); onEdit(); wrap.replaceWith(renderOrder(f, scope)); } })));
        });
        list.append(fixed('Contact'), fixed('Footer'));
        wrap.append(list);
        if (f.help) wrap.append(el('p', { class: 'help', text: f.help }));
        return wrap;
    }

    /* =====================================================
       Tabs
       ===================================================== */
    function renderSidebar() {
        const nav = $('#sidebar');
        nav.textContent = '';
        SCHEMA.forEach((t) => {
            if (t.id === 'media') nav.append(el('div', { class: 'nav-sep' }));
            nav.append(el('button', { type: 'button', class: 'nav-item' + (t.id === state.tab ? ' is-active' : ''), 'data-tab': t.id,
                'aria-current': t.id === state.tab ? 'page' : null, onclick: () => openTab(t.id) },
                el('span', { class: 'nav-icon', 'aria-hidden': 'true', text: t.icon }), el('span', { class: 'nav-label', text: t.title }),
                el('span', { class: 'nav-dot', hidden: true, title: 'Unpublished changes' })));
        });
        refreshChrome();
    }

    function openTab(id, focusPath) {
        state.tab = id;
        if (focusPath) {
            // open every card on the way to the field ("content:projects.items.2.title")
            const [doc, p] = focusPath.split(':');
            const parts = p.split('.');
            parts.forEach((seg, i) => { if (/^\d+$/.test(seg)) state.open.add(doc + ':' + parts.slice(0, i + 1).join('.')); });
        }
        document.querySelectorAll('.nav-item').forEach((b) => {
            b.classList.toggle('is-active', b.dataset.tab === id);
            b.setAttribute('aria-current', b.dataset.tab === id ? 'page' : 'false');
        });
        const tab = SCHEMA.find((t) => t.id === id);
        const editor = $('#editor');
        editor.textContent = '';
        editor.append(el('div', { class: 'editor-head' }, el('h1', { text: tab.title }), el('p', { text: tab.description || '' })));
        if (tab.custom === 'start') renderStart();
        else if (tab.custom === 'media') renderMediaTab();
        else if (tab.custom === 'settings') renderSettings();
        else {
            const form = el('div', { class: 'form' });
            renderFields(form, tab.fields, { doc: 'content', base: [] });
            editor.append(form);
        }
        editor.scrollTop = 0;
        if (tab.preview) scrollPreview(tab.preview);
        if (focusPath) {
            const target = document.querySelector('[data-path="' + CSS.escape(focusPath) + '"]');
            if (target) { target.scrollIntoView({ block: 'center' }); const inp = target.querySelector('input, textarea, select'); if (inp) inp.focus(); }
        }
    }

    function renderStart(refreshOnly) {
        const editor = $('#editor');
        let box = $('#start-body');
        if (refreshOnly && !box) return;
        if (!box) { box = el('div', { id: 'start-body' }); editor.append(box); }
        box.textContent = '';
        const changed = changedTabs().map((id) => SCHEMA.find((t) => t.id === id));
        const p1 = el('div', { class: 'panel' }, el('h2', { text: hasChanges() ? 'Waiting to go live' : 'Everything is live' }));
        if (hasChanges()) {
            const ul = el('ul', { class: 'changes' });
            changed.forEach((t) => ul.append(el('li', {}, el('button', { type: 'button', class: 'linklike', text: t.title, onclick: () => openTab(t.id) }))));
            if (state.uploads.size) ul.append(el('li', {}, el('button', { type: 'button', class: 'linklike', text: state.uploads.size + ' new upload' + (state.uploads.size === 1 ? '' : 's'), onclick: () => openTab('media') })));
            if (!changed.length && !state.uploads.size) ul.append(el('li', { text: 'Small behind-the-scenes changes' }));
            p1.append(ul, el('div', { class: 'media-actions' },
                el('button', { type: 'button', class: 'btn btn-primary', text: state.mode === 'local' ? 'Download files' : 'Publish now', onclick: publish }),
                el('button', { type: 'button', class: 'btn btn-ghost', text: 'Discard all changes', onclick: discardAll })));
        } else {
            p1.append(el('p', { class: 'muted', text: 'Pick a section on the left to start editing. Changes appear in the preview instantly and are saved as a draft until you publish.' }));
        }
        box.append(p1);
        if (state.deploy) box.append(renderDeploy());
        const last = JSON.parse(localStorage.getItem(LS.last) || 'null');
        if (last && !state.deploy) box.append(el('div', { class: 'panel' }, el('h2', { text: 'Last published' }),
            el('p', { class: 'muted', text: new Date(last.at).toLocaleString() + ' · ' + last.summary }),
            last.url ? el('a', { href: last.url, target: '_blank', rel: 'noopener', text: 'See the change on GitHub ↗' }) : null));
        box.append(el('div', { class: 'panel' }, el('h2', { text: 'How it works' }), el('ul', {},
            el('li', { text: 'Edit any section on the left; the preview updates as you type.' }),
            el('li', { text: 'Your changes are kept as a draft in this browser until you publish.' }),
            el('li', { text: 'Publish saves everything to GitHub in one step; your site updates about a minute later.' }),
            el('li', { text: 'The AI assistant learns new projects, jobs and skills from the page automatically.' }))));
        if (state.mode === 'local') box.append(el('div', { class: 'panel' }, el('h2', { text: 'Preview-only mode' }),
            el('p', { class: 'muted', text: 'You\'re not connected to GitHub, so Publish downloads the changed files instead. Connect a token in Settings to publish directly.' })));
    }

    function renderDeploy() {
        const d = state.deploy;
        const live = d.state === 'live';
        const text = live ? 'Your changes are live.' : d.state === 'timeout'
            ? 'Saved to GitHub. The site hasn\'t updated yet; it usually takes 1–2 minutes. Check again shortly.'
            : 'Saved to GitHub. Waiting for your site to update…';
        return el('div', { class: 'panel' }, el('h2', { text: 'Publishing' }),
            el('div', { class: 'deploy' + (live ? ' is-live' : '') }, el('span', { class: 'spinner', 'aria-hidden': 'true' }), el('span', { text })),
            el('div', { class: 'media-actions' },
                live ? el('a', { class: 'btn btn-small', href: state.draft.content.site.url + '?v=' + Date.now(), target: '_blank', rel: 'noopener', text: 'Open your site ↗' }) : null,
                d.commitUrl ? el('a', { class: 'btn btn-ghost btn-small', href: d.commitUrl, target: '_blank', rel: 'noopener', text: 'View on GitHub ↗' }) : null));
    }

    function renderMediaTab() {
        const editor = $('#editor');
        const pending = el('div', { class: 'panel' }, el('h2', { text: 'Waiting to be published' }));
        if (!state.uploads.size) pending.append(el('p', { class: 'muted', text: 'No new uploads. Use the Upload buttons next to any image or file field.' }));
        else {
            const grid = el('div', { class: 'media-grid' });
            state.uploads.forEach((u, path) => grid.append(el('div', { class: 'media-card' },
                /^image\//.test(u.type) ? el('img', { src: u.url, alt: '' }) : el('div', { class: 'file-icon', text: '📄' }),
                el('div', { class: 'media-meta' }, el('strong', { text: u.name }), el('code', { text: path }), el('span', { class: 'muted', text: fmtBytes(u.size) }),
                    el('button', { type: 'button', class: 'btn btn-ghost btn-small btn-danger', text: 'Remove', onclick: () => {
                        if (JSON.stringify(state.draft).includes('"' + path + '"')) return toast('That file is still used on the page. Clear the field that uses it first.', 'error');
                        removeUpload(path); onEdit(); openTab('media');
                    } })))));
            pending.append(grid);
        }
        const existing = el('div', { class: 'panel' }, el('h2', { text: 'Uploaded earlier' }), el('p', { class: 'muted', text: 'Loading…' }));
        editor.append(pending, existing);
        if (state.mode !== 'github') { existing.lastChild.textContent = 'Connect to GitHub to see files uploaded earlier.'; return; }
        gh.list(UPLOAD_DIR.replace(/\/$/, '')).then((files) => {
            existing.lastChild.remove();
            if (!files.length) return existing.append(el('p', { class: 'muted', text: 'Nothing yet.' }));
            const grid = el('div', { class: 'media-grid' });
            files.filter((x) => x.type === 'file').forEach((x) => grid.append(el('div', { class: 'media-card' },
                /\.(png|jpe?g|webp|gif|svg)$/i.test(x.name) ? el('img', { src: '../' + x.path, alt: '', loading: 'lazy' }) : el('div', { class: 'file-icon', text: '📄' }),
                el('div', { class: 'media-meta' }, el('code', { text: x.path }), el('span', { class: 'muted', text: fmtBytes(x.size) }),
                    el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Copy path', onclick: () => navigator.clipboard.writeText(x.path).then(() => toast('Copied ' + x.path, 'ok')) })))));
            existing.append(grid);
        }).catch((e) => { existing.lastChild.textContent = e.message; });
    }

    function renderSettings() {
        const editor = $('#editor');
        const conn = el('div', { class: 'panel' }, el('h2', { text: 'GitHub connection' }));
        if (state.mode === 'github') {
            conn.append(el('dl', { class: 'kv' },
                el('dt', { text: 'Signed in as' }), el('dd', { text: state.user ? state.user.login : '…' }),
                el('dt', { text: 'Repository' }), el('dd', {}, el('a', { href: 'https://github.com/' + state.cfg.owner + '/' + state.cfg.repo, target: '_blank', rel: 'noopener', text: state.cfg.owner + '/' + state.cfg.repo })),
                el('dt', { text: 'Branch' }), el('dd', { text: state.cfg.branch }),
                el('dt', { text: 'Token kept' }), el('dd', { text: localStorage.getItem(LS.token) ? 'On this device until you sign out' : 'Until this tab closes' })),
                el('div', { class: 'media-actions' }, el('button', { type: 'button', class: 'btn btn-small', text: 'Sign out', onclick: signOut })));
        } else {
            conn.append(el('p', { class: 'muted', text: 'Preview-only mode: not connected.' }),
                el('button', { type: 'button', class: 'btn btn-small', text: 'Connect to GitHub', onclick: signOut }));
        }
        const files = el('div', { class: 'panel' }, el('h2', { text: 'Download' }),
            el('p', { class: 'muted', text: 'Get the generated files, for example to upload them by hand.' }),
            el('div', { class: 'media-actions' },
                el('button', { type: 'button', class: 'btn btn-small', text: 'index.html', onclick: () => download('index.html', buildFiles().find((f) => f.path === 'index.html').text, 'text/html') }),
                el('button', { type: 'button', class: 'btn btn-small', text: 'site.json', onclick: () => download('site.json', JSON.stringify(state.draft.content, null, 2) + '\n', 'application/json') }),
                el('button', { type: 'button', class: 'btn btn-small', text: 'knowledge.json', onclick: () => download('knowledge.json', JSON.stringify(state.draft.knowledge, null, 2) + '\n', 'application/json') })));
        const draft = el('div', { class: 'panel' }, el('h2', { text: 'Draft' }),
            el('p', { class: 'muted', text: 'Throw away everything that isn\'t published, or load the latest version from ' + (state.mode === 'github' ? 'GitHub' : 'the site') + '.' }),
            el('div', { class: 'media-actions' },
                el('button', { type: 'button', class: 'btn btn-small btn-danger', text: 'Discard all changes', onclick: discardAll }),
                el('button', { type: 'button', class: 'btn btn-small', text: 'Reload latest', onclick: async () => {
                    if (hasChanges() && !(await ask('Reload?', 'Your unpublished changes will be replaced by the latest published version.', [{ label: 'Cancel', value: false }, { label: 'Reload', value: true, kind: 'danger' }]))) return;
                    await loadPublished(); await store.clear(); state.uploads.clear(); localStorage.removeItem(LS.draft);
                    renderSidebar(); openTab('settings'); renderPreview(); toast('Loaded the latest version.', 'ok');
                } })));
        editor.append(conn, files, draft);
    }

    function download(name, text, type) {
        const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    async function discardAll() {
        const ok = await ask('Discard all changes?', 'Everything that isn\'t published (edits and uploads) will be thrown away.',
            [{ label: 'Cancel', value: false }, { label: 'Discard', value: true, kind: 'danger' }]);
        if (!ok) return;
        state.draft = { content: clone(state.published.content), knowledge: clone(state.published.knowledge) };
        state.uploads.forEach((u) => URL.revokeObjectURL(u.url));
        state.uploads.clear();
        await store.clear().catch(() => {});
        localStorage.removeItem(LS.draft);
        state.errors.clear();
        openTab(state.tab);
        renderPreview();
        refreshChrome();
        toast('Changes discarded.', 'ok');
    }

    /* =====================================================
       Preview
       ===================================================== */
    let previewSeq = 0;
    let pendingScroll = null;
    function previewHtml() {
        return R.renderSite(state.draft.content, { preview: true, asset: previewAsset });
    }
    function renderPreview() {
        const frame = $('#preview');
        if ($('#app').classList.contains('no-preview') && window.innerWidth > 1100) return;
        let keepY = 0;
        try { keepY = frame.contentWindow.scrollY || 0; } catch (e) { /* not loaded */ }
        const html = previewHtml();
        const seq = ++previewSeq;
        frame.onload = () => {
            if (seq !== previewSeq) return;
            // Ignore the frame's initial blank page; wait for preview.html (at the site root).
            let loc = '';
            try { loc = frame.contentWindow.location.href; } catch (e) { /* not ready */ }
            if (!/preview\.html/.test(loc)) return;
            const restore = () => {
                const win = frame.contentWindow, doc = frame.contentDocument;
                if (!doc || !doc.querySelector('.site-header')) return;
                if (pendingScroll) {
                    const t = doc.querySelector(pendingScroll);
                    if (t) win.scrollTo(0, t.getBoundingClientRect().top + win.scrollY - 10);
                    pendingScroll = null;
                } else if (keepY) win.scrollTo(0, keepY);
            };
            // The written page fires another load event when it's ready.
            frame.onload = () => { if (seq === previewSeq) { frame.onload = null; restore(); } };
            setTimeout(restore, 400);
            frame.contentWindow.postMessage({ type: 'portfolio-preview', html, knowledge: JSON.stringify(state.draft.knowledge) }, location.origin);
        };
        frame.src = '../preview.html?r=' + seq;
    }
    const schedulePreview = debounce(renderPreview, 450);
    function scrollPreview(sel) {
        const frame = $('#preview');
        try {
            const doc = frame.contentDocument;
            const t = doc && doc.querySelector(sel);
            if (t) { frame.contentWindow.scrollTo({ top: t.getBoundingClientRect().top + frame.contentWindow.scrollY - 10, behavior: 'smooth' }); return; }
        } catch (e) { /* not ready */ }
        pendingScroll = sel;
    }
    function setDevice(d) {
        localStorage.setItem(LS.device, d);
        document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.device === d));
        const stage = $('#preview-stage');
        stage.classList.toggle('is-tablet', d === 'tablet');
        stage.classList.toggle('is-mobile', d === 'mobile');
    }

    /* =====================================================
       Validation
       ===================================================== */
    function validate() {
        const c = state.draft.content, k = state.draft.knowledge;
        const problems = [];
        const need = (tab, path, msg) => { if (!String(getAt(c, path) == null ? '' : getAt(c, path)).trim()) problems.push({ level: 'error', tab, path: 'content:' + path, msg }); };
        need('site', 'site.title', 'The browser tab title is empty.');
        need('site', 'site.url', 'The site address is empty.');
        need('profile', 'person.name', 'Your name is empty.');
        need('profile', 'person.email', 'Your email is empty.');
        need('layout', 'nav.wordmark', 'The name in the header is empty.');
        need('hero', 'hero.line1', 'Headline line 1 is empty.');
        need('hero', 'hero.photo', 'The hero photo is missing.');
        need('about', 'about.photo', 'The About photo is missing.');
        if (c.person.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.person.email)) problems.push({ level: 'error', tab: 'profile', path: 'content:person.email', msg: 'The email address doesn\'t look right.' });
        if (c.site.url && !/^https?:\/\/.+\/$/.test(c.site.url)) problems.push({ level: 'warning', tab: 'site', path: 'content:site.url', msg: 'The site address should start with https:// and end with /.' });
        const ids = new Set();
        (c.projects.items || []).forEach((p, i) => {
            if (!p.id) p.id = slug(p.title) || 'project-' + uid();
            p.id = slug(p.id) || 'project-' + uid();
            while (ids.has(p.id)) p.id += '-2';
            ids.add(p.id);
            if (!String(p.title || '').trim()) problems.push({ level: 'error', tab: 'projects', path: 'content:projects.items.' + i + '.title', msg: 'Project ' + (i + 1) + ' has no name.' });
            (p.links || []).forEach((l, j) => {
                if (l.url && !/^(https?:\/\/|mailto:|#|\{)/.test(l.url) && !/^[\w./-]+$/.test(l.url)) problems.push({ level: 'warning', tab: 'projects', path: 'content:projects.items.' + i + '.links.' + j + '.url', msg: '"' + (l.label || 'Link') + '" in ' + (p.title || 'a project') + ' has an unusual address.' });
            });
        });
        ['experience', 'journey'].forEach((sec) => (c[sec].items || []).forEach((it, i) => {
            if (!String(it.title || '').trim()) problems.push({ level: 'error', tab: sec, path: 'content:' + sec + '.items.' + i + '.title', msg: 'An entry in ' + sec + ' has no title.' });
        }));
        const kids = new Set();
        (k.entries || []).forEach((e, i) => {
            if (!e.id) e.id = 'custom-' + uid();
            if (kids.has(e.id)) e.id = e.id + '-' + uid();
            kids.add(e.id);
            if (!String(e.title || '').trim()) problems.push({ level: 'error', tab: 'assistant', path: 'knowledge:entries.' + i + '.title', msg: 'An assistant topic has no title.' });
            if (!String(e.answer || '').trim()) problems.push({ level: 'error', tab: 'assistant', path: 'knowledge:entries.' + i + '.answer', msg: 'The assistant topic "' + (e.title || '') + '" has no answer.' });
        });
        if (c.footer.scene && c.footer.scene.show !== false && !c.footer.scene.image) problems.push({ level: 'warning', tab: 'footer', path: 'content:footer.scene.image', msg: 'The footer scene is on but has no figure image.' });
        return problems;
    }

    async function showProblems(problems) {
        state.errors.clear();
        problems.filter((p) => p.level === 'error').forEach((p) => state.errors.set(p.path.split(':')[1], p.msg));
        const errors = problems.filter((p) => p.level === 'error');
        const list = el('ul', { class: 'problems' }, problems.map((p) => el('li', { class: 'is-' + p.level },
            (p.level === 'error' ? 'Must fix: ' : 'Check: ') + p.msg + ' ',
            el('button', { type: 'button', class: 'linklike', text: 'Go there', onclick: () => { $('#dialog').close(); openTab(p.tab, p.path); } }))));
        const buttons = errors.length ? [{ label: 'OK', value: false, kind: 'primary' }] : [{ label: 'Go back', value: false }, { label: 'Publish anyway', value: true, kind: 'primary' }];
        return ask(errors.length ? 'A few things need fixing first' : 'Before you publish', list, buttons);
    }

    /* =====================================================
       Publish
       ===================================================== */
    function buildFiles() {
        const files = [];
        const content = state.draft.content;
        files.push({ path: 'index.html', text: R.renderSite(content) });
        files.push({ path: CONTENT_PATH, text: JSON.stringify(content, null, 2) + '\n' });
        if (!same(state.draft.knowledge, state.published.knowledge)) files.push({ path: KNOWLEDGE_PATH, text: JSON.stringify(state.draft.knowledge, null, 2) + '\n' });
        return files;
    }

    async function publish() {
        if (state.publishing) return;
        if (!hasChanges()) return toast('Nothing to publish; everything is already live.', 'ok');
        const problems = validate();
        if (problems.length) {
            const go = await showProblems(problems);
            if (!go) { openTab(state.tab); return; }
        }
        // only send uploads the content still uses
        const used = JSON.stringify(state.draft);
        const uploads = [...state.uploads.entries()].filter(([p]) => used.includes('"' + p + '"'));

        const stamp = new Date().toISOString();
        state.draft.content.meta.updated = stamp;
        const files = buildFiles();

        if (state.mode === 'local') {
            files.forEach((f) => download(f.path.split('/').pop(), f.text, f.path.endsWith('.html') ? 'text/html' : 'application/json'));
            uploads.forEach(([p, u]) => { const a = el('a', { href: u.url, download: p.split('/').pop() }); document.body.append(a); a.click(); a.remove(); });
            toast('Downloaded the files. Upload them to the same paths in your repository.', 'ok');
            return;
        }

        const summary = changedTabs().map((id) => SCHEMA.find((t) => t.id === id).title).join(', ') || 'small changes';
        state.publishing = true;
        refreshChrome();
        const status = $('#status');
        try {
            // Don't silently overwrite changes made elsewhere (another device, or code pushed to GitHub).
            const remote = await gh.file(CONTENT_PATH).catch((e) => { if (e.status === 404) return null; throw e; });
            if (remote && state.published.shas.content && remote.sha !== state.published.shas.content) {
                const ok = await ask('The site changed on GitHub', [
                    'Someone (or another device) published changes since you opened the admin.',
                    'Publishing now replaces the content with your version. To keep both, choose Cancel, copy your edits somewhere, then use Settings → Reload latest.',
                ], [{ label: 'Cancel', value: false }, { label: 'Replace with mine', value: true, kind: 'danger' }]);
                if (!ok) throw Object.assign(new Error('Publishing cancelled.'), { quiet: true });
            }
            for (const [path, u] of uploads) files.push({ path, base64: await blobToBase64(u.blob) });
            const commit = await gh.commit(files, 'Update portfolio from admin: ' + summary, (msg) => { status.textContent = msg; });

            state.published = {
                content: clone(state.draft.content), knowledge: clone(state.draft.knowledge),
                shas: { content: files.find((f) => f.path === CONTENT_PATH).sha, knowledge: (files.find((f) => f.path === KNOWLEDGE_PATH) || {}).sha || state.published.shas.knowledge },
            };
            state.uploads.forEach((u) => URL.revokeObjectURL(u.url));
            state.uploads.clear();
            await store.clear().catch(() => {});
            localStorage.removeItem(LS.draft);
            const commitUrl = 'https://github.com/' + state.cfg.owner + '/' + state.cfg.repo + '/commit/' + commit.sha;
            localStorage.setItem(LS.last, JSON.stringify({ at: Date.now(), summary, url: commitUrl }));
            state.deploy = { stamp, state: 'waiting', commitUrl };
            toast('Published! Your site updates in about a minute.', 'ok');
            openTab('start');
            watchDeploy(stamp);
        } catch (e) {
            if (!e.quiet) toast('Couldn\'t publish: ' + e.message, 'error');
            delete state.draft.content.meta.updated;
            state.draft.content.meta.updated = state.published.content.meta.updated;
        } finally {
            state.publishing = false;
            refreshChrome();
        }
    }

    async function watchDeploy(stamp) {
        const url = state.draft.content.site.url.replace(/\/?$/, '/') + CONTENT_PATH;
        const started = Date.now();
        while (state.deploy && state.deploy.stamp === stamp) {
            await new Promise((r) => setTimeout(r, 6000));
            try {
                const live = await fetch(url + '?cb=' + Date.now(), { cache: 'no-store' }).then((r) => r.json());
                if (live.meta && live.meta.updated === stamp) { state.deploy.state = 'live'; break; }
            } catch (e) { /* not reachable yet */ }
            if (Date.now() - started > 4 * 60 * 1000) { state.deploy.state = 'timeout'; break; }
        }
        if (state.tab === 'start') renderStart(true);
        if (state.deploy && state.deploy.state === 'live') toast('Your changes are live.', 'ok');
    }

    /* =====================================================
       Sign in / out
       ===================================================== */
    function showLogin(message) {
        $('#app').hidden = true;
        $('#login').hidden = false;
        $('#login-owner').value = state.cfg.owner;
        $('#login-repo').value = state.cfg.repo;
        $('#login-branch').value = state.cfg.branch;
        $('#login-api').value = state.cfg.api;
        const err = $('#login-error');
        err.hidden = !message;
        err.textContent = message || '';
        setTimeout(() => $('#login-token').focus(), 50);
    }

    async function connect(token, remember) {
        state.token = token;
        state.mode = 'github';
        state.user = await gh.user();
        await gh.repo();
        if (remember) { localStorage.setItem(LS.token, token); sessionStorage.removeItem(LS.token); }
        else { sessionStorage.setItem(LS.token, token); localStorage.removeItem(LS.token); }
    }

    function signOut() {
        localStorage.removeItem(LS.token);
        sessionStorage.removeItem(LS.token);
        state.token = '';
        state.user = null;
        showLogin();
    }

    async function startApp() {
        $('#login').hidden = true;
        $('#app').hidden = false;
        $('#status').textContent = 'Loading your site…';
        await loadPublished();
        await restoreDraft();
        $('#view-site').href = state.published.content.site.url;
        if (window.innerWidth <= 1100) {          // small screens: preview opens on demand
            $('#app').classList.add('no-preview');
            $('#toggle-preview').textContent = 'Show preview';
            $('#toggle-preview').setAttribute('aria-pressed', 'false');
        }
        renderSidebar();
        openTab('start');
        setDevice(localStorage.getItem(LS.device) || 'desktop');
        renderPreview();
        refreshChrome();
    }

    /* =====================================================
       Wiring
       ===================================================== */
    $('#login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        state.cfg = { owner: $('#login-owner').value.trim() || 'chayan2006', repo: $('#login-repo').value.trim() || 'Protfolio',
            branch: $('#login-branch').value.trim() || 'main', api: $('#login-api').value.trim() || 'https://api.github.com' };
        localStorage.setItem(LS.cfg, JSON.stringify(state.cfg));
        const btn = $('#login-submit');
        btn.disabled = true; btn.textContent = 'Connecting…';
        try {
            await connect($('#login-token').value.trim(), $('#login-remember').checked);
            $('#login-token').value = '';
            await startApp();
        } catch (err) {
            showLogin(err.message);
        } finally {
            btn.disabled = false; btn.textContent = 'Connect to GitHub';
        }
    });
    $('#login-local').addEventListener('click', async () => {
        state.mode = 'local';
        try { await startApp(); } catch (err) { showLogin('Couldn\'t load the site files: ' + err.message); }
    });
    $('#publish').addEventListener('click', publish);
    $('#toggle-preview').addEventListener('click', (e) => {
        const app = $('#app');
        const hide = !app.classList.contains('no-preview');
        app.classList.toggle('no-preview', hide);
        e.currentTarget.textContent = hide ? 'Show preview' : 'Hide preview';
        e.currentTarget.setAttribute('aria-pressed', String(!hide));
        if (!hide) renderPreview();
    });
    document.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => setDevice(b.dataset.device)));
    $('#open-preview').addEventListener('click', () => {
        const w = window.open('../preview.html', '_blank');
        if (!w) return toast('Your browser blocked the new tab.', 'error');
        const html = previewHtml();
        w.addEventListener('load', () => w.postMessage({ type: 'portfolio-preview', html, knowledge: JSON.stringify(state.draft.knowledge) }, location.origin));
    });
    window.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveDraft(); toast('Draft saved in this browser.', 'ok'); }
    });
    window.addEventListener('beforeunload', (e) => { if (state.publishing) { e.preventDefault(); e.returnValue = ''; } });

    // Start: reuse a saved token if there is one.
    (async () => {
        if (!SCHEMA || !R) return showLogin('The admin files didn\'t load completely. Refresh the page.');
        if (state.token) {
            try { await connect(state.token, !!localStorage.getItem(LS.token)); await startApp(); return; }
            catch (e) { return showLogin(e.message); }
        }
        showLogin();
    })();
})();
