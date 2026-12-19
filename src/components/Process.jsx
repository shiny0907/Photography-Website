import { useEffect, useRef, useState } from "react";
import { Caption, Dim, SectionHead } from "./Bits.jsx";
import { useReveal } from "../hooks/useReveal.js";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";
import { srcSetOf } from "../data/sizes.js";
import { usePageReady } from "../hooks/usePageReady.js";

const steps = [
  {
    title: "01. Wander",
    text: "Walking a city early and late, on foot, learning its rhythm before the camera ever comes up.",
  },
  {
    title: "02. Wait",
    text: "Holding a frame until the light, the crowd and the architecture all fall into place.",
  },
  {
    title: "03. Refine",
    text: "A careful edit that keeps color true and the mood intact, ready for print or screen.",
  },
];

const SLIDE_MS = 5000; // how long each panorama stays up

/*
  The wide strip: one photo at a time, the next wiping up over it every few seconds.
  It only turns while it is on screen, and only once the next photo has downloaded.
*/
function usePanoramaTurns(count) {
  const box = useRef(null);
  const [turn, setTurn] = useState({ current: 0, prev: -1 });
  const at = useRef(0);
  const [armed, setArmed] = useState(false); // true once on screen: start fetching the rest

  useEffect(() => {
    if (count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let onScreen = false;
    let timer;
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) setArmed(true);
      clearTimeout(timer);
      if (onScreen) schedule();
    });
    const schedule = () => {
      timer = setTimeout(advance, SLIDE_MS);
    };
    const advance = () => {
      if (!onScreen || document.hidden) return schedule();
      const from = at.current;
      const next = (from + 1) % count;
      const img = box.current?.querySelectorAll("img")[next];
      const go = () => {
        at.current = next;
        setTurn({ current: next, prev: from });
        schedule();
      };
      if (img?.complete && img.naturalWidth) go();
      else img?.decode().then(go, go);
    };
    io.observe(box.current);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [count]);

  return { box, armed, ...turn };
}

function Panorama({ slides }) {
  const wipe = useReveal();
  const { box, armed, current, prev } = usePanoramaTurns(slides.length);
  const go = usePageReady(); // below the first screen: waits for its photos
  const slide = slides[current];
  const pad = (n) => String(n).padStart(2, "0");

  return (
    <div className="panorama">
      <div ref={wipe.ref} className={`media media--pano wipe ${wipe.className}`} style={wipe.style}>
        <div ref={box} className="pano-slides">
          {slides.map((p, i) => (
            <img
              key={p.src}
              src={go ? p.src : undefined}
              srcSet={go ? srcSetOf(p.src) : undefined}
              sizes="(max-width: 900px) 100vw, 75vw"
              alt={i === current ? p.alt : ""}
              aria-hidden={i !== current}
              loading={i === 0 || armed ? "eager" : "lazy"}
              decoding="async"
              className={i === current ? "is-current" : i === prev ? "is-prev" : ""}
            />
          ))}
        </div>
      </div>
      <div className="panorama__side">
        <div className="caption--right">
          <Caption key={slide.src} title={slide.title} place={slide.place} />
          <p className="pano-count" aria-hidden="true">
            {pad(current + 1)} <span>/ {pad(slides.length)}</span>
          </p>
        </div>
        <Pop className="pop--end">
          <a href="#contact" className="btn">Get in Touch</a>
        </Pop>
      </div>
    </div>
  );
}

export default function Process() {
  return (
    <section className="process wrap">
      <div className="split">
        <SectionHead label="How I Work">
          Patience, <Dim>Light</Dim> and Honest Color
        </SectionHead>
        <RiseText className="body-copy" delay={0.27}>
          Loren explores on foot, crossing a city end to end and coming back to the same corner
          at different hours until the light and the street line up. The edit stays restrained:
          true colors, straight lines, nothing the place didn't already have.
        </RiseText>
      </div>

      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s.title}>
            <RiseText as="h3" delay={i * 0.09}>{s.title}</RiseText>
            <RiseText delay={i * 0.09 + 0.09}>{s.text}</RiseText>
          </li>
        ))}
      </ol>

      <Panorama slides={photos.panorama} />
    </section>
  );
}
