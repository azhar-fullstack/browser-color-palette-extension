(function () {
  let active = false;
  let overlay = null;
  let preview = null;
  let crosshair = null;
  let hint = null;
  let captureTimer = null;
  let captureInFlight = false;
  let lastCapturedColor = null;
  let lastCaptureAt = 0;

  const CAPTURE_INTERVAL_MS = 60;
  const PICKER_IDS = ["cpe-overlay", "cpe-preview", "cpe-crosshair", "cpe-hint"];

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "ACTIVATE_EYEDROPPER") {
      if (active) {
        deactivate();
      } else {
        activate();
      }
      sendResponse({ active });
      return true;
    }

    if (message.type === "DEACTIVATE_EYEDROPPER") {
      deactivate();
      sendResponse({ active: false });
    }
  });

  function activate() {
    if (active) return;
    active = true;
    lastCapturedColor = null;
    lastCaptureAt = 0;
    createUI();
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown, true);
  }

  function deactivate() {
    if (!active) return;
    active = false;
    if (captureTimer) {
      clearTimeout(captureTimer);
      captureTimer = null;
    }
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKeyDown, true);
    removeUI();
  }

  function createUI() {
    overlay = document.createElement("div");
    overlay.id = "cpe-overlay";

    preview = document.createElement("div");
    preview.id = "cpe-preview";
    preview.innerHTML = `
      <div id="cpe-preview-label">Hover to sample</div>
      <div id="cpe-preview-swatch" class="cpe-preview-swatch--empty"></div>
      <div id="cpe-preview-hex">#------</div>
      <div id="cpe-preview-rgb">—</div>
    `;

    crosshair = document.createElement("div");
    crosshair.id = "cpe-crosshair";

    hint = document.createElement("div");
    hint.id = "cpe-hint";
    hint.textContent = "Click to select color · Esc to cancel";

    document.body.appendChild(overlay);
    document.body.appendChild(preview);
    document.body.appendChild(crosshair);
    document.body.appendChild(hint);
  }

  function removeUI() {
    [overlay, preview, crosshair, hint].forEach((el) => el?.remove());
    overlay = preview = crosshair = hint = null;
  }

  function setPickerVisibility(visible) {
    const display = visible ? "" : "none";
    PICKER_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = display;
    });
  }

  function onMouseMove(event) {
    if (!active) return;

    const x = event.clientX;
    const y = event.clientY;

    crosshair.style.left = `${x}px`;
    crosshair.style.top = `${y}px`;

    const previewWidth = 160;
    const previewHeight = 130;
    let left = x + 20;
    let top = y + 20;

    if (left + previewWidth > window.innerWidth) left = x - previewWidth - 20;
    if (top + previewHeight > window.innerHeight) top = y - previewHeight - 20;

    preview.style.left = `${Math.max(8, left)}px`;
    preview.style.top = `${Math.max(8, top)}px`;

    resetPreview();
    scheduleScreenCapture(x, y);
  }

  function scheduleScreenCapture(x, y) {
    if (captureTimer) clearTimeout(captureTimer);

    captureTimer = setTimeout(() => {
      captureTimer = null;
      captureColorAtPoint(x, y);
    }, CAPTURE_INTERVAL_MS);
  }

  async function captureColorAtPoint(x, y) {
    if (!active || captureInFlight) return;
    if (Date.now() - lastCaptureAt < CAPTURE_INTERVAL_MS) return;

    captureInFlight = true;
    setPickerVisibility(false);

    try {
      const response = await chrome.runtime.sendMessage({ type: "CAPTURE_PIXEL" });
      if (response?.dataUrl) {
        const captured = await samplePixelFromDataUrl(response.dataUrl, x, y);
        if (captured) {
          lastCapturedColor = captured;
          lastCaptureAt = Date.now();
          updatePreview(captured);
        }
      }
    } catch {
      // Fall back to CSS-based sampling already shown in preview.
    } finally {
      setPickerVisibility(true);
      captureInFlight = false;
    }
  }

  async function onClick(event) {
    if (!active) return;
    event.preventDefault();
    event.stopPropagation();

    const x = event.clientX;
    const y = event.clientY;
    let color = lastCapturedColor;

    setPickerVisibility(false);
    try {
      const response = await chrome.runtime.sendMessage({ type: "CAPTURE_PIXEL" });
      if (response?.dataUrl) {
        color = (await samplePixelFromDataUrl(response.dataUrl, x, y)) || color;
      }
    } catch {
      color = color || getColorAtPointFromCss(x, y);
    } finally {
      setPickerVisibility(true);
    }

    color = color || getColorAtPointFromCss(x, y);
    if (!color) return;

    chrome.runtime.sendMessage({ type: "COLOR_SELECTED", color }, () => {
      deactivate();
    });
  }

  function onKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      deactivate();
    }
  }

  function resetPreview() {
    const swatch = preview.querySelector("#cpe-preview-swatch");
    swatch.style.backgroundColor = "transparent";
    swatch.classList.add("cpe-preview-swatch--empty");
    preview.querySelector("#cpe-preview-hex").textContent = "#------";
    preview.querySelector("#cpe-preview-rgb").textContent = "—";
    preview.querySelector("#cpe-preview-label").textContent = "Hover to sample";
    delete preview.dataset.hex;
    delete preview.dataset.rgb;
    delete preview.dataset.r;
    delete preview.dataset.g;
    delete preview.dataset.b;
  }

  function updatePreview(color) {
    const swatch = preview.querySelector("#cpe-preview-swatch");
    swatch.style.backgroundColor = color.hex;
    swatch.classList.remove("cpe-preview-swatch--empty");
    preview.querySelector("#cpe-preview-hex").textContent = color.hex;
    preview.querySelector("#cpe-preview-rgb").textContent = color.rgb;
    preview.querySelector("#cpe-preview-label").textContent = "Click to select";
    preview.dataset.hex = color.hex;
    preview.dataset.rgb = color.rgb;
    preview.dataset.r = color.r;
    preview.dataset.g = color.g;
    preview.dataset.b = color.b;
  }

  function getElementsAtPoint(x, y) {
    return document.elementsFromPoint(x, y).filter((el) => !PICKER_IDS.includes(el.id));
  }

  function getColorAtPointFromCss(x, y) {
    const elements = getElementsAtPoint(x, y);

    for (const element of elements) {
      const imageColor = sampleImageColor(element, x, y);
      if (imageColor) return imageColor;
    }

    for (const element of elements) {
      const bg = getBackgroundColor(element);
      if (bg) return bg;

      const pseudoBg = getBackgroundColor(element, "::before") || getBackgroundColor(element, "::after");
      if (pseudoBg) return pseudoBg;
    }

    for (const element of elements) {
      const svgColor = getSvgColor(element);
      if (svgColor) return svgColor;
    }

    for (const element of elements) {
      const borderColor = getBorderColor(element);
      if (borderColor) return borderColor;
    }

    for (const element of elements) {
      const textColor = getTextColor(element);
      if (textColor) return textColor;
    }

    return ColorUtils.parseColor(getComputedStyle(document.body).backgroundColor);
  }

  function getBackgroundColor(element, pseudo = null) {
    const style = getComputedStyle(element, pseudo);
    const value = style.backgroundColor;
    if (ColorUtils.isTransparent(value)) return null;
    return ColorUtils.parseColor(value);
  }

  function getBorderColor(element) {
    const style = getComputedStyle(element);
    const widths = [
      style.borderTopWidth,
      style.borderRightWidth,
      style.borderBottomWidth,
      style.borderLeftWidth
    ];

    if (!widths.some((width) => parseFloat(width) > 0)) return null;

    const value = style.borderTopColor;
    if (ColorUtils.isTransparent(value)) return null;
    return ColorUtils.parseColor(value);
  }

  function getTextColor(element) {
    const style = getComputedStyle(element);
    const value = style.color;
    if (ColorUtils.isTransparent(value)) return null;
    return ColorUtils.parseColor(value);
  }

  function getSvgColor(element) {
    if (!(element instanceof SVGElement)) return null;

    const style = getComputedStyle(element);
    const fill = style.fill || element.getAttribute("fill");
    const stroke = style.stroke || element.getAttribute("stroke");

    if (fill && !ColorUtils.isTransparent(fill)) {
      const parsed = ColorUtils.parseColor(fill);
      if (parsed) return parsed;
    }

    if (stroke && !ColorUtils.isTransparent(stroke)) {
      const parsed = ColorUtils.parseColor(stroke);
      if (parsed) return parsed;
    }

    return null;
  }

  function samplePixelFromDataUrl(dataUrl, x, y) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const scaleX = image.width / window.innerWidth;
        const scaleY = image.height / window.innerHeight;
        const pixelX = Math.min(image.width - 1, Math.max(0, Math.floor(x * scaleX)));
        const pixelY = Math.min(image.height - 1, Math.max(0, Math.floor(y * scaleY)));

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        canvas.width = 1;
        canvas.height = 1;
        ctx.drawImage(image, pixelX, pixelY, 1, 1, 0, 0, 1, 1);

        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        if (a === 0) {
          resolve(null);
          return;
        }

        const hex =
          "#" +
          [r, g, b]
            .map((value) => value.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();

        resolve({ hex, rgb: `${r}, ${g}, ${b}`, r, g, b });
      };
      image.onerror = () => resolve(null);
      image.src = dataUrl;
    });
  }

  function sampleImageColor(element, x, y) {
    if (!(element instanceof HTMLImageElement)) return null;
    if (!element.complete || !element.naturalWidth) return null;

    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const rect = element.getBoundingClientRect();

      const scaleX = element.naturalWidth / rect.width;
      const scaleY = element.naturalHeight / rect.height;
      const pixelX = Math.floor((x - rect.left) * scaleX);
      const pixelY = Math.floor((y - rect.top) * scaleY);

      if (
        pixelX < 0 ||
        pixelY < 0 ||
        pixelX >= element.naturalWidth ||
        pixelY >= element.naturalHeight
      ) {
        return null;
      }

      canvas.width = 1;
      canvas.height = 1;
      ctx.drawImage(element, pixelX, pixelY, 1, 1, 0, 0, 1, 1);

      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a === 0) return null;

      const hex =
        "#" +
        [r, g, b]
          .map((value) => value.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase();

      return { hex, rgb: `${r}, ${g}, ${b}`, r, g, b };
    } catch {
      return null;
    }
  }
})();
