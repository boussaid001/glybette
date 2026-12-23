import { useEffect } from "react";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { Strip } from "./Strip";
import { Features } from "./Features";
import { Ecosystem } from "./Ecosystem";
import { UseCases } from "./UseCases";
import { Gallery } from "./Gallery";
import { Connect } from "./Connect";
import { FinalCTA } from "./FinalCTA";
import { Footer } from "./Footer";
import "./landing.css";

export function LandingPage() {
  useEffect(() => {
    document.title = "Glybette — the canvas that keeps up with your ideas";
    const els = document.querySelectorAll(".lp-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="lp">
      <Nav />
      <main>
        <Hero />
        <Strip />
        <Features />
        <Ecosystem />
        <UseCases />
        <Gallery />
        <Connect />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
