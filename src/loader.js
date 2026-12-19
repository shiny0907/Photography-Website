/*
  The loading screen. Its markup and styles live in index.html, so it covers the page from
  the very first frame: a big counter bottom right (000 to 100) and the asterisk in the middle,
  turning clockwise as the count goes up. At 100 the screen lifts off, taking both with it.
  On the first visit it always plays (at least INTRO_MS). It waits for the photos on the
  first screen (and the fonts) too, so no one ever sees an
  empty photo slot.

  Every page change waits the same way (router.js): the new page stays hidden until its
  first-screen photos are in, and if that takes more than a moment the screen comes back.

  Reveals and below-the-fold photos wait for whenPageReady(), so the text rises as the
  screen lifts, and the first-screen photos get the connection to themselves.
*/
const MAX_WAIT_MS = 8000; // never hold a page longer than this, even on a very slow line
const SHOW_AFTER_MS = 250; // on a page change, only bring the screen back if it's not quick
const INTRO_MS = 1800; // on the first visit the count always plays at least this long
const LIFT_MS = 900;

// First visit: the page isn't ready until the screen lifts (set before React renders)
let markReady;
let ready = new Promise((r) => (markReady = r));
export const whenPageReady = () => ready;

const loader = () => document.getElementById("loader");

const onFirstScreen = (img) => {
  if (!img.getAttribute("src")) return false; // not asked for yet (waits for the page)
  const r = img.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};

const arrived = (img) =>
  img.complete && img.naturalWidth
    ? img.decode().catch(() => {})
    : new Promise((done) => {
        img.addEventListener("load", () => img.decode().catch(() => {}).then(done), { once: true });
        img.addEventListener("error", done, { once: true });
      });

/*
  Waits for the fonts and every photo now on screen (or MAX_WAIT_MS). `progress` hears
  the share that has arrived, 0 to 1, as it goes.
*/
function firstScreenIn(progress = () => {}) {
  return new Promise((resolve) =>
    // a few frames, so the new page has rendered, laid out and scrolled to its #section
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const waits = [
            document.fonts ? document.fonts.ready : Promise.resolve(),
            ...[...document.images].filter(onFirstScreen).map(arrived),
          ];
          let got = 0;
          waits.forEach((w) => w.then(() => progress(++got / waits.length)));
          const timeout = new Promise((r) => setTimeout(r, MAX_WAIT_MS));
          Promise.race([Promise.all(waits), timeout]).then(resolve);
        })
      )
    )
  );
}

const ROLL = { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

/* The digits: each column rolls, the new digit rising in from below as the old one leaves upward */
function makeDigits(count) {
  const cols = [...count.querySelectorAll(".loader__digit")];
  let cur = cols.map(() => null);
  const show = (n) => {
    const str = String(n).padStart(3, "0");
    cols.forEach((col, i) => {
      const d = str[i];
      if (d === cur[i]) return;
      const old = col.lastElementChild;
      const span = document.createElement("span");
      span.textContent = d;
      col.appendChild(span);
      if (old) {
        span.animate([{ transform: "translateY(100%)" }, { transform: "none" }], ROLL);
        old.animate([{ transform: "none" }, { transform: "translateY(-100%)" }], { ...ROLL, fill: "forwards" })
          .finished.then(() => old.remove(), () => old.remove());
      }
      cur[i] = d;
    });
  };
  show.reset = () => {
    cols.forEach((c) => c.replaceChildren());
    cur = cols.map(() => null);
  };
  return show;
}

/*
  The counter and the turning asterisk. The count creeps up on its own while waiting
  (so it never looks stuck), runs ahead as photos arrive, and only reaches 100 once
  everything is in. The asterisk turns clockwise in the middle the whole time (a CSS animation in index.html).
*/
function runCounter(el) {
  const count = el.querySelector(".loader__count");
  const digits = makeDigits(count);
  digits.reset();
  let shown = 0;
  let share = 0;
  let finished = false;
  let frame;
  let onDone;
  let lastDigits = 0;
  let t0 = null;

  const tick = (now) => {
    // creep toward 92 while waiting (a few points a second, so it never sits still),
    // jumping ahead with every photo that lands
    t0 ??= now;
    const goal = finished ? 100 : Math.min(92, 18 + share * 40 + Math.min(34, ((now - t0) / 1000) * 16));
    shown += (goal - shown) * (finished ? 0.12 : 0.03);
    const done = finished && shown > 99.6;
    if (done) shown = 100;
    if (now - lastDigits > 70 || done) {
      digits(Math.floor(shown));
      lastDigits = now;
    }
    if (done) return setTimeout(onDone, 220);
    frame = requestAnimationFrame(tick);
  };

  digits(0);
  frame = requestAnimationFrame(tick);
  return {
    progress: (v) => (share = v),
    show: () => {
      el.classList.add("is-counting");
    },
    finish: () =>
      new Promise((r) => {
        finished = true;
        onDone = r;
      }),
    stop: () => cancelAnimationFrame(frame),
  };
}

/*
  No scrolling while the screen is up. The wheel, touch and keys are stopped before
  anything else hears them (smooth scrolling included), so the page sits still behind
  it and its scrollbar doesn't jump away and back.
*/
const SCROLL_KEYS = new Set([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);
const swallow = (e) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};
const swallowKey = (e) => {
  if (SCROLL_KEYS.has(e.key) && !e.target.closest?.("input, textarea, [contenteditable]")) swallow(e);
};
let locked = false;
function lockScroll(on) {
  if (on === locked) return;
  locked = on;
  document.documentElement.classList.toggle("is-loading", on);
  const opts = { capture: true, passive: false };
  const m = on ? addEventListener : removeEventListener;
  m("wheel", swallow, opts);
  m("touchmove", swallow, opts);
  m("keydown", swallowKey, opts);
}

function lift(el) {
  lockScroll(false);
  el.classList.add("is-lifting");
  clearTimeout(lift.timer);
  lift.timer = setTimeout(() => el.classList.add("is-gone"), LIFT_MS);
}

/* Brings the screen straight back (no transition) */
function cover(el) {
  lockScroll(true);
  clearTimeout(lift.timer);
  el.style.transition = "none";
  el.classList.remove("is-lifting", "is-gone");
  void el.offsetWidth;
  el.style.transition = "";
}

// The counter is set in the site's display font; it only shows once that font is in
function whenDisplayFont(el) {
  document.fonts
    ?.load(`800 100px "Bricolage Grotesque"`)
    .then(() => el.classList.add("has-font"), () => el.classList.add("has-font"));
}

/* First visit: the screen is already up from index.html */
export function liftLoader() {
  const el = loader();
  if (!el) {
    document.documentElement.classList.remove("is-loading");
    return markReady();
  }
  lockScroll(true);
  whenDisplayFont(el);
  const counter = runCounter(el);
  counter.show();
  // the intro: it always counts all the way, however fast the photos come in
  const intro = new Promise((r) => setTimeout(r, INTRO_MS));
  Promise.all([firstScreenIn(counter.progress), intro]).then(async () => {
    await counter.finish();
    lift(el);
    markReady();
  });
}

/*
  A page change. Call right before the new page renders; `reveal` shows it (router.js
  takes the fade-out class off). Resolves once the new page is showing.
*/
export function holdNewPage(reveal) {
  ready = new Promise((r) => (markReady = r));
  const el = loader();
  let counter = null;
  const slow = setTimeout(() => {
    if (!el) return;
    cover(el);
    counter = runCounter(el);
    counter.show();
  }, SHOW_AFTER_MS);
  return firstScreenIn((s) => counter?.progress(s)).then(async () => {
    clearTimeout(slow);
    if (counter) {
      await counter.finish();
    }
    reveal();
    if (counter) lift(el);
    markReady();
  });
}
