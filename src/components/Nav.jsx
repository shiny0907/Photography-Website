import { useEffect, useState } from "react";
import { to } from "../router.js";

/*
  Sticks to the top. Slides away while you scroll down (more room for photos)
  and comes straight back the moment you scroll up.
*/
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = scrollY;
      const delta = y - last;
      if (y < 120) setHidden(false); // always shown near the top
      else if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
      if (Math.abs(delta) > 6 || y < 120) last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return hidden;
}

export default function Nav({ route }) {
  const hidden = useHideOnScroll();
  const links = [
    ["Home", to("/"), route === "home"],
    ["Work", to("/work"), route === "work"],
    ["Services", to("/services"), route === "services"],
  ];

  return (
    <header className={`nav wrap ${hidden ? "is-hidden" : ""}`}>
      <a href={to("/")} className="nav__logo">LP</a>
      <nav className="nav__links" aria-label="Primary">
        {links.map(([label, href, active]) => (
          <a key={label} href={href} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <a href="#contact" className="nav__contact">Contact</a>
    </header>
  );
}
