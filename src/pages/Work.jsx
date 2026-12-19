import { useCallback, useEffect, useRef, useState } from "react";
import { places } from "../data/work.js";
import { RiseText } from "../components/Rise.jsx";
import { ROW_SCALE, rowShift } from "../hooks/rowParallax.js";
import Focus from "../components/Focus.jsx";

/*
  Full portfolio: one row per place, portrait and landscape shots scattered at
  different heights.
  - Scrolling slides the rows sideways in alternating directions (row 1 left, row 2 right...)
  - Rows can also be dragged (or swiped) to reach any photo
  - Hovering a photo grows the whole photo (box and all) and pushes its neighbours apart.
    Hover is off while a row is being dragged or is still gliding, so the two never fight.
  - Arriving on the page, the photos you can see fly in through a tunnel
  - Clicking a photo zooms the camera into that row (see Focus.jsx)
*/

// Per-photo height as a fraction of the row height. All photos share one straight top
// edge; only the bottoms vary. Patterns of different lengths keep it from repeating.
const TALL = [0.92, 0.8, 1, 0.86];
const WIDE = [0.6, 0.7, 0.54, 0.66, 0.58];

// a hovered photo grows 25% (styles.css); its layout width, ignoring the arrival transforms
const DRAG_GAIN = 1.3; // the row moves 1.3x as far as the hand: quicker through 15 photos, still in control
const widthOf = (fig) => parseFloat(getComputedStyle(fig).width);
const TRAVEL = 0.3; // how far scrolling slides a row: 30% of the screen width, gently
const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function shapeFor(photo, i) {
  const f = photo.ratio < 1 ? TALL[i % TALL.length] : WIDE[i % WIDE.length];
  return { "--f": f, "--ar": photo.ratio };
}

/*
  Tunnel entrance. One vanishing point in the middle of the screen. Every photo starts
  close to the camera on the straight line from that point through its own slot, so a
  photo on the left comes from your left, one at the top from above: always consistent.
  It then flies away from you along that line and shrinks into its place. The middle
  lands first and the edges trail behind, like flying forward with the walls rushing past.
*/
const PERSPECTIVE = 1000; // px: distance from your eye to the page
const DEPTH = 650; // px towards you where each photo starts (about 3x its size)
const SPREAD_MS = 650; // delay between the centre photo and the outermost ones

function flyIn(el, delay) {
  const r = el.getBoundingClientRect();
  const vx = r.left + r.width / 2 - innerWidth / 2;
  const vy = r.top + r.height / 2 - innerHeight / 2;
  // With the perspective centred on the photo itself, this offset puts it exactly on the
  // ray from the screen's centre, as if the whole page shared one camera.
  const k = DEPTH / PERSPECTIVE;
  el.classList.remove("is-waiting");
  el.style.zIndex = 5;
  const anim = el.animate(
    [
      { transform: `perspective(${PERSPECTIVE}px) translate3d(${vx * k}px, ${vy * k}px, ${DEPTH}px)`, opacity: 0 },
      { opacity: 1, offset: 0.18 },
      { transform: `perspective(${PERSPECTIVE}px) translate3d(0px, 0px, 0px)`, opacity: 1 },
    ],
    { duration: 1700, delay, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" }
  );
  anim.onfinish = () => {
    el.style.zIndex = "";
    anim.cancel(); // back to completely flat, so hover and dragging stay crisp
  };
}

/* Drives every row: scroll position -> sideways offset, plus drag, plus hover spacing */
function useRowMotion(rowsRef) {
  useEffect(() => {
    const reduced = reducedMotion();
    let frame;
    // Hover is live, like :hover: scrolling slides the rows under a cursor that may be
    // standing still, so the last cursor position is kept and checked every frame the
    // row or the page moves. It pauses only while dragging, during the short coast after
    // a drag, while zoomed into a photo, and while the page scrolls fast.
    const pointer = { x: 0, y: 0, on: false };
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    let lastY = scrollY;
    const onPointer = (e) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.on = true;
    };
    const onOut = (e) => {
      if (!e.relatedTarget) pointer.on = false; // left the window
    };
    addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerout", onOut);
    const underCursor = (r) => {
      const el = document.elementFromPoint(pointer.x, pointer.y);
      return el && r.box.contains(el) ? el.closest(".row__item") : null;
    };
    const tick = () => {
      const vh = innerHeight;
      const scrollSpeed = Math.abs(scrollY - lastY); // px this frame
      lastY = scrollY;
      rowsRef.current.forEach((r, i) => {
        if (!r) return;
        const rect = r.box.getBoundingClientRect();
        if (rect.bottom < -vh * 0.5 || rect.top > vh * 1.5) return; // far off screen
        // width of one full set of photos: the row is two identical sets back to back,
        // so wrapping by this amount is seamless (measured only while nothing is grown)
        if (!r.growing.size) r.loop = r.track.children[r.count].offsetLeft - r.track.children[0].offsetLeft;
        // 0 when the row first comes into view (or at the top of the page), 1 as it leaves
        const top = rect.top + scrollY;
        const start = Math.max(0, top - vh);
        const end = top + rect.height;
        const p = reduced ? 0 : clamp((scrollY - start) / (end - start), 0, 1);
        // Scrolling only nudges the rows (row 1 left, row 2 right...); dragging goes anywhere.
        // The rows loop, so there is no end in either direction.
        const travel = innerWidth * TRAVEL;
        const base = (i % 2 === 0 ? -p : p) * travel;
        const target = base + r.drag;
        if (!r.ready) {
          r.x = target;
          r.ready = true;
        }
        const before = r.x;
        // a released drag coasts briefly and settles fast; scrolling glides more gently
        r.x += (target - r.x) * (r.dragging ? 0.4 : reduced ? 1 : r.coasting ? 0.2 : 0.07);
        if (Math.abs(target - r.x) < 0.05) r.x = target;
        if (r.coasting && Math.abs(target - r.x) < 8) r.coasting = false; // landing: hover may start

        // hover the photo under the cursor (no mouse movement needed)
        r.hoverOK = fine.matches && !r.dragging && !r.coasting && !r.focus && scrollSpeed < 4;
        if (r.wasFocus && !r.focus) r.recheck = true; // just came back from photo mode
        r.wasFocus = r.focus;
        if (pointer.on && !r.dragging && !r.focus && (scrollSpeed > 0 || r.x !== before || r.recheck)) {
          r.recheck = false;
          const under = underCursor(r);
          if (r.hoverOK) r.setHover(under);
          else if (under !== r.hoverEl) r.setHover(null); // moving too fast: only let go
        }

        // keep a growing photo centred: shift the row by half of what it has grown so far,
        // read from its real width, so the neighbours part exactly as fast as it grows
        let shift = 0;
        for (const [fig, w0] of r.growing) {
          const grown = widthOf(fig) - w0;
          if (fig !== r.hoverEl && grown < 0.25) r.growing.delete(fig);
          else shift -= grown / 2;
        }
        const x = r.x + shift;
        const shown = r.loop > 0 ? (((x % r.loop) - r.loop) % r.loop) : x; // always within (-loop, 0]
        r.track.style.transform = `translate3d(${shown.toFixed(2)}px, 0, 0)`;

        // parallax: each photo slides inside its frame as the frame crosses the screen
        if (!reduced) { // (kept up to date even while hidden behind photo mode, for its landing)
          const half = innerWidth / 2;
          const origin = rect.left + r.track.offsetLeft + shown;
          for (const fig of r.track.children) {
            const w = fig.offsetWidth;
            const left = origin + fig.offsetLeft;
            if (left > innerWidth + 50 || left + w < -50) continue; // off screen
            const t = rowShift(left + w / 2 - half, half, w);
            if (Math.abs((fig._px ?? 99) - t) < 0.05) continue;
            fig._px = t;
            fig.firstElementChild.style.transform = `translate3d(${t.toFixed(2)}px, 0, 0) scale(${ROW_SCALE})`;
          }
        }
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerout", onOut);
    };
  }, [rowsRef]);
}

/*
  Arrival, once per visit: the photos you can see fly in through the tunnel together
  (centre first, edges trailing). Everything else on the page is already in place, so
  scrolling never waits for anything.
  After a reload or Back, the browser puts you back where you were a moment after the
  page appears, so it waits for that first; otherwise it starts straight away.
*/
const MAX_WAIT_MS = 1500; // longest it waits for the visible photos to download
const RESTORE_WAIT_MS = 500; // longest it waits for the browser to restore the scroll

function enterVisible() {
  // each photo enters once, even if this runs twice (React dev mode re-runs effects)
  const figures = [...document.querySelectorAll(".row__item:not([data-entered])")];
  figures.forEach((f) => f.setAttribute("data-entered", ""));
  const inView = (fig) => {
    const r = fig.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  const visible = reducedMotion() ? [] : figures.filter(inView);
  figures.filter((f) => !visible.includes(f)).forEach((f) => f.classList.remove("is-waiting"));

  const maxDist = Math.hypot(innerWidth / 2, innerHeight / 2);
  const delayFor = (fig) => {
    const r = fig.getBoundingClientRect();
    const d = Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2);
    return Math.min(1, d / maxDist) * SPREAD_MS;
  };
  const ready = (img) => (img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => {}));
  let started = false;
  const fly = () => {
    if (started) return;
    started = true;
    visible.forEach((fig) => flyIn(fig, delayFor(fig)));
  };
  Promise.all(visible.map((f) => ready(f.querySelector("img")))).then(fly);
  setTimeout(fly, MAX_WAIT_MS);
}

function useArrival() {
  useEffect(() => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      removeEventListener("scroll", onScroll);
      clearTimeout(timer);
      requestAnimationFrame(() => requestAnimationFrame(enterVisible));
    };
    const onScroll = () => go(); // the browser restoring your place on the page
    const nav = performance.getEntriesByType("navigation")[0];
    const restoring = nav && (nav.type === "reload" || nav.type === "back_forward") && location.pathname.endsWith("/work");
    let timer;
    if (restoring && history.scrollRestoration !== "manual") {
      addEventListener("scroll", onScroll, { once: true });
      timer = setTimeout(go, RESTORE_WAIT_MS);
    } else {
      go();
    }
    return () => {
      done = true;
      removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, []);
}

function Row({ place, index, register, onOpen }) {
  const box = useRef(null);
  const track = useRef(null);
  const state = useRef(null);

  useEffect(() => {
    const r = { box: box.current, track: track.current, x: 0, drag: 0, loop: 0, count: place.photos.length, growing: new Map() };
    state.current = r;

    // Hover: the photo grows and the row shifts by half its growth (see the tick), so it
    // stays centred and pushes both neighbours out. Driven from here, not CSS :hover, so it
    // can be switched off while dragging. growing: each photo still bigger than normal,
    // with its normal width, until it has shrunk back.
    r.setHover = (fig) => {
      if (r.hoverEl === fig) return;
      if (r.hoverEl) r.hoverEl.classList.remove("is-hovered");
      r.hoverEl = fig;
      if (fig) {
        if (!r.growing.has(fig)) r.growing.set(fig, widthOf(fig)); // measured before it grows
        fig.classList.add("is-hovered");
      }
    };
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
      if (!down) {
        if (e.pointerType === "mouse" && r.hoverOK) r.setHover(e.target.closest(".row__item"));
        return;
      }
      const dx = e.clientX - startX;
      if (!r.dragging && Math.abs(dx) > 5) {
        r.dragging = r.moved = true; // no hover while dragging
        r.setHover(null);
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
      r.drag = startDrag + dx * DRAG_GAIN;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (r.dragging) {
        r.drag += velocity * DRAG_GAIN * 7; // a flick carries on a little...
        r.coasting = true; // ...spent quickly, then hover is back
      }
      r.dragging = false;
      el.classList.remove("is-dragging");
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    const onLeave = () => r.setHover(null);
    el.addEventListener("pointerleave", onLeave);
    // stop the browser's own image dragging
    const noDrag = (e) => e.preventDefault();
    el.addEventListener("dragstart", noDrag);

    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("dragstart", noDrag);
      register(index, null);
    };
  }, [index, register, place.photos.length]);

  // A click (not the end of a drag) opens the photo
  const open = (e, i) => {
    const r = state.current;
    if (!r || r.moved) return;
    onOpen(index, i, e.currentTarget);
  };
  const openByKey = (e, i) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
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
        <i className="row__probe" aria-hidden="true" />
        <div className="row__track" ref={track}>
          {[0, 1].map((copy) =>
            place.photos.map((p, i) => (
              <figure
                key={`${p.id}-${copy}`}
                className="row__item is-waiting"
                style={shapeFor(p, i)}
                data-photo={p.id}
                data-index={i}
                aria-hidden={copy === 1 || undefined}
                role={copy === 0 ? "button" : undefined}
                tabIndex={copy === 0 ? 0 : -1}
                onClick={(e) => open(e, i)}
                onKeyDown={(e) => openByKey(e, i)}
              >
                <img
                  src={p.thumb}
                  alt={copy === 0 ? `${place.name}, photo ${i + 1}` : ""}
                  loading={index < 2 ? "eager" : "lazy"} // the first two rows now, the rest as they come near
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
  const [focus, setFocus] = useState(null);
  useRowMotion(rows);
  useArrival();

  const register = useCallback((i, r) => {
    rows.current[i] = r;
  }, []);

  const openPhoto = useCallback((rowIndex, index, fig) => {
    const r = rows.current[rowIndex];
    if (!r || r.focus) return;
    r.focus = true; // the row holds still (no hover) while it is zoomed into
    setFocus({ rowIndex, index, fig, rect: fig.getBoundingClientRect() });
  }, []);
  const closePhoto = useCallback(() => setFocus(null), []);

  return (
    <main id="top" className="work-page">
      <div className="places-list">
        {places.map((place, i) => (
          <Row key={place.slug} place={place} index={i} register={register} onOpen={openPhoto} />
        ))}
      </div>
      {focus && (
        <Focus
          place={places[focus.rowIndex]}
          placeIndex={focus.rowIndex}
          sizes={places[focus.rowIndex].photos.map((p, i) => shapeFor(p, i)["--f"])}
          row={rows.current[focus.rowIndex]}
          start={focus}
          onClose={closePhoto}
        />
      )}
    </main>
  );
}
