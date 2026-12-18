import { useCallback, useEffect, useRef } from "react";
import { places } from "../data/work.js";
import { RiseText } from "../components/Rise.jsx";

/*
  Full portfolio: one row per place, portrait and landscape shots scattered at
  different heights.
  - Scrolling slides the rows sideways in alternating directions (row 1 left, row 2 right...)
  - Rows can also be dragged (or swiped) to reach any photo
  - Hovering a photo grows the whole photo (box and all) and pushes its neighbours apart
  - Arriving on the page, the photos fly in from every side like puzzle pieces filling in
*/

// Per-photo height as a fraction of the row height. All photos share one straight top
// edge; only the bottoms vary. Patterns of different lengths keep it from repeating.
const TALL = [0.92, 0.8, 1, 0.86];
const WIDE = [0.6, 0.7, 0.54, 0.66, 0.58];

const HOVER_GROW = 0.18; // a hovered photo grows 18% (width and height)
const TRAVEL = 0.3; // how far scrolling slides a row: 30% of the screen width, gently
const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function shapeFor(photo, i) {
  const f = photo.ratio < 1 ? TALL[i % TALL.length] : WIDE[i % WIDE.length];
  return { "--f": f, "--ar": photo.ratio };
}

/*
  3D fly-in, like planes passing you: each photo starts right beside you, close to
  the camera (huge, out towards the edge of the screen, banked a little), then flies
  away into the distance, shrinking as it locks into its slot in the row.
*/
const PERSPECTIVE = 1000; // px: distance from the eye to the page
const DIRECTIONS = [
  [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0],
];
function flyIn(el, delay, seed) {
  const r = el.getBoundingClientRect();
  // which way the slot is from the middle of the screen (-1..1); it starts further out that way
  const vx = clamp((r.left + r.width / 2 - innerWidth / 2) / (innerWidth / 2), -1.5, 1.5);
  const vy = clamp((r.top + r.height / 2 - innerHeight / 2) / (innerHeight / 2), -1.5, 1.5);
  // plus a scrambled side, so neighbours don't all arrive from the same spot
  const [sx, sy] = DIRECTIONS[(seed * 5 + 3) % DIRECTIONS.length];
  const x = (vx + sx) * 0.5 * innerWidth * 0.3;
  const y = (vy + sy) * 0.5 * innerHeight * 0.3;
  const z = 600 + ((seed * 37) % 5) * 45; // towards you: starts 2.5x to 5x its size
  const bankY = -(sx || 1) * (10 + (seed % 3) * 5);
  const bankX = sy * 8;
  el.classList.remove("is-waiting");
  el.style.zIndex = 5;
  const anim = el.animate(
    [
      {
        transform: `perspective(${PERSPECTIVE}px) translate3d(${x}px, ${y}px, ${z}px) rotateX(${bankX}deg) rotateY(${bankY}deg)`,
        opacity: 0,
      },
      { opacity: 1, offset: 0.12 },
      {
        transform: `perspective(${PERSPECTIVE}px) translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg)`,
        opacity: 1,
      },
    ],
    { duration: 2000, delay, easing: "cubic-bezier(0.12, 0.7, 0.2, 1)", fill: "backwards" }
  );
  anim.onfinish = () => {
    el.style.zIndex = "";
    anim.cancel(); // drop the leftover perspective so hover and dragging stay flat and crisp
  };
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
        // width of one full set of photos: the row is two identical sets back to back,
        // so wrapping by this amount is seamless (measured only while nothing is hovered)
        if (!r.hover && !r.hovered) r.loop = r.track.children[r.count].offsetLeft - r.track.children[0].offsetLeft;
        // 0 when the row first comes into view (or at the top of the page), 1 as it leaves
        const top = rect.top + scrollY;
        const start = Math.max(0, top - vh);
        const end = top + rect.height;
        const p = reduced ? 0 : clamp((scrollY - start) / (end - start), 0, 1);
        // Scrolling only nudges the rows (row 1 left, row 2 right...); dragging goes anywhere.
        // The rows loop, so there is no end in either direction.
        const travel = innerWidth * TRAVEL;
        const base = (i % 2 === 0 ? -p : p) * travel;
        const target = base + r.drag + r.hover;
        if (!r.ready) {
          r.x = target;
          r.ready = true;
        }
        r.x += (target - r.x) * (r.dragging ? 0.4 : reduced ? 1 : 0.07);
        if (Math.abs(target - r.x) < 0.05) r.x = target;
        const shown = r.loop > 0 ? (((r.x % r.loop) - r.loop) % r.loop) : r.x; // always within (-loop, 0]
        r.track.style.transform = `translate3d(${shown.toFixed(2)}px, 0, 0)`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rowsRef]);
}

/*
  Arrival: every photo on the page (all rows) flies in together, each trailing a moment
  behind the one before, like a swarm of puzzle pieces landing. It starts once the photos
  have downloaded (or after 2.5s at most; any stragglers fly in the moment they arrive).
*/
const TRAIL_MS = 22; // gap between one piece and the next
const MAX_WAIT_MS = 2500;

function useArrival() {
  useEffect(() => {
    const figures = [...document.querySelectorAll(".row__item")];
    const ready = (img) => (img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => {}));
    const loads = figures.map((fig) => ready(fig.querySelector("img")));
    let cancelled = false;
    const launch = () => {
      if (cancelled) return;
      cancelled = true;
      figures.forEach((fig, k) => {
        const go = () => (reducedMotion() ? fig.classList.remove("is-waiting") : flyIn(fig, Number(fig.dataset.trail) * TRAIL_MS, Number(fig.dataset.trail)));
        const img = fig.querySelector("img");
        if (img.complete && img.naturalWidth) go();
        else loads[k].then(() => (reducedMotion() ? go() : flyIn(fig, 0, Number(fig.dataset.trail))));
      });
    };
    Promise.all(loads).then(launch);
    const timer = setTimeout(launch, MAX_WAIT_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);
}

function Row({ place, index, register }) {
  const box = useRef(null);
  const track = useRef(null);
  const state = useRef(null);

  useEffect(() => {
    const r = { box: box.current, track: track.current, x: 0, drag: 0, hover: 0, loop: 0, count: place.photos.length };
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

    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("dragstart", noDrag);
      register(index, null);
    };
  }, [index, register, place.photos.length]);

  // Hover: the photo widens; shifting the row by half the growth pushes both neighbours out
  const enter = (e) => {
    const r = state.current;
    if (e.pointerType !== "mouse" || !r || r.dragging) return;
    r.hover = -(e.currentTarget.offsetWidth * HOVER_GROW) / 2;
    r.hovered = true;
  };
  const leave = () => {
    const r = state.current;
    if (!r) return;
    r.hover = 0;
    clearTimeout(r.settle);
    r.settle = setTimeout(() => (r.hovered = false), 800); // let the shrink finish before re-measuring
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
          {[0, 1].map((copy) =>
            place.photos.map((p, i) => (
              <figure
                key={`${p.id}-${copy}`}
                className="row__item is-waiting"
                style={shapeFor(p, i)}
                data-photo={p.id}
                data-trail={index * place.photos.length + i}
                aria-hidden={copy === 1 || undefined}
                onPointerEnter={enter}
                onPointerLeave={leave}
              >
                <img
                  src={p.thumb}
                  alt={copy === 0 ? `${place.name}, photo ${i + 1}` : ""}
                  loading="eager"
                  decoding="async"
                  draggable="false"
                />
              </figure>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

export default function Work() {
  const rows = useRef([]);
  useRowMotion(rows);
  useArrival();

  const register = useCallback((i, r) => {
    rows.current[i] = r;
  }, []);


  return (
    <main id="top" className="work-page">
      <div className="places-list">
        {places.map((place, i) => (
          <Row key={place.slug} place={place} index={i} register={register} />
        ))}
      </div>

    </main>
  );
}
