import { useEffect } from "react";
import type { ReactNode } from "react";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { Strip } from "./Strip";
import { Features } from "./Features";
import { Ecosystem } from "./Ecosystem";
import { Automation } from "./Automation";
import { Gallery } from "./Gallery";
import { Connect } from "./Connect";
import { Pricing } from "./Pricing";
import { FinalCTA } from "./FinalCTA";
import { Footer } from "./Footer";
import "./landing.css";

type LandingPageProps = {
  productPreview: ReactNode;
};

export function LandingPage({ productPreview }: LandingPageProps) {
  useEffect(() => {
    document.title = "Glybette · a fast canvas for visual work";
  }, []);

  return (
    <div className="lp">
      <a className="lp-skip" href="#main">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Hero productPreview={productPreview} />
        <Strip />
        <Features />
        <Ecosystem />
        <Automation />
        <Gallery />
        <Connect />
        <Pricing />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
