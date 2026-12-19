import { useEffect, useRef, useState } from "react";
import { Dim, SectionHead } from "../components/Bits.jsx";
import { Pop, RiseText } from "../components/Rise.jsx";
import { getLenis } from "../hooks/useSmoothScroll.js";
import { photos } from "../data/photos.js";
import { srcSetOf } from "../data/sizes.js";

/*
  The Services page: four kinds of work Loren takes on, each quoted on request.
  Every "Get in Touch" goes to the footer (#contact), which holds the email.
  Photos come from photos.services (data/photos.js), same privacy rule as everywhere else.
*/

const services = [
  {
    name: "Travel & Location",
    text: "Destination imagery for hotels, tour operators, travel magazines and tourism boards. Loren walks a place early and late to find the frames that make people want to go.",
    included: ["Half-day and full-day shoots", "Travel anywhere, quoted per trip", "Edited high-res files", "Web and print use"],
  },
  {
    name: "Architecture & Spaces",
    text: "Buildings, interiors and public spaces for architects, developers, hotels and restaurants. Straight verticals, honest color and the light the space was designed for.",
    included: ["Exteriors and interiors", "Corrected perspective", "Daylight, golden hour or dusk", "Edited high-res files"],
  },
  {
    name: "Brand & Editorial",
    text: "Campaigns, lifestyle shoots and stories for brands and publications, shot in the same unposed, documentary way as the portfolio.",
    included: ["Shot list planned together", "On-location shooting", "Crops for web and social", "Usage rights for the campaign"],
  },
  {
    name: "Prints & Licensing",
    text: "Every photo in the portfolio is available as a fine-art print, or to license for books, editorial, interiors and commercial work.",
    included: ["Archival prints in several sizes", "Licensing by use and term", "Curated sets for interiors", "Full-resolution files"],
  },
];

const faqs = [
  {
    q: "How much does a shoot cost?",
    a: "Every project is quoted on its own, based on the time on location, travel and how the photos will be used. Get in touch with the details and a quote comes back within a few days.",
  },
  {
    q: "How long until I get the photos?",
    a: "Usually within two weeks of the shoot. Tighter deadlines can be arranged when you book.",
  },
  {
    q: "Do you travel?",
    a: "Yes. Most of the portfolio was shot abroad, and travel costs are included in the quote.",
  },
  {
    q: "Can I use the photos however I like?",
    a: "Usage rights are agreed up front and written into the quote, whether that’s a website, a print run or a full campaign.",
  },
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/*
  The service wheel. The section is several screens tall and its stage stays pinned
  while you scroll through it; the scroll turns the wheel one service at a time.
  It starts on the first service and ends on the last, then the page carries on.
  The selected name is full size; the rest shrink and fade the further away they are.
  Click a name to turn the wheel to it.
*/
const CAP = 0.17; // Bricolage capitals start this far (in em) below the top of their line
const HOLD = 0.4; // share of each service's scroll where the wheel rests on it

function ServiceWheel() {
  const N = services.length;
  const section = useRef(null);
  const names = useRef(null);
  const items = useRef([]);
  const [active, setActive] = useState(0);
  const prev = useRef(-1);
  const last = useRef(0);
  if (last.current !== active) {
    prev.current = last.current;
    last.current = active;
  }

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let p = null;
    let shown = 0;
    let frame;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const r = section.current.getBoundingClientRect();
      // the nav keeps out of the way while the stage is pinned
      document.documentElement.classList.toggle("wheel-pinned", r.top <= 1 && r.bottom >= innerHeight - 1);
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      // where the scroll is: 0 on the first service, N - 1 on the last, resting a while on each
      const run = Math.max(1, r.height - innerHeight);
      const raw = clamp(-r.top / run, 0, 1) * (N - 1);
      const i = Math.min(Math.floor(raw), N - 2);
      const t = clamp((raw - i - HOLD / 2) / (1 - HOLD), 0, 1);
      const target = i + t * t * (3 - 2 * t);
      p = p === null || reduced ? target : p + (target - p) * 0.16;
      if (Math.abs(target - p) < 0.0005) p = target;

      const css = getComputedStyle(names.current);
      const fs = parseFloat(css.fontSize);
      const SMALL = parseFloat(css.getPropertyValue("--small")) || 0.4; // size of the names that aren't selected
      // the selected name sits at the very top of the band, flush with the photo; the name
      // before it turns up out of sight (the band clips it)
      const anchor = fs * (0.5 - CAP); // the letters' tops, not the text box, meet the photo's top edge
      const near = fs * (0.75 + SMALL / 2); // centre of the selected name to its neighbours
      const step = fs * SMALL * 1.55; // between the small names
      items.current.forEach((node, k) => {
        if (!node) return;
        const d = k - p;
        const a = Math.abs(d);
        const y = anchor + Math.sign(d) * (near * Math.min(a, 1) + step * Math.max(a - 1, 0));
        const scale = 1 - (1 - SMALL) * Math.min(a, 1);
        // one faded name above the selected one, three below
        const fade = d < 0 ? clamp(1.7 - a, 0, 1) : clamp(3.7 - a, 0, 1);
        const opacity = (a <= 1 ? 1 - 0.68 * a : 0.32 - 0.07 * (a - 1)) * fade;
        node.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        node.style.opacity = opacity.toFixed(3);
        node.style.visibility = opacity < 0.01 ? "hidden" : "visible";
      });

      const now = (((Math.round(p) % N) + N) % N);
      if (now !== shown) {
        shown = now;
        setActive(now);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove("wheel-pinned");
    };
  }, [N]);

  // Turn the wheel to a service: scroll to the spot where it rests
  const turnTo = (idx) => {
    const el = section.current;
    const run = el.offsetHeight - innerHeight;
    const y = el.getBoundingClientRect().top + scrollY + (idx / (N - 1)) * run;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 1.2 });
    else scrollTo({ top: y, behavior: "smooth" });
  };

  const s = services[active];
  return (
    <section ref={section} className="wheel" style={{ "--n": N }} aria-label="Services">
      <div className="wheel__stage wrap">
        <div className="wheel__side">
          <ul ref={names} className="wheel__names">
            {services.map((svc, idx) => (
              <li key={svc.name} ref={(el) => (items.current[idx] = el)} className="wheel__item">
                <button
                  type="button"
                  className={`wheel__name ${idx === active ? "is-active" : ""}`}
                  aria-current={idx === active ? "true" : undefined}
                  onClick={() => turnTo(idx)}
                >
                  {svc.name}
                </button>
              </li>
            ))}
          </ul>

          <div key={active} className="wheel__copy">
            <RiseText className="body-copy">{s.text}</RiseText>
            <RiseText as="ul" className="wheel__included" delay={0.09}>
              {s.included.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </RiseText>
          </div>

          <Pop className="wheel__cta">
            <a href="#contact" className="btn">Get in Touch for a Quote</a>
          </Pop>
        </div>

        <div className="media wheel__photo">
          <div className="pano-slides">
            {photos.services.map((ph, i) => (
              <img
                key={ph.src}
                src={ph.src}
                srcSet={srcSetOf(ph.src)}
                sizes="(max-width: 900px) 100vw, 50vw"
                alt={i === active ? ph.alt : ""}
                aria-hidden={i !== active}
                decoding="async"
                className={i === active ? "is-current" : i === prev.current ? "is-prev" : ""}
              />
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}

export default function Services() {
  return (
    <main id="top" className="services-page">
      <section className="services-intro wrap">
        <div className="split">
          <SectionHead label="Services">
            What I Can <Dim>Shoot</Dim> <span className="nowrap">for You</span>
          </SectionHead>
          <RiseText className="body-copy" delay={0.27}>
            Travel, architecture, brand stories and prints. Every job gets the same patience as the
            portfolio: walking a place, waiting for the light, and an honest edit. Each one is
            quoted on request, so tell me what you have in mind.
          </RiseText>
        </div>
      </section>

      <ServiceWheel />

      <section className="faq wrap">
        <SectionHead label="Questions">
          Good <Dim>to</Dim> Know
        </SectionHead>
        <dl className="faq__list">
          {faqs.map((f) => (
            <div className="faq__item" key={f.q}>
              <RiseText as="dt" className="faq__q">{f.q}</RiseText>
              <RiseText as="dd" className="faq__a" delay={0.09}>{f.a}</RiseText>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
