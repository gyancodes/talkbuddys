import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";
import { legalPageJsonLd, useSeo } from "@/lib/seo";

const SEO = {
  title: "Community Guidelines — Respectful Conversations on TalkBuddys",
  description:
    "What is and is not allowed on TalkBuddys. TalkBuddys is strictly non-adult: harassment, exploitation, spam and misleading content are removed and can lead to a permanent ban.",
  path: "/community-guidelines",
  name: "Community Guidelines",
} as const;

export default function CommunityGuidelines() {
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
        <h1 className="text-4xl font-black mb-2">Community Guidelines</h1>
        <p className="text-muted-foreground mb-10">Last updated: July 22, 2026</p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Our Mission</h2>
            <p>TalkBuddys is a platform for genuine human connection through voice and video conversations. Our Community Guidelines set the standards for respectful and responsible engagement on TalkBuddys, helping ensure a safe environment for all members. They should be read alongside our Privacy Policy and Terms of Use, together called the &quot;Platform Policies.&quot; Any capitalized terms not defined here will have the same meaning as in the Terms of Use.</p>
            <p className="mt-2">All content on the Platform must follow applicable laws, including the Bharatiya Nyaya Sanhita, 2023, the Information Technology Act, 2000, and the Consumer Protection Act, 2019, along with their rules and amendments.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Platform Safety</h2>
            <p>We use various tools to keep TalkBuddys safe, including advanced AI that detects harmful content in real-time. Our team of moderators works 24/7 to review flagged content and user reports, responding quickly to any issues.</p>
            <p className="mt-2">While we believe in giving users opportunities to learn from mistakes, certain violations warrant immediate and permanent action. Critical offenses, including illegal activities or threats of harm, may result in immediate permanent suspension. Accounts showing consistent patterns of violations despite corrective measures may face permanent restrictions.</p>
            <p className="mt-2">In most cases, users can return to the Platform after temporary suspensions, provided they demonstrate improved behaviour. However, we maintain a strict stance against serious misconduct to protect the safety and integrity of our community.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Your Content and Platform Rights</h2>
            <p>When you share content on our Platform, you keep ownership of your work. However, by posting, you give us a global, non-exclusive, royalty-free license to use it. This allows us to display, modify, distribute, and use your content to improve our Services, including marketing, translations, and sharing on affiliated platforms.</p>
            <p className="mt-2">This license also lets us create derivative works and transfer the rights as needed. You waive any moral rights or need for credit attribution in how we use your content. We will follow our Privacy Policy and Community Guidelines when exercising any rights in relation to the content.</p>
            <p className="mt-2">The Platform exclusively owns all its content, including visuals, features, design elements, software, and other components (excluding user and third-party content). This content is protected by all applicable intellectual property rights worldwide, including copyrights, trademarks, and patents.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Be Respectful</h2>
            <p>Treat every person on TalkBuddys with dignity and respect. Harassment, hate speech, bullying, discrimination, or any form of abusive behavior will not be tolerated. This includes comments based on race, ethnicity, religion, caste, gender, sexual orientation, age, disability, or any other personal characteristic.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">No Explicit or Adult Content</h2>
            <p>TalkBuddys has strict policies against sexual content to maintain user safety and platform integrity. All forms of sexual content are prohibited:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Sexual content, nudity, or sexually suggestive behavior during calls</li>
              <li>Profiles with explicit images or sexually suggestive descriptions</li>
              <li>Solicitation of sexual services or arrangements</li>
              <li>Sharing of pornographic or obscene material</li>
              <li>Engaging in sexual acts on camera</li>
              <li>Sexualized comments or advances toward other users</li>
              <li>Any form of sexual exploitation or coercion</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Child Sexual Abuse and Exploitation (CSAE)</h2>
            <p>TalkBuddys has a zero-tolerance policy toward any form of child sexual abuse or exploitation. This includes any content that depicts, promotes, or facilitates sexual abuse of minors, or any behaviour that places minors at risk.</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>We use AI-based detection and human moderation to prevent the circulation of CSAM (Child Sexual Abuse Material)</li>
              <li>Our app has age verification features to protect minors from exploitation</li>
              <li>Any detected CSAM is immediately reported to law enforcement authorities</li>
              <li>Accounts involved in such activity are permanently banned and reported to relevant authorities, including the National Cyber Crime Reporting Portal</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Authenticity Matters</h2>
            <p>Be yourself. Impersonating others, using fake identities, or misrepresenting your age, gender, or intentions is strictly prohibited. All companions go through a verification process that includes identity document verification to ensure they are who they claim to be and are at least 18 years old. Users are encouraged to report suspicious profiles.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Privacy & Personal Data Protection</h2>
            <p>We take your privacy seriously. Our Platform safeguards user privacy by preventing screenshots and screen recordings during video calls. Additionally, we provide AI-generated avatars for users who prefer not to show their real photo, enabling self-expression while maintaining anonymity.</p>
            <p className="mt-2">The misuse or unauthorized sharing of personal data, including contact details, passwords, addresses, financial information, biometric data, government IDs, health information, or any private or intimate content, is strictly prohibited. Sharing such data without explicit consent is a serious violation.</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Do not record, screenshot, or capture call content without explicit consent from all participants</li>
              <li>Do not share personal information of other users outside the platform</li>
              <li>Do not share contact details to bypass the platform</li>
              <li>Respect when someone does not want to continue a conversation</li>
              <li>Avoid sharing personal contact information during public calls</li>
              <li>The Platform prohibits attempts to gather personal details, including login credentials, real names, or social media profiles</li>
              <li>Sharing links to external platforms where such information might be accessed is not allowed</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Combating Harassment</h2>
            <p>TalkBuddys maintains strict policies against harassment and bullying to ensure platform safety. We encourage users to report content that harasses, degrades, or shames others rather than engaging with it directly. Repeated unwanted contact, stalking, intimidating behavior, or creating multiple accounts to contact someone who has declined or blocked you is prohibited.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Hate Speech and Propaganda</h2>
            <p>We do not tolerate any content that promotes discrimination, violence, or hatred against any individual or group. This includes any material intended to foster division within communities or target people based on their identity, including race, ethnicity, religion, caste, gender, sexual orientation, disability, or any other protected characteristic.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Violence, Dangerous and Harmful Content</h2>
            <p>We do not allow content that promotes violence, dangerous activities, or harmful behaviour. This includes threats of violence, content glorifying self-harm or suicide, instructions for harmful activities, or content depicting animal cruelty or abuse.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Abuse and Mental Health</h2>
            <p>Our Platform strictly prohibits content showing any form of abuse or mistreatment of individuals, whether children or adults. This includes physical, mental, sexual, or psychological abuse. We do not allow content that glorifies or provides instructions for self-harm, promotes suicide, or displays abusive behaviours.</p>
            <p className="mt-2">If you or someone you know is struggling with mental health, we encourage you to reach out to professional support services. TalkBuddys provides mental health helpline resources in our Safety Center, and we encourage users to utilize these services when needed.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Animal Protection and Safety</h2>
            <p>We prohibit any content involving animal harm, exploitation, or abuse, including acts depicting animal cruelty, illegal trading particularly of endangered species, or content that sexualises animals in any way. Sharing of such content may lead to account restriction and may be reported to relevant authorities.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Preventing False Information</h2>
            <p>TalkBuddys prohibits the deliberate sharing of false, defamatory, or misleading content, whether in public or private communications. This includes any material created to deceive users or known to be untrue. We do not tolerate fabricated news, hoaxes, or manipulated media — whether text, audio, or video — that could harm individuals, disrupt democratic processes, enable fraud, or incite conflict.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Spam and Misleading Content</h2>
            <p>Content that misleads about its source or purpose is not allowed, including deceptive promotions, and content containing malicious links or phishing attempts. All promotional content must be transparent and honest. Misleading titles or descriptions that do not accurately represent content are prohibited, so are links to malware, scams, or misrepresented content. The use of automated scripts, bots, scrapers, or any means to manipulate the platform is prohibited.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Platform Integrity and Fair Usage</h2>
            <p>Our Platform is designed to promote fair and honest engagement for all users. We maintain strict standards to ensure all users can participate equally, without manipulation or unfair advantages. You shall not use automated means or bots to access the Platform or collect user information. You will also not allow multiple accounts to be linked to your profile through any means, including but not limited to your phone number, IP address, UPI ID, or bank account details.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Prohibited Items and Services</h2>
            <p>TalkBuddys may not be used for any illegal purpose, including but not limited to: fraud, money laundering, drug transactions, human trafficking, gambling, or any activity that violates applicable laws in India or your jurisdiction. Promotion of regulated goods or services without authorization is prohibited.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Financial Misconduct</h2>
            <p>Any attempt to defraud users or the platform through fake financial schemes, phishing for payment information, unauthorized charges, or any form of financial exploitation is strictly prohibited. Violations will result in immediate permanent suspension and may be reported to law enforcement authorities, including cyber crime cells.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">National Symbols and National Security</h2>
            <p>Content that disrespects national symbols, flags, emblems, or national anthems is prohibited. Any content that threatens national security, incites violence against the state, or promotes terrorist activities is strictly forbidden and will be reported to appropriate authorities.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Property Protection</h2>
            <p>Content that promotes theft, vandalism, trespassing, or destruction of public or private property is prohibited. We do not allow content that provides instructions for illegal entry or property damage.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">No Emergency Services</h2>
            <p>Our communication features are designed for social connection and entertainment purposes only. Please understand that our Services are not meant to replace regular phone services, particularly in cases of emergency situations. You must not use TalkBuddys to contact emergency services such as hospitals, police, medical centres, or other emergency response teams. For your safety, please make sure you have other ways to make emergency calls readily available.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Reporting Violations</h2>
            <p>If you experience or witness a violation of these guidelines:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Use the in-app block and report features available on every profile and during calls</li>
              <li>Contact our Grievance Officer at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a></li>
              <li>Provide as much detail as possible, including timestamps and user IDs</li>
            </ul>
            <p className="mt-2">We review all reports thoroughly and take action within legally required timelines. All reports are kept confidential. Misusing the reporting system to harass others can lead to immediate account suspension. We also work with law enforcement when there is a real risk of harm, public safety threats, or other legal violations.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Enforcement</h2>
            <p>We address Community Guidelines violations progressively, starting with content removal and escalating to temporary or permanent account bans based on the severity and frequency of issues. Violations of these guidelines result in actions ranging from warnings to immediate permanent suspension. The severity of the action depends on the nature and frequency of the violation. We reserve the right to report serious violations to law enforcement authorities.</p>
            <p className="mt-2">In most cases, users can return to the Platform after temporary suspensions, provided they demonstrate improved behaviour. However, we maintain a strict stance against serious misconduct to protect the safety and integrity of our community.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Appeals Process</h2>
            <p>If your content or account has been restricted and you believe the decision was made in error, you may appeal by contacting our appeals team at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>. Please include relevant details and context to support your appeal, including the notification you received regarding the action. We review all appeals within 7 business days.</p>
            <p className="mt-2">Before doing so, we advise users to peruse relevant sections of our Community Guidelines. If the belief that the decision was erroneous persists, we urge users to appeal our decision by filling out our appeals process as described above.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Responsibility for Content</h2>
            <p>As an intermediary under Indian law, we provide a platform for users to connect and share content while enforcing our Community Guidelines. However, users are solely responsible for the content they create, share, or interact with, and we are not directly liable for user-generated content or actions, except as required by law.</p>
            <p className="mt-2">We review reported content and take necessary action against violations, including removing content or restricting accounts. As an intermediary, we retain the right to enforce these measures to ensure a safe and compliant community. Our responsibility does not extend to third-party services or features accessed through our Platform.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Updates to These Guidelines</h2>
            <p>We regularly review and update these Community Guidelines to better serve our community. If there are significant changes, we will notify users through in-app notifications or email. We will also indicate the effective dates of these changes. Users will be notified via in-app updates that they must acknowledge before they can continue availing our Services. By continuing to use TalkBuddys after any updates, you agree to the revised guidelines. We encourage you to check these guidelines periodically to stay informed.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-foreground mb-3">Questions?</h2>
            <p>If you have any questions about these guidelines, contact us at <a href="mailto:info@talkbuddys.com" className="text-primary hover:underline">info@talkbuddys.com</a>.</p>
          </section>

        </div>
      </main>
      <Footer />
    </div>
  );
}
