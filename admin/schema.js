/* =========================================================
   Admin portal: what can be edited, and how.
   Each tab lists fields; `key` is the path inside content/site.json
   (or assets/ai/knowledge.json when doc: 'knowledge').
   Field types: text, textarea, rich, url, href, email, tel, number,
   color, toggle, select, lines, tags, image, file, html, list, order.
   ========================================================= */
window.ADMIN_SCHEMA = (function () {
    'use strict';

    const RICH = 'Supports **bold**, [link text](https://…) and line breaks.';
    const LINES = 'One per line.';
    const HREF = 'A section (#projects), a web address, or {resume}, {github}, {linkedin}, {email}.';

    const timelineItem = {
        summary: (it) => (it.title || 'Untitled') + (it.date ? ' · ' + it.date : ''),
        template: { date: '', title: 'New item', org: '', points: [], text: '', stack: [], tag: '', current: false },
        fields: [
            { key: 'title', label: 'Title', type: 'text', required: true },
            { key: 'org', label: 'Organisation / details line', type: 'text', help: 'Separate parts with " · ".' },
            { key: 'date', label: 'Date', type: 'text', placeholder: 'May 2026 — Present' },
            { key: 'tag', label: 'Tag', type: 'text', placeholder: 'Internship, Award, Education…' },
            { key: 'current', label: 'Mark as current (lime pin on the road)', type: 'toggle' },
            { key: 'points', label: 'Bullet points', type: 'lines', help: LINES },
            { key: 'text', label: 'Paragraph', type: 'rich', rows: 3, help: RICH },
            { key: 'stack', label: 'Tech stack', type: 'lines', help: LINES },
        ],
    };

    return [
        { id: 'start', title: 'Start', icon: '◎', custom: 'start', description: 'Publish changes and see what\'s waiting to go live.' },

        { id: 'profile', title: 'Your details', icon: '☺', preview: '#contact',
          description: 'Used across the whole site: contact section, footer, menu, search engines and the AI assistant.',
          fields: [
            { key: 'person.name', label: 'Full name', type: 'text', required: true },
            { key: 'person.job_title', label: 'Job title', type: 'text', required: true },
            { key: 'person.email', label: 'Email', type: 'email', required: true },
            { key: 'person.phone', label: 'Phone', type: 'tel', help: 'Shown as typed; the call link is built automatically.' },
            { key: 'person.location', label: 'Location (as shown)', type: 'text', placeholder: 'Kolkata, West Bengal' },
            { type: 'row', fields: [
                { key: 'person.city', label: 'City', type: 'text' },
                { key: 'person.region', label: 'State / region', type: 'text' },
                { key: 'person.country', label: 'Country code', type: 'text', placeholder: 'IN' },
            ] },
            { key: 'person.university', label: 'University', type: 'text' },
            { key: 'person.employer', label: 'Current employer', type: 'text' },
            { key: 'person.github', label: 'GitHub profile', type: 'url' },
            { key: 'person.linkedin', label: 'LinkedIn profile', type: 'url' },
            { key: 'person.resume', label: 'CV / résumé (PDF)', type: 'file', accept: 'application/pdf', help: 'Upload a new PDF to replace your CV everywhere on the site.' },
            { key: 'person.open_to', label: 'Open to', type: 'text', placeholder: 'AI/ML & full-stack opportunities' },
            { key: 'person.knows_about', label: 'Areas of expertise (for search engines)', type: 'lines', help: LINES },
        ] },

        { id: 'site', title: 'Site & SEO', icon: '⌕', preview: '#about',
          description: 'Browser tab, Google results and link previews on WhatsApp, LinkedIn and X.',
          fields: [
            { key: 'site.title', label: 'Browser tab title', type: 'text', required: true },
            { key: 'site.description', label: 'Search description', type: 'textarea', rows: 3, help: 'Shown under your name in Google. About 150 characters.' },
            { key: 'site.share_title', label: 'Link preview title', type: 'text' },
            { key: 'site.share_description', label: 'Link preview description', type: 'textarea', rows: 3 },
            { key: 'site.share_image', label: 'Link preview image', type: 'image', maxWidth: 1200, maxHeight: 1200 },
            { key: 'site.share_image_alt', label: 'Link preview image description', type: 'text' },
            { key: 'site.url', label: 'Site address', type: 'url', required: true, help: 'Your live site, ending with /.' },
            { key: 'site.favicon', label: 'Tab icon (favicon)', type: 'image', accept: 'image/svg+xml,image/png', maxWidth: 256, maxHeight: 256, keepAlpha: true },
        ] },

        { id: 'theme', title: 'Theme & animations', icon: '◐', preview: '#about',
          description: 'Colours, light/dark mode and every animation switch.',
          fields: [
            { key: 'theme.accent', label: 'Accent colour', type: 'color', help: 'Used for highlights, pins, chips and buttons.' },
            { key: 'theme.default_mode', label: 'Default theme', type: 'select', options: [
                { value: 'auto', label: 'Follow the visitor\'s device' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] },
            { key: 'theme.show_theme_toggle', label: 'Show the light/dark switch in the header', type: 'toggle' },
            { type: 'heading', label: 'Animations' },
            { key: 'theme.animations.intro', label: 'Headline letter reveal on load', type: 'toggle' },
            { key: 'theme.animations.code_background', label: 'Interactive code background in the hero', type: 'toggle' },
            { key: 'theme.animations.portrait_journey', label: 'Photo flies and flips into the About section', type: 'toggle' },
            { key: 'theme.animations.section_reveal', label: 'Sections fade in while scrolling', type: 'toggle' },
            { key: 'theme.animations.career_road', label: 'Timelines draw a road with stops', type: 'toggle' },
            { key: 'theme.animations.rolling_icons', label: 'Icons roll on hover', type: 'toggle' },
        ] },

        { id: 'layout', title: 'Sections & menu', icon: '☰', preview: '#about',
          description: 'Show, hide and reorder sections; edit the menu and footer links.',
          fields: [
            { key: 'layout.order', label: 'Sections (top to bottom)', type: 'order', help: 'About sits at the top and Contact at the bottom. Hidden sections disappear from the page, the menu and the footer.',
              sections: { skills: 'Tech stack', projects: 'Projects', experience: 'Experience', journey: 'Journey & certifications' } },
            { key: 'nav.wordmark', label: 'Name in the header', type: 'text', required: true },
            { key: 'nav.links', label: 'Menu links', type: 'list', addLabel: 'Add menu link',
              summary: (l) => (l.label || 'Link') + ' → ' + (l.href || ''),
              template: { label: 'New link', href: '#', group: 'secondary' },
              fields: [
                { key: 'label', label: 'Label', type: 'text', required: true },
                { key: 'href', label: 'Goes to', type: 'href', help: HREF },
                { key: 'group', label: 'Size', type: 'select', options: [{ value: 'primary', label: 'Large' }, { value: 'secondary', label: 'Small' }] },
              ] },
            { key: 'footer.links', label: 'Footer "Explore" links', type: 'list', addLabel: 'Add footer link',
              summary: (l) => (l.label || 'Link') + ' → ' + (l.href || ''),
              template: { label: 'New link', href: '#' },
              fields: [
                { key: 'label', label: 'Label', type: 'text', required: true },
                { key: 'href', label: 'Goes to', type: 'href', help: HREF },
              ] },
        ] },

        { id: 'hero', title: 'Hero', icon: '★', preview: '#about',
          description: 'The big headline, photo and terminal line at the top of the page.',
          fields: [
            { type: 'row', fields: [
                { key: 'hero.line1', label: 'Headline line 1', type: 'text', required: true },
                { key: 'hero.line2', label: 'Headline line 2', type: 'text', required: true },
            ] },
            { key: 'hero.brackets', label: 'Show { } brackets around the headline', type: 'toggle' },
            { key: 'hero.aria_label', label: 'Headline for screen readers', type: 'text', help: 'Leave empty to build it from the headline.' },
            { key: 'hero.photo', label: 'Photo', type: 'image', maxWidth: 1400, maxHeight: 1600, dims: ['hero.photo_width', 'hero.photo_height'], help: 'Shown in black and white; colour on the About side of the flip.' },
            { key: 'hero.photo_alt', label: 'Photo description', type: 'text' },
            { key: 'hero.terminal_text', label: 'Terminal line', type: 'text', placeholder: '/AI & ML ENGINEERING' },
            { key: 'hero.scroll_label', label: '"Scroll" label', type: 'text' },
            { key: 'hero.code_text', label: 'Code background text', type: 'textarea', rows: 6, mono: true, help: 'Leave empty to generate it from your content automatically (recommended).' },
        ] },

        { id: 'about', title: 'About', icon: '✎', preview: '#biography',
          description: '"Hi, I\'m …", your current role, bio and buttons.',
          fields: [
            { type: 'row', fields: [
                { key: 'about.greeting', label: 'Greeting', type: 'text', placeholder: 'Hi, I\'m' },
                { key: 'about.name', label: 'Name line', type: 'text', placeholder: 'Chayan.' },
            ] },
            { type: 'row', fields: [
                { key: 'about.role', label: 'Role', type: 'text' },
                { key: 'about.role_suffix', label: 'Role ending (lighter)', type: 'text', placeholder: 'in the making.' },
            ] },
            { type: 'heading', label: 'Currently at' },
            { key: 'about.current_label', label: 'Label', type: 'text' },
            { key: 'about.current_title', label: 'Company / place', type: 'text' },
            { key: 'about.current_line', label: 'Role line', type: 'text' },
            { key: 'about.current_sub', label: 'Small line', type: 'text' },
            { type: 'heading', label: 'Photo & status' },
            { key: 'about.photo', label: 'Photo', type: 'image', maxWidth: 1400, maxHeight: 1600, dims: ['about.photo_width', 'about.photo_height'] },
            { key: 'about.photo_alt', label: 'Photo description', type: 'text' },
            { key: 'about.show_status', label: 'Show status badge on the photo', type: 'toggle' },
            { key: 'about.status', label: 'Status badge', type: 'text', placeholder: 'Open to internships' },
            { type: 'heading', label: 'Bio' },
            { key: 'about.lead', label: 'Lead sentence', type: 'rich', rows: 2, help: RICH + ' Bold words get the highlighter effect.' },
            { key: 'about.body', label: 'Bio paragraph', type: 'rich', rows: 5, help: RICH },
            { type: 'row', fields: [
                { key: 'about.button_label', label: 'Button label', type: 'text' },
                { key: 'about.button_href', label: 'Button goes to', type: 'href' },
            ] },
            { key: 'about.show_cv_button', label: 'Show "Download CV" link', type: 'toggle' },
            { key: 'about.cv_label', label: 'CV link label', type: 'text' },
        ] },

        { id: 'skills', title: 'Tech stack', icon: '⚙', preview: '#skills',
          description: 'Skill groups and chips. The AI assistant uses these for "Does he know X?".',
          fields: [
            { key: 'skills.heading', label: 'Heading', type: 'text' },
            { key: 'skills.subheading', label: 'Subheading', type: 'textarea', rows: 2 },
            { key: 'skills.groups', label: 'Skill groups', type: 'list', addLabel: 'Add skill group',
              summary: (g) => (g.name || 'Group') + ' · ' + (g.items || []).length + ' skills',
              template: { name: 'New group', note: '', items: [] },
              fields: [
                { key: 'name', label: 'Group name', type: 'text', required: true },
                { key: 'note', label: 'Short note', type: 'text' },
                { key: 'items', label: 'Skills', type: 'lines', help: LINES },
              ] },
        ] },

        { id: 'projects', title: 'Projects', icon: '▤', preview: '#projects',
          description: 'Folder cards and the details panel for each project.',
          fields: [
            { key: 'projects.heading', label: 'Heading', type: 'textarea', rows: 2 },
            { key: 'projects.intro', label: 'Intro', type: 'rich', rows: 2, help: RICH },
            { type: 'row', fields: [
                { key: 'projects.link_label', label: 'Heading link label', type: 'text' },
                { key: 'projects.link_url', label: 'Heading link goes to', type: 'href' },
            ] },
            { type: 'row', fields: [
                { key: 'projects.view_label', label: '"View project" label', type: 'text' },
                { key: 'projects.panel_label', label: 'Details panel label', type: 'text' },
            ] },
            { key: 'projects.items', label: 'Projects', type: 'list', addLabel: 'Add project',
              summary: (p) => p.title || 'Untitled project',
              template: { id: '', title: 'New project', folder_title: '', caption: '', preview_label: '', preview_headline: '', preview_sub: '',
                          paper_back: 'Project overview', paper_front: 'Details & source', highlight_big: '', highlight_note: '',
                          category: '', description: '', features: [], stack: [], links: [] },
              fields: [
                { key: 'title', label: 'Project name', type: 'text', required: true },
                { key: 'category', label: 'Category line', type: 'text', help: 'For example "Blood donation web app · Jan 2026 – Feb 2026".' },
                { key: 'description', label: 'Description', type: 'rich', rows: 4, help: RICH },
                { key: 'features', label: 'Features', type: 'lines', help: LINES },
                { key: 'stack', label: 'Tech stack', type: 'lines', help: LINES },
                { key: 'links', label: 'Links', type: 'list', addLabel: 'Add link', summary: (l) => (l.label || 'Link') + ' → ' + (l.url || ''),
                  template: { label: 'Source', url: '' },
                  fields: [{ key: 'label', label: 'Label', type: 'text', required: true }, { key: 'url', label: 'Address', type: 'url', required: true }] },
                { type: 'heading', label: 'Highlight (dark card in the details panel)' },
                { type: 'row', fields: [
                    { key: 'highlight_big', label: 'Big text', type: 'textarea', rows: 2, placeholder: '1st\nprize' },
                    { key: 'highlight_note', label: 'Note', type: 'text' },
                ] },
                { type: 'heading', label: 'Folder card' },
                { type: 'row', fields: [
                    { key: 'folder_title', label: 'Folder title', type: 'textarea', rows: 2, help: 'Empty = project name.' },
                    { key: 'caption', label: 'Caption under the folder', type: 'text' },
                ] },
                { type: 'row', fields: [
                    { key: 'preview_label', label: 'Preview card label', type: 'text', help: 'The number is added automatically.' },
                    { key: 'preview_sub', label: 'Preview card bottom line', type: 'text' },
                ] },
                { key: 'preview_headline', label: 'Preview card headline', type: 'textarea', rows: 2 },
                { type: 'row', fields: [
                    { key: 'paper_back', label: 'Back paper label', type: 'text' },
                    { key: 'paper_front', label: 'Front paper label', type: 'text' },
                ] },
                { key: 'id', label: 'ID', type: 'text', help: 'Letters, numbers and dashes. Created from the name if empty.', advanced: true },
              ] },
        ] },

        { id: 'experience', title: 'Experience', icon: '⌂', preview: '#experience',
          description: 'Jobs, internships and freelance work.',
          fields: [
            { key: 'experience.heading', label: 'Heading', type: 'text' },
            { key: 'experience.subheading', label: 'Subheading', type: 'textarea', rows: 2 },
            Object.assign({ key: 'experience.items', label: 'Roles', type: 'list', addLabel: 'Add role' }, timelineItem),
        ] },

        { id: 'journey', title: 'Journey', icon: '✦', preview: '#journey',
          description: 'Education, awards and certifications.',
          fields: [
            { key: 'journey.heading', label: 'Heading', type: 'text' },
            { key: 'journey.subheading', label: 'Subheading', type: 'textarea', rows: 2 },
            Object.assign({ key: 'journey.items', label: 'Education & awards', type: 'list', addLabel: 'Add entry',
                            help: 'Use the tag "Education" or "Award" so the AI assistant files them correctly.' }, timelineItem),
            { key: 'journey.certs_title', label: 'Certifications heading', type: 'text' },
            { key: 'journey.certs', label: 'Certifications', type: 'list', addLabel: 'Add certification',
              summary: (c) => c.title || 'Certification', template: { title: 'New certification', issuer: '' },
              fields: [{ key: 'title', label: 'Name', type: 'text', required: true }, { key: 'issuer', label: 'Issuer', type: 'text' }] },
        ] },

        { id: 'contact', title: 'Contact', icon: '✉', preview: '#contact',
          description: 'The "Let\'s talk" section and contact form. Email, phone and links come from Your details.',
          fields: [
            { key: 'contact.heading', label: 'Heading', type: 'text' },
            { key: 'contact.text', label: 'Text', type: 'rich', rows: 3, help: RICH },
            { key: 'contact.show_phone', label: 'Show phone number', type: 'toggle' },
            { key: 'contact.show_location', label: 'Show location', type: 'toggle' },
            { key: 'contact.show_cv', label: 'Show "Download my CV"', type: 'toggle' },
            { key: 'contact.cv_label', label: 'CV link label', type: 'text' },
            { key: 'contact.socials', label: 'Social links', type: 'list', addLabel: 'Add social link',
              summary: (s) => (s.label || 'Link'), template: { label: 'New link', url: '', icon: 'link' },
              fields: [
                { key: 'label', label: 'Name', type: 'text', required: true },
                { key: 'url', label: 'Address', type: 'href', help: HREF },
                { key: 'icon', label: 'Icon', type: 'select', options: [{ value: 'github', label: 'GitHub' }, { value: 'linkedin', label: 'LinkedIn' }, { value: 'link', label: 'Arrow (any site)' }] },
              ] },
            { type: 'heading', label: 'Contact form' },
            { type: 'row', fields: [{ key: 'contact.form.name_label', label: 'Name label', type: 'text' }, { key: 'contact.form.name_placeholder', label: 'Name placeholder', type: 'text' }] },
            { type: 'row', fields: [{ key: 'contact.form.email_label', label: 'Email label', type: 'text' }, { key: 'contact.form.email_placeholder', label: 'Email placeholder', type: 'text' }] },
            { type: 'row', fields: [{ key: 'contact.form.message_label', label: 'Message label', type: 'text' }, { key: 'contact.form.message_placeholder', label: 'Message placeholder', type: 'text' }] },
            { type: 'row', fields: [{ key: 'contact.form.button', label: 'Button', type: 'text' }, { key: 'contact.form.subject_prefix', label: 'Email subject starts with', type: 'text' }] },
            { key: 'contact.form.note', label: 'Note under the button', type: 'text' },
        ] },

        { id: 'footer', title: 'Footer', icon: '▁', preview: '.site-footer',
          description: 'Footer texts and the scene with your figure.',
          fields: [
            { key: 'footer.name', label: 'Name', type: 'text' },
            { key: 'footer.tagline', label: 'Tagline', type: 'textarea', rows: 2 },
            { type: 'row', fields: [{ key: 'footer.explore_label', label: '"Explore" label', type: 'text' }, { key: 'footer.contact_label', label: '"Get in touch" label', type: 'text' }] },
            { key: 'footer.show_phone', label: 'Show phone number', type: 'toggle' },
            { key: 'footer.show_location', label: 'Show location', type: 'toggle' },
            { type: 'row', fields: [{ key: 'footer.see_you', label: 'Closing line', type: 'text' }, { key: 'footer.back_to_top', label: '"Back to top" label', type: 'text' }] },
            { key: 'footer.bottom', label: 'Bottom line texts', type: 'lines', help: LINES + ' {year} becomes the current year.' },
            { type: 'heading', label: 'Footer scene' },
            { key: 'footer.scene.show', label: 'Show the footer scene', type: 'toggle' },
            { key: 'footer.scene.giant_name', label: 'Giant background text', type: 'text' },
            { key: 'footer.scene.image', label: 'Your figure (transparent PNG/WebP)', type: 'image', keepAlpha: true, maxWidth: 1000, maxHeight: 1600, dims: ['footer.scene.image_width', 'footer.scene.image_height'], help: 'Full body, background removed, feet at the bottom edge.' },
            { key: 'footer.scene.tag', label: 'Tag next to your figure', type: 'text', placeholder: 'That\'s me' },
            { key: 'footer.scene.description', label: 'Scene description (screen readers)', type: 'textarea', rows: 2 },
            { key: 'footer.scene.people', label: 'People walking past (optional)', type: 'list', addLabel: 'Add a person',
              help: 'Full-body cutouts facing the viewer. They walk past you in two layers.',
              summary: (p) => (typeof p === 'string' && p ? p.split('/').pop() : 'Person'), template: '', scalar: true,
              fields: [{ key: '', label: 'Cutout image', type: 'image', keepAlpha: true, maxWidth: 600, maxHeight: 1200 }] },
        ] },

        { id: 'assistant', title: 'AI assistant', icon: '✧', preview: '#about',
          description: 'The Python chat bot. It reads your page automatically; here you set its labels and extra knowledge.',
          fields: [
            { key: 'assistant.enabled', label: 'Show the AI assistant on the site', type: 'toggle' },
            { type: 'row', fields: [{ key: 'assistant.button_label', label: 'Button label', type: 'text' }, { key: 'assistant.title', label: 'Chat title', type: 'text' }] },
            { type: 'row', fields: [{ key: 'assistant.subtitle', label: 'Chat subtitle', type: 'text' }, { key: 'assistant.placeholder', label: 'Input placeholder', type: 'text' }] },
            { type: 'heading', label: 'Conversation' },
            { doc: 'knowledge', key: 'greeting', label: 'Greeting', type: 'html', rows: 3 },
            { doc: 'knowledge', key: 'suggestions', label: 'Suggested questions', type: 'lines', help: LINES },
            { doc: 'knowledge', key: 'fallback', label: 'Reply to off-topic questions', type: 'html', rows: 3 },
            { doc: 'knowledge', key: 'ask_chayan', label: 'Reply when it doesn\'t know (shows "Ask by email")', type: 'html', rows: 3 },
            { doc: 'knowledge', key: 'core_stack', label: 'Skills summary for "Does he know X?"', type: 'html', rows: 2, help: 'Used only if the page has no skill groups.' },
            { type: 'heading', label: 'Knowledge' },
            { doc: 'knowledge', key: 'entries', label: 'Topics the assistant knows', type: 'list', addLabel: 'Add a topic',
              help: 'Projects, jobs, awards, skills and contact details update from the page by themselves. Use topics for anything else (hobbies, availability, FAQs).',
              summary: (e) => (e.title || 'Topic') + (e.page ? '  · synced with the page' : ''),
              template: { id: '', title: 'New topic', section: '#about', keywords: [], answer: '' },
              locked: ['overview', 'bot', 'contact', 'skills', 'projects', 'experience', 'awards', 'resume', 'ai', 'education', 'hire', 'location'],
              fields: [
                { key: 'title', label: 'Topic', type: 'text', required: true },
                { key: 'keywords', label: 'Words people might use', type: 'tags', help: 'Comma-separated.' },
                { key: 'answer', label: 'Answer', type: 'html', rows: 4, help: 'HTML allowed: <strong>, <br>, <a href="…">. Synced topics are rewritten from the page automatically.' },
                { key: 'more', label: '"Tell me more" answer', type: 'html', rows: 3 },
                { key: '@followup', label: 'Suggested follow-up question', type: 'text' },
                { key: 'section', label: 'Source link goes to', type: 'href' },
              ] },
            { doc: 'knowledge', key: 'skills_index', label: 'Skill notes for "Does he know X?"', type: 'list', addLabel: 'Add a skill note',
              help: 'Optional details such as where you used a skill. Skills on the page are recognised even without a note.',
              summary: (s) => s.name || 'Skill', template: { name: 'New skill', aliases: [], category: 'tools and databases', used_in: null },
              fields: [
                { key: 'name', label: 'Skill', type: 'text', required: true },
                { key: 'aliases', label: 'Other names', type: 'tags', help: 'Comma-separated, lowercase.' },
                { key: 'category', label: 'Category', type: 'text' },
                { key: 'used_in', label: 'Used in', type: 'text', help: 'Finishes "he\'s used it in …".' },
              ] },
        ] },

        { id: 'media', title: 'Media', icon: '▣', custom: 'media', description: 'Uploads waiting to be published, and files already on the site.' },
        { id: 'settings', title: 'Settings', icon: '⚑', custom: 'settings', description: 'Your GitHub connection, downloads and draft.' },
    ];
})();
