import { useEffect, useRef, useState } from "react";
import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";
import { srcSetOf } from "../data/sizes.js";
import { whenPageReady } from "../loader.js";

const SIZES = "(max-width: 900px) 85vw, 45vw"; // how wide a strip photo shows

const topics = Object.keys(photos.expertise); // Streets, Architecture, Nature

/*
  Download + decode the first photos of a topic; resolves when they can paint instantly.
  Waits for the first screen's photos, and picks the same file the strip will (srcset).
*/
const cache = new Map();
const loadTopic = (t) => {
  if (!cache.has(t)) {
    cache.set(
      t,
      whenPageReady().then(() =>
        Promise.all(
          photos.expertise[t].slice(0, 2).map((p) => {
            const img = new Image();
            img.sizes = SIZES;
            img.srcset = srcSetOf(p.src) || "";
            img.src = p.src;
            return img.decode().catch(() => {});
          })
        )
      )
    );
  }
  return cache.get(t);
};

const pad = (n) => String(n).padStart(2, "0");

function Arrow({ flip }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M10 32h40" />
      <path d="M36 16l16 16-16 16" />
    </svg>
  );
}

/*
  A row of photos you can drag with the mouse, swipe on touch, or step with the arrows.
  Dragging moves the row 1:1 under the cursor; letting go settles on the nearest photo.
*/
function Strip({ shots, onActive, api }) {
  const row = useRef(null);
  const glide = useRef(0);

  const items = () => [...row.current.children];
  const nearest = () => {
    const x = row.current.scrollLeft;
    let best = 0;
    items().forEach((el, i) => {
      if (Math.abs(el.offsetLeft - x) < Math.abs(items()[best].offsetLeft - x)) best = i;
    });
    return best;
  };
  // Eased glide to a photo (snapping is paused so it can't fight the motion)
  const goTo = (i) => {
    const el = row.current;
    const target = Math.min(items()[Math.max(0, Math.min(shots.length - 1, i))].offsetLeft,
      el.scrollWidth - el.clientWidth);
    const start = el.scrollLeft;
    const t0 = performance.now();
    const ms = 650;
    cancelAnimationFrame(glide.current);
    el.classList.add("no-snap");
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      el.scrollLeft = start + (target - start) * (1 - Math.pow(1 - t, 4));
      if (t < 1) glide.current = requestAnimationFrame(step);
      else el.classList.remove("no-snap");
    };
    glide.current = requestAnimationFrame(step);
  };
  api.current = { goTo, nearest };

  useEffect(() => {
    const el = row.current;
    let last = -1;
    const onScroll = () => {
      const i = nearest();
      if (i !== last) onActive((last = i));
    };
    el.addEventListener("scroll", onScroll, { passive: true });

    // Mouse drag (touch already scrolls natively)
    let startX = 0;
    let startScroll = 0;
    let dragging = false;
    let from = 0;
    const down = (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      dragging = true;
      startX = e.clientX;
      startScroll = el.scrollLeft;
      from = nearest();
      cancelAnimationFrame(glide.current);
      el.classList.add("is-dragging", "no-snap");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
    };
    const move = (e) => {
      if (!dragging) return;
      el.scrollLeft = startScroll - (e.clientX - startX);
    };
    const up = (e) => {
      if (!dragging) return;
      dragging = false;
      el.classList.remove("is-dragging");
      const moved = e.clientX - startX;
      // A flick of 60px is enough to move one photo; otherwise snap to the closest
      if (Math.abs(moved) > 60 && Math.abs(moved) < el.clientWidth * 0.5) {
        goTo(from + (moved < 0 ? 1 : -1));
      } else {
        goTo(nearest());
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      cancelAnimationFrame(glide.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="expertise__strip" ref={row}>
      {shots.map((p, i) => (
        <Media key={p.src} photo={p} variant="landscape" delay={Math.min(i, 2) * 0.12} eager sizes={SIZES} />
      ))}
    </div>
  );
}

export default function Expertise() {
  const [topic, setTopic] = useState(topics[0]);
  const [index, setIndex] = useState(0);
  const wanted = useRef(topic);
  const strip = useRef(null);
  const shots = photos.expertise[topic];
  const current = shots[index] ?? shots[0];

  // Fetch the other topics in the background once the page has settled
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 800));
    idle(() => topics.forEach(loadTopic));
  }, []);

  // Swap only once the new photos are ready, so there is never an empty frame
  const choose = (t) => {
    wanted.current = t;
    loadTopic(t).then(() => {
      if (wanted.current !== t) return;
      setTopic(t);
      setIndex(0);
    });
  };

  return (
    <section className="expertise dark wrap-inset" id="services">
      <div className="expertise__text">
        <SectionHead label="What I Shoot">
          <Dim>Old</Dim> cities, <Dim>new</Dim> light, <Dim>and the</Dim> life{" "}
          <Dim>in between</Dim>
        </SectionHead>

        <div className="expertise__foot">
          {/* keyed by photo so the caption rises in again on every change */}
          <Caption key={current.src} title={current.title} place={current.place} />
          <div className="stepper">
            <button
              type="button"
              className="stepper__btn"
              aria-label="Previous photo"
              disabled={index === 0}
              onClick={() => strip.current?.goTo(index - 1)}
            >
              <Arrow flip />
            </button>
            <span className="stepper__count">
              {pad(index + 1)} <span>/ {pad(shots.length)}</span>
            </span>
            <button
              type="button"
              className="stepper__btn"
              aria-label="Next photo"
              disabled={index === shots.length - 1}
              onClick={() => strip.current?.goTo(index + 1)}
            >
              <Arrow />
            </button>
          </div>
        </div>
      </div>

      <div className="expertise__side">
        <RiseText as="ul" className="topics">
          {topics.map((t) => (
            <li key={t} className={t === topic ? "is-active" : ""}>
              <button type="button" aria-pressed={t === topic} onClick={() => choose(t)}>
                {t}
              </button>
            </li>
          ))}
        </RiseText>
        {/* keyed by topic: a fresh row (scrolled to the start, wipes replayed) per topic */}
        <Strip key={topic} shots={shots} onActive={setIndex} api={strip} />
      </div>
    </section>
  );
}
