require("dotenv").config();

const path = require("path");
const fs = require("fs");
const express = require("express");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const { convertPdfToDocx, ensureDir } = require("./lib/convert");

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_FILE_MB = Number(process.env.MAX_FILE_MB || 20);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || "").replace(/\/$/, "");

function resolveBasePath() {
  if (process.env.BASE_PATH) {
    return process.env.BASE_PATH.replace(/\/$/, "");
  }
  if (PUBLIC_BASE_URL) {
    try {
      return new URL(PUBLIC_BASE_URL).pathname.replace(/\/$/, "");
    } catch {
      return "";
    }
  }
  return "";
}

const BASE_PATH = resolveBasePath();

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const UPLOAD_DIR = path.join(ROOT, "uploads");
const OUTPUT_DIR = path.join(ROOT, "outputs");
const HISTORY_FILE = path.join(ROOT, "outputs", "history.json");
const INDEX_HTML = path.join(ROOT, "views", "index.html");
const MANUAL_HTML = path.join(ROOT, "views", "manual.html");

ensureDir(UPLOAD_DIR);
ensureDir(OUTPUT_DIR);

function renderPage(filePath) {
  let html = fs.readFileSync(filePath, "utf8");
  return html.replaceAll("__BASE__", BASE_PATH);
}

function readHistory() {
  try {
    if (!fs.existsSync(HISTORY_FILE)) return [];
    return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8"));
  } catch {
    return [];
  }
}

function writeHistory(items) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(items.slice(0, 50), null, 2));
}

function fileUrl(outName) {
  const relativeUrl = `${BASE_PATH}/files/${encodeURIComponent(outName)}`;
  if (PUBLIC_BASE_URL) {
    return `${PUBLIC_BASE_URL}/files/${encodeURIComponent(outName)}`;
  }
  return relativeUrl || `/files/${encodeURIComponent(outName)}`;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^\w.\u4e00-\u9fa5-]+/g, "_");
    cb(null, `${Date.now()}-${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype === "application/pdf" ||
      file.originalname.toLowerCase().endsWith(".pdf");
    cb(ok ? null : new Error("Only PDF files are supported"), ok);
  },
});

const router = express.Router();

router.use(express.json());

router.get(["/", "/index.html"], (_req, res) => {
  res.type("html").send(renderPage(INDEX_HTML));
});

router.get(["/manual", "/manual.html"], (_req, res) => {
  res.type("html").send(renderPage(MANUAL_HTML));
});

router.use(express.static(PUBLIC_DIR, { index: false }));
router.use("/files", express.static(OUTPUT_DIR));

router.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "moyun-pdf2word",
    port: PORT,
    basePath: BASE_PATH || "/",
  });
});

router.get("/api/history", (_req, res) => {
  res.json({ items: readHistory() });
});

router.post("/api/convert", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Please choose a PDF file" });
  }

  const id = uuidv4();
  const originalName = req.file.originalname;
  const baseName = path.basename(originalName, path.extname(originalName));
  const outName = `${baseName}-${id.slice(0, 8)}.docx`;
  const outPath = path.join(OUTPUT_DIR, outName);

  try {
    const pdfBuffer = fs.readFileSync(req.file.path);
    const docxBuffer = await convertPdfToDocx(pdfBuffer, originalName);
    fs.writeFileSync(outPath, docxBuffer);

    const downloadUrl = fileUrl(outName);

    const record = {
      id,
      originalName,
      outName,
      pages: null,
      size: docxBuffer.length,
      createdAt: new Date().toISOString(),
      downloadUrl,
    };

    const history = readHistory();
    history.unshift(record);
    writeHistory(history);

    res.json({
      ok: true,
      message: "Converted successfully",
      ...record,
    });
  } catch (err) {
    console.error("convert error:", err);
    const status = err.code === "EMPTY_PDF" ? 422 : 500;
    res.status(status).json({
      error: err.message || "Conversion failed. Please try again.",
    });
  } finally {
    fs.promises.unlink(req.file.path).catch(() => {});
  }
});

router.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: `File must be under ${MAX_FILE_MB}MB` });
    }
  }
  res.status(400).json({ error: err.message || "Request failed" });
});

if (BASE_PATH) {
  app.use(BASE_PATH, router);
} else {
  app.use(router);
}

app.listen(PORT, () => {
  const local = BASE_PATH
    ? `http://localhost:${PORT}${BASE_PATH}/`
    : `http://localhost:${PORT}/`;
  console.log(`Moyun PDF2Word running at ${local}`);
});
