import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";

export default function Safety() {
  return (
    <div className="min-h-screen font-sans bg-background text-foreground">
      <Nav />
      <main className="pt-32 pb-20 px-8 md:px-16 lg:px-24 max-w-4xl mx-auto">
        <h1 className="text-4xl font-black mb-2">Safety Center</h1>
        <p className="text-muted-foreground mb-10">Last updated: May 31, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Your Safety Is Our Priority</h2>
            <p>At TalkBuddys, safety is foundational to everything we build. We are committed to providing a secure environment where users can have genuine conversations without fear. This page explains the safety measures we have in place and how you can protect yourself.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Our Safety Features</h2>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">AI-Powered Moderation</h3>
            <p>We use machine learning models to monitor calls and chat interactions in real-time. Our systems detect objectionable content, harassment patterns, and suspicious behavior. When a potential violation is detected, the system flags it for review by our human moderation team.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">24/7 Human Moderation Team</h3>
            <p>A dedicated team of moderators monitors the platform around the clock. They review reported content, investigate violations, and take appropriate action. Our team works in shifts to ensure continuous coverage.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Companion Verification</h3>
            <p>All companions undergo a verification process that includes identity document verification. This helps ensure that companions are who they claim to be and are at least 18 years old. Verified companions are marked with a badge on their profile.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Block & Report</h3>
            <p>You can block any user at any time. Blocked users cannot contact you or see your profile. The report feature allows you to flag inappropriate behavior directly to our moderation team. All reports are confidential and reviewed promptly.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Privacy Controls</h3>
            <p>You control what information is visible on your profile. Your phone number, email, and payment details are never shared with other users. Avatars are available for users who prefer not to show their real photo.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Anti-Recording Protection</h3>
            <p>Our platform technically restricts screen recording and screenshot capture during video calls. This protects both users and companions from unauthorized recording of private conversations.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Call Controls</h3>
            <p>You have full control during calls. You can end a call at any time with a single tap. Your camera and microphone can be toggled on/off independently during video calls.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Safety Tips for Users</h2>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Trust your instincts:</strong> If a conversation feels uncomfortable, end it.</li>
              <li><strong>Keep personal information private:</strong> Never share your address, financial details, passwords, or identification documents.</li>
              <li><strong>Stay on the platform:</strong> Keep conversations within TalkBuddys. If someone asks to move to another app, be cautious.</li>
              <li><strong>Report concerns:</strong> If you experience harassment, scams, or inappropriate behavior, report it immediately.</li>
              <li><strong>Use a strong password:</strong> Choose a unique password for your TalkBuddys account and enable two-factor authentication if available.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Safety Tips for Companions</h2>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Set clear boundaries:</strong> Communicate your boundaries at the start of each conversation.</li>
              <li><strong>Use the block feature:</strong> Immediately block users who make you uncomfortable.</li>
              <li><strong>Report policy violations:</strong> Users who violate community guidelines should be reported.</li>
              <li><strong>Protect your identity:</strong> Consider what personal information you share with callers.</li>
              <li><strong>Stay in public spaces:</strong> Take calls from a safe, comfortable environment.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Our Moderation Process</h2>
            <ol className="list-decimal pl-6 mt-2 space-y-1">
              <li><strong>Detection:</strong> Violations are detected through AI monitoring, user reports, or moderator observation.</li>
              <li><strong>Review:</strong> Our moderation team reviews the evidence, including call logs, messages, and reports.</li>
              <li><strong>Action:</strong> Appropriate action is taken, ranging from warnings to permanent bans and legal referral.</li>
              <li><strong>Appeal:</strong> Users can appeal decisions by contacting our support team with additional context.</li>
            </ol>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Emergency Support</h2>
            <p>If you are in immediate danger or experiencing a crisis, please contact local emergency services first. For support with platform safety issues, reach our safety team at <a href="mailto:safety@talkbuddys.com" className="text-primary hover:underline">safety@talkbuddys.com</a>.</p>
            <p className="mt-2">For mental health support, consider contacting:</p>
            <ul className="list-disc pl-6 mt-2">
              <li>iCall: +91-9152987821</li>
              <li>Vandrevala Foundation: 1860-2662-345</li>
              <li>Fortis Mental Health Helpline: +91-8376804102</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Contact Our Safety Team</h2>
            <p>Have a safety concern? We are here to help.</p>
            <ul className="list-disc pl-6 mt-2">
              <li>Email: <a href="mailto:safety@talkbuddys.com" className="text-primary hover:underline">safety@talkbuddys.com</a></li>
              <li>In-app: Use the Report feature available on every profile and during calls</li>
            </ul>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
