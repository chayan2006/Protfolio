# 🚀 Personal Portfolio Website
https://chayan2006.github.io/Protfolio/  

Welcome to my personal portfolio website! It showcases my skills, projects, and journey as an AI & ML Engineer, in an editorial, type-led design with light and dark themes.

## ✨ Features

- **Editorial hero**: Oversized headline with a letter-by-letter reveal over a drifting "code" background that lights up under the cursor, leaves a trail and ripples when you click.
- **Portrait journey**: Scrolling down flies the hero photo into the About section, growing it and flipping it in 3D from black-and-white to colour.
- **Scroll animations**: Sections fade in as they enter the screen; the Experience and Journey timelines draw a winding road with stops, and the current stop pops in.
- **Micro-interactions**: Link text and icon buttons roll to a fresh copy on hover; skill chips lift on hover.
- **Folder-style projects**: Each project is a 3D folder that fans open on hover; clicking it opens a details panel with features, stack and links.
- **Light & dark themes**: Toggle in the header; your choice is remembered.
- **Slide-in navigation**: Accessible `<dialog>` menu with staggered letter animation.
- **Journey timeline**: Education, awards and certifications in one list.
- **Portfolio assistant (Python)**: A chat bot (bottom-right) that answers questions about me using only my CV and portfolio data. The bot is written in Python (`assets/ai/bot.py`) and runs in the visitor's browser on MicroPython compiled to WebAssembly: BM25 retrieval over `assets/ai/knowledge.json`, with no API keys or servers. Off-topic questions are politely refused.
- **Footer scene**: My full-body anime-style figure stands on the street in front of a giant name. Add pedestrian cutouts to `PEOPLE` in `assets/js/crowd.js` and they walk past in two layers (behind and in front of me).
- **Contact form**: Builds an email draft (mailto), so no backend is needed.
- **Motion that respects users**: Scroll reveals and effects turn off with `prefers-reduced-motion`.

## 🛠️ Tech Stack

- **HTML5**: Semantic structure.
- **CSS3**: Hand-written styles with custom properties for theming (no framework).
- **JavaScript (Vanilla)**: Animations, navigation, project panel and form logic.
- **Fonts**: Space Grotesk & JetBrains Mono (Google Fonts).

## 📂 Project Structure

```
portfolio/
├── assets/
│   ├── css/
│   │   └── style.css          # All styles (themes, layout, animations)
│   └── js/
│       ├── main.js            # Interactions (theme, menu, folders, form)
│       ├── motion.js          # Scroll + interaction animations
│       ├── crowd.js           # Footer scene (list pedestrian artwork in PEOPLE)
│       └── chatbot.js         # Assistant chat window + bridge to Python
│   └── ai/
│       ├── bot.py             # Assistant engine (Python)
│       ├── knowledge.json     # What the assistant knows (edit to teach it)
│       ├── build_real_words.py # Rebuilds the typo-protection word list
│       └── vendor/            # MicroPython WebAssembly runtime (MIT)
├── index.html                 # Generated from content/site.json (don't edit by hand)
├── content/site.json          # All site content and settings (edited by the admin)
├── admin/                     # Admin portal: index.html, admin.js, schema.js (forms), render.js (page builder), build.js (CLI)
├── preview.html               # Frame used by the admin's live preview
├── 404.html                   # Custom not-found page
├── assets/chayan-photo.jpg    # Profile photo (hero + about)
├── assets/footer/chayan-anime.webp  # Footer anime figure (background removed)
├── assets/Chayan_Khatua_CV.pdf  # Downloadable CV
└── README.md                  # Project documentation
```

## 🛠️ Admin portal (edit without code)

Open **`/admin`** on the live site: https://chayan2006.github.io/Protfolio/admin/

Everything on the page is editable there: your details, SEO and link previews, accent colour, light/dark default, every animation switch, which sections show and in what order, menu and footer links, hero, about, skills, projects (folder cards and detail panels), experience, journey, certifications, contact form texts, footer and footer scene (including people walking past), and the AI assistant (labels, greeting, suggestions and extra knowledge).

- **Live preview** updates as you type (desktop, tablet and phone sizes).
- **Drafts** are saved in your browser automatically; nothing is public until you press **Publish**.
- **Uploads** (photos, CV, figures) are resized and compressed in the browser and published with your changes.
- **Publish** checks your content, builds `index.html`, and saves everything to GitHub in one commit. GitHub Pages updates the site about a minute later; the admin tells you when it's live.

**First time: create a token (2 minutes)**
1. GitHub → Settings → Developer settings → **Fine-grained tokens** → *Generate new token* ([direct link](https://github.com/settings/personal-access-tokens/new)).
2. Repository access: *Only select repositories* → **Protfolio**.
3. Permissions → Repository permissions → **Contents: Read and write**.
4. Generate, then paste the token into the admin login. It stays in your browser and is only sent to GitHub; revoke it on GitHub any time.

No token? Choose **Just preview** to try things out; Publish then downloads the files instead.

**How it works:** all content lives in `content/site.json`. `admin/render.js` turns it into `index.html` (the published page stays plain, fast HTML). Don't edit `index.html` by hand; it's regenerated on every publish. To work in code instead, edit `content/site.json` and run `node admin/build.js`.

A GitHub check runs after every push: it confirms `index.html` matches `content/site.json` and that the AI assistant can answer about every project and job on the page.

## 🤖 The assistant (Python)

The bot (`assets/ai/bot.py`) runs in the visitor's browser on MicroPython (WebAssembly).

**It updates itself from the page.** When the chat opens, it reads `index.html` (bio, projects, experience, education, awards, certifications, skills and contact details) and uses that as the source of truth. Edit the page and the bot follows:

| You change in `index.html` | The bot |
|---|---|
| Add a project / job / award / certification | Knows it, lists it, answers questions about it |
| Remove one | Forgets it (and stops listing it) |
| Edit a description, date or stack | Answers with the new text |
| Add or remove a skill chip | "Does he know X?" answers change |
| Change email, phone, location, LinkedIn, GitHub or CV link | Contact answers and the "Ask Chayan" button use the new details |

`assets/ai/knowledge.json` holds what the page doesn't: extra keywords (so "blood donation app" finds LifeLink), "tell me more" details, where each skill was used, and topics like availability and hobbies. Update it only for those.

Other features:
- **Typo-tolerant**: "skils", "lifelnk" and "contakt" still work, while real words ("price") are never "corrected" into something else.
- **Remembers the conversation**: "tell me more", "the second one" and "when did he build it" refer back to the previous answer.
- **Honest skill checks**: "Does he know Java?" says clearly when something isn't listed.
- **Combined questions**: "skills and projects" answers both.
- **Hands off to me**: questions it can't answer (salary, notice period...) offer an "Ask Chayan by email" button.
- Understands a little Hinglish ("chayan kaun hai").

Working on it:
- **Teach it something new:** edit `assets/ai/knowledge.json` (`entries` have `title`, `section`, `keywords`, `answer` and optional `more` / `items`; skills live in `skills_index`). Changes apply on the next page load.
- **After changing keywords**, rebuild the typo-protection list: `python3 assets/ai/build_real_words.py`
- **Chat in your terminal:** `python3 assets/ai/bot.py` (reads `index.html` just like the browser; add `--no-page` to skip)
- **Run the tests:** `python3 assets/ai/bot.py --test` (150 checks: with and without the page, plus simulated page edits)

## 🚀 How to Run

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/chayan2006/Protfolio.git
    ```
2.  **Start a local server** (needed for the Python assistant and the admin):
    ```bash
    python3 -m http.server 8000
    ```
    Then open http://localhost:8000 (site) or http://localhost:8000/admin/ (admin).

    *Tip: For the best experience, use a modern browser like Chrome, Edge, or Firefox.*

## 👨‍💻 Author

**Chayan Khatua**
- **Role**: AI & ML Engineer
- **Education**: B.Tech CSE (AI & ML) at Lovely Professional University
- **GitHub**: [chayan2006](https://github.com/chayan2006)
- **LinkedIn**: [Chayan Khatua](https://www.linkedin.com/in/chayan-khatua/)

---
*© 2026 Chayan Khatua. All rights reserved.*
