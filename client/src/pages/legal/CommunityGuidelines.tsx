import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";

export default function CommunityGuidelines() {
  return (
    <div className="min-h-screen font-sans bg-background text-foreground">
      <Nav />
      <main className="pt-32 pb-20 px-8 md:px-16 lg:px-24 max-w-4xl mx-auto">
        <h1 className="text-4xl font-black mb-2">Community Guidelines</h1>
        <p className="text-muted-foreground mb-10">Last updated: May 31, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Our Mission</h2>
            <p>TalkBuddys is a platform for genuine human connection through voice and video conversations. We believe in fostering a community built on respect, empathy, and authentic interactions. These guidelines help us maintain a safe and welcoming environment for everyone.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Be Respectful</h2>
            <p>Treat every person on TalkBuddys with dignity and respect. Harassment, hate speech, bullying, discrimination, or any form of abusive behavior will not be tolerated. This includes comments based on race, ethnicity, religion, gender, sexual orientation, age, disability, or any other personal characteristic.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">No Explicit or Adult Content</h2>
            <p>TalkBuddys is strictly a non-adult platform. The following are prohibited:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Sexual content, nudity, or sexually suggestive behavior during calls</li>
              <li>Profiles with explicit images or sexually suggestive descriptions</li>
              <li>Solicitation of sexual services or arrangements</li>
              <li>Sharing of pornographic or obscene material</li>
              <li>Engaging in sexual acts on camera</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Authenticity Matters</h2>
            <p>Be yourself. Impersonating others, using fake identities, or misrepresenting your age, gender, or intentions is strictly prohibited. All companions go through a verification process to ensure they are who they claim to be. Users are encouraged to report suspicious profiles.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Privacy & Consent</h2>
            <p>Respect others' privacy:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Do not record, screenshot, or capture call content without explicit consent from all participants</li>
              <li>Do not share personal information of other users outside the platform</li>
              <li>Do not share contact details to bypass the platform</li>
              <li>Respect when someone does not want to continue a conversation</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">No Harassment or Stalking</h2>
            <p>Repeated unwanted contact, stalking, intimidating behavior, or creating multiple accounts to contact someone who has declined or blocked you is prohibited. If someone says no or asks you to stop, respect their wishes immediately.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">No Illegal Activity</h2>
            <p>TalkBuddys may not be used for any illegal purpose, including but not limited to: fraud, money laundering, drug transactions, human trafficking, or any activity that violates applicable laws in India or your jurisdiction.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Reporting Violations</h2>
            <p>If you experience or witness a violation of these guidelines:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Use the in-app block and report features</li>
              <li>Contact our moderation team at <a href="mailto:safety@talkbuddys.com" className="text-primary hover:underline">safety@talkbuddys.com</a></li>
              <li>Provide as much detail as possible, including timestamps and user IDs</li>
            </ul>
            <p className="mt-2">All reports are reviewed within 24 hours by our moderation team. We take every report seriously and maintain confidentiality for reporters.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Enforcement</h2>
            <p>Violations of these guidelines result in actions ranging from warnings to immediate permanent suspension. The severity of the action depends on the nature and frequency of the violation. We reserve the right to report serious violations to law enforcement authorities. Users who are suspended may appeal by contacting our support team.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Keep It Safe</h2>
            <p>Protect your personal information. Never share financial details, passwords, or identification documents with other users. If someone asks for this information, report them immediately. Remember that you are in control of your experience on TalkBuddys - you can end any conversation at any time.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Be Kind</h2>
            <p>Above all, remember that every person on TalkBuddys is a human being with feelings. A little kindness goes a long way. Engage with an open mind, listen actively, and contribute to making TalkBuddys a positive space for meaningful connection.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Questions?</h2>
            <p>If you have any questions about these guidelines, contact us at <a href="mailto:community@talkbuddys.com" className="text-primary hover:underline">community@talkbuddys.com</a>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
