import { useEffect } from "react";

/*
  Parallax: each photo sits a little larger than its frame (styles.css, .parallax img)
  and drifts against the scroll, so it seems to lie deeper than the page. DRIFT is how
  far it travels each way, as a share of the frame's height; it must stay within the
  extra size, (PARALLAX_SCALE - 1) / 2, so the edges never show.

  `figures` is a ref to an array of elements, each holding one .media frame.
*/
const PARALLAX_SCALE = 1.3;
const DRIFT = 0.13;

export function useParallax(figures) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const visible = new Set();
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))),
      { rootMargin: "20% 0px" }
    );
    figures.current.forEach((el) => el && io.observe(el));
    let frame;
    const tick = () => {
      const vh = innerHeight;
      visible.forEach((fig) => {
        const box = fig.querySelector(".media");
        const img = box?.querySelector("img");
        if (!img) return;
        const r = box.getBoundingClientRect();
        // -1 as the frame enters at the bottom, 0 in the middle, 1 as it leaves at the top
        const p = Math.max(-1, Math.min(1, (vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2)));
        img.style.transform = `translate3d(0, ${(p * DRIFT * r.height).toFixed(2)}px, 0) scale(${PARALLAX_SCALE})`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [figures]);
}
