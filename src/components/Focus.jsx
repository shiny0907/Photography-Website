import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getLenis } from "../hooks/useSmoothScroll.js";
import { ROW_SCALE, rowShift } from "../hooks/rowParallax.js";

/*
  Photo mode for the Work page. Clicking a photo flies the camera into its row:
  the row is the same row (same sizes, same gaps, same order), just seen up close,
  so you still see a photo on the left and one on the right.
  - drag, scroll, or use the arrow keys to move through it (it loops, like the row).
    The camera rides a spring: whatever you do only changes where it is heading, and it
    glides there, so moving never stops and restarts.
  - Calm to move through: in photo mode every photo is the same height at one fixed zoom,
    so moving is a plain sideways slide. Nothing grows, shrinks or bobs while you travel.
  - The photo in the middle is at full strength; the others are faded back, and their
    pictures drift a little inside their frames as they pass (depth). The middle one is
    always shown whole, uncropped.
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
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smoothstep = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

const AIR = 16; // px kept free between the photo you're on and the mini row
// The widest photo takes at most 60% of the width (88% on phones, 78% on upright tablets),
// so neighbours still show
const fillW = () => (innerWidth < 700 ? 0.88 : innerHeight > innerWidth ? 0.78 : 0.6);
const FADE = 0.6; // neighbours fade to 40%
const DRIFT = 0.07; // ...and their pictures are 7% larger inside the frame, drifting as they pass
const OPEN_MS = 1150;
const CLOSE_MS = 950;
const NEAR = 2; // full-size files load for the photo you're on and 2 either side
const MAX_WAIT_MS = 250; // longest the dive waits for its photos to be ready to paint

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
    const ph = sizes.map((f) => rowH * f);
    const ratio = place.photos.map((p) => p.ratio);

    // Photo mode: every photo the same height, as tall as fits (unless the widest photo
    // would then be too wide)
    const maxRatio = Math.max(...ratio);
    const evenH = () => Math.min(stage().h - AIR, (fillW() * innerWidth) / maxRatio);
    // The line every photo top sits on: just under the top bar, or lower when the photos
    // are held back by the width (tall phone and tablet screens), so they sit centred.
    const lineTop = () => {
      const { top, h } = stage();
      return top + Math.max(0, (h - AIR - evenH()) / 2);
    };
    // The copy is built at photo-mode size, so photos are crisp there (camera zoom 1).
    // The page row is the same copy seen from further away: zoom 1/K.
    const K = evenH() / rowH;
    const focusZoom = () => evenH() / (rowH * K); // 1, unless the window was resized
    const gapPageK = gapPage * K;
    const gapFocus = clamp(innerWidth * 0.025, 16, 44);

    // The clicked photo may be mid-hover (bigger); its copy starts the same size, then settles
    const rect = start.rect;
    const gi = n + start.index; // the clicked photo, in the middle copy
    const grown = clamp(rect.height / ph[start.index], 1, 1.6);
    let grow = grown;
    // 0 = full screen, 1 = taller neighbours pass behind the mini row's strip
    let frame = 0;
    // 0 = shaped like the page row, 1 = photo mode (even heights, faded neighbours, drift)
    let even = 0;

    const left = new Array(3 * n);
    const width = new Array(3 * n);
    const height = new Array(3 * n);
    let copyStart = 0; // where the middle copy begins
    let loopW = 0; // the length of one copy
    const layout = () => {
      let x = 0;
      const gap = lerp(gapPageK, gapFocus, even);
      for (let j = 0; j < 3 * n; j++) {
        const k = j % n;
        const g = j === gi ? grow : 1;
        left[j] = x;
        height[j] = lerp(ph[k] * K, rowH * K, even) * g;
        width[j] = height[j] * ratio[k];
        const s = items[j].style;
        s.transform = `translate3d(${x}px, 0, 0)`;
        s.width = `${width[j]}px`;
        s.height = `${height[j]}px`;
        x += width[j] + gap;
      }
      copyStart = left[n] - gap / 2;
      loopW = left[2 * n] - left[n];
    };
    layout();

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

    // Where the camera sits between two neighbouring photos: a, b and how far along (0..1)
    const between = (x) => {
      let a = nearest(x);
      if (x < cx(a)) a -= 1;
      a = clamp(a, 0, 3 * n - 2);
      return { a, b: a + 1, f: clamp((x - cx(a)) / (cx(a + 1) - cx(a)), 0, 1) };
    };

    // The camera: the point of the copy at the centre of the screen (x) and the zoom (s).
    // In photo mode it rides a spring towards aimX.
    const cam = { x: 0, y: 0, s: 1 / K };
    let aimX = 0;
    let soft = 0; // aimX, eased, so even a long trip starts gently
    let vel = 0;
    let tween = null; // only the dive in and the flight out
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
      const { cy: stageY, bottom } = stage();
      stageEl.style.clipPath = frame ? `inset(0 0 ${bottom * frame}px 0)` : "";
      // in photo mode every top edge sits on one line under the top bar, like the page row
      if (phase === "open") cam.y = (stageY - lineTop()) / cam.s;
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

    // Head for photo j (an index into the three copies); the spring does the rest
    const goTo = (j) => {
      if (phase !== "open") return;
      aimX = cx(clamp(j, 0, 3 * n - 1));
    };
    const aim = () => nearest(aimX);

    // The copies are identical, so whenever the camera drifts out of the middle one it
    // can jump back by a whole copy without anything visibly changing: endless loop
    const rebase = () => {
      if (phase !== "open") return;
      let dx = 0;
      if (cam.x < copyStart) dx = loopW;
      else if (cam.x >= copyStart + loopW) dx = -loopW;
      if (!dx) return;
      cam.x += dx;
      aimX += dx;
      soft += dx;
      if (drag) drag.aim0 += dx;
      if (wheel) wheel.start += dx > 0 ? n : -n;
    };

    // One frame of the spring (critically damped: it arrives without overshooting).
    // Stiffer while your finger or mouse is holding it, so it follows closely.
    const glide = (dt) => {
      if (reduced) {
        cam.x = soft = aimX;
        vel = 0;
      } else {
        const w = drag ? 30 : 9;
        const steps = Math.ceil(dt / 0.008);
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          soft = drag ? aimX : soft + (aimX - soft) * (1 - Math.exp(-h * 14));
          vel += (w * w * (soft - cam.x) - 2 * w * vel) * h;
          cam.x += vel * h;
        }
        if (Math.abs(aimX - cam.x) < 0.05 && Math.abs(vel) < 1) {
          cam.x = soft = aimX;
          vel = 0;
        }
      }
      cam.s = focusZoom(); // one zoom for the whole row: travelling never scales anything
    };

    // Dive in: the clicked photo moves from its spot on the page to the middle while the
    // camera zooms in; the page zooms with it and fades away behind
    pageAt = { x: rect.left - left[gi] / K, y: rect.top };
    // The copy stands exactly where the row was, but its photos are new <img>s that still
    // have to be decoded: swapping straight away left a blank frame (a white flash). So
    // the real row stays on screen until the copy's photos near the clicked one can paint,
    // then the two swap in one frame and the dive starts (never waiting more than MAX_WAIT_MS).
    track.style.visibility = "hidden";
    let swapped = false;
    const swap = () => {
      if (swapped) return;
      swapped = true;
      track.style.visibility = "";
      row.box.style.visibility = "hidden"; // so it can never show through behind the copy
      if (tween) tween.t0 = performance.now();
    };
    const near = items.slice(Math.max(0, gi - n), Math.min(3 * n, gi + n + 1));
    Promise.all(near.map((fig) => fig.querySelector("img")?.decode().catch(() => {}))).then(() =>
      requestAnimationFrame(swap)
    );
    const swapTimer = setTimeout(swap, MAX_WAIT_MS);
    {
      const s0 = 1 / K;
      const s1 = focusZoom();
      const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      let uiShown = false;
      tween = {
        t0: Infinity, // holds at the start until the swap (above)
        dur: reduced ? 0 : OPEN_MS,
        update(t) {
          const e = easeInOut(t);
          // one motion: the zoom and the photos opening to full size (out of the row's
          // parallax crop, to even heights) share the same ease-in-out, start to finish.
          // (The real row is hidden, so the reshaping copy never doubles up with it.)
          bg.style.opacity = smoothstep(0.04, 0.5, t);
          grow = lerp(grown, 1, e);
          even = e;
          frame = e;
          layout();
          const { cy: stageY } = stage();
          cam.s = lerpZoom(s0, s1, e);
          const sx = lerp(from.x, innerWidth / 2, e);
          const sy = lerp(from.y, lineTop() + (cam.s * height[gi]) / 2, e); // ends flush with the top line
          cam.x = cx(gi) - (sx - innerWidth / 2) / cam.s;
          cam.y = cy(gi) - (sy - stageY) / cam.s;
          if (!uiShown && t > 0.55) {
            uiShown = true;
            setUi(true);
          }
        },
        done() {
          swap(); // (already done, unless there was no dive: reduced motion)
          phase = "open";
          aimX = soft = cam.x;
          vel = 0;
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
      drag = wheel = null;
      vel = 0;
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
          // the same single motion in reverse: back to the row's shapes as it zooms out
          frame = 1 - e;
          even = 1 - e;
          layout();
          pageAt.x = target.left - left[j] / K; // (photo j's place in the copy moves as it reshapes)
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

    // Drag (mouse or touch). Grabbing catches the row where it is, even mid-glide.
    // A press that doesn't move is a click: on a photo it glides there; on the empty
    // space around the photos it closes photo mode.
    const onDown = (e) => {
      if (phase !== "open" || e.button !== 0) return;
      aimX = soft = cam.x;
      drag = { x0: e.clientX, aim0: cam.x, s: cam.s, startFlat: nearest(cam.x), moved: false, trail: [] };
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
      aimX = drag.aim0 - dx / drag.s;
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
        if (hit) goTo(+hit.dataset.flat);
        else close();
        return;
      }
      const a = d.trail[0];
      const b = d.trail[d.trail.length - 1];
      const v = a && b && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0; // px per ms
      let j = nearest(aimX - (v * 260) / d.s); // a flick carries on
      const moved = e.clientX - d.x0;
      if (j === d.startFlat && Math.abs(moved) > 40) j += moved < 0 ? 1 : -1; // a short drag still turns the page
      goTo(j);
    };

    // Wheel / trackpad: moves where the camera is heading, so it glides along like the
    // page does; once you stop it settles on the nearest photo (one notch = next photo)
    const onWheel = (e) => {
      e.preventDefault();
      if (phase !== "open") return;
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const delta = raw * (e.deltaMode === 1 ? 40 : 1);
      if (!wheel) wheel = { start: nearest(aimX), total: 0 };
      wheel.total += delta;
      aimX += (delta * 1.2) / cam.s;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        if (!wheel) return;
        let j = nearest(aimX);
        if (j === wheel.start && Math.abs(wheel.total) > 30) j += Math.sign(wheel.total);
        wheel = null;
        goTo(j);
      }, 160);
    };

    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") api.current.step(1);
      else if (e.key === "ArrowLeft") api.current.step(-1);
      else if (![" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) return;
      e.preventDefault(); // the page underneath stays put
    };

    // The mini row's square follows the camera continuously, sliding between thumbnails
    const square = squareRef.current;
    let thumbs = [];
    const measureThumbs = () => {
      thumbs = [...miniRef.current.querySelectorAll(".focus__thumb")].map((t) => ({
        l: t.offsetLeft,
        t: t.offsetTop,
        w: t.offsetWidth,
        h: t.offsetHeight,
      }));
    };
    measureThumbs();
    const placeSquare = () => {
      const { a, b, f } = between(cam.x);
      let ka = a % n;
      let kb = b % n;
      let t = f;
      if (kb !== ka + 1) {
        // passing from the last photo to the first: jump across at the halfway point
        // rather than sweeping back over the whole row
        if (f < 0.5) kb = ka;
        else ka = kb;
        t = 0;
      }
      const A = thumbs[ka];
      const B = thumbs[kb];
      if (!A || !B) return;
      square.style.transform = `translate3d(${lerp(A.l, B.l, t) - 4}px, ${lerp(A.t, B.t, t) - 4}px, 0)`;
      square.style.width = `${lerp(A.w, B.w, t) + 8}px`;
      square.style.height = `${lerp(A.h, B.h, t) + 8}px`;
    };

    // Faded neighbours and drifting pictures, measured from the middle of the screen.
    // The middle photo: full strength, picture exactly in its frame (nothing cropped).
    const dress = () => {
      const half = innerWidth / 2;
      for (let j = 0; j < 3 * n; j++) {
        const d = (cx(j) - cam.x) * cam.s; // screen px from the middle
        if (Math.abs(d) > innerWidth * 1.3) continue; // off screen
        const dn = clamp(Math.abs(d) / half, 0, 1);
        const item = items[j];
        const op = 1 - FADE * even * smoothstep(0.08, 0.75, dn);
        if (Math.abs((item._op ?? 1) - op) > 0.004) {
          item.style.opacity = op;
          item._op = op;
        }
        if (reduced) continue;
        // photo mode's own drift (never more than the extra size, so no edge shows)...
        const fsc = 1 + DRIFT * smoothstep(0.02, 0.6, dn);
        const fshift = -clamp(d / half, -1, 1) * ((fsc - 1) / 2) * width[j];
        // ...blended from the page row's parallax, which is what the copy starts and ends as
        const sc = lerp(ROW_SCALE, fsc, even);
        const shift = lerp(rowShift(d, half, width[j]), fshift, even);
        const tf = `translate3d(${shift.toFixed(2)}px, 0, 0) scale(${sc.toFixed(4)})`;
        for (const img of item.children) img.style.transform = tf;
      }
    };

    // On resize, re-frame the photo you're on
    const onResize = () => {
      measureThumbs();
      if (phase !== "open") return;
      aimX = soft = cam.x = cx(aim());
      vel = 0;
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
    let last = performance.now();
    const want = (f, set) => {
      for (let d = -NEAR; d <= NEAR; d++) {
        const g = f + d;
        if (g >= 0 && g < 3 * n && !set.has(g)) set.add(g);
      }
    };
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (tween) {
        const t = tween.dur ? clamp((now - tween.t0) / tween.dur, 0, 1) : 1;
        tween.update(t);
        if (t >= 1) {
          const done = tween.done;
          tween = null;
          done?.();
        }
      } else if (phase === "open") {
        glide(dt);
      }
      rebase();
      if (phase !== "closed") {
        apply();
        dress();
        placeSquare();
      }
      const j = nearest(cam.x);
      const goal = phase === "open" ? nearest(aimX) : j;
      if (j * 1000 + goal !== shown) {
        shown = j * 1000 + goal;
        setCurrent(j % n);
        // full-size files for where you are and where you're heading
        setLoaded((prev) => {
          const next = new Set(prev);
          want(j, next);
          want(goal, next);
          return next.size === prev.size ? prev : next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wheelTimer);
      clearTimeout(swapTimer);
      swapped = true; // a late decode must not hide the row again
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
      onClick={(e) => {
        // all the white space closes: outside the stage too (around and between the mini
        // row's thumbnails, the top bar). The stage handles its own clicks; buttons keep theirs.
        if (!e.target.closest("button, .focus__stage")) api.current?.close();
      }}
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
