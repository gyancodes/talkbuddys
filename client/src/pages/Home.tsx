import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { OnlineCompanions } from "@/components/landing/OnlineCompanions";
import { Features, HowItWorks } from "@/components/landing/Features";
import { CTA, Footer } from "@/components/landing/Footer";

export default function Home() {
  return (
    <div className="min-h-screen font-sans selection:bg-primary selection:text-white bg-background text-foreground transition-colors duration-300">
      <Nav />
      <Hero />
      <OnlineCompanions />
      <HowItWorks />
      <Features />
      <CTA />
      <Footer />
    </div>
  );
}
