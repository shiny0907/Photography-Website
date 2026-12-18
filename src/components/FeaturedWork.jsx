import { useEffect, useRef, useState } from "react";
import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";
import { to } from "../router.js";
import { useParallax } from "../hooks/useParallax.js";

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
              className="shot parallax"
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
