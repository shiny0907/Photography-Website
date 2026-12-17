import { useEffect, useRef } from "react";

/*
  Swaps an <img> to a random photo from `pool` as the cursor moves.
  Every STEP pixels of cursor travel = one new photo, so a slow cursor flips slowly
  and a fast one flips faster, capped at one change per MIN_GAP so it never strobes.
  Phones and tablets have no cursor, so there the page scroll drives it instead.
  Only runs while the image is on screen, and only uses photos that have finished
  downloading (no blank flashes).
*/

const STEP = 140; // px of cursor (or scroll) travel per photo change
const MIN_GAP = 140; // ms between changes: at most ~7 photos a second

export function useCursorShuffle(pool) {
  const imgRef = useRef(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img || pool.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ready = []; // photos that are downloaded and decoded
    let cancelled = false;

    // Preload quietly after the page has settled, one at a time
    const preload = async () => {
      for (const src of pool) {
        if (cancelled) return;
        const pic = new Image();
        pic.src = src;
        try {
          await pic.decode();
          ready.push(src);
        } catch {
          /* skip a photo that fails to load */
        }
      }
    };
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
    const idleId = idle(preload);

    // Random order without repeating a photo until every one has been shown
    let bag = [];
    const next = () => {
      if (!bag.length) bag = [...ready].sort(() => Math.random() - 0.5);
      let src = bag.pop();
      if (src === img.getAttribute("src") && ready.length > 1) src = bag.pop() ?? src;
      return src;
    };

    let travelled = 0;
    let lastSwap = 0;

    const advance = (distance) => {
      const rect = img.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
        travelled = 0;
        return;
      }
      travelled += distance;
      const now = performance.now();
      if (travelled >= STEP && now - lastSwap >= MIN_GAP && ready.length > 1) {
        img.src = next();
        travelled = 0; // drop the extra so a fling doesn't queue up a burst
        lastSwap = now;
      }
    };

    const hasCursor = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let lastX = null;
    let lastY = null;
    let lastScroll = window.scrollY;

    const onPointerMove = (e) => {
      if (lastX !== null) advance(Math.hypot(e.clientX - lastX, e.clientY - lastY));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onScroll = () => {
      const y = window.scrollY;
      advance(Math.abs(y - lastScroll));
      lastScroll = y;
    };

    if (hasCursor) window.addEventListener("pointermove", onPointerMove, { passive: true });
    else window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelled = true;
      (window.cancelIdleCallback || clearTimeout)(idleId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pool]);

  return imgRef;
}
