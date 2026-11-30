/* =========================================================
   Portfolio assistant: chat window + bridge to Python.
   The bot's logic lives in assets/ai/bot.py and its knowledge in
   assets/ai/knowledge.json. On the first open, this file starts
   MicroPython (Python compiled to WebAssembly, ~560 KB), loads
   bot.py into it, and sends every question to Python's answer().
   ========================================================= */
(function () {
    'use strict';

    const base = document.baseURI;
    const PATHS = {
        runtime: new URL('assets/ai/vendor/micropython.mjs', base).href,
        wasm: new URL('assets/ai/vendor/micropython.wasm', base).href,
        bot: new URL('assets/ai/bot.py?v=2', base).href,
        knowledge: new URL('assets/ai/knowledge.json?v=2', base).href,
    };
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Python engine ---------- */
    let engine = null;       // Promise<{ answer(q) -> result, data }>

    function startPython() {
        if (engine) return engine;
        engine = (async () => {
            const [{ loadMicroPython }, botSource, knowledgeText] = await Promise.all([
                import(PATHS.runtime),
                fetch(PATHS.bot).then((r) => { if (!r.ok) throw new Error('bot.py ' + r.status); return r.text(); }),
                fetch(PATHS.knowledge).then((r) => { if (!r.ok) throw new Error('knowledge.json ' + r.status); return r.text(); }),
            ]);
            const mp = await loadMicroPython({ url: PATHS.wasm, heapsize: 4 * 1024 * 1024 });
            mp.runPython(botSource);
            mp.globals.get('load')(knowledgeText);
            const pyAnswer = mp.globals.get('answer');
            const pyReset = mp.globals.get('reset');
            return {
                data: JSON.parse(knowledgeText),
                answer: (q) => JSON.parse(pyAnswer(q)),
                reset: () => pyReset(),
            };
        })();
        return engine;
    }

    /* ---------- Chat window ---------- */
    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'bot-launcher';
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'bot-panel');
    launcher.innerHTML = '<span class="bot-launcher-dot" aria-hidden="true"></span><span class="bot-launcher-text">Ask about Chayan</span>' +
        '<svg class="bot-launcher-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

    const panel = document.createElement('section');
    panel.id = 'bot-panel';
    panel.className = 'bot-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Ask about Chayan');
    panel.hidden = true;
    panel.innerHTML =
        '<header class="bot-header">' +
        '  <div class="bot-avatar" aria-hidden="true">CK</div>' +
        '  <div class="bot-title"><strong>Ask about Chayan</strong><span class="bot-status">Answers only from his CV &amp; portfolio</span></div>' +
        '  <button type="button" class="bot-reset" aria-label="Start a new chat" title="New chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '  <button type="button" class="bot-close" aria-label="Close assistant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>' +
        '</header>' +
        '<div class="bot-log" role="log" aria-live="polite"></div>' +
        '<div class="bot-chips" aria-label="Suggested questions"></div>' +
        '<form class="bot-form">' +
        '  <label class="sr-only" for="bot-input">Ask a question about Chayan</label>' +
        '  <input id="bot-input" type="text" autocomplete="off" maxlength="200" placeholder="Ask about projects, skills, experience…">' +
        '  <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '</form>' +
        '<p class="bot-engine" aria-hidden="true"><span class="bot-engine-dot"></span><span class="bot-engine-text">Starting Python…</span></p>';

    document.body.appendChild(launcher);
    document.body.appendChild(panel);

    const log = panel.querySelector('.bot-log');
    const chips = panel.querySelector('.bot-chips');
    const form = panel.querySelector('.bot-form');
    const input = panel.querySelector('#bot-input');
    const closeBtn = panel.querySelector('.bot-close');
    const engineNote = panel.querySelector('.bot-engine');
    const engineText = panel.querySelector('.bot-engine-text');
    let greeted = false;
    let busy = false;

    function setEngineState(state, text) {
        engineNote.dataset.state = state;
        engineText.textContent = text;
    }

    function setChips(list) {
        chips.textContent = '';
        list.forEach((label) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'bot-chip';
            b.textContent = label;
            b.addEventListener('click', () => ask(label));
            chips.appendChild(b);
        });
    }

    function scrollDown() { log.scrollTop = log.scrollHeight; }

    function addUser(text) {
        const m = document.createElement('div');
        m.className = 'bot-msg is-user';
        m.textContent = text;                 // user text is never rendered as HTML
        log.appendChild(m);
        scrollDown();
    }

    function addBot(result, question) {
        const m = document.createElement('div');
        m.className = 'bot-msg is-bot';
        if (result.corrected) {
            const note = document.createElement('p');
            note.className = 'bot-corrected';
            note.textContent = 'Showing results for “' + result.corrected + '”';
            m.appendChild(note);
        }
        const body = document.createElement('div');
        body.className = 'bot-body';
        body.innerHTML = result.html;         // trusted, hand-written knowledge-base HTML
        m.appendChild(body);
        if (result.ask && question) {
            // Questions the bot can't answer go straight to Chayan, pre-filled.
            const ask = document.createElement('a');
            ask.className = 'bot-ask';
            ask.href = 'mailto:chayankhatua2006@gmail.com?subject=' + encodeURIComponent('Question from your portfolio') +
                '&body=' + encodeURIComponent('Hi Chayan,\n\n' + question + '\n\n');
            ask.textContent = 'Ask Chayan by email';
            m.appendChild(ask);
        }
        const sources = result.sources || [];
        if (sources.length) {
            const row = document.createElement('div');
            row.className = 'bot-sources';
            sources.forEach((src) => {
                const a = document.createElement('a');
                a.className = 'bot-source';
                a.href = src.section;
                a.textContent = 'Source: ' + src.title;
                a.addEventListener('click', () => { if (window.innerWidth < 640) close(); });
                row.appendChild(a);
            });
            m.appendChild(row);
        }
        log.appendChild(m);
        if (!reduceMotion) {
            m.classList.add('is-entering');
            requestAnimationFrame(() => m.classList.remove('is-entering'));
        }
        scrollDown();
    }

    function addTyping() {
        const t = document.createElement('div');
        t.className = 'bot-msg is-bot is-typing';
        t.setAttribute('aria-label', 'Assistant is typing');
        t.innerHTML = '<span></span><span></span><span></span>';
        log.appendChild(t);
        scrollDown();
        return t;
    }

    async function ask(text) {
        const q = text.trim();
        if (!q || busy) return;
        busy = true;
        addUser(q);
        input.value = '';
        const typing = addTyping();
        const minDelay = new Promise((r) => setTimeout(r, reduceMotion ? 0 : 380));
        let result;
        try {
            const bot = await startPython();
            result = bot.answer(q);
        } catch (err) {
            result = {
                html: 'Sorry, the Python engine couldn\'t start in this browser. You can still reach Chayan at ' +
                    '<a href="mailto:chayankhatua2006@gmail.com">chayankhatua2006@gmail.com</a>.',
                sources: [], related: [],
            };
        }
        await minDelay;
        typing.remove();
        addBot(result, q);
        const next = (result.related || []).map((r) => r.question);
        if (next.length) setChips(next);
        busy = false;
    }

    function open() {
        panel.hidden = false;
        launcher.setAttribute('aria-expanded', 'true');
        launcher.classList.add('is-open');
        requestAnimationFrame(() => panel.classList.add('is-open'));
        if (!greeted) {
            greeted = true;
            setEngineState('loading', 'Starting Python…');
            startPython().then((bot) => {
                setEngineState('ready', 'Running on Python · MicroPython in your browser');
                addBot({ html: bot.data.greeting, sources: [] });
                setChips(bot.data.suggestions);
            }).catch((err) => {
                console.error('Python engine failed to start:', err);
                setEngineState('error', 'Python engine unavailable');
                addBot({
                    html: 'Sorry, the Python engine couldn\'t start here' +
                        (location.protocol === 'file:' ? ' (open the site through a web server, not as a local file)' : '') +
                        '. You can reach Chayan at <a href="mailto:chayankhatua2006@gmail.com">chayankhatua2006@gmail.com</a>.',
                    sources: [],
                });
            });
        }
        setTimeout(() => input.focus(), 50);
    }

    function close() {
        panel.classList.remove('is-open');
        launcher.setAttribute('aria-expanded', 'false');
        launcher.classList.remove('is-open');
        setTimeout(() => { panel.hidden = true; }, reduceMotion ? 0 : 250);
        launcher.focus();
    }

    // New chat: clear the conversation here and the context in Python.
    panel.querySelector('.bot-reset').addEventListener('click', () => {
        if (busy) return;
        startPython().then((bot) => {
            bot.reset();
            log.textContent = '';
            addBot({ html: bot.data.greeting, sources: [] });
            setChips(bot.data.suggestions);
            input.focus();
        }).catch(() => {});
    });

    launcher.addEventListener('click', () => (panel.hidden ? open() : close()));
    // Warm up Python when the visitor hovers the button, so the first answer is instant.
    launcher.addEventListener('pointerenter', () => { startPython().catch(() => {}); }, { once: true });
    closeBtn.addEventListener('click', close);
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
})();
