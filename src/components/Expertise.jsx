import { useEffect, useRef, useState } from "react";
import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

const topics = Object.keys(photos.expertise); // Streets, Architecture, Nature

/* Download + decode a topic's photos; resolves when they can paint instantly */
const cache = new Map();
const loadTopic = (t) => {
  if (!cache.has(t)) {
    cache.set(
      t,
      Promise.all(
        photos.expertise[t].photos.map((p) => {
          const img = new Image();
          img.src = p.src;
          return img.decode().catch(() => {});
        })
      )
    );
  }
  return cache.get(t);
};

export default function Expertise() {
  const [topic, setTopic] = useState(topics[0]);
  const { caption, photos: shots } = photos.expertise[topic];
  const wanted = useRef(topic);

  // Fetch every topic in the background once the page has settled
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 800));
    idle(() => topics.forEach(loadTopic));
  }, []);

  // Swap only once the new photos are ready, so there is never an empty frame
  const choose = (t) => {
    wanted.current = t;
    loadTopic(t).then(() => {
      if (wanted.current === t) setTopic(t);
    });
  };

  return (
    <section className="expertise dark wrap-inset" id="services">
      <div className="expertise__text">
        <SectionHead label="What I Shoot">
          <Dim>Old</Dim> cities, <Dim>new</Dim> light, <Dim>and the</Dim> life{" "}
          <Dim>in between</Dim>
        </SectionHead>
        {/* keyed by topic so the caption rises in again on every switch */}
        <Caption key={topic} {...caption} />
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
        <div className="expertise__strip">
          {shots.map((p, i) => (
            // keyed by photo so each switch plays the wipe again
            <Media key={p.src} photo={p} variant="landscape" delay={i * 0.12} />
          ))}
        </div>
      </div>
    </section>
  );
}
