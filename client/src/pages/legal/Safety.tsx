import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "Trust & Safety on TalkBuddys — Verified Companions & 24/7 Moderation",
  description:
    "How TalkBuddys keeps every conversation safe: ID-verified adult companions, real-time AI monitoring, a 24/7 human moderation team and instant report, block and leave tools.",
  path: "/safety",
  name: "Trust & Safety",
} as const;

export default function Safety() {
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
        <h1 className="text-4xl font-black mb-2">Safety, Compliance & Trust</h1>
        <p className="text-muted-foreground mb-10">Last updated: July 22, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Your Safety Is Our Priority</h2>
            <p>At TalkBuddys, safety is foundational to everything we build. We've built a comprehensive, multi-layered safety system that proactively protects our community while fostering genuine connections. We are committed to providing a secure environment where users can have genuine conversations without fear.</p>
            <p className="mt-2">As India's next wave of internet users comes online from Tier 2–4 towns, safety has become the defining factor of digital trust, especially for users seeking meaningful connections. TalkBuddys has placed safety at the core of its product architecture — combining AI, moderation, and product design so that conversations remain respectful, intentional, and empowering.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Multi-Layer Safety System</h2>
            <p>Our proactive approach to safety combines technology, human oversight, and user empowerment across four key layers. Our platform supports thousands of conversations every day, monitored by a dedicated moderation team and real-time AI systems that monitor video, audio, and chat interactions.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">1. Account Integrity</h3>
            <p>All companions undergo a verification process that includes identity document verification (government-issued ID). This helps ensure that companions are who they claim to be and are at least 18 years old. Verified companions are marked with a badge on their profile. Account verification for all creators ensures authentic profiles and builds trust in every interaction. We also use device fingerprinting to prevent banned users from re-registering with new accounts.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">2. AI Copilot & Real-Time Moderation</h3>
            <p>We use machine learning models to monitor calls and chat interactions in real-time. Our AI systems detect objectionable content, harassment patterns, suspicious behavior, and analyse chats to identify potential violations. When a potential violation is detected, the system flags it for immediate review by our human moderation team.</p>
            <p className="mt-1">From live moderation in public rooms to AI-assisted checks in private conversations, our safety systems are designed to prevent misuse before it escalates. The design architecture of our platform ensures that during video interactions, the user's face remains the primary focus — if the face is not visible for the majority of the screen, appropriate measures are taken.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">3. 24/7 Human Moderation Team</h3>
            <p>Our dedicated team of moderators monitors the platform around the clock. They review reported content, investigate violations, and take appropriate action. Every report is reviewed within 24 hours. Our team works in rotating shifts to ensure continuous coverage and works closely with law enforcement when there is a real risk of harm or legal violations.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">4. User Empowerment Tools</h3>
            <p>We give you complete control over your experience. You can warn, block, remove, or report any user instantly. Our dedicated safety features within the app allow you to take immediate action against any user who makes you uncomfortable, giving you complete agency over every interaction.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Women-First Safety Design</h2>
            <p>TalkBuddys is built with a women-first safety architecture. Women users have access to dedicated safety tools that allow them to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Warn</strong> — Send a warning to users exhibiting inappropriate behavior</li>
              <li><strong>Remove</strong> — Remove users from a call instantly</li>
              <li><strong>Block</strong> — Block users permanently with a single tap</li>
            </ul>
            <p className="mt-2">We regularly host in-app safety sessions to educate users on safe online behaviour, identifying red flags, and making the most of the platform's safety features. Our 24x7 toll-free helpline provides real-time support and guidance to users whenever needed.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Safety Features</h2>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Block & Report</h3>
            <p>You can block any user at any time. Blocked users cannot contact you or see your profile. The report feature allows you to flag inappropriate behavior directly to our moderation team. All reports are confidential and reviewed within 24 hours. We commit to taking action within 24 hours of receiving a report.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Anti-Recording Protection</h3>
            <p>Our platform technically restricts screen recording and screenshot capture during video calls. This protects both users and companions from unauthorized recording of private conversations and is strictly enforced.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Call Controls</h3>
            <p>You have full control during calls. You can end a call at any time with a single tap. Your camera and microphone can be toggled on/off independently during video calls. You can remove participants from calls you are hosting.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Privacy Controls</h3>
            <p>You control what information is visible on your profile. Your phone number, email, and payment details are never shared with other users. AI-generated avatars are available for users who prefer not to show their real photo, enabling self-expression while maintaining anonymity.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Device Fingerprinting & Repeat Offender Detection</h3>
            <p>Our platform uses AI to detect objectionable content, analyse chats in real time, and identify repeat offenders, even if they attempt to return with new devices or identities. This helps us maintain a safe community by preventing banned users from re-registering and ensuring that policy violations have lasting consequences.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">24x7 Toll-Free Helpline</h3>
            <p>TalkBuddys provides a 24x7 toll-free helpline to offer real-time support and guidance to users whenever needed. Whether you need help with a safety concern or have questions about platform features, our support team is available around the clock.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Community Guidelines Compliance</h2>
            <p>We at TalkBuddys are committed to maintaining the highest standards of safety and compliance. Our latest internal audits show that over 95% of calls on TalkBuddys comply with our Community Guidelines and Terms of Use. We continuously monitor and improve our compliance rates through regular audits and system enhancements.</p>
            <p className="mt-2">Certain behaviours — explicit content, harassment, personal-data requests, and spam — are strictly banned. <a href="/community-guidelines" className="text-primary hover:underline">View full policy</a></p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Transparency Reports</h2>
            <p>We believe in complete transparency about our safety efforts. Our transparency reports detail:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Total number of content moderation actions taken</li>
              <li>Breakdown of violation types and enforcement actions</li>
              <li>Number of accounts restricted or permanently banned</li>
              <li>Grievance redressal statistics and response times</li>
              <li>Compliance audit results</li>
              <li>Law enforcement requests received and acted upon</li>
            </ul>
            <p className="mt-2">Our latest report shows that a significant majority of calls audited comply with our community guidelines and terms of use. We publish these reports regularly to keep our community informed.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Safety Tips for Users</h2>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Trust your instincts:</strong> If a conversation feels uncomfortable, end it immediately.</li>
              <li><strong>Keep personal information private:</strong> Never share your address, financial details, passwords, or identification documents.</li>
              <li><strong>Stay on the platform:</strong> Keep conversations within TalkBuddys. If someone asks to move to another app, be cautious and report them.</li>
              <li><strong>Report concerns:</strong> If you experience harassment, scams, or inappropriate behavior, report it immediately using the in-app tools.</li>
              <li><strong>Use a strong password:</strong> Choose a unique password for your TalkBuddys account and never share it with anyone.</li>
              <li><strong>Be mindful of what you share:</strong> Avoid sharing personal contact information during public calls.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Safety Tips for Companions</h2>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Set clear boundaries:</strong> Communicate your boundaries at the start of each conversation.</li>
              <li><strong>Use the block feature:</strong> Immediately block users who make you uncomfortable.</li>
              <li><strong>Report policy violations:</strong> Users who violate community guidelines should be reported.</li>
              <li><strong>Protect your identity:</strong> Be mindful of what personal information you share with callers.</li>
              <li><strong>Stay in a safe environment:</strong> Take calls from a comfortable, private space.</li>
              <li><strong>Utilize the warning system:</strong> Use the warn feature before escalating to block if a user crosses boundaries.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Our Moderation Process</h2>
            <ol className="list-decimal pl-6 mt-2 space-y-1">
              <li><strong>Detection:</strong> Violations are detected through AI monitoring, user reports, or moderator observation during live monitoring of public rooms.</li>
              <li><strong>Review:</strong> Our moderation team reviews the evidence, including call logs, chat transcripts, messages, and reports.</li>
              <li><strong>Action:</strong> Appropriate action is taken, ranging from content removal and warnings to temporary suspension, permanent bans, and legal referral.</li>
              <li><strong>Appeal:</strong> Users can appeal decisions by contacting our appeals team with additional context and supporting information.</li>
            </ol>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Compliance & Governance</h2>
            <p>TalkBuddys is committed to compliance with applicable laws, including the Information Technology Act, 2000, the Bharatiya Nyaya Sanhita, 2023, and the Consumer Protection Act, 2019, along with their rules and amendments. Our official points of contact for compliance and grievance redressal are listed below.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Grievance Officer</h3>
            <p>In compliance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, we have appointed a Grievance Officer to address your concerns:</p>
            <ul className="list-disc pl-6 mt-2">
              <li>Email: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>Response Time: Within 24 hours of receipt</li>
              <li>Resolution Time: Within 15 days from receipt</li>
            </ul>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Nodal Officer</h3>
            <ul className="list-disc pl-6 mt-2">
              <li>Email: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
            </ul>

            <p className="mt-2">For any career opportunities related to Trust and Safety, please visit our Careers page.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">In-App Safety Education</h2>
            <p>As part of our commitment to user safety, TalkBuddys regularly hosts in-app safety sessions to educate users on:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Safe online behaviour and best practices</li>
              <li>Identifying red flags and suspicious behavior</li>
              <li>Making the most of the platform's safety features</li>
              <li>Understanding community guidelines and reporting mechanisms</li>
              <li>Building a culture of respectful, secure interactions</li>
            </ul>
            <p className="mt-2">These sessions are designed to equip users with both knowledge and accessible support systems, ensuring trust remains at the core of every interaction.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Frequently Asked Questions</h2>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">How does TalkBuddys ensure user safety during video calls?</h3>
            <p>We use a combination of AI-powered real-time monitoring, 24/7 human moderation, anti-recording technology (screen recording and screenshots are restricted), and user empowerment tools like instant block and report features. Our systems detect objectionable content and suspicious behavior as it happens. The platform architecture ensures that during video interactions, the user's face remains the primary focus.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">What happens when I report someone?</h3>
            <p>Your report is immediately sent to our moderation team. A moderator reviews the evidence and takes appropriate action within 24 hours. Your identity is kept confidential throughout the process. We will take the necessary action, which may include warning, temporary suspension, or permanent ban of the offending user.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Can I block or remove someone during a call?</h3>
            <p>Yes. You can end any call at any time with a single tap. You can also block the user immediately after the call to prevent future contact. During a call, you can use the warning feature to alert the user about inappropriate behavior before escalating to removal.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">What if I encounter inappropriate behavior?</h3>
            <p>End the conversation immediately, use the block feature, and report the user through our in-app reporting system. Our moderation team will investigate and take necessary action. If the behavior involves illegal activity, we will report it to law enforcement authorities.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">How does TalkBuddys protect my privacy?</h3>
            <p>We prevent screenshots and screen recordings during video calls. AI-generated avatars are available for users who prefer not to show their real photo. Your phone number, email, and payment details are never shared with other users. We do not store full payment card details on our servers.</p>

            <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">Is there a helpline I can call for support?</h3>
            <p>Yes, TalkBuddys provides a 24x7 toll-free helpline for real-time support and guidance. You can also reach our safety team via email at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Emergency Support</h2>
            <p>If you are in immediate danger or experiencing a crisis, please contact local emergency services first (dial 112 for emergency services in India). TalkBuddys is not a substitute for emergency services. Our platform is designed for social connection and support, not for emergency communications.</p>
            <p className="mt-2">For support with platform safety issues, reach our safety team at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
            <p className="mt-2">For mental health support, consider contacting these resources:</p>
            <ul className="list-disc pl-6 mt-2">
              <li><strong>iCall Mental Health Helpline:</strong> +91-9152987821 (Monday to Saturday, 10 AM - 8 PM)</li>
              <li><strong>Vandrevala Foundation:</strong> 1860-2662-345 (24/7)</li>
              <li><strong>Fortis Mental Health Helpline:</strong> +91-8376804102</li>
              <li><strong>Kiran Mental Health Helpline:</strong> 1800-599-0019 (24/7, Government of India)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">External Safety Resources</h2>
            <p>Additional support and resources for your safety and well-being provided by official government agencies and organizations:</p>
            <ul className="list-disc pl-6 mt-2">
              <li><strong>National Cyber Crime Reporting Portal:</strong> <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">cybercrime.gov.in</a> — Government portal to report cyber crimes</li>
              <li><strong>National Commission for Women:</strong> <a href="https://ncw.nic.in" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">ncw.nic.in</a> — Official portal for women's rights and safety</li>
              <li><strong>Women's Helpline:</strong> 181 (Government of India)</li>
              <li><strong>Cyber Crime Helpline:</strong> 1930 (Government of India)</li>
              <li><strong>Child Helpline:</strong> 1098 (Government of India)</li>
            </ul>
            <p className="mt-2 text-xs">These resources are provided by official government agencies and organizations. All links open in a new tab for your security.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Contact Our Safety Team</h2>
            <p>Have a safety concern? We are here to help.</p>
            <ul className="list-disc pl-6 mt-2">
              <li>Email: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>Grievance Officer: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>Nodal Officer: <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>In-app: Use the Report feature available on every profile and during calls</li>
              <li>24x7 Toll-Free Helpline: Available through the app (contact support for details)</li>
            </ul>
          </section>

        </div>
      </main>
      <Footer />
    </div>
  );
}
