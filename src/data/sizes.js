import widths from "./widths.json";

/*
  Lighter copies for phones. Every photo used outside the Work page has a copy at most
  1200px wide in a sm/ folder next to it (photos/sm/..., photos/hero/sm/...), and
  widths.json records [full width, copy width] for each. The browser picks between them
  from srcSet + sizes, so phones download the light copy and big or sharp screens still
  get the full-resolution file. Re-run the copy script after adding a photo.
*/
const ROOT = `${import.meta.env.BASE_URL}photos/`;

function copyOf(src) {
  if (!src?.startsWith(ROOT)) return null;
  const rel = src.slice(ROOT.length);
  const w = widths[rel];
  if (!w || w[1] >= w[0]) return null;
  const cut = rel.lastIndexOf("/");
  const sm = ROOT + (cut < 0 ? `sm/${rel}` : `${rel.slice(0, cut)}/sm/${rel.slice(cut + 1)}`);
  return { sm, smW: w[1], fullW: w[0] };
}

/* srcSet for an <img>: the light copy and the original, each with its width */
export function srcSetOf(src) {
  const c = copyOf(src);
  return c ? `${c.sm} ${c.smW}w, ${src} ${c.fullW}w` : undefined;
}

/* For code that sets img.src itself (the hero shuffle): the file that suits a given on-screen width */
export function fileFor(src, cssWidth) {
  const c = copyOf(src);
  return c && cssWidth * (window.devicePixelRatio || 1) <= c.smW ? c.sm : src;
}
