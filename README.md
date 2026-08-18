# Moyun · PDF to Word

Convert text-based PDF files to editable Word (`.docx`) documents in your browser. Built with **Node.js + Express**, styled for simple deployment on **cPanel** with Node.js Selector.

![Moyun home page](docs/screenshots/01-home.png)

---

## Features

- Drag & drop or click to upload a PDF
- Automatic conversion (no extra button)
- Download the generated Word file
- Recent conversions list on the same page
- Built-in **User Manual** page
- Works at domain root or under a subpath (e.g. `/moyun`)

---

## Quick start (local)

```bash
npm install
npm start
```

Open http://localhost:3000

---

## User manual

### 1. Open the converter

Go to the home page. You will see the **Moyun** upload area.

![Converter home](docs/screenshots/01-home.png)

### 2. Upload a PDF

- Drag a PDF into the box, **or**
- Click the box and choose a `.pdf` file

Supported: **text-based PDFs** · max **20 MB** (configurable).

Conversion starts automatically after you select a file.

![Converting](docs/screenshots/03-converting.png)

### 3. Download Word

When conversion finishes, click **Download Word**. The file is also listed under **Recent** for later download.

![Conversion complete](docs/screenshots/04-conversion-done.png)

### 4. Read the in-app manual

Use **User Manual** in the top navigation or footer.

![User manual page](docs/screenshots/02-user-manual.png)

### Tips

| Situation | What to do |
|-----------|------------|
| Best results | Use PDFs with selectable text (exported from Word, reports, etc.) |
| Scanned images | OCR is required first — this app does not OCR scans |
| Complex layouts | Tables and multi-column designs may simplify in Word |
| File too large | Reduce size or raise `MAX_FILE_MB` on the server |

### Troubleshooting

| Problem | Fix |
|---------|-----|
| “Please choose a PDF file” | Upload only `.pdf` files |
| “No text found in this PDF” | Use a text PDF or run OCR first |
| Page has no styling | Hard refresh (Ctrl+F5); ensure the Node app is running |
| `Cannot GET /subpath` | Set `BASE_PATH` to match your cPanel Application URL path |

---

## Deploy on cPanel

### Requirements

- cPanel with **Setup Node.js App** (Node.js Selector)
- Node.js **18+**

### 1. Upload files

Upload the project **without** `node_modules`:

```text
server.js
package.json
package-lock.json
lib/
public/
views/
uploads/
outputs/
index.php          (optional portal redirect)
.env.example
```

Do **not** upload local `node_modules`. CloudLinux creates its own linked `node_modules` after **Run NPM Install**.

### 2. Create the Node.js app

| Field | Example |
|-------|---------|
| Node.js version | 18.x or 20.x |
| Application root | `public_html/yourdomain.com/pdf-to-word` |
| Application URL | `yourdomain.com` + path `moyun` |
| Startup file | `server.js` |

### 3. Environment variables

| Variable | Example | Purpose |
|----------|---------|---------|
| `BASE_PATH` | `/moyun` | Must match Application URL subpath |
| `PUBLIC_BASE_URL` | `https://yourdomain.com/moyun` | Full public URL (no trailing slash) |
| `MAX_FILE_MB` | `20` | Max upload size |

Then **Run NPM Install** → **Restart**.

### 4. Open from a project portal (`index.php`)

If your main site lists folders via `?open=folder-name`, add `index.php` inside the project folder to redirect into the Node app:

```php
<?php
header('Location: /moyun', true, 302);
exit;
```

Or add a special-case redirect in your portal `index.php` for Node apps.

---

## Project structure

```text
pdf-to-word/
├── server.js              # Entry point (cPanel startup file)
├── lib/convert.js         # PDF → Word conversion
├── views/                 # HTML pages (not served as static index)
│   ├── index.html
│   └── manual.html
├── public/                # CSS & client JS
├── uploads/               # Temporary uploads
├── outputs/               # Converted .docx files
├── docs/screenshots/      # README screenshots
└── package.json
```

---

## API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/history` | Recent conversions |
| `POST` | `/api/convert` | Upload PDF (`multipart`, field `file`) |

When `BASE_PATH` is set (e.g. `/moyun`), prefix all paths accordingly.

---

## Scripts

```bash
npm start          # Run server
npm run dev        # Run with --watch
node scripts/capture-screenshots.js   # Regenerate README screenshots
```

---

## License

MIT (or your choice — update if needed.)
