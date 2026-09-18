import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "CSAE Policy — Child Safety on TalkBuddys",
  description:
    "TalkBuddys' zero-tolerance policy on child sexual abuse and exploitation: prevention, detection, reporting to the authorities, and the action taken against offending accounts.",
  path: "/csae-policy",
  name: "CSAE Policy",
} as const;

export default function CSAEPolicy() {
  useSeo({
    title: SEO.title,
    description: SEO.description,
    path: SEO.path,
    jsonLd: legalPageJsonLd(SEO),
  });

  return (
    <div className="min-h-screen font-sans bg-background text-foreground">
      <Nav />
      <main className="pt-32 pb-20 px-8 md:px-16 lg:px-24 max-w-4xl mx-auto">
        <h1 className="text-4xl font-black mb-2">Child Sexual Abuse and Exploitation (CSAE) Policy</h1>
        <p className="text-muted-foreground mb-2">Last updated: July 22, 2026</p>
        <p className="text-muted-foreground mb-10">
          TalkBuddys has a <strong>zero-tolerance policy</strong> toward any form of child sexual abuse or exploitation (CSAE).
        </p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">1. Our Commitment</h2>
            <p>
              TalkBuddys strictly prohibits any content, behaviour, or activity that involves, promotes, or facilitates
              child sexual abuse or exploitation. This includes but is not limited to:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Child sexual abuse material (CSAM) in any form — images, videos, text, or audio</li>
              <li>Sexualized content involving minors, even if digitally created or AI-generated</li>
              <li>Grooming, solicitation, or any attempt to engage a minor in sexual activity</li>
              <li>Sharing links or resources that lead to CSAM</li>
              <li>Any behaviour that places minors at risk of exploitation or harm</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">2. Age Verification</h2>
            <p>
              TalkBuddys is strictly for users aged 18 and above. We enforce this through:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Age verification during account registration requiring date of birth</li>
              <li>Identity document verification for companions (government-issued ID check)</li>
              <li>AI-based age estimation technology to detect underage users</li>
              <li>Immediate removal of accounts suspected to belong to minors</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">3. Detection & Prevention</h2>
            <p>We employ a multi-layered approach to detect and prevent CSAE:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>AI-Based Detection:</strong> Machine learning models scan content, chats, and call patterns for signs of CSAE in real-time</li>
              <li><strong>Human Moderation:</strong> Our 24/7 moderation team reviews flagged content and accounts</li>
              <li><strong>Hash Matching:</strong> We use industry-standard hash databases (e.g., PhotoDNA, NCMEC) to detect known CSAM</li>
              <li><strong>Proactive Monitoring:</strong> Suspicious behaviour patterns are identified and investigated proactively</li>
              <li><strong>Device Fingerprinting:</strong> Prevents banned users from re-registering with new accounts</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">4. Reporting & Enforcement</h2>
            <p>When CSAE content or behaviour is detected or reported:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>The offending account is immediately and permanently banned</li>
              <li>All associated data is preserved for investigation</li>
              <li>Incidents are reported to law enforcement authorities, including the National Cyber Crime Reporting Portal (<a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">cybercrime.gov.in</a>) and local police</li>
              <li>Incidents are reported to the National Center for Missing & Exploited Children (NCMEC) as applicable</li>
              <li>IP addresses, device information, and evidence logs are shared with investigating authorities</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">5. User Reporting</h2>
            <p>Users can report suspected CSAE content or behaviour through:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>In-app report feature available on every profile and during calls</li>
              <li>Email: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>Grievance Officer: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
            </ul>
            <p className="mt-2">All reports are treated as urgent and investigated within 24 hours.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">6. Compliance with Laws</h2>
            <p>
              TalkBuddys complies with all applicable laws regarding child protection, including:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>The Protection of Children from Sexual Offences (POCSO) Act, 2012</li>
              <li>The Information Technology Act, 2000 and its amendments</li>
              <li>The Bharatiya Nyaya Sanhita, 2023</li>
              <li>International frameworks including the UN Convention on the Rights of the Child</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">7. Contact</h2>
            <p>
              For questions about this policy or to report a concern, contact our Trust &amp; Safety team:
            </p>
            <ul className="list-disc pl-6 mt-2">
              <li>Email: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>Grievance Officer: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>National Cyber Crime Reporting Portal: <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">cybercrime.gov.in</a></li>
              <li>Child Helpline: 1098 (Government of India)</li>
            </ul>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
