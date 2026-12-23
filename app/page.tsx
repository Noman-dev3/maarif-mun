export const metadata = { alternates: { canonical: "https://maarifmun.org/" } };
import CinematicIntro from "@/components/intro/CinematicIntro";
import { Fees, Resources } from "@/components/site/Resources";
import Header from "@/components/site/Header";
import { AboutUs, Ambassador, EventHighlights, Faq, Footer, Overview } from "@/components/site/Sections";
import Committees from "@/components/site/Committees";
import Awards from "@/components/site/Awards";
import Schedule from "@/components/site/Schedule";
import Registration from "@/components/site/Registration";
import Contact from "@/components/site/Contact";
import { SiteProvider } from "@/lib/site";

export default function Home() {
  return (
    <SiteProvider>
      <a href="#about" className="sr-only z-[80] rounded-full bg-white px-4 py-3 font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <Header />
      <main id="top">
        <CinematicIntro />
        <Overview />
        <AboutUs />
        <Committees />
        <Awards />
        <EventHighlights />
        <Schedule />
        <Fees />
        <Ambassador />
        <Registration />
        <Resources />
        <Faq />
        <Contact />
      </main>
      <Footer />
    </SiteProvider>
  );
}
