import { useEffect, useRef } from "react";

/*
  Swaps an <img> to a random photo from `pool` as the page scrolls.
  The swap happens every STEP pixels of scrolling, so the faster you scroll,
  the faster the photos flip. It only runs while the image is on screen,
  and only uses photos that have finished downloading (no blank flashes).
*/

const STEP = 70; // px of scrolling per photo change
const MIN_GAP = 45; // ms between changes, so a hard fling never turns into a strobe

export function useScrollShuffle(pool) {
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

    let lastY = window.scrollY;
    let travelled = 0;
    let lastSwap = 0;
    let frame = 0;

    const update = (now) => {
      frame = 0;
      const y = window.scrollY;
      travelled += Math.abs(y - lastY);
      lastY = y;

      const rect = img.getBoundingClientRect();
      const onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
      if (!onScreen) {
        travelled = 0;
        return;
      }
      if (travelled >= STEP && now - lastSwap >= MIN_GAP && ready.length > 1) {
        img.src = next();
        travelled %= STEP;
        lastSwap = now;
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelled = true;
      (window.cancelIdleCallback || clearTimeout)(idleId);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [pool]);

  return imgRef;
}
