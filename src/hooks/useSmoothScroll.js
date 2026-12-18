import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/*
  Eased, inertial page scrolling (Lenis).
  It drives the real window scroll, so the native scrollbar and
  scroll-based effects like the spinning asterisks keep working.
  Links are handled by the router (src/router.js), which glides through getLenis().
*/

let lenis = null;
export const getLenis = () => lenis;

export function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      allowNestedScroll: true, // sideways photo rows keep their own trackpad scrolling
    });

    let frame;
    const raf = (time) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
      lenis = null;
    };
  }, []);
}
