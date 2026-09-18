import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "Payment Policy — TalkBuddys Call Rates, Coins & Refunds",
  description:
    "How TalkBuddys billing works: 1 INR = 1 coin, per-minute voice and video call rates, Razorpay top-ups, live transaction history, refund eligibility and fraud protection.",
  path: "/payment-policy",
  name: "Payment Policy",
} as const;

export default function PaymentPolicy() {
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
        <h1 className="text-4xl font-black mb-2">Payment Policy</h1>
        <p className="text-muted-foreground mb-10">Last updated: May 31, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">1. Wallet System</h2>
            <p>TalkBuddys operates on a wallet-based payment system. All users have a wallet that stores funds for use on the platform. Funds can be added through various payment methods and are deducted in real-time during voice and video calls based on the companion's per-minute rate.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">2. Adding Funds</h2>
            <p>Users can add funds to their wallet using the following methods:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Razorpay (credit/debit cards, UPI, net banking, wallets)</li>
              <li>Other payment methods as introduced from time to time</li>
            </ul>
            <p className="mt-2">Minimum recharge amounts may apply. All transactions are processed in INR (Indian Rupees).</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">3. Call Charges &amp; Coin Value</h2>
            <p>TalkBuddys operates on a coin-based wallet where <strong>1 INR = 1 coin</strong>. Funds can be added through various payment methods and are deducted in real time from the caller's wallet during voice and video calls.</p>
            <p className="mt-2">The per-minute rates displayed on the app are <strong>promotional rates</strong> and are marked with an asterisk (*). These are intended to help users compare options quickly. The <strong>actual per-minute charge</strong> deducted from your wallet is as follows:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Voice calls — <strong>₹1*/min</strong> shown (promotional) | Actual charge: <strong>₹4/min (4 coins)</strong></li>
              <li>Video calls — <strong>₹5*/min</strong> shown (promotional) | Actual charge: <strong>₹10/min (10 coins)</strong></li>
            </ul>
            <p className="mt-2">Charges are calculated in real time and deducted from the caller's wallet as the call progresses. The actual charge for each completed call is shown in the call summary and your transaction history. By initiating a call, you agree to the actual per-minute charges set out above and in the Terms of Use.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">4. Refund Policy</h2>
            <p>Refunds are considered on a case-by-case basis. Circumstances where refunds may be granted include:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Technical failures that prevent call completion</li>
              <li>Duplicate transactions</li>
              <li>Unauthorized account access</li>
            </ul>
            <p className="mt-2">Refunds are not provided for: completed calls, change of mind, dissatisfaction with conversation content (which should be addressed through our rating and reporting system). Refund requests must be submitted within 7 days of the transaction.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">5. Dispute Resolution</h2>
            <p>If you believe there has been an error in billing or a transaction dispute, contact our support team at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>. We will investigate and respond within 5-7 business days.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">6. Fraud Prevention</h2>
            <p>We employ fraud detection measures to protect users and companions. Suspicious activity including chargebacks, unauthorized transactions, or attempts to manipulate the payment system will result in account suspension and legal action where appropriate.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">7. Currency &amp; Taxes</h2>
            <p>All transactions are in INR (Indian Rupees). Users and companions are responsible for any applicable taxes on their transactions. TalkBuddys may be required to collect and remit taxes as per applicable laws. GST or other indirect taxes will be applied to platform fees where required.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">8. Payment Security</h2>
            <p>All payment processing is handled by Razorpay, a PCI-DSS compliant payment gateway. We do not store full card numbers or banking details on our servers. We use industry-standard encryption for all financial data in transit.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">9. Changes to This Policy</h2>
            <p>We may update this Payment Policy from time to time. Users and companions will be notified of material changes via email or in-app notification at least 7 days before changes take effect.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">10. Contact</h2>
            <p>For payment-related inquiries, contact us at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
