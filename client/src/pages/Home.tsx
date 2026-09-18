import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { OnlineCompanions } from "@/components/landing/OnlineCompanions";
import { Features, HowItWorks, Moments } from "@/components/landing/Features";
import { Pricing } from "@/components/landing/Pricing";
import { Faq, FAQ_ITEMS } from "@/components/landing/Faq";
import { CTA, Footer } from "@/components/landing/Footer";
import { SITE, faqJsonLd, useSeo } from "@/lib/seo";

export default function Home() {
  // The site-wide Organization/WebSite/SoftwareApplication/WebPage graph is
  // declared statically in index.html; here we only add page-specific markup.
  useSeo({
    title: SITE.defaultTitle,
    description: SITE.defaultDescription,
    path: "/",
    jsonLd: faqJsonLd([...FAQ_ITEMS]),
  });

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
        <Faq />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
