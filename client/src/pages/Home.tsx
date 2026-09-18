import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { OnlineCompanions } from "@/components/landing/OnlineCompanions";
import { Features, HowItWorks, Moments } from "@/components/landing/Features";
import { Pricing } from "@/components/landing/Pricing";
import { CTA, Footer } from "@/components/landing/Footer";

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background font-sans text-foreground antialiased selection:bg-primary selection:text-white">
      <Nav />
      <main>
        <Hero />
        <OnlineCompanions />
        <HowItWorks />
        <Moments />
        <Features />
        <Pricing />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
