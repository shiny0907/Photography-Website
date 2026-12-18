import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getLenis } from "../hooks/useSmoothScroll.js";

/*
  Photo mode for the Work page. Clicking a photo flies the camera into its row:
  the row is the same row (same sizes, same gaps, same order), just seen up close,
  so you still see a photo on the left and one on the right.
  - drag, scroll, or use the arrow keys to move through it (it loops, like the row)
  - the mini row at the bottom shows all the photos; the square marks the one you're on,
    and clicking any of them flies there (zooming out a little on long trips, like a map)
  - Close or Esc flies back out to the page
  How: the row is copied three times at a large size, and one transform on it is the
  camera (where it looks and how far it's zoomed in). During the dive in and out the
  page itself gets the same camera, so the two line up exactly.
*/

const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpZoom = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t)); // even-feeling zoom
const easeOut = (t) => 1 - Math.pow(1 - t, 4);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smoothstep = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

const AIR = 16; // px kept free between the photo you're on and the mini row
// ...and at most 60% of the width (78% on phones), so its neighbours still show
const fillW = () => (innerWidth < 700 ? 0.78 : 0.6);
const OPEN_MS = 1150;
const CLOSE_MS = 950;
const NEAR = 2; // full-size files load for the photo you're on and 2 either side

// The area photos sit in: tops flush just below the top bar, down to the mini row
function stage() {
  const top = clamp(innerHeight * 0.1, 64, 100);
  const bottom = clamp(innerHeight * 0.2, 120, 190);
  const h = innerHeight - top - bottom;
  return { top, bottom, h, cy: top + h / 2 };
}

export default function Focus({ place, placeIndex, sizes, row, start, onClose }) {
  const n = place.photos.length;
  const trackRef = useRef(null);
  const bgRef = useRef(null);
  const stageRef = useRef(null);
  const miniRef = useRef(null);
  const squareRef = useRef(null);
  const api = useRef(null);
  const closeRef = useRef(null);
  const [current, setCurrent] = useState(start.index);
  const [ui, setUi] = useState(false);
  const [loaded, setLoaded] = useState(() => new Set());

  useLayoutEffect(() => {
    const track = trackRef.current;
    const bg = bgRef.current;
    const stageEl = stageRef.current;
    const items = [...track.children];
    const main = document.querySelector(".work-page");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = getLenis();
    lenis?.stop();
    document.documentElement.classList.add("focus-open");

    // Sizes of the row on the page (unhovered), in page pixels
    const rowH = row.box.querySelector(".row__probe").offsetHeight;
    const gapPage = parseFloat(getComputedStyle(row.track).columnGap) || 16;
    const pw = place.photos.map((p, k) => rowH * sizes[k] * p.ratio);
    const ph = sizes.map((f) => rowH * f);

    // How much photo k is magnified when you're on it (page px -> screen px)
    const zoomFor = (k) => Math.min((stage().h - AIR) / ph[k], (fillW() * innerWidth) / pw[k]);
    // The copy is built at the largest magnification, so the camera only ever scales it
    // down: every photo stays crisp
    const K = Math.max(...place.photos.map((_, k) => zoomFor(k)));
    const gap = gapPage * K;
    const loopW = pw.reduce((sum, w) => sum + w * K + gap, 0);

    // The clicked photo may be mid-hover (bigger); its copy starts the same size, then settles
    const rect = start.rect;
    const gi = n + start.index; // the clicked photo, in the middle copy
    const grown = clamp(rect.height / ph[start.index], 1, 1.6);
    let grow = grown;
    // 0 = full screen, 1 = taller neighbours pass behind the mini row's strip
    let frame = 0;

    const left = new Array(3 * n);
    const width = new Array(3 * n);
    const height = new Array(3 * n);
    const layout = () => {
      let x = 0;
      for (let j = 0; j < 3 * n; j++) {
        const k = j % n;
        const g = j === gi ? grow : 1;
        left[j] = x;
        width[j] = pw[k] * K * g;
        height[j] = ph[k] * K * g;
        const s = items[j].style;
        s.transform = `translate3d(${x}px, 0, 0)`;
        s.width = `${width[j]}px`;
        s.height = `${height[j]}px`;
        x += width[j] + gap;
      }
    };
    layout();
    const copyStart = left[n] - gap / 2; // where the middle copy begins

    const fit = (j) => zoomFor(j % n) / K;
    const cx = (j) => left[j] + width[j] / 2;
    const cy = (j) => height[j] / 2;
    const nearest = (x) => {
      let best = 0;
      let bd = Infinity;
      for (let j = 0; j < 3 * n; j++) {
        const d = Math.abs(cx(j) - x);
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      return best;
    };

    // The camera: the point of the copy at the centre of the stage, and the zoom
    const cam = { x: 0, y: 0, s: 1 / K };
    let tween = null;
    let phase = "opening";
    let drag = null;
    let wheel = null;
    let wheelTimer;

    // While diving in and out the page wears the same camera. pageAt = where, on the
    // untransformed page, the copy's origin sits.
    let pageAt = null;
    main.style.transformOrigin = "0 0";
    const mainBox = main.getBoundingClientRect();

    const apply = () => {
      const { cy: stageY, top, bottom } = stage();
      stageEl.style.clipPath = frame ? `inset(0 0 ${bottom * frame}px 0)` : "";
      // in photo mode every top edge sits on one line under the top bar, like the page row
      if (phase === "open") cam.y = (stageY - top) / cam.s;
      const tx = innerWidth / 2 - cam.s * cam.x;
      const ty = stageY - cam.s * cam.y;
      track.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${cam.s})`;
      if (pageAt) {
        const m = cam.s * K;
        const px = tx - m * pageAt.x + (m - 1) * mainBox.left;
        const py = ty - m * pageAt.y + (m - 1) * mainBox.top;
        main.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${m})`;
      }
    };

    // Fly to photo j (an index into the three copies)
    const goTo = (j, quick) => {
      if (phase !== "open") return;
      j = clamp(j, 0, 3 * n - 1);
      const from = { x: cam.x, y: cam.y, s: cam.s };
      const steps = Math.abs(j - nearest(cam.x));
      const dip = steps > 1 ? Math.min(0.35, steps * 0.045) : 0; // zoom out a bit on long trips
      const ease = quick || steps <= 1 ? easeOut : easeInOut;
      tween = {
        t0: performance.now(),
        dur: reduced ? 0 : quick ? 560 : clamp(450 + steps * 70, 450, 1050),
        flat: j,
        fromX: from.x,
        update(t) {
          const e = ease(t);
          cam.x = lerp(this.fromX, cx(this.flat), e);
          cam.s = lerpZoom(from.s, fit(this.flat), e) * (1 - dip * Math.sin(Math.PI * e));
        },
      };
    };
    const aim = () => (tween && tween.flat != null ? tween.flat : nearest(cam.x));

    // The copies are identical, so whenever the camera drifts out of the middle one it
    // can jump back by a whole copy without anything visibly changing: endless loop
    const rebase = () => {
      if (phase !== "open") return;
      let dx = 0;
      if (cam.x < copyStart) dx = loopW;
      else if (cam.x >= copyStart + loopW) dx = -loopW;
      if (!dx) return;
      const dn = dx > 0 ? n : -n;
      cam.x += dx;
      if (tween && tween.flat != null) {
        tween.fromX += dx;
        tween.flat = clamp(tween.flat + dn, 0, 3 * n - 1);
      }
      if (drag) drag.cam0 += dx;
      if (wheel) wheel.start += dn;
    };

    // Dive in: the clicked photo moves from its spot on the page to the middle while the
    // camera zooms in; the page zooms with it and fades away behind
    pageAt = { x: rect.left - left[gi] / K, y: rect.top };
    // The copy now stands exactly where the row was; hide the real row so it can never
    // show through behind it (if it was still sliding or easing back from a hover)
    row.box.style.visibility = "hidden";
    {
      const s0 = 1 / K;
      const s1 = fit(gi);
      const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      let uiShown = false;
      tween = {
        t0: performance.now(),
        dur: reduced ? 0 : OPEN_MS,
        update(t) {
          const e = easeInOut(t);
          // the page fades out first; only then does the copy change shape, so the two
          // never show different layouts at the same time
          bg.style.opacity = smoothstep(0.04, 0.5, t);
          grow = lerp(grown, 1, smoothstep(0.5, 0.95, t));
          frame = smoothstep(0.55, 1, t);
          layout();
          const { cy: stageY, top } = stage();
          cam.s = lerpZoom(s0, s1, e);
          const sx = lerp(from.x, innerWidth / 2, e);
          const sy = lerp(from.y, top + (cam.s * height[gi]) / 2, e); // ends flush with the top line
          cam.x = cx(gi) - (sx - innerWidth / 2) / cam.s;
          cam.y = cy(gi) - (sy - stageY) / cam.s;
          if (!uiShown && t > 0.55) {
            uiShown = true;
            setUi(true);
          }
        },
        done() {
          phase = "open";
          pageAt = null;
          main.style.transform = "";
          main.style.visibility = "hidden"; // fully covered now; no need to draw it
          row.setHover?.(null); // the page row settles back behind the scenes, hidden
        },
      };
      tween.update(0);
      apply();
    }

    // Fly back out to the page, landing on whichever photo you're on
    const close = () => {
      if (phase !== "open") return;
      phase = "closing";
      setUi(false);
      clearTimeout(wheelTimer);
      tween = drag = wheel = null;
      const j = nearest(cam.x);
      const k = j % n;

      // Slide the page row so that photo sits where you clicked, then measure it there
      main.style.transform = "";
      main.style.visibility = "";
      const clickX = rect.left + rect.width / 2;
      let spot = null;
      let bd = Infinity;
      row.track.querySelectorAll(`[data-index="${k}"]`).forEach((fig) => {
        const r = fig.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - clickX);
        if (d < bd) {
          bd = d;
          spot = r;
        }
      });
      const shift = clickX - (spot.left + spot.width / 2);
      row.drag += shift;
      row.x += shift;
      const target = { left: spot.left + shift, top: spot.top, width: spot.width, height: spot.height };
      pageAt = { x: target.left - left[j] / K, y: target.top };

      const from = { s: cam.s };
      const { cy: stageY0 } = stage();
      const sFrom = { x: innerWidth / 2 + cam.s * (cx(j) - cam.x), y: stageY0 + cam.s * (cy(j) - cam.y) };
      const sTo = { x: target.left + target.width / 2, y: target.top + target.height / 2 };
      tween = {
        t0: performance.now(),
        dur: reduced ? 0 : CLOSE_MS,
        update(t) {
          const e = easeInOut(t);
          frame = 1 - smoothstep(0, 0.35, t);
          layout();
          const { cy: stageY } = stage();
          cam.s = lerpZoom(from.s, 1 / K, e);
          const sx = lerp(sFrom.x, sTo.x, e);
          const sy = lerp(sFrom.y, sTo.y, e);
          cam.x = cx(j) - (sx - innerWidth / 2) / cam.s;
          cam.y = cy(j) - (sy - stageY) / cam.s;
          bg.style.opacity = 1 - smoothstep(0.42, 0.92, t);
        },
        done() {
          phase = "closed";
          row.box.style.visibility = ""; // the real row takes over, in exactly the same spot
          onClose();
        },
      };
      apply();
    };

    api.current = {
      close,
      step: (d) => goTo(aim() + d),
      goToPhoto: (k) => {
        const base = aim() - (aim() % n); // stay in the same copy, so it travels across
        goTo(base + k);
      },
    };

    // Drag (mouse or touch). A press that doesn't move is a click: it flies to that photo.
    const onDown = (e) => {
      if (phase !== "open" || e.button !== 0) return;
      tween = null;
      drag = { x0: e.clientX, cam0: cam.x, startFlat: nearest(cam.x), moved: false, trail: [] };
      try {
        stageEl.setPointerCapture(e.pointerId);
      } catch {
        /* pointer gone */
      }
    };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x0;
      if (!drag.moved && Math.abs(dx) > 4) {
        drag.moved = true;
        stageEl.classList.add("is-dragging");
      }
      if (!drag.moved) return;
      cam.x = drag.cam0 - dx / cam.s;
      const now = performance.now();
      drag.trail.push({ x: e.clientX, t: now });
      while (drag.trail.length > 2 && now - drag.trail[0].t > 100) drag.trail.shift();
    };
    const onUp = (e) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      stageEl.classList.remove("is-dragging");
      if (!d.moved) {
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-flat]");
        goTo(hit ? +hit.dataset.flat : nearest(cam.x));
        return;
      }
      const a = d.trail[0];
      const b = d.trail[d.trail.length - 1];
      const v = a && b && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0; // px per ms
      let j = nearest(cam.x - (v * 240) / cam.s); // carry on a little with the flick
      const moved = e.clientX - d.x0;
      if (j === d.startFlat && Math.abs(moved) > 40) j += moved < 0 ? 1 : -1; // a short drag still turns the page
      goTo(j, true);
    };

    // Wheel / trackpad: glides along, then settles on a photo once you stop
    const onWheel = (e) => {
      e.preventDefault();
      if (phase !== "open") return;
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const delta = raw * (e.deltaMode === 1 ? 40 : 1);
      if (!wheel) wheel = { start: aim(), total: 0 };
      tween = null;
      wheel.total += delta;
      cam.x += delta / cam.s;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        if (!wheel) return;
        let j = nearest(cam.x);
        if (j === wheel.start && Math.abs(wheel.total) > 30) j += Math.sign(wheel.total);
        wheel = null;
        goTo(j, true);
      }, 130);
    };

    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") api.current.step(1);
      else if (e.key === "ArrowLeft") api.current.step(-1);
      else if (![" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) return;
      e.preventDefault(); // the page underneath stays put
    };

    // On resize, just re-frame the photo you're on
    const onResize = () => {
      if (phase !== "open") return;
      const j = aim();
      tween = null;
      cam.x = cx(j);
      cam.s = fit(j);
    };

    stageEl.addEventListener("pointerdown", onDown);
    stageEl.addEventListener("pointermove", onMove);
    stageEl.addEventListener("pointerup", onUp);
    stageEl.addEventListener("pointercancel", onUp);
    const overlay = stageEl.parentElement;
    overlay.addEventListener("wheel", onWheel, { passive: false });
    overlay.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
    addEventListener("keydown", onKey);
    addEventListener("resize", onResize);

    let shown = -1;
    let raf;
    const tick = (now) => {
      if (tween) {
        const t = tween.dur ? clamp((now - tween.t0) / tween.dur, 0, 1) : 1;
        tween.update(t);
        if (t >= 1) {
          const done = tween.done;
          tween = null;
          done?.();
        }
      }
      rebase();
      if (phase !== "closed") apply();
      const j = nearest(cam.x);
      if (j !== shown) {
        shown = j;
        setCurrent(j % n);
        setLoaded((prev) => {
          let next = prev;
          for (let d = -NEAR; d <= NEAR; d++) {
            const f = j + d;
            if (f >= 0 && f < 3 * n && !next.has(f)) {
              if (next === prev) next = new Set(prev);
              next.add(f);
            }
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wheelTimer);
      stageEl.removeEventListener("pointerdown", onDown);
      stageEl.removeEventListener("pointermove", onMove);
      stageEl.removeEventListener("pointerup", onUp);
      stageEl.removeEventListener("pointercancel", onUp);
      overlay.removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      removeEventListener("resize", onResize);
      main.style.transform = "";
      main.style.transformOrigin = "";
      main.style.visibility = "";
      row.box.style.visibility = "";
      document.documentElement.classList.remove("focus-open");
      row.focus = false; // the row's hover comes back once it is at rest
      lenis?.start();
    };
    // set up once per opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The square in the mini row glides to the photo you're on
  useLayoutEffect(() => {
    const thumb = miniRef.current?.children[current];
    const sq = squareRef.current;
    if (!thumb || !sq) return;
    sq.style.transform = `translate(${thumb.offsetLeft - 4}px, ${thumb.offsetTop - 4}px)`;
    sq.style.width = `${thumb.offsetWidth + 8}px`;
    sq.style.height = `${thumb.offsetHeight + 8}px`;
  }, [current]);

  // Move keyboard focus into the dialog once it is open, and back to the photo afterwards
  useEffect(() => {
    if (ui) closeRef.current?.focus({ preventScroll: true });
  }, [ui]);
  useEffect(() => {
    const back = start.fig;
    return () => back?.focus?.({ preventScroll: true });
  }, [start.fig]);

  const flats = Array.from({ length: 3 * n }, (_, j) => j);

  return createPortal(
    <div
      className={`focus${ui ? " has-ui" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${place.name}, photo ${current + 1} of ${n}`}
      data-lenis-prevent
    >
      <div className="focus__bg" ref={bgRef} />
      <div className="focus__stage" ref={stageRef}>
        <div className="focus__track" ref={trackRef}>
          {flats.map((j) => {
            const p = place.photos[j % n];
            const main = j >= n && j < 2 * n;
            return (
              <figure key={j} className="focus__item" data-flat={j} aria-hidden={!main || undefined}>
                <img src={p.thumb} alt={main ? `${place.name}, photo ${(j % n) + 1}` : ""} draggable="false" />
                {loaded.has(j) && (
                  <img
                    className="focus__full"
                    src={p.full}
                    alt=""
                    draggable="false"
                    onLoad={(e) => e.currentTarget.classList.add("is-loaded")}
                  />
                )}
              </figure>
            );
          })}
        </div>
      </div>

      <div className="focus__top focus__ui">
        <span className="focus__place">
          <span className="focus__index">{pad(placeIndex + 1)}</span> {place.name}
        </span>
        <button type="button" className="focus__close" onClick={() => api.current?.close()} ref={closeRef}>
          Close
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M8 8 L32 32 M32 8 L8 32" />
          </svg>
        </button>
      </div>

      <div className="focus__bottom focus__ui">
        <div className="focus__mini" ref={miniRef}>
          {place.photos.map((p, k) => (
            <button
              key={p.id}
              type="button"
              className="focus__thumb"
              style={{ "--f": sizes[k], "--ar": p.ratio }}
              aria-label={`Photo ${k + 1}`}
              aria-current={k === current || undefined}
              onClick={() => api.current?.goToPhoto(k)}
            >
              <img src={p.thumb} alt="" draggable="false" />
            </button>
          ))}
          <span className="focus__square" ref={squareRef} aria-hidden="true" />
        </div>
        <span className="focus__count">
          {pad(current + 1)} <span>/ {pad(n)}</span>
        </span>
      </div>
    </div>,
    document.body
  );
}
