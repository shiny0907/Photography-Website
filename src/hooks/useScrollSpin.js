import { useEffect } from "react";

const DEGREES_PER_PIXEL = 0.25;

/*
  Writes the scroll position into a CSS variable (--spin) on <html>.
  Any element with [data-spin] reads it, so every asterisk turns clockwise
  as you scroll down, with no React re-renders.
*/
export function useScrollSpin() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      root.style.setProperty("--spin", `${window.scrollY * DEGREES_PER_PIXEL}deg`);
      frame = 0;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
}
