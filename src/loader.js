/*
  The loading screen. Its markup and styles live in index.html, so it covers the page from
  the very first frame: a big counter bottom left (000 to 100) and the asterisk bottom right,
  climbing the right edge and turning as the count goes up. At 100 the screen lifts off.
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

const lerp = (a, b, t) => a + (b - a) * t;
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
  Where the asterisk at the end of LOREN PIERCE sits once the name has risen into place
  (its rise hasn't played yet, so its offset is taken off while measuring). null when
  this page has no name on its first screen.
*/
function nameStar() {
  const star = document.querySelector(".hero__star");
  if (!star) return null;
  const fit = star.closest(".fit") || star.parentElement;
  const { transform, transition } = fit.style;
  fit.style.transition = "none";
  fit.style.transform = "none";
  const r = star.getBoundingClientRect();
  fit.style.transform = transform;
  void fit.offsetWidth;
  fit.style.transition = transition;
  if (!r.width || r.bottom < 0 || r.top > innerHeight) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width };
}

/*
  The counter and the climbing asterisk. The count creeps up on its own while waiting
  (so it never looks stuck), runs ahead as photos arrive, and only reaches 100 once
  everything is in. The asterisk climbs the right edge with it, turning clockwise, and
  at 100 lands on the asterisk at the end of the name (or the top right corner), two
  full turns later so its arms line up.
*/
function runCounter(el) {
  const count = el.querySelector(".loader__count");
  const star = document.getElementById("loader-star");
  const digits = makeDigits(count);
  digits.reset();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let shown = 0;
  let share = 0;
  let finished = false;
  let frame;
  let onDone;
  let lastDigits = 0;
  let target = null;
  let n = 0;
  let t0 = null;

  const place = (p) => {
    if (!star) return;
    const c = count.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(count).fontSize);
    // look for the name's asterisk now and then: the name re-sizes itself as its font loads
    if (n++ % 12 === 0 || p >= 1) target = nameStar();
    // one size the whole way: the size of the asterisk it lands on
    const size = target ? target.size : fs * 0.5;
    const edge = c.left; // the page's side spacing
    const from = { x: innerWidth - edge - size / 2, y: c.bottom - size / 2 };
    const to = target || { x: from.x, y: edge + size / 2 };
    const x = lerp(from.x, to.x, p);
    const y = lerp(from.y, to.y, p);
    const k = size / 100;
    const turn = reduced ? 0 : p * 720;
    star.style.transform = `translate3d(${(x - 50).toFixed(2)}px, ${(y - 50).toFixed(2)}px, 0) scale(${k.toFixed(4)}) rotate(${turn.toFixed(2)}deg)`;
  };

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
    place(shown / 100);
    if (done) return setTimeout(onDone, 220);
    frame = requestAnimationFrame(tick);
  };

  digits(0);
  star?.classList.remove("is-gone");
  place(0);
  frame = requestAnimationFrame(tick);
  return {
    progress: (v) => (share = v),
    show: () => {
      el.classList.add("is-counting");
      star?.classList.add("is-counting");
    },
    finish: () =>
      new Promise((r) => {
        finished = true;
        onDone = r;
      }),
    stop: () => cancelAnimationFrame(frame),
    landedOnName: () => !!target,
  };
}

/*
  After the lift: if the asterisk landed on the name, it stays put until the name has
  risen in around it, then hands over to the real one (or sooner, once you scroll).
  Otherwise it just fades.
*/
const HANDOVER_MS = 1700;
function settleStar(onName) {
  const star = document.getElementById("loader-star");
  if (!star) return;
  const hand = () => {
    document.documentElement.classList.remove("star-standin");
    star.classList.remove("is-counting");
    star.classList.add("is-gone");
    removeEventListener("scroll", hand);
  };
  if (!onName) {
    star.classList.remove("is-counting");
    return setTimeout(() => star.classList.add("is-gone"), 300);
  }
  document.documentElement.classList.add("star-standin");
  addEventListener("scroll", hand, { passive: true, once: true });
  setTimeout(hand, HANDOVER_MS);
}

function lift(el) {
  el.classList.add("is-lifting");
  clearTimeout(lift.timer);
  lift.timer = setTimeout(() => el.classList.add("is-gone"), LIFT_MS);
}

/* Brings the screen straight back (no transition) */
function cover(el) {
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
  if (!el) return markReady();
  whenDisplayFont(el);
  const counter = runCounter(el);
  counter.show();
  // the intro: it always counts all the way, however fast the photos come in
  const intro = new Promise((r) => setTimeout(r, INTRO_MS));
  Promise.all([firstScreenIn(counter.progress), intro]).then(async () => {
    await counter.finish();
    if (counter.landedOnName()) document.documentElement.classList.add("star-standin");
    settleStar(counter.landedOnName());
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
      if (counter.landedOnName()) document.documentElement.classList.add("star-standin");
      settleStar(counter.landedOnName());
    }
    reveal();
    if (counter) lift(el);
    markReady();
  });
}
