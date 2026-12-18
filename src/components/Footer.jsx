import { Star, StarShape } from "./Bits.jsx";
import { Pop, RiseText } from "./Rise.jsx";
import { to } from "../router.js";

const pages = [
  ["Home", to("/")],
  ["Work", to("/work")],
  ["Services", to("/#services")],
  ["Contact", "#contact"],
];

const socials = [
  ["Instagram", "#"],
  ["LinkedIn", "#"],
  ["Email", "mailto:hello@lorenpierce.com"],
];

/* One copy of the name loop. Two copies side by side scroll -50% for a seamless loop. */
function MarqueeGroup() {
  return (
    <div className="marquee__group">
      {[0, 1].map((i) => (
        <span className="marquee__item" key={i}>
          <span>LOREN PIERCE</span>
          <Star />
        </span>
      ))}
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="footer dark wrap-inset" id="contact">
      <div className="footer__top">
        <div>
          <RiseText className="footer__cta">Let’s Work</RiseText>
          <Pop delay={0.09}>
            <a className="footer__email" href="mailto:hello@lorenpierce.com">
              hello@lorenpierce.com
            </a>
          </Pop>
        </div>

        <svg className="footer__star" viewBox="0 0 100 100" data-spin aria-hidden="true">
          <defs>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
              <rect width="2.2" height="8" fill="#fff" />
            </pattern>
            <mask id="star-mask" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
              <StarShape fill="#fff" />
            </mask>
          </defs>
          <rect x="-10" y="-10" width="120" height="120" fill="url(#hatch)" mask="url(#star-mask)" />
        </svg>
      </div>

      <div className="footer__links">
        <RiseText as="ul">
          {pages.map(([label, href]) => (
            <li key={label}><a href={href}>{label}</a></li>
          ))}
        </RiseText>
        <RiseText as="ul" delay={0.09}>
          {socials.map(([label, href]) => (
            <li key={label}><a href={href} {...(href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener" })}>{label}</a></li>
          ))}
        </RiseText>
      </div>

      <div className="marquee" aria-hidden="true">
        <div className="marquee__track">
          <MarqueeGroup />
          <MarqueeGroup />
        </div>
      </div>
    </footer>
  );
}
