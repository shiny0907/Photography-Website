import { useCallback, useState } from "react";
import { useReveal } from "../hooks/useReveal.js";
import { Pop, RiseText } from "./Rise.jsx";
import { srcSetOf } from "../data/sizes.js";
import { usePageReady } from "../hooks/usePageReady.js";

/* The asterisk. Rotates with scroll via [data-spin]. */
export function Star({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 100 100" overflow="visible" data-spin aria-hidden="true">
      <StarShape />
    </svg>
  );
}

/*
  Custom six-arm asterisk drawn to sit with Bricolage Grotesque:
  each arm flares slightly toward a square-cut tip, like the typeface's heavy strokes,
  and the arms merge into a solid hub at the centre.
*/
const ARM = "M40 50 L36 0 H64 L60 50 Z";

export function StarShape({ fill = "currentColor" }) {
  return (
    <g fill={fill}>
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path key={angle} d={ARM} transform={`rotate(${angle} 50 50)`} />
      ))}
    </g>
  );
}

/* Image slot: an empty placeholder until it gets a src. Wipes up into view. */
/* The wipe only plays once the photo has actually arrived, so an empty box never shows */
export function Media({ photo, variant, className = "", delay = 0, eager = false, sizes = "(max-width: 900px) 100vw, 50vw" }) {
  const { ref, className: state, style } = useReveal({ delay });
  const [loaded, setLoaded] = useState(!photo?.src);
  // these photos sit below the first screen: they start once its photos are in
  const go = usePageReady();
  const imgRef = useCallback((img) => {
    if (img?.complete && img.naturalWidth) setLoaded(true);
  }, []);
  return (
    <div
      ref={ref}
      className={`media media--${variant} wipe ${loaded ? state : ""} ${className}`}
      style={style}
    >
      {photo?.src && (
        <img
          ref={imgRef}
          src={go ? photo.src : undefined}
          srcSet={go ? srcSetOf(photo.src) : undefined}
          sizes={sizes}
          alt={photo.alt || ""}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
        />
      )}
    </div>
  );
}

export function Caption({ title, place, className = "" }) {
  return (
    <div className={`caption ${className}`}>
      <RiseText className="caption__title">{title}</RiseText>
      <RiseText className="caption__place" delay={0.09}>{place}</RiseText>
    </div>
  );
}

/* Small asterisk + label + heading used to open each section */
export function SectionHead({ label, children }) {
  return (
    <div>
      {/* The span takes the rise; the star inside stays free to spin (both set transform) */}
      <Pop className="mark-wrap">
        <span className="mark-box">
          <Star className="mark" />
        </span>
      </Pop>
      <RiseText className="label" delay={0.09}>{label}</RiseText>
      <RiseText as="h2" className="heading" delay={0.18}>
        {children}
      </RiseText>
    </div>
  );
}

export const Dim = ({ children }) => <span className="dim">{children}</span>;
