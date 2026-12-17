import { useFitText } from "../hooks/useFitText.js";
import { useReveal } from "../hooks/useReveal.js";
import { Media, Star } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";

export default function Hero() {
  const fitRef = useFitText();
  const name = useReveal();

  return (
    <section className="hero wrap">
      <h1
        ref={name.ref}
        className={`hero__name pop ${name.className}`}
        style={name.style}
        aria-label="Loren Pierce"
      >
        <span className="fit" ref={fitRef} aria-hidden="true">
          <span>LOREN PIERCE</span>
          <Star className="hero__star" />
        </span>
      </h1>

      <div className="hero__bottom">
        <Media photo={photos.hero} variant="hero" delay={0.15} />

        <div className="hero__intro">
          <Pop delay={0.25}>
            <svg
              className="hero__arrow"
              viewBox="0 0 64 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            >
              {/* shaft stops short of the corner so its square end hides inside the arrowhead */}
            <path d="M54 10 19 45" />
              <path d="M16 22v26h26" />
            </svg>
          </Pop>
          <RiseText delay={0.3}>
            Loren Pierce is a passionate photographer known for capturing authentic moments
            with depth and creativity. From portraits to landscapes, every frame brings a
            story to life through powerful visual storytelling that connects emotionally
            with viewers.
          </RiseText>
        </div>
      </div>
    </section>
  );
}
