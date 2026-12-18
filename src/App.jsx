import { useScrollSpin } from "./hooks/useScrollSpin.js";
import { useSmoothScroll } from "./hooks/useSmoothScroll.js";
import { useLinkInterceptor, useRoute } from "./router.js";
import Nav from "./components/Nav.jsx";
import Hero from "./components/Hero.jsx";
import Expertise from "./components/Expertise.jsx";
import Process from "./components/Process.jsx";
import FeaturedWork from "./components/FeaturedWork.jsx";
import Footer from "./components/Footer.jsx";
import Work from "./pages/Work.jsx";

function Home() {
  return (
    <main id="top">
      <Hero />
      <Expertise />
      <Process />
      <FeaturedWork />
    </main>
  );
}

export default function App() {
  useSmoothScroll();
  useScrollSpin();
  useLinkInterceptor();
  const route = useRoute();

  return (
    <>
      <Nav route={route} />
      {/* #page is what fades between pages and what the photo viewer "pushes into" */}
      <div id="page" key={route}>
        {route === "work" ? <Work /> : <Home />}
        <Footer />
      </div>
    </>
  );
}
