import { useCallback, useEffect, useRef, useState } from "react";
import { places } from "../data/work.js";
import { Dim, SectionHead } from "../components/Bits.jsx";
import { RiseText } from "../components/Rise.jsx";
import Viewer from "../components/Viewer.jsx";

/*
  Full portfolio: one row per place, portrait and landscape shots scattered at
  different heights.
  - Scrolling slides the rows sideways in alternating directions (row 1 left, row 2 right...)
  - Rows can also be dragged (or swiped) to reach any photo
  - Hovering a photo widens it and eases its neighbours apart
  - Arriving on the page, the photos fly in from in front of you to their places
  - Clicking a photo zooms the camera into it (see Viewer.jsx)
*/

// Per-photo size (fraction of the row height) and drop from the row's top edge.
// Cycling patterns of different lengths keep the scatter from looking repetitive.
const TALL = [0.92, 0.8, 1, 0.86];
const WIDE = [0.6, 0.7, 0.54, 0.66, 0.58];
const DROP = [0, 0.1, 0.04, 0.16, 0.02, 0.12, 0.07];

const HOVER_GROW = 0.14; // a hovered photo gets 14% wider
const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function shapeFor(photo, i) {
  const f = photo.ratio < 1 ? TALL[i % TALL.length] : WIDE[i % WIDE.length];
  return { "--f": f, "--m": DROP[i % DROP.length], "--ar": photo.ratio };
}

/* Fly in from "the camera": start big and pushed out from the centre of the screen */
function flyIn(el, delay) {
  const r = el.getBoundingClientRect();
  const dx = (r.left + r.width / 2 - innerWidth / 2) * 0.9;
  const dy = (r.top + r.height / 2 - innerHeight / 2) * 0.9 + innerHeight * 0.08;
  el.classList.remove("is-waiting");
  el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(2.6)`, opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 1600, delay, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" }
  );
}

/* Drives every row: scroll position -> sideways offset, plus drag, plus hover spacing */
function useRowMotion(rowsRef) {
  useEffect(() => {
    const reduced = reducedMotion();
    let frame;
    const tick = () => {
      const vh = innerHeight;
      rowsRef.current.forEach((r, i) => {
        if (!r) return;
        const rect = r.box.getBoundingClientRect();
        if (rect.bottom < -vh * 0.5 || rect.top > vh * 1.5) return; // far off screen
        r.max = Math.max(0, r.track.scrollWidth - r.box.clientWidth);
        // 0 when the row first comes into view (or at the top of the page), 1 as it leaves
        const top = rect.top + scrollY;
        const start = Math.max(0, top - vh);
        const end = top + rect.height;
        const p = reduced ? 0 : clamp((scrollY - start) / (end - start), 0, 1);
        const base = i % 2 === 0 ? -p * r.max : -(1 - p) * r.max;
        r.drag = clamp(r.drag, -r.max - base, -base); // never drag past either end
        const target = base + r.drag + r.hover;
        if (!r.ready) {
          r.x = target;
          r.ready = true;
        }
        r.x += (target - r.x) * (r.dragging ? 0.4 : reduced ? 1 : 0.11);
        if (Math.abs(target - r.x) < 0.05) r.x = target;
        r.track.style.transform = `translate3d(${r.x.toFixed(2)}px, 0, 0)`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rowsRef]);
}

function Row({ place, index, register, onOpen }) {
  const box = useRef(null);
  const track = useRef(null);
  const state = useRef(null);

  useEffect(() => {
    const r = { box: box.current, track: track.current, x: 0, drag: 0, hover: 0, max: 0 };
    state.current = r;
    register(index, r);

    // Drag (mouse or touch). Pointer capture only starts once it is clearly a drag,
    // so a plain click still reaches the photo.
    let startX = 0;
    let startDrag = 0;
    let lastX = 0;
    let velocity = 0;
    let down = false;
    const el = box.current;
    const onDown = (e) => {
      if (e.button !== 0) return;
      down = true;
      r.moved = false;
      startX = lastX = e.clientX;
      startDrag = r.drag;
      velocity = 0;
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!r.dragging && Math.abs(dx) > 5) {
        r.dragging = r.moved = true;
        r.hover = 0;
        el.classList.add("is-dragging");
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* pointer gone */
        }
      }
      if (!r.dragging) return;
      velocity = e.clientX - lastX;
      lastX = e.clientX;
      r.drag = startDrag + dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (r.dragging) r.drag += velocity * 12; // a little momentum on release
      r.dragging = false;
      el.classList.remove("is-dragging");
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    // stop the browser's own image dragging
    const noDrag = (e) => e.preventDefault();
    el.addEventListener("dragstart", noDrag);

    // Fly the photos in the first time this row comes on screen, each once it has loaded
    const figures = [...track.current.children];
    let started = false;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || started) return;
      started = true;
      io.disconnect();
      const onScreen = entry.boundingClientRect.top < innerHeight;
      figures.forEach((fig, i) => {
        const img = fig.querySelector("img");
        const go = () => (reducedMotion() ? fig.classList.remove("is-waiting") : flyIn(fig, (onScreen ? index * 140 : 0) + i * 55));
        if (img.complete && img.naturalWidth) go();
        else img.decode().then(go, go);
      });
    });
    io.observe(el);

    return () => {
      io.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("dragstart", noDrag);
      register(index, null);
    };
  }, [index, register]);

  // Hover: the photo widens; shifting the row by half the growth pushes both neighbours out
  const enter = (e) => {
    const r = state.current;
    if (e.pointerType !== "mouse" || !r || r.dragging) return;
    r.hover = -(e.currentTarget.offsetWidth * HOVER_GROW) / 2;
  };
  const leave = () => {
    if (state.current) state.current.hover = 0;
  };
  const click = (i) => (e) => {
    if (state.current?.moved) {
      state.current.moved = false;
      return; // that was a drag, not a click
    }
    onOpen(index, i, e.currentTarget);
  };

  return (
    <section className="place" aria-label={place.name}>
      <header className="place__head wrap">
        <span className="place__index">{pad(index + 1)}</span>
        <RiseText as="h2" className="place__name">{place.name}</RiseText>
        <span className="place__meta">
          {place.sub} <span>· {place.photos.length} photos</span>
        </span>
      </header>
      <div className="row" ref={box}>
        <div className="row__track" ref={track}>
          {place.photos.map((p, i) => (
            <button
              type="button"
              key={p.id}
              className="row__item is-waiting"
              style={shapeFor(p, i)}
              data-photo={p.id}
              aria-label={`Open ${place.name} photo ${i + 1} of ${place.photos.length}`}
              onPointerEnter={enter}
              onPointerLeave={leave}
              onClick={click(i)}
            >
              <img src={p.thumb} alt="" loading={index < 2 ? "eager" : "lazy"} decoding="async" draggable="false" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Work() {
  const rows = useRef([]);
  const [open, setOpen] = useState(null); // { place, photo }
  useRowMotion(rows);

  const register = useCallback((i, r) => {
    rows.current[i] = r;
  }, []);

  const onOpen = useCallback((place, photo) => setOpen({ place, photo }), []);
  const total = places.reduce((n, p) => n + p.photos.length, 0);

  return (
    <main id="top" className="work-page">
      <header className="work-page__head wrap">
        <SectionHead label="Full Portfolio">
          <Dim>Five</Dim> places, <Dim>{total}</Dim> frames
        </SectionHead>
        <RiseText className="work-page__hint" delay={0.27}>
          Scroll and the rows drift past. Drag any row to look closer, or click a photo to step inside it.
        </RiseText>
      </header>

      <div className="places-list">
        {places.map((place, i) => (
          <Row key={place.slug} place={place} index={i} register={register} onOpen={onOpen} />
        ))}
      </div>

      {open && (
        <Viewer
          place={places[open.place]}
          index={open.photo}
          onStep={(photo) => setOpen((o) => ({ ...o, photo }))}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}
