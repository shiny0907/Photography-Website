import { Caption, Dim, Media, SectionHead } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

const places = ["Prague", "Berlin", "New York", "Japan", "Philippines"];

function Photo({ photo, variant }) {
  return (
    <figure>
      <Media photo={photo} variant={variant} />
      <figcaption>
        <Caption title={photo.title} place={photo.place} />
      </figcaption>
    </figure>
  );
}

export default function FeaturedWork() {
  const { middle, right } = photos.featured;

  return (
    <section className="work wrap" id="work">
      <div className="work__intro">
        <SectionHead label="My Featured Work">
          <Dim>Through the</Dim> lens <Dim>of</Dim> adventure <Dim>and</Dim> human{" "}
          <Dim>connection</Dim>
        </SectionHead>
        <RiseText as="ul" className="places">
          {places.map((p, i) => (
            <li key={p} className={i === 0 ? "is-active" : ""}>{p}</li>
          ))}
        </RiseText>
        <Pop>
          <a href="#work" className="btn">View Full Portfolio</a>
        </Pop>
      </div>

      <div className="work__col work__col--middle">
        {middle.map((p) => (
          <Photo key={p.src} photo={p} variant="portrait" />
        ))}
      </div>

      <div className="work__col">
        {right.map((p) => (
          <Photo key={p.src} photo={p} variant="photo" />
        ))}
      </div>
    </section>
  );
}
