import { useEffect, useState } from "react";
import { getLenis } from "./hooks/useSmoothScroll.js";
import { holdNewPage } from "./loader.js";

/*
  A tiny router (Home, Work and Services) with real URLs:
    /Photography-Website/          -> home
    /Photography-Website/work      -> work
    /Photography-Website/services  -> services
  Every same-site link is caught in one place, so links stay plain <a href>.
  GitHub Pages serves 404.html (a copy of index.html) for /work and /services, so deep links work too.
*/

const BASE = import.meta.env.BASE_URL; // "/" locally, "/Photography-Website/" live

/* Build a site URL: to("/work"), to("/services"), to("/") */
export const to = (path) => BASE + path.replace(/^\//, "");

const PAGES = { "/work": "work", "/services": "services" };
const routeOf = (pathname) => PAGES[pathname.replace(BASE, "/").replace(/\/+$/, "")] || "home";

export function useRoute() {
  const [route, setRoute] = useState(() => routeOf(location.pathname));
  useEffect(() => {
    const sync = () => setRoute(routeOf(location.pathname));
    addEventListener("popstate", sync);
    addEventListener("site:navigate", sync);
    return () => {
      removeEventListener("popstate", sync);
      removeEventListener("site:navigate", sync);
    };
  }, []);
  return route;
}

/* Glide to an element (or the top), through Lenis when it's running */
export function scrollToTarget(hash, { immediate = false } = {}) {
  const el = hash && hash !== "#top" ? document.querySelector(hash) : null;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(el || 0, { immediate, duration: 1.4 });
  else if (el) el.scrollIntoView({ behavior: immediate ? "auto" : "smooth" });
  else scrollTo({ top: 0, behavior: immediate ? "auto" : "smooth" });
}

const LEAVE_MS = 450; // the old page fades out this long before the new one comes in

export function navigate(href) {
  const url = new URL(href, location.href);
  const next = routeOf(url.pathname);
  const now = routeOf(location.pathname);

  if (next === now) {
    if (url.hash !== location.hash) history.pushState(null, "", url);
    scrollToTarget(url.hash);
    return;
  }

  // Different page: fade the current one out, swap, start at the top (or at the #section).
  // The new page stays hidden until the photos on its first screen are in (loader.js).
  document.documentElement.classList.add("page-leaving");
  setTimeout(() => {
    history.pushState(null, "", url);
    holdNewPage(() => document.documentElement.classList.remove("page-leaving"));
    dispatchEvent(new Event("site:navigate"));
    requestAnimationFrame(() => {
      scrollToTarget(url.hash, { immediate: true });
      if (url.hash) requestAnimationFrame(() => scrollToTarget(url.hash, { immediate: true }));
    });
  }, LEAVE_MS);
}

/* One click listener for the whole site: same-site links go through navigate() */
export function useLinkInterceptor() {
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
      e.preventDefault();
      navigate(url.href);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}
