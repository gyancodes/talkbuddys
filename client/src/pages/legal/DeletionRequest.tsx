import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "Delete Your TalkBuddys Account — Data Deletion Request",
  description:
    "How to request deletion of your TalkBuddys account and personal data: what is deleted, which records are retained for tax and compliance, and how long processing takes.",
  path: "/deletion-request",
  name: "Account Deletion Request",
} as const;

export default function DeletionRequest() {
  useSeo({
    title: SEO.title,
    description: SEO.description,
    path: SEO.path,
    jsonLd: legalPageJsonLd(SEO),
  });

  return (
    <div className="min-h-screen font-sans bg-background text-foreground">
      <Nav />
      <main className="pt-32 pb-20 px-8 md:px-16 lg:px-24 max-w-2xl mx-auto">
        <h1 className="text-4xl font-black mb-2">Account Deletion Request</h1>
        <p className="text-muted-foreground mb-10">
          If you wish to permanently delete your TalkBuddys account and associated data, please follow the instructions below.
        </p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section className="p-6 border-2 border-border bg-card shadow-[4px_4px_0px_0px_hsl(var(--border))]">
            <h2 className="text-lg font-bold text-foreground mb-3">How to Request Deletion</h2>
            <ol className="list-decimal pl-5 space-y-3">
              <li>
                <strong>Open the TalkBuddys app</strong> and log in to your account.
              </li>
              <li>
                Go to <strong>Settings → Account → Delete Account</strong>.
              </li>
              <li>
                Submit the deletion request with an optional reason.
              </li>
              <li>
                Our admin team will review your request and process it within 7 business days.
              </li>
            </ol>
          </section>

          <section className="p-6 border-2 border-border bg-card shadow-[4px_4px_0px_0px_hsl(var(--border))]">
            <h2 className="text-lg font-bold text-foreground mb-3">What Gets Deleted</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>Your profile information (name, bio, photo, phone, address)</li>
              <li>Your account email and personal identifiers</li>
              <li>Wallet balance and earnings data</li>
              <li>Verification documents</li>
            </ul>
          </section>

          <section className="p-6 border-2 border-border bg-card shadow-[4px_4px_0px_0px_hsl(var(--border))]">
            <h2 className="text-lg font-bold text-foreground mb-3">What Is Retained</h2>
            <p className="mb-2">Certain records are retained for legal and compliance purposes:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Transaction history (required for tax and financial compliance, retained for 6 years)</li>
              <li>Call logs and session records (anonymized)</li>
              <li>Audit logs of admin actions</li>
            </ul>
            <p className="mt-3">
              These retained records will be anonymized and no longer linked to your personal identity.
            </p>
          </section>

          <section className="p-6 border-2 border-border bg-card shadow-[4px_4px_0px_0px_hsl(var(--border))]">
            <h2 className="text-lg font-bold text-foreground mb-3">Processing Time</h2>
            <p>
              Deletion requests are reviewed and processed within <strong>7 business days</strong> of submission.
              You will be notified via email once the deletion is complete.
            </p>
          </section>

          <section className="p-6 border-2 border-border bg-card shadow-[4px_4px_0px_0px_hsl(var(--border))]">
            <h2 className="text-lg font-bold text-foreground mb-3">Need Help?</h2>
            <p>
              If you are unable to submit a deletion request through the app, please email us at{" "}
              <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>{" "}
              with the subject line &quot;Account Deletion Request&quot; from the email address associated with your account.
              Include your registered phone number or user ID for verification.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
