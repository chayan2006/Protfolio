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
├── index.html                 # Main entry point
├── 404.html                   # Custom not-found page
├── assets/chayan-photo.jpg    # Profile photo (hero + about)
├── assets/footer/chayan-anime.webp  # Footer anime figure (background removed)
├── assets/Chayan_Khatua_CV.pdf  # Downloadable CV
└── README.md                  # Project documentation
```

## 🤖 The assistant (Python)

The bot (`assets/ai/bot.py`) runs in the visitor's browser on MicroPython (WebAssembly). It answers only from `assets/ai/knowledge.json`:

- **Typo-tolerant**: "skils", "lifelnk" and "contakt" still find the right answer, while real words ("price") are never "corrected" into something else.
- **Remembers the conversation**: "tell me more", "the second one" and "when did he build it" refer back to the previous answer.
- **Honest skill checks**: "Does he know Java?" says clearly when something isn't on the CV, and lists what is.
- **Combined questions**: "skills and projects" answers both.
- **Hands off to me**: questions about me it can't answer (salary, notice period...) offer an "Ask Chayan by email" button with the question pre-filled.
- Understands a little Hinglish ("chayan kaun hai").

Working on it:
- **Teach it something new:** edit `assets/ai/knowledge.json` (`entries` have `title`, `section`, `keywords`, `answer` and optional `more` / `items`; skills live in `skills_index`). Changes apply on the next page load.
- **After changing keywords**, rebuild the typo-protection list: `python3 assets/ai/build_real_words.py`
- **Chat in your terminal:** `python3 assets/ai/bot.py`
- **Run the tests (71 questions and conversations):** `python3 assets/ai/bot.py --test`

## 🚀 How to Run

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/chayan2006/Protfolio.git
    ```
2.  **Start a local server** (needed for the Python assistant):
    ```bash
    python3 -m http.server 8000
    ```
    Then open http://localhost:8000.

    *Tip: For the best experience, use a modern browser like Chrome, Edge, or Firefox.*

## 👨‍💻 Author

**Chayan Khatua**
- **Role**: AI & ML Engineer
- **Education**: B.Tech CSE (AI & ML) at Lovely Professional University
- **GitHub**: [chayan2006](https://github.com/chayan2006)
- **LinkedIn**: [Chayan Khatua](https://www.linkedin.com/in/chayan-khatua/)

---
*© 2026 Chayan Khatua. All rights reserved.*
