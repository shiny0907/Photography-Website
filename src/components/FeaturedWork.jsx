import { useEffect, useRef, useState } from "react";
import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";
import { to } from "../router.js";

const places = ["Prague", "Berlin", "New York", "Japan", "Philippines"];

/*
  Editorial zigzag: each photo gets its own width and sideways offset (in % of the column),
  so the column reads like a magazine spread instead of a rigid grid.
*/
const LAYOUT = [
  { width: 46, left: 6 }, // tall
  { width: 82, left: 18 }, // wide
  { width: 66, left: 0 }, // wide
  { width: 42, left: 52 }, // tall
  { width: 76, left: 8 }, // wide
  { width: 64, left: 30 }, // wide
];

const VARIANT = { wide: "landscape", tall: "portrait" };

/*
  Parallax: each photo sits a little larger than its frame (styles.css) and drifts
  against the scroll, so it seems to lie deeper than the page. DRIFT is how far it
  travels each way, as a share of the frame's height; it must stay within the extra
  size, (PARALLAX_SCALE - 1) / 2, so the edges never show.
*/
const PARALLAX_SCALE = 1.12;
const DRIFT = 0.05;

function useParallax(figures) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const visible = new Set();
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))),
      { rootMargin: "20% 0px" }
    );
    figures.current.forEach((el) => el && io.observe(el));
    let frame;
    const tick = () => {
      const vh = innerHeight;
      visible.forEach((fig) => {
        const box = fig.querySelector(".media");
        const img = box?.querySelector("img");
        if (!img) return;
        const r = box.getBoundingClientRect();
        // -1 as the frame enters at the bottom, 0 in the middle, 1 as it leaves at the top
        const p = Math.max(-1, Math.min(1, (vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2)));
        img.style.transform = `translate3d(0, ${(p * DRIFT * r.height).toFixed(2)}px, 0) scale(${PARALLAX_SCALE})`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, [figures]);
}

export default function FeaturedWork() {
  const shots = photos.featured;
  const [active, setActive] = useState(shots[0]?.region);
  const figures = useRef([]);
  useParallax(figures);

  // The place whose photo crosses the middle of the screen lights up in the pinned list
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.dataset.region);
        });
      },
      { rootMargin: "-50% 0px -50% 0px" }
    );
    figures.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section className="work wrap" id="featured">
      <div className="work__intro">
        <SectionHead label="Featured Work">
          <Dim>Five</Dim> places, <Dim>one</Dim> way <Dim>of</Dim> seeing
        </SectionHead>
        <RiseText as="ul" className="places">
          {places.map((p) => (
            <li key={p} className={p === active ? "is-active" : ""}>{p}</li>
          ))}
        </RiseText>
        <Pop>
          <a href={to("/work")} className="btn">View Full Portfolio</a>
        </Pop>
      </div>

      <div className="work__gallery">
        {shots.map((shot, i) => {
          const { width, left } = LAYOUT[i % LAYOUT.length];
          return (
            <figure
              key={shot.src}
              ref={(el) => (figures.current[i] = el)}
              data-region={shot.region}
              className="shot"
              style={{ "--shot-w": `${width}%`, "--shot-x": `${left}%` }}
            >
              <Media photo={shot} variant={VARIANT[shot.shape]} />
              <figcaption>
                <Caption title={shot.title} place={shot.place} />
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
