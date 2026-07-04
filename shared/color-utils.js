/**
 * Shared color parsing and formatting utilities.
 */
const ColorUtils = {
  parseColor(input) {
    if (!input || input === "transparent") return null;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#000000";
    ctx.fillStyle = input;
    const normalized = ctx.fillStyle;

    if (normalized.startsWith("#")) {
      const hex = normalized.toUpperCase();
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return { hex, rgb: `${r}, ${g}, ${b}`, r, g, b };
    }

    const match = normalized.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!match) return null;

    const r = Number(match[1]);
    const g = Number(match[2]);
    const b = Number(match[3]);
    const hex =
      "#" +
      [r, g, b]
        .map((value) => value.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();

    return { hex, rgb: `${r}, ${g}, ${b}`, r, g, b };
  },

  toHexString(color) {
    return color?.hex || "#000000";
  },

  toRgbString(color) {
    if (!color) return "0, 0, 0";
    return color.rgb || `${color.r}, ${color.g}, ${color.b}`;
  },

  isValidColor(color) {
    return Boolean(color && color.hex && Number.isFinite(color.r));
  },

  isTransparent(input) {
    if (!input || input === "transparent") return true;

    const rgba = input.match(/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/i);
    if (rgba && Number(rgba[1]) === 0) return true;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return true;

    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fillStyle = input;
    return ctx.fillStyle === "rgba(0, 0, 0, 0)";
  }
};

if (typeof window !== "undefined") {
  window.ColorUtils = ColorUtils;
}
