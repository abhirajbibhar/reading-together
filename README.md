# Reading Together

**Collaborative real-time PDF reading platform** built for HelioHost (and any Node.js host).

A social reading experience where multiple people can read the same PDF together, highlight, define words, discuss, chat, and see each other’s presence.

## EmbedPDF V3 (wired)

The reader uses **EmbedPDF V3 headless** (`@embedpdf/react` + `@embedpdf/engine`):

- `localEngine()` in a Web Worker
- Plugins: stage, render, interaction, selection, annotation
- Layers: RenderLayer + SelectionLayer + AnnotationLayer
- Page sync → presence + progress
- Text selection → Define / Highlight toolbar
- Progressive open (DocumentGate fallback while loading)

```bash
npm install @embedpdf/react @embedpdf/engine
```

## Features

- Custom PDF viewer powered by **EmbedPDF V3** (headless + fully custom UI)
- Progressive page loading & virtualized rendering
- Instant dictionary definitions (dictionaryapi.dev)
- Add books from the home page: upload a PDF or link to one; public or private
- Highlight, underline, strikeout, squiggly, pen, marker, notes, text boxes, callouts and shapes, saved and shared
- Emoji reactions, bookmarks, search, and annotated-PDF export
- Every annotation becomes a discussion thread
- Book-wide + page-specific live chat
- Live presence (who is online, current page, progress)
- Follow-reader mode
- Export discussions as Markdown, annotations as JSON
- Light and dark themes, designed for phones and desktops

Not included: stamps, file attachments, measurement and redaction tools.

## Adding books

Sign in and choose **Add book**. Uploads are stored in `uploads/` (change with `UPLOAD_DIR`; limit `MAX_UPLOAD_MB`, default 25). Keep that folder across deployments and back it up. A linked PDF only opens if its host allows cross-site (CORS) requests, so uploading is the reliable option.

## Tech Stack

| Layer        | Technology                          |
|--------------|-------------------------------------|
| Frontend     | Vite + React 19 + TypeScript + Tailwind |
| PDF Engine   | EmbedPDF V3 (client-side WASM)      |
| Backend      | Express.js (Passenger-compatible)   |
| Database     | SQLite (built into Node)                |
| Real-time    | Short polling                       |
| Auth         | JWT + simple email/password         |

> **Note for HelioHost**: Pure WebSockets are unreliable with Passenger. This app uses short polling so presence and chat work reliably on shared hosting.

## Quick Start (Local)

```bash
# 1. Install dependencies
npm install

# 2. Copy environment
cp .env.example .env
# Set JWT_SECRET

# 3. The database is created on first start
npm run db:seed   # optional demo book

# 4. Run backend + frontend
npm run dev:server   # terminal 1
npm run dev          # terminal 2
```

Open http://localhost:5173

## HelioHost Deployment

HelioHost runs Node apps through Plesk + Passenger. Passenger starts your app when someone visits and stops it when idle.

### 1. Build on your computer (not on the server)
```bash
npm install
npm run build        # type-checks, then creates dist/
```

### 2. Upload
Upload these to your **home directory / application root** (not into `httpdocs`):

```
app.cjs   server/   dist/   package.json   package-lock.json   .env
```

Do **not** upload `node_modules`, `src`, `data` or `uploads`. If `httpdocs` contains an `index.html`, delete or rename it, or it will be served instead of the app.

### 3. Create `.env` on the server
```env
NODE_ENV=production
JWT_SECRET=a-long-random-string-at-least-40-characters
CORS_ORIGIN=https://your-name.helioho.st
DATABASE_PATH=/home/youruser/reading-data/reading.db
UPLOAD_DIR=/home/youruser/reading-data/uploads
MAX_UPLOAD_MB=25
```
Keep `DATABASE_PATH` and `UPLOAD_DIR` **outside** `httpdocs`. They hold password hashes and uploaded books, and they must survive redeploys. You don't need to set `PORT`: Passenger chooses it.

### 4. Node.js app in Plesk
1. Websites & Domains → your domain → **Node.js**
2. Node version: **22** (22.13 or newer) or 24. The app uses Node's built-in SQLite, so older versions cannot run it. `app.cjs` prints a clear message if the version is too old.
3. Application root: the folder with `package.json`
4. **Application startup file: `app.cjs`** (not `server/index.js`: Passenger loads startup files with `require()`, which fails for this project's ES modules)
5. Mode: Production → **NPM Install** → **Restart App**

All React and PDF libraries are bundled into `dist/` at build time, so the server only installs the ten small packages it really needs.

> HelioHost notes that new Node apps can take up to about 2 hours to start working, because they wait for an Apache restart. If you get an error page right after setup, wait, then clear your browser cache before debugging.

### 5. Check it works
- `https://your-domain/api/health` should answer `{"status":"ok",...}`
- Open the site, register, upload a PDF, open it on your phone too
- Refresh on a `/read/...` page: it should reload, not 404

### Good to know on shared hosting
- The app is served at the **root** of a domain or subdomain. It does not support a sub-folder like `example.com/reading`.
- Assets are gzip-compressed and cached for a year (file names change on each build); `index.html` is never cached, so new deploys appear right away.
- Presence is held in memory, so it resets when Passenger restarts an idle app. Readers reappear on their next heartbeat (8 s). Chat, annotations and progress are in SQLite and are kept.
- The unused live-presence stream (`/presence/stream`) is capped at 10 connections, so it can't tie up the server. The reader uses plain polling.
- Dictionary lookups time out after 6 s if the free server can't reach the dictionary service.
- Back up `reading.db` together with its `-wal` / `-shm` files, and the `uploads` folder.
- For big PDFs, host them elsewhere (e.g. Cloudflare R2) and add them by link.
- If you ever need always-on WebSockets, move real-time to PartyKit or a small VPS.

## Project Structure

```
reading-together/
├── app.cjs                 # Passenger/HelioHost entry point
├── server/                 # Express backend
│   ├── index.js
│   ├── db/
│   ├── routes/
│   └── middleware/
├── src/
│   ├── components/
│   │   ├── viewer/         # Custom EmbedPDF UI
│   │   ├── lobby/
│   │   ├── chat/
│   │   ├── annotations/
│   │   └── presence/
│   ├── stores/
│   ├── hooks/
│   ├── pages/
│   └── lib/
├── public/
└── package.json
```

## API Overview

| Method | Path                        | Description                  |
|--------|-----------------------------|------------------------------|
| POST   | /api/auth/register          | Create account               |
| POST   | /api/auth/login             | Login                        |
| GET    | /api/books                  | List books                   |
| POST   | /api/books                  | Create / upload book         |
| DELETE | /api/books/:id              | Delete book (owner only)     |
| GET    | /api/books/:id/file         | Uploaded PDF                 |
| GET    | /api/books/:id              | Book metadata + progress     |
| GET    | /api/books/:id/annotations  | All annotations              |
| POST   | /api/books/:id/annotations  | Create annotation            |
| GET    | /api/books/:id/messages     | Chat messages                |
| POST   | /api/books/:id/messages     | Send message                 |
| GET    | /api/books/:id/presence     | Current readers (SSE)        |
| GET    | /api/dictionary/:word       | Proxy to dictionaryapi.dev   |

## License

MIT – build something great.
