import { useFitText } from "../hooks/useFitText.js";
import { useReveal } from "../hooks/useReveal.js";
import { useCursorShuffle } from "../hooks/useCursorShuffle.js";
import { Star } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { photos } from "../data/photos.js";
import { fileFor } from "../data/sizes.js";

// Roughly how wide the hero photo shows: the full width on phones, under half on desktop
const heroWidth = () => (innerWidth <= 900 ? innerWidth : innerWidth * 0.45);

/* The hero photo: wipes in on load, then flips to a random trip photo as the cursor moves */
function HeroPhoto() {
  const wipe = useReveal({ delay: 0.15 });
  const imgRef = useCursorShuffle(photos.heroPool);

  return (
    <div ref={wipe.ref} className={`media media--hero wipe ${wipe.className}`} style={wipe.style}>
      <img ref={imgRef} src={fileFor(photos.hero.src, heroWidth())} alt={photos.hero.alt} fetchPriority="high" />
    </div>
  );
}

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
        <HeroPhoto />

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
            Loren Pierce is a travel and street photographer chasing the moment a city shows
            its character: Gothic spires over Prague, neon in Tokyo, jeepneys weaving through
            Manila. Every frame is built on light, structure and patience.
          </RiseText>
        </div>
      </div>
    </section>
  );
}
