# Browser Color Palette Extractor

A lightweight **Chrome extension (Manifest V3)** for designers, developers, and project managers to capture exact color values from any webpage, organize them into palettes, and export for sharing. Built as a freelance delivery project.

```bash
git clone https://github.com/azhar-fullstack/browser-color-palette-extension.git
```

## Features

- **Eyedropper color selection** — Hover and click on any webpage element to pick colors
- **HEX & RGB display** — Instant color preview with formatted values
- **One-click copy** — Copy HEX or RGB values to clipboard with visual confirmation
- **Palette management** — Custom project name, save up to 5 colors per palette
- **Export** — Download palette as PNG image or text summary
- **No cloud/database** — All data stored locally in the browser

## Installation (Chrome / Edge / Brave)

1. Open your browser and go to the extensions page:
   - **Chrome:** `chrome://extensions`
   - **Edge:** `edge://extensions`
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select this folder (the directory containing `manifest.json`).
5. Pin the extension to your toolbar for quick access.

## How to Use

1. **Open a webpage** you want to sample colors from.
2. **Click the extension icon** to open the Color Palette Extractor panel.
3. **Enter a project name** (e.g. "Brand Colors").
4. **Click "Activate Eyedropper"** — the panel closes and the picker activates on the page.
5. **Hover** over any element — pause briefly to preview the color (HEX and RGB in a floating tooltip). While moving, the preview stays empty until a pixel is sampled.
6. **Click** to select the color. Press **Esc** to cancel.
7. **Reopen the extension** — the selected color appears in the panel.
8. **Copy HEX or RGB** using the copy buttons (optional).
9. **Save Color to Palette** — add up to 5 colors to your project palette.
10. **Export** the completed palette as **PNG** or **TEXT** for sharing with your team.

## User Flow

```
Open Webpage → Activate Eyedropper → Select Color → View HEX/RGB
→ Copy (optional) → Save to Palette → Export → Share
```

## Technical Details

| Item | Detail |
|------|--------|
| Technologies | HTML, CSS, JavaScript |
| Manifest | Version 3 |
| Storage | `chrome.storage.local` |
| Panel size | 280 × 400 px |
| Palette limit | 5 colors per project |

## File Structure

```
browser-color-palette-extension/
├── manifest.json
├── background/
│   └── service-worker.js
├── content/
│   ├── eyedropper.js
│   └── eyedropper.css
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── shared/
│   └── color-utils.js
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## Design Reference

The UI follows the Chroma Space resource library specifications:

- **Primary Dark** `#1F172B` — Panel background
- **Accent Indigo** `#6366F1` — Buttons and actions
- **Success Green** `#10B981` — Copy confirmation
- **Light Text** `#F3F4F6` — Primary text
- **Subtle Border** `#374151` — Borders and dividers

## Validation Checklist

| Feature | Status |
|---------|--------|
| Eyedropper color capture | ✅ |
| HEX display | ✅ |
| RGB display | ✅ |
| Copy to clipboard | ✅ |
| Custom project naming | ✅ |
| Save up to 5 colors | ✅ |
| PNG export | ✅ |
| Text export | ✅ |
| Responsive panel UI | ✅ |

## Notes

- The eyedropper works on regular web pages (`http://` and `https://`). It cannot run on browser internal pages (`chrome://`, `edge://`).
- If the eyedropper fails on a page, refresh the page and try again.
- Palette data persists between sessions via local browser storage.

## License

Built for Chroma Space — Browser Color Palette Extractor project.
