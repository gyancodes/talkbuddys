import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "Privacy Policy — How TalkBuddys Handles Your Data",
  description:
    "What data TalkBuddys collects when you make voice or video calls, how it is used, who it is shared with, how long it is kept, and the privacy rights you can exercise.",
  path: "/privacy-policy",
  name: "Privacy Policy",
} as const;

export default function PrivacyPolicy() {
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
        <h1 className="text-4xl font-black mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground mb-10">Last updated: May 31, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">1. Information We Collect</h2>
            <p>We collect information to provide and improve our services:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Account Information:</strong> Name, email, phone number, date of birth (for age verification), and profile photo</li>
              <li><strong>Identity Verification:</strong> Government-issued ID documents for companion verification</li>
              <li><strong>Payment Information:</strong> Razorpay transaction IDs and wallet balance (we do not store full payment card details)</li>
              <li><strong>Profile Information:</strong> Bio, interests, languages, gender, avatar, and pricing settings</li>
              <li><strong>Usage Data:</strong> Call history, duration, ratings, reviews, and platform interactions</li>
              <li><strong>Device Information:</strong> IP address, device model, operating system, browser type</li>
              <li><strong>Location Data:</strong> Approximate location derived from IP address</li>
              <li><strong>Communications:</strong> Messages sent through our support channels</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">2. How We Use Your Information</h2>
            <p>We use your information to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Create and manage your account</li>
              <li>Facilitate voice and video calls between users and companions</li>
              <li>Process payments, recharge wallets, and manage payouts</li>
              <li>Verify the identity and age of companions</li>
              <li>Match users with suitable companions based on preferences</li>
              <li>Monitor platform activity for safety, fraud, and policy violations</li>
              <li>Send service-related notifications and updates</li>
              <li>Improve our platform through analytics and research</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">3. Information Sharing</h2>
            <p>We do not sell your personal information. We may share data with:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Service Providers:</strong> Payment processors (Razorpay), cloud infrastructure, analytics providers, and communications tools</li>
              <li><strong>Companions:</strong> Your chosen name and profile details are visible to companions during calls</li>
              <li><strong>Legal Authorities:</strong> When required by law or to protect our rights and safety</li>
              <li><strong>Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">4. Data Security</h2>
            <p>We implement encryption in transit (TLS), secure storage practices, and access controls to protect your data. We conduct regular security audits. Despite these measures, no transmission over the Internet is completely secure.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">5. Data Retention</h2>
            <p>We retain your information for as long as your account is active and for a reasonable period afterward to comply with legal obligations, resolve disputes, and enforce agreements. Call history and transaction records are retained for at least 6 years for tax and compliance purposes.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">6. Your Rights</h2>
            <p>You have the right to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Access the personal data we hold about you</li>
              <li>Request correction of inaccurate data</li>
              <li>Request deletion of your data (subject to legal retention requirements)</li>
              <li>Export your data in a portable format</li>
              <li>Withdraw consent where processing is based on consent</li>
              <li>Lodge a complaint with the relevant data protection authority</li>
            </ul>
            <p className="mt-2">To exercise these rights, contact us at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">7. Cookies & Tracking</h2>
            <p>We use essential cookies for authentication and platform functionality. We also use analytics cookies to understand usage patterns. You can control cookie preferences through your browser settings. Third-party services such as Razorpay may use their own cookies.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">8. Children's Privacy</h2>
            <p>TalkBuddys is strictly for users aged 18 and above. We do not knowingly collect information from individuals under 18. If we discover that a minor has created an account, we will delete it immediately.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">9. International Data Transfers</h2>
            <p>Your data may be processed on servers located in India and other jurisdictions where our service providers operate. By using the Platform, you consent to such transfers.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">10. Changes to This Policy</h2>
            <p>We will notify you of material changes via email or in-app notification. Your continued use after changes take effect constitutes acceptance of the updated policy.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">11. Contact Us</h2>
            <p>For privacy-related inquiries, contact our Data Protection Officer at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
