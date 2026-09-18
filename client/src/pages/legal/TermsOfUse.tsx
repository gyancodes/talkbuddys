import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "Terms of Use — TalkBuddys",
  description:
    "The rules for using TalkBuddys: eligibility, account registration, acceptable conduct, wallet and payments, companion obligations, and how we suspend accounts that break the rules.",
  path: "/terms-of-use",
  name: "Terms of Use",
} as const;

export default function TermsOfUse() {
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
        <h1 className="text-4xl font-black mb-2">Terms of Use</h1>
        <p className="text-muted-foreground mb-10">Last updated: May 31, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">1. Acceptance of Terms</h2>
            <p>By accessing or using TalkBuddys ("the Platform"), you agree to be bound by these Terms of Use. If you do not agree, do not use the Platform. These terms constitute a legally binding agreement between you ("User") and TalkBuddys.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">2. Eligibility</h2>
            <p>You must be at least 18 years old to use TalkBuddys. By creating an account, you represent that you are 18 or older. We reserve the right to verify your age and suspend accounts found to be in violation.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">3. Account Registration</h2>
            <p>You are responsible for maintaining the confidentiality of your account credentials. You must provide accurate, current, and complete information during registration. You may not create multiple accounts, share accounts, or use another person's account.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">4. Platform Services</h2>
            <p>TalkBuddys connects users with companions for voice and video conversations. Per-minute rates displayed on the app are promotional and marked with an asterisk (*); the actual per-minute charge deducted from the caller's wallet is ₹4 for voice calls and ₹10 for video calls (1 INR = 1 coin), as set out in the Payment Policy. We facilitate payments but are not a party to the conversation itself. We reserve the right to set platform fees and modify pricing at any time with notice.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">5. Wallet & Payments</h2>
            <p>All transactions on the Platform are processed through your TalkBuddys wallet. You may add funds via Razorpay or other supported payment methods. Call charges and platform fees are processed through the wallet system. Refund requests are handled on a case-by-case basis. Fraudulent transactions will result in immediate account suspension.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">6. User Conduct</h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Engage in harassment, hate speech, or abusive behavior</li>
              <li>Share explicit, obscene, or adult content</li>
              <li>Impersonate others or provide false information</li>
              <li>Attempt to manipulate the platform, including fake reviews or ratings</li>
              <li>Engage in any illegal activity through the Platform</li>
              <li>Record, screenshot, or distribute call content without explicit consent</li>
              <li>Use automated scripts, bots, or scrapers</li>
              <li>Attempt to circumvent payment systems or fees</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">7. Companion Obligations</h2>
            <p>Companions agree to provide their services professionally and respectfully. Companions must be verified adults, maintain accurate profile information, and honor their stated availability and rates. Failure to meet these obligations may result in removal from the Platform.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">8. Intellectual Property</h2>
            <p>The TalkBuddys name, logo, design, and platform code are our proprietary intellectual property. You may not copy, modify, distribute, or create derivative works without our express written permission. User-generated content such as profile information and reviews remains the property of the user, who grants us a license to display it on the Platform.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">9. Privacy & Data</h2>
            <p>Your use of the Platform is governed by our Privacy Policy, which explains how we collect, use, and protect your personal data. We implement appropriate security measures, but no online service is completely secure. You are responsible for protecting your own device and account.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">10. Limitation of Liability</h2>
            <p>TalkBuddys is provided "as is" without warranties of any kind. We are not liable for any indirect, incidental, or consequential damages arising from your use of the Platform, including but not limited to loss of funds, emotional distress, or dissatisfaction with companion services. Our total liability shall not exceed the amount you have paid to us in the 12 months preceding the claim.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">11. Termination</h2>
            <p>We reserve the right to suspend or terminate accounts that violate these terms, engage in fraudulent activity, or harm the TalkBuddys community. You may delete your account at any time through your account settings. Upon termination, any remaining wallet balance will be refunded per our refund policy, subject to applicable fees.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">12. Modifications</h2>
            <p>We may update these terms from time to time. Material changes will be notified via email or in-app notice. Continued use after changes constitutes acceptance of the revised terms.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">13. Governing Law</h2>
            <p>These terms are governed by the laws of India. Any disputes shall be resolved through binding arbitration in Bangalore, India, unless otherwise required by applicable law.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">14. Contact</h2>
            <p>For questions about these terms, contact us at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
