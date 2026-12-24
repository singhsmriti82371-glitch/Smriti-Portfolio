# Smriti Singh — Personal Portfolio

> **Live Website (Render):** *(updating after deploy)*

A clean, bright, minimal, mobile-friendly (**Desktop + Android PWA**) personal portfolio built with **FastAPI**, **SQLite**, and **HTML / CSS / Vanilla JS**. Showcases Smriti Singh's projects, experience, education, hackathon wins, hackathons participated, skills, certifications, and contact links — all sourced directly from her LinkedIn profile.

## Features

- **Bright, Minimal UI/UX:** Clean white cards, uniform **`Plus Jakarta Sans`** typography (+ subtle `JetBrains Mono` dates), round full-color profile portrait frame, and responsive mobile bottom navigation.
- **Shopping-Style Sliding Carousels:** Smooth horizontal swipe / arrow-controlled carousels for:
  - **Projects** *(with instant search bar & detail modal)*
  - **Experience & Education**
  - **Hackathon Wins**
  - **Hackathons Participated**
- **Private Hidden Admin Panel (`/admin`):** Zero Admin buttons appear on the public website. The owner can visit `/admin` directly to edit profile details, upload a real portrait or card photos from phone/PC, add/edit/delete carousel cards, switch bright color themes, change the password, and export a JSON backup.
- **Installable Android PWA:** Includes `manifest.json` and `sw.js`.

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`)
- **Backend:** Python 3, FastAPI, Uvicorn
- **Database:** SQLite *(auto-initialized and seeded on first startup)*
- **Hosting:** Render (`render.yaml` Blueprint)

## Project Structure

```text
Smriti-Portfolio/
├── server.py
├── requirements.txt
├── render.yaml
├── .gitignore
├── LICENSE
├── README.md
└── static/
    ├── index.html
    ├── styles.css
    ├── app.js
    ├── manifest.json
    ├── sw.js
    └── images/
```

## Run Locally

```bash
pip install -r requirements.txt
python server.py
```

Open **`http://127.0.0.1:8050`** *(private editor: **`http://127.0.0.1:8050/admin`**).*

## Deploy to Render (Free)

1. Open https://dashboard.render.com → **New + → Blueprint**.
2. Connect **`singhsmriti82371-glitch/Smriti-Portfolio`**.
3. Set the **`ADMIN_PASSWORD`** environment variable to your own private password in the Render dashboard.
4. Click **Apply / Deploy**.

> **Note:** On Render's Free tier, uploaded images and SQLite edits stay saved while the instance is active; use **Export Backup** inside `/admin` anytime to keep a JSON copy.

## License

Released under the [MIT License](LICENSE).
