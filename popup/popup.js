const MAX_PALETTE_SIZE = 5;

const elements = {
  projectName: document.getElementById("project-name"),
  eyedropperBtn: document.getElementById("eyedropper-btn"),
  selectedSwatch: document.getElementById("selected-swatch"),
  hexValue: document.getElementById("hex-value"),
  rgbValue: document.getElementById("rgb-value"),
  copyHexBtn: document.getElementById("copy-hex-btn"),
  copyRgbBtn: document.getElementById("copy-rgb-btn"),
  copyFeedback: document.getElementById("copy-feedback"),
  saveColorBtn: document.getElementById("save-color-btn"),
  paletteList: document.getElementById("palette-list"),
  paletteCount: document.getElementById("palette-count"),
  exportPngBtn: document.getElementById("export-png-btn"),
  exportTextBtn: document.getElementById("export-text-btn"),
  clearPaletteBtn: document.getElementById("clear-palette-btn")
};

let state = {
  projectName: "My Palette",
  palette: [],
  lastSelected: null
};

document.addEventListener("DOMContentLoaded", init);

function init() {
  loadState();
  bindEvents();
  chrome.storage.onChanged.addListener(onStorageChanged);
}

function bindEvents() {
  elements.projectName.addEventListener("input", onProjectNameChange);
  elements.eyedropperBtn.addEventListener("click", activateEyedropper);
  elements.copyHexBtn.addEventListener("click", () => copyValue("hex"));
  elements.copyRgbBtn.addEventListener("click", () => copyValue("rgb"));
  elements.saveColorBtn.addEventListener("click", saveColorToPalette);
  elements.exportPngBtn.addEventListener("click", exportPng);
  elements.exportTextBtn.addEventListener("click", exportText);
  elements.clearPaletteBtn.addEventListener("click", clearPalette);
}

function loadState() {
  chrome.storage.local.get(["projectName", "palette", "lastSelected"], (data) => {
    state.projectName = data.projectName || "My Palette";
    state.palette = Array.isArray(data.palette) ? data.palette : [];
    state.lastSelected = data.lastSelected || null;
    render();
  });
}

function onStorageChanged(changes) {
  if (changes.lastSelected) {
    state.lastSelected = changes.lastSelected.newValue || null;
    renderSelectedColor();
  }
  if (changes.palette) {
    state.palette = changes.palette.newValue || [];
    renderPalette();
    updateButtons();
  }
  if (changes.projectName) {
    state.projectName = changes.projectName.newValue || "My Palette";
    elements.projectName.value = state.projectName;
  }
}

function saveState() {
  chrome.storage.local.set({
    projectName: state.projectName,
    palette: state.palette,
    lastSelected: state.lastSelected
  });
}

function onProjectNameChange(event) {
  state.projectName = event.target.value.trim() || "My Palette";
  saveState();
}

async function activateEyedropper() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  if (tab.url?.startsWith("chrome://") || tab.url?.startsWith("edge://")) {
    alert("Eyedropper cannot run on browser internal pages. Open a regular webpage first.");
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "ACTIVATE_EYEDROPPER" });
    window.close();
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["shared/color-utils.js", "content/eyedropper.js"]
      });
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ["content/eyedropper.css"]
      });
      await chrome.tabs.sendMessage(tab.id, { type: "ACTIVATE_EYEDROPPER" });
      window.close();
    } catch {
      alert("Unable to activate eyedropper on this page. Try refreshing the page and try again.");
    }
  }
}

function render() {
  elements.projectName.value = state.projectName;
  renderSelectedColor();
  renderPalette();
  updateButtons();
}

function renderSelectedColor() {
  const color = state.lastSelected;

  if (!color) {
    elements.selectedSwatch.style.backgroundColor = "#374151";
    elements.hexValue.textContent = "—";
    elements.rgbValue.textContent = "—";
    return;
  }

  elements.selectedSwatch.style.backgroundColor = color.hex;
  elements.hexValue.textContent = color.hex;
  elements.rgbValue.textContent = color.rgb;
}

function renderPalette() {
  elements.paletteCount.textContent = `${state.palette.length} / ${MAX_PALETTE_SIZE}`;
  elements.paletteList.innerHTML = "";

  if (state.palette.length === 0) {
    const empty = document.createElement("li");
    empty.className = "palette-empty";
    empty.textContent = "No colors saved yet";
    elements.paletteList.appendChild(empty);
    return;
  }

  state.palette.forEach((color, index) => {
    const item = document.createElement("li");
    item.className = "palette-item";
    item.innerHTML = `
      <div class="palette-swatch" style="background-color: ${color.hex}"></div>
      <div class="palette-info">
        <div class="palette-hex">${color.hex}</div>
        <div class="palette-rgb">rgb(${color.rgb})</div>
      </div>
      <button class="palette-remove" type="button" aria-label="Remove color" data-index="${index}">×</button>
    `;
    item.querySelector(".palette-remove").addEventListener("click", () => removeColor(index));
    elements.paletteList.appendChild(item);
  });
}

function updateButtons() {
  const hasColor = Boolean(state.lastSelected);
  const paletteFull = state.palette.length >= MAX_PALETTE_SIZE;
  const hasPalette = state.palette.length > 0;

  elements.copyHexBtn.disabled = !hasColor;
  elements.copyRgbBtn.disabled = !hasColor;
  elements.saveColorBtn.disabled = !hasColor || paletteFull;
  elements.exportPngBtn.disabled = !hasPalette;
  elements.exportTextBtn.disabled = !hasPalette;
  elements.clearPaletteBtn.disabled = !hasPalette;
}

async function copyValue(format) {
  if (!state.lastSelected) return;

  const value =
    format === "hex"
      ? state.lastSelected.hex
      : `rgb(${state.lastSelected.rgb})`;

  try {
    await navigator.clipboard.writeText(value);
    showCopyFeedback();
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    showCopyFeedback();
  }
}

function showCopyFeedback() {
  elements.copyFeedback.hidden = false;
  elements.copyFeedback.classList.remove("visible");
  void elements.copyFeedback.offsetWidth;
  elements.copyFeedback.classList.add("visible");
  setTimeout(() => {
    elements.copyFeedback.hidden = true;
    elements.copyFeedback.classList.remove("visible");
  }, 1500);
}

function saveColorToPalette() {
  if (!state.lastSelected || state.palette.length >= MAX_PALETTE_SIZE) return;

  const duplicate = state.palette.some((color) => color.hex === state.lastSelected.hex);
  if (duplicate) {
    showCopyFeedback();
    elements.copyFeedback.textContent = "Color already in palette";
    elements.copyFeedback.hidden = false;
    setTimeout(() => {
      elements.copyFeedback.hidden = true;
      elements.copyFeedback.textContent = "Copied!";
    }, 1500);
    return;
  }

  state.palette.push({ ...state.lastSelected });
  saveState();
  renderPalette();
  updateButtons();
}

function removeColor(index) {
  state.palette.splice(index, 1);
  saveState();
  renderPalette();
  updateButtons();
}

function clearPalette() {
  state.palette = [];
  saveState();
  renderPalette();
  updateButtons();
}

function exportText() {
  const name = state.projectName || "My Palette";
  const lines = [
    `Project: ${name}`,
    `Colors: ${state.palette.length}`,
    "",
    ...state.palette.map((color, index) => {
      return `${index + 1}. ${color.hex}  |  RGB(${color.rgb})`;
    }),
    "",
    "Generated by Browser Color Palette Extractor"
  ];

  downloadFile(`${sanitizeFilename(name)}-palette.txt`, lines.join("\n"), "text/plain");
}

function exportPng() {
  const name = state.projectName || "My Palette";
  const swatchSize = 50;
  const padding = 24;
  const rowHeight = 70;
  const titleHeight = 48;
  const width = 360;
  const height = titleHeight + state.palette.length * rowHeight + padding;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#1F172B";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#F3F4F6";
  ctx.font = "bold 18px Inter, Segoe UI, sans-serif";
  ctx.fillText(name, padding, 32);

  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, 42);
  ctx.lineTo(width - padding, 42);
  ctx.stroke();

  state.palette.forEach((color, index) => {
    const y = titleHeight + index * rowHeight;

    ctx.fillStyle = color.hex;
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 2;
    ctx.fillRect(padding, y, swatchSize, swatchSize);
    ctx.strokeRect(padding, y, swatchSize, swatchSize);

    ctx.fillStyle = "#F3F4F6";
    ctx.font = "14px Consolas, monospace";
    ctx.fillText(color.hex, padding + swatchSize + 16, y + 22);

    ctx.fillStyle = "#9CA3AF";
    ctx.font = "12px Consolas, monospace";
    ctx.fillText(`RGB(${color.rgb})`, padding + swatchSize + 16, y + 42);
  });

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sanitizeFilename(name)}-palette.png`;
    link.click();
    URL.revokeObjectURL(url);
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function sanitizeFilename(name) {
  return name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "") || "palette";
}

// Refresh when popup reopens after color selection
chrome.storage.local.get("lastSelected", (data) => {
  if (data.lastSelected) {
    state.lastSelected = data.lastSelected;
    renderSelectedColor();
    updateButtons();
  }
});
