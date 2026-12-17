import { useEffect, useRef, useState } from "react";

/*
  Scroll reveal, ported from the Mindset2Learn site.
  Text rises from behind its own baseline, one line after another (no fade).
  - Anything already on screen at load plays right away.
  - The rest starts when its top reaches ~90% of the screen.
  - If the visitor scrolled fast (it's already well on screen), it plays quicker
    with no waiting, so text never lags behind.
*/

const LINE_STAGGER = 0.07;
const FAST_LINE_STAGGER = 0.025;

let fontsReady;
const whenFontsReady = () =>
  (fontsReady ??= Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise((r) => setTimeout(r, 1500)),
  ]));

/* Words on the same line share that line's delay, so each line moves as one */
function setLineDelays(el, stagger) {
  let line = -1;
  let lineTop = null;
  el.querySelectorAll(".rise-word").forEach((w) => {
    const top = w.getBoundingClientRect().top;
    if (lineTop === null || top - lineTop > w.offsetHeight * 0.5) {
      line += 1;
      lineTop = top;
    }
    w.style.setProperty("--line-delay", `${(line * stagger).toFixed(3)}s`);
  });
}

export function useReveal({ delay = 0, lines = false } = {}) {
  const ref = useRef(null);
  const [phase, setPhase] = useState({ visible: false, fast: false, done: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase({ visible: true, fast: false, done: true });
      return;
    }

    let cancelled = false;
    let io;
    let timer;

    const reveal = (fast) => {
      if (lines) setLineDelays(el, fast ? FAST_LINE_STAGGER : LINE_STAGGER);
      setPhase({ visible: true, fast, done: false });
      // Afterwards the clipping edge comes off so nothing (focus rings etc.) is ever cut
      timer = setTimeout(
        () => setPhase((p) => ({ ...p, done: true })),
        ((fast ? 0 : delay) + 2.2) * 1000
      );
    };

    whenFontsReady().then(() => {
      if (cancelled) return;
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) {
        reveal(false);
        return;
      }
      io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          io.disconnect();
          reveal(entry.boundingClientRect.top < window.innerHeight * 0.7);
        },
        { threshold: 0, rootMargin: "0px 0px -10% 0px" }
      );
      io.observe(el);
    });

    return () => {
      cancelled = true;
      io?.disconnect();
      clearTimeout(timer);
    };
  }, [delay, lines]);

  const className = [
    phase.visible && "is-visible",
    phase.fast && "reveal-fast",
    phase.done && "reveal-done",
  ]
    .filter(Boolean)
    .join(" ");

  return { ref, className, style: { "--reveal-delay": `${phase.fast ? 0 : delay}s` } };
}
