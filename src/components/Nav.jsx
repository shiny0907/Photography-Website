export default function Nav() {
  return (
    <header className="nav wrap">
      <a href="#top" className="nav__logo">LP</a>
      <nav className="nav__links" aria-label="Primary">
        <a href="#top" className="is-active">Home</a>
        <a href="#work">Work</a>
        <a href="#services">Services</a>
      </nav>
      <a href="#contact" className="nav__contact">Contact</a>
    </header>
  );
}
