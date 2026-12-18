import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getLenis } from "../hooks/useSmoothScroll.js";

/*
  Full-screen photo viewer for the Work page.
  Opening: the camera "pushes in": the page behind scales up around the photo while the
  photo itself flies from its spot in the row to fill the screen (FLIP animation).
  Inside: arrows / ← → keys step through the place, click the photo to zoom in further
  (it follows the cursor), Esc or Close flies it back into the row.
*/

const EASE = "cubic-bezier(0.76, 0, 0.24, 1)";
const OPEN_MS = 950;
const pad = (n) => String(n).padStart(2, "0");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Largest box with the photo's shape that fits the screen, leaving room for the controls */
function fitRect(ratio) {
  const mx = Math.max(24, innerWidth * 0.06);
  const my = Math.max(72, innerHeight * 0.1);
  let w = innerWidth - mx * 2;
  let h = w / ratio;
  if (h > innerHeight - my * 2) {
    h = innerHeight - my * 2;
    w = h * ratio;
  }
  return { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, width: w, height: h };
}

const flipFrom = (from, to) =>
  `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;

const thumbOf = (photo) => document.querySelector(`[data-photo="${photo.id}"]`);

export default function Viewer({ place, index, onStep, onClose }) {
  const photo = place.photos[index];
  const frame = useRef(null);
  const backdrop = useRef(null);
  const [rect, setRect] = useState(() => fitRect(photo.ratio));
  const [fullReady, setFullReady] = useState(false);
  const [zoom, setZoom] = useState(null); // {x, y} in % when zoomed in
  const [closing, setClosing] = useState(false);
  const first = useRef(true);
  const dir = useRef(1);

  // Lock the page while open
  useEffect(() => {
    const lenis = getLenis();
    lenis?.stop();
    document.documentElement.classList.add("viewer-open");
    return () => {
      lenis?.start();
      document.documentElement.classList.remove("viewer-open");
      const page = document.getElementById("page");
      if (page) page.style.cssText = "";
    };
  }, []);

  // Opening move: page pushes in around the photo, photo flies from the row to full screen
  useLayoutEffect(() => {
    const thumb = thumbOf(photo);
    const target = fitRect(photo.ratio);
    setRect(target);
    if (!thumb || reduced()) return;
    const from = thumb.getBoundingClientRect();
    const page = document.getElementById("page");
    if (page) {
      const cx = from.left + from.width / 2;
      const cy = from.top + from.height / 2 + scrollY - page.offsetTop;
      page.style.transformOrigin = `${cx}px ${cy}px`;
      page.style.transition = `transform ${OPEN_MS}ms ${EASE}`;
      requestAnimationFrame(() => (page.style.transform = "scale(1.18)"));
    }
    thumb.style.visibility = "hidden";
    frame.current.animate([{ transform: flipFrom(from, target) }, { transform: "none" }], {
      duration: OPEN_MS,
      easing: EASE,
    });
    backdrop.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OPEN_MS * 0.8, easing: "ease-out" });
    return () => (thumb.style.visibility = "");
    // only on first open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stepping to another photo: re-fit, wipe the new one in from the side it came from
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setRect(fitRect(photo.ratio));
    setZoom(null);
    const side = dir.current > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
    frame.current?.animate([{ clipPath: side }, { clipPath: "inset(0)" }], { duration: 800, easing: EASE });
    // the row behind: show the thumb we left, hide the one we're on
    document.querySelectorAll(".row__item").forEach((el) => (el.style.visibility = ""));
    const t = thumbOf(photo);
    if (t) t.style.visibility = "hidden";
  }, [photo]);

  // Full-resolution file on top of the (already loaded) thumbnail
  useEffect(() => {
    setFullReady(false);
    const img = new Image();
    img.src = photo.full;
    img.decode().then(() => setFullReady(true), () => {});
    // warm up the neighbours
    [index - 1, index + 1].forEach((i) => {
      const p = place.photos[(i + place.photos.length) % place.photos.length];
      new Image().src = p.full;
    });
  }, [photo, index, place]);

  useEffect(() => {
    const onResize = () => setRect(fitRect(photo.ratio));
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, [photo]);

  const step = (d) => {
    dir.current = d;
    onStep((index + d + place.photos.length) % place.photos.length);
  };

  const close = () => {
    if (closing) return;
    setClosing(true);
    setZoom(null);
    const thumb = thumbOf(photo);
    const page = document.getElementById("page");
    if (page) page.style.transform = "none";
    if (!thumb || reduced()) return onClose();
    const to = thumb.getBoundingClientRect();
    const now = fitRect(photo.ratio);
    const anim = frame.current.animate([{ transform: "none" }, { transform: flipFrom(to, now) }], {
      duration: OPEN_MS * 0.85,
      easing: EASE,
      fill: "forwards",
    });
    backdrop.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OPEN_MS * 0.7, fill: "forwards" });
    anim.onfinish = () => {
      document.querySelectorAll(".row__item").forEach((el) => (el.style.visibility = ""));
      onClose();
    };
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  // Zoom: click to go in at that point, move to look around, click again to come out
  const toggleZoom = (e) => {
    if (zoom) return setZoom(null);
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  const pan = (e) => {
    if (!zoom) return;
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return createPortal(
    <div className={`viewer ${closing ? "is-closing" : ""}`} role="dialog" aria-modal="true" aria-label={`${place.name} photo ${index + 1}`}>
      <div className="viewer__backdrop" ref={backdrop} onClick={close} />

      <div
        className="viewer__frame"
        ref={frame}
        style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
      >
        <div
          className={`viewer__zoom ${zoom ? "is-zoomed" : ""}`}
          style={zoom ? { transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          onClick={toggleZoom}
          onPointerMove={pan}
        >
          <img src={photo.thumb} alt="" draggable="false" />
          {fullReady && <img src={photo.full} alt={`${place.name}, photo ${index + 1}`} draggable="false" />}
        </div>
      </div>

      <div className="viewer__bar viewer__bar--top">
        <span className="viewer__place">{place.name}</span>
        <button type="button" className="viewer__close" onClick={close}>
          Close
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <path d="M16 16l32 32M48 16 16 48" />
          </svg>
        </button>
      </div>

      <div className="viewer__bar viewer__bar--bottom">
        <span className="viewer__count">
          {pad(index + 1)} <span>/ {pad(place.photos.length)}</span>
        </span>
        <span className="viewer__hint">{zoom ? "Click to zoom out" : "Click the photo to zoom in"}</span>
        <div className="viewer__steps">
          <button type="button" className="stepper__btn" aria-label="Previous photo" onClick={() => step(-1)}>
            <svg viewBox="0 0 64 64" aria-hidden="true" style={{ transform: "scaleX(-1)" }}>
              <path d="M10 32h40" />
              <path d="M36 16l16 16-16 16" />
            </svg>
          </button>
          <button type="button" className="stepper__btn" aria-label="Next photo" onClick={() => step(1)}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="M10 32h40" />
              <path d="M36 16l16 16-16 16" />
            </svg>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
