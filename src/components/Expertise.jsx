import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

const topics = ["Nature", "Sports", "Travel"];

export default function Expertise() {
  return (
    <section className="expertise dark wrap-inset" id="services">
      <div className="expertise__text">
        <SectionHead label="My Expertise">
          <Dim>When</Dim> moments <Dim>captured</Dim> <Dim>every dreams</Dim> crafted{" "}
          <Dim>into</Dim> beautiful <Dim>reality</Dim>
        </SectionHead>
        <Caption {...photos.expertiseCaption} />
      </div>

      <div className="expertise__side">
        <RiseText as="ul" className="topics">
          {topics.map((t, i) => (
            <li key={t} className={i === 0 ? "is-active" : ""}>{t}</li>
          ))}
        </RiseText>
        <div className="expertise__strip">
          {photos.expertise.map((p, i) => (
            <Media key={i} photo={p} variant="landscape" delay={i * 0.12} />
          ))}
        </div>
      </div>
    </section>
  );
}
