import { useState } from "react";
import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

const topics = Object.keys(photos.expertise); // Streets, Architecture, Nature

export default function Expertise() {
  const [topic, setTopic] = useState(topics[0]);
  const { caption, photos: shots } = photos.expertise[topic];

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
              <button type="button" aria-pressed={t === topic} onClick={() => setTopic(t)}>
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
