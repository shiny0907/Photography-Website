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
import Services from "./pages/Services.jsx";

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
      {/* #page is what fades between pages */}
      <div id="page" key={route}>
        {route === "work" ? <Work /> : route === "services" ? <Services /> : <Home />}
        <Footer />
      </div>
    </>
  );
}
