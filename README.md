# Smriti Singh — Personal Portfolio

**Live Portfolio:** [https://smriti-portfolio.onrender.com](https://smriti-portfolio.onrender.com) · [School Achievements](https://smriti-portfolio.onrender.com/#school) · [Certificates](https://smriti-portfolio.onrender.com/#certificates)

Welcome to the repository for my personal portfolio website. I designed and built this site so recruiters, HRs, and collaborators can explore my projects, experience, hackathon achievements, and technical skills quickly on both **desktop and Android**.

## Why I Built It

Instead of maintaining a static resume page, I wanted a fast, minimal, and easy-to-navigate portfolio that I can keep updated myself as I ship new projects and win hackathons.

- **Clean, minimal reading experience:** Bright light theme, uniform `Plus Jakarta Sans` typography, round portrait framing, and clear sections without visual clutter.
- **Mobile-first & installable (PWA):** Works smoothly on Android browsers with bottom navigation and can be added to the home screen like an app.
- **Interactive horizontal carousels:** Smooth swipe and arrow-controlled carousels for **Projects** (with instant search and a detail modal), **Experience & Education**, **Hackathon Wins**, and **Hackathons Participated**.
- **Self-managed private backend (`/admin`):** I built a password-protected admin editor in Python so I can update my profile, upload new photos from my phone or laptop, add/edit/delete project cards, and export JSON backups without editing source code. The admin route is hidden from public visitors.

## What You'll Find Inside

- **About** — My background as a B.Tech CSE (AI) student at SSIPMT, Raipur (2025–2029) and Full Stack Engineer at Ashbourne Intelligence
- **Projects** — Live links and source repositories for SkillLens AI, GoldenMinute AI, CYBERNEXUS X, EARTHNEX AI, Bridge AI, Smart Page Scanner, and FACENOVA AI
- **Experience & Education** — Ashbourne Intelligence, CodeAlpha, CREWAVE, OnPoint Media, SSIPMT Raipur, and Holy Cross Byron Bazar
- **Hackathon Wins & Participation** — 9+ hackathons led, 3× wins, including SSIPMT Project Expo (1st), Lenovo LEAP Challenge 2026 (3rd), CGIT Technical Competition (Winner), IIIT HackOSoul (Top 50/642), and SIH Internal Round Qualified
- **School Achievements** — NCC certificate, robotics certificates, debate, sports, and Higher Secondary (PCM) at Holy Cross, Byron Bazar
- **Certificates & Photos Gallery** — Swipeable gallery of my certificates and event moments (click any card to view full size)
- **Skills & Certifications** — Full technical stack, HackerRank (4★), LeetCode, and certificates
- **Contact** — One-tap email copy, LinkedIn, and GitHub

## Languages & Skills

- **Coding Languages:** JavaScript, HTML, CSS, Python, C, Java, AI Prompt Engineering, MySQL, PHP
- **Other Skills & Tools:** DSA & OOP, Machine Learning, AI Agents, OpenCV, MediaPipe, Arduino, Raspberry Pi, ESP32-CAM, IoT, Debate, Sports
- **Hosting:** Render (`render.yaml`)

## Project Structure

```text
Smriti-Portfolio/
├── server.py           # FastAPI backend, SQLite database & private /admin API
├── requirements.txt    # Python dependencies
├── render.yaml         # Render Blueprint deployment config
├── .gitignore
├── LICENSE
├── README.md
└── static/
    ├── index.html      # Portfolio layout
    ├── styles.css      # Bright minimal responsive styling
    ├── app.js          # Carousels, search, modal & /admin editor logic
    ├── manifest.json   # Android PWA manifest
    ├── sw.js           # Service worker
    └── images/         # Portfolio photos & project previews
```

## Run Locally

```bash
pip install -r requirements.txt
python server.py
```

Open **`http://127.0.0.1:8050`** in your browser. To configure your own admin password before deploying, set the `ADMIN_PASSWORD` environment variable.

## Connect With Me

- **Email:** [singhsmriti82371@gmail.com](mailto:singhsmriti82371@gmail.com)
- **LinkedIn:** [linkedin.com/in/smriti-singh06](https://www.linkedin.com/in/smriti-singh06)
- **GitHub:** [github.com/singhsmriti82371-glitch](https://github.com/singhsmriti82371-glitch)
- **HackerRank:** [hackerrank.com/profile/singhsmriti82371](https://www.hackerrank.com/profile/singhsmriti82371)
- **LeetCode:** [leetcode.com/u/Smriti_Singh_](https://leetcode.com/u/Smriti_Singh_)

## License

Released under the [MIT License](LICENSE).
