# RAMRIL HUB — Version 2.0

**Design Edition:** ETHEREAL GLITCH / RGB DIGITAL DISTORTION

Personal website shortcut manager built with **HTML5, CSS3, Vanilla JS (ES Modules), IndexedDB, and LocalStorage** — ready to deploy directly to **GitHub Pages**.

## Project Structure

```
ramril-hub/
├── index.html
├── manifest.json
├── README.md
├── assets/
│   ├── icons/
│   │   ├── music.svg
│   │   ├── english.svg
│   │   ├── weather.svg
│   │   └── default.svg
│   └── textures/
│       └── noise.svg
├── css/
│   ├── variables.css      # Color system & tokens
│   ├── base.css           # Reset, dark atmosphere, scanlines, noise
│   ├── rgb-effects.css    # Chromatic aberration, RGB light trails, glitch
│   ├── components.css     # Holographic frame, header, search, cards
│   ├── modals.css         # Modals, 3-dot context menu, toast
│   └── responsive.css     # Mobile-first breakpoints & reduced motion
└── js/
    ├── config.js          # App config & seed entries
    ├── db.js              # IndexedDB + LocalStorage wrapper
    ├── utils.js           # URL validation, sanitization, icon resizer
    ├── glitch.js          # Ambient glitch scheduler & touch feedback
    ├── backup.js          # JSON export/import & validation
    ├── ui.js              # DOM rendering & search filtering
    └── app.js             # Entry point & event orchestration
```

## Features
- **Signature RGB Effect System:** Chromatic aberration, horizontal & diagonal RGB light trails, irregular digital glitch bursts, scanlines, and SVG noise texture.
- **Two Sections:** `RAMRIL STUDIO` (seeded with RAMRIL MUSIC, RAMRIL ENGLISH, RAMRIL WEATHER) and `OTHER`.
- **Full Management:** Add, edit URL, rename, change custom icon (auto-resized for mobile performance), move between sections, and delete with confirmation.
- **Persistent Storage:** Shortcuts and icons stored in `IndexedDB`; preferences in `LocalStorage`.
- **Backup & Restore:** Export and import validated JSON backups with overwrite confirmation.
- **System Browser Navigation:** Uses standard external links (`target="_blank" rel="noopener noreferrer"`) with no iframe embedding.
