import { useLayoutEffect, useRef } from "react";

/* Scales an inline element's font-size so it spans its parent's full width. */
export function useFitText() {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const fit = () => {
      const available = el.parentElement.clientWidth;
      el.style.fontSize = "100px";
      const natural = el.getBoundingClientRect().width;
      el.style.fontSize = `${(100 * available) / natural}px`;
    };

    fit();
    document.fonts?.ready.then(fit);
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement);
    return () => observer.disconnect();
  }, []);

  return ref;
}
