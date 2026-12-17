import { useScrollSpin } from "./hooks/useScrollSpin.js";
import { useSmoothScroll } from "./hooks/useSmoothScroll.js";
import Nav from "./components/Nav.jsx";
import Hero from "./components/Hero.jsx";
import Expertise from "./components/Expertise.jsx";
import Process from "./components/Process.jsx";
import FeaturedWork from "./components/FeaturedWork.jsx";
import Footer from "./components/Footer.jsx";

export default function App() {
  useSmoothScroll();
  useScrollSpin();

  return (
    <>
      <Nav />
      <main id="top">
        <Hero />
        <Expertise />
        <Process />
        <FeaturedWork />
      </main>
      <Footer />
    </>
  );
}
