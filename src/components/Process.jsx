import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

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

export default function Process() {
  const pano = photos.panorama;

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

      <div className="panorama">
        <Media photo={pano} variant="pano" />
        <div className="panorama__side">
          <Caption title={pano.title} place={pano.place} className="caption--right" />
          <Pop className="pop--end">
            <a href="#contact" className="btn">Work With Me</a>
          </Pop>
        </div>
      </div>
    </section>
  );
}
