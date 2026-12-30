// The calm look's colours, and the colour arithmetic that checks them. Pure.

/** The `--lk-*` values of light.css and dark.css. */
export const TOKENS = {
  light: {
    canvas: '#ffffff',
    node: '#ffffff',
    ring: '#2b3347',
    label: '#3a4256',
    halo: '#fafbfd',
    tameL: 0.55,
    tameC: 0.13,
  },
  dark: {
    canvas: '#0d1117',
    node: '#1a2030',
    ring: '#d5dbe8',
    label: '#c3cad9',
    halo: '#0d111b',
    tameL: 0.78,
    tameC: 0.115,
  },
};

const GREY_CHROMA = 0.03;

/** @returns {number[] | null} linear-light r, g, b of `#rgb` or `#rrggbb` */
function linearOf(hex) {
  const found = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!found) return null;
  const digits = found[1].length === 3 ? found[1].replace(/./g, '$&$&') : found[1];
  return [0, 2, 4].map((at) => {
    const value = parseInt(digits.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
}

function hexOf(linear) {
  const channel = (value) => {
    const bounded = Math.min(1, Math.max(0, value));
    const encoded = bounded <= 0.0031308 ? bounded * 12.92 : 1.055 * bounded ** (1 / 2.4) - 0.055;
    return Math.round(encoded * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${linear.map(channel).join('')}`;
}

/** WCAG 2 contrast ratio of two hex colours. */
export function contrast(hexA, hexB) {
  const luminance = (hex) => {
    const [r, g, b] = linearOf(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [low, high] = [luminance(hexA), luminance(hexB)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

// The two conversions of OKLab, https://bottosson.github.io/posts/oklab/
function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function linearFrom([lightness, a, b]) {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (linear) => linear.every((value) => value >= -1e-4 && value <= 1 + 1e-4);

/**
 * An identity colour in the scheme's lightness and chroma, its hue kept; chroma gives way until
 * the colour exists in sRGB. Greys and what is not a hex colour come back unchanged.
 * @param {string} hex @param {'light'|'dark'} scheme
 */
export function tame(hex, scheme) {
  const linear = linearOf(hex);
  if (!linear) return hex;
  const [, a, b] = oklab(linear);
  if (Math.hypot(a, b) < GREY_CHROMA) return hex;
  const hue = Math.atan2(b, a);
  const { tameL, tameC } = TOKENS[scheme];
  const at = (chroma) => linearFrom([tameL, chroma * Math.cos(hue), chroma * Math.sin(hue)]);
  let chroma = tameC;
  while (chroma > 0 && !inGamut(at(chroma))) chroma -= 0.002;
  return hexOf(at(Math.max(0, chroma)));
}
