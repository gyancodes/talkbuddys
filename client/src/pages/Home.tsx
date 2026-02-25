import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { Features, HowItWorks } from "@/components/landing/Features";
import { Pricing } from "@/components/landing/Pricing";
import { CTA, Footer } from "@/components/landing/Footer";

export default function Home() {
  return (
    <div className="min-h-screen font-sans selection:bg-primary selection:text-white bg-background text-foreground transition-colors duration-300">
      <Nav />
      <Hero />
      <HowItWorks />
      <Features />
      <Pricing />
      <CTA />
      <Footer />
    </div>
  );
}
