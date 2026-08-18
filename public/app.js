const fileInput = document.getElementById("file-input");
const dropzone = document.getElementById("dropzone");
const fileNameEl = document.getElementById("file-name");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const historyList = document.getElementById("history-list");
const APP_BASE = (window.APP_BASE || "").replace(/\/$/, "");

function apiUrl(path) {
  return `${APP_BASE}${path}`;
}

let converting = false;

function setStatus(message, type = "loading") {
  statusEl.hidden = false;
  statusEl.textContent = message;
  statusEl.className = `status is-${type}`;
}

function clearStatus() {
  statusEl.hidden = true;
  statusEl.textContent = "";
  statusEl.className = "status";
}

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function renderHistory(items) {
  if (!items.length) {
    historyList.innerHTML = '<li class="empty">No conversions yet</li>';
    return;
  }

  historyList.innerHTML = items
    .map(
      (item) => `
      <li>
        <div class="meta">
          <span class="name">${escapeHtml(item.originalName)}</span>
          <span class="time">${formatTime(item.createdAt)}</span>
        </div>
        <a href="${item.downloadUrl}" download>Download</a>
      </li>`
    )
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadHistory() {
  try {
    const res = await fetch(apiUrl("/api/history"));
    const data = await res.json();
    renderHistory(data.items || []);
  } catch {
    historyList.innerHTML = '<li class="empty">Could not load history</li>';
  }
}

async function convertFile(file) {
  if (!file || converting) return;

  if (!file.name.toLowerCase().endsWith(".pdf")) {
    setStatus("Please choose a PDF file", "error");
    return;
  }

  converting = true;
  clearStatus();
  resultEl.hidden = true;
  fileNameEl.hidden = false;
  fileNameEl.textContent = file.name;
  setStatus("Converting…", "loading");

  const body = new FormData();
  body.append("file", file);

  try {
    const res = await fetch(apiUrl("/api/convert"), { method: "POST", body });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Conversion failed");
    }

    clearStatus();
    resultEl.hidden = false;
    resultEl.innerHTML = `
      <strong>Done.</strong>
      <a href="${data.downloadUrl}" download>Download Word</a>
    `;
    fileInput.value = "";
    fileNameEl.hidden = true;
    await loadHistory();
  } catch (err) {
    setStatus(err.message || "Conversion failed", "error");
  } finally {
    converting = false;
  }
}

["dragenter", "dragover"].forEach((evt) => {
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add("is-dragover");
  });
});

["dragleave", "drop"].forEach((evt) => {
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
  });
});

dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files?.[0];
  if (!file) return;
  const dt = new DataTransfer();
  dt.items.add(file);
  fileInput.files = dt.files;
  convertFile(file);
});

fileInput.addEventListener("change", () => {
  convertFile(fileInput.files?.[0]);
});

loadHistory();
