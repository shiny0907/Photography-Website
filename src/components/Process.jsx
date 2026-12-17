import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

const steps = [
  {
    title: "01. Capture",
    text: "Raw moments captured with technical expertise and artistic vision, ensuring the foundation for exceptional imagery.",
  },
  {
    title: "02. Refine",
    text: "Meticulous color grading and composition adjustments to enhance the emotional impact of each photograph.",
  },
  {
    title: "03. Deliver",
    text: "Final artwork delivered in multiple formats, ready for print or digital display with preserved quality.",
  },
];

export default function Process() {
  const pano = photos.panorama;

  return (
    <section className="process wrap">
      <div className="split">
        <SectionHead label="My Process">
          Refining <Dim>Beauty</Dim> in Every Detail
        </SectionHead>
        <RiseText className="body-copy" delay={0.27}>
          Loren's editing process is where creativity meets precision. Every photo is
          thoughtfully refined to enhance color, light, and emotion, bringing out the full
          story behind each shot. It's not just about polishing an image; it's about
          transforming it into something timeless.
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

      <div className="panorama">
        <Media photo={pano} variant="pano" />
        <div className="panorama__side">
          <Caption title={pano.title} place={pano.place} className="caption--right" />
          <Pop className="pop--end">
            <a href="#contact" className="btn">My Services</a>
          </Pop>
        </div>
      </div>
    </section>
  );
}
