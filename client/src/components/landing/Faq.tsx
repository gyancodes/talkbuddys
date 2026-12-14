import { Plus } from "lucide-react";
import { getActualRate } from "@/lib/callRates";
import { Container, Cta, SectionLabel, TextLink } from "./Primitives";

/**
 * Public FAQ content.
 *
 * Kept in one place so the visible answers and the `FAQPage` structured data
 * rendered on the homepage (see `pages/Home.tsx`) can never drift apart — Google
 * requires the markup to match the on-page text.
 */
export const FAQ_ITEMS = [
  {
    question: "What is TalkBuddys?",
    answer:
      "TalkBuddys is a friendly space to have one-on-one conversations with real, verified people. You can talk over a voice call, a video call or text chat, and you only pay for the minutes you actually talk.",
  },
  {
    question: "How much does a TalkBuddys call cost?",
    answer: `Voice calls are billed at ₹${getActualRate("voice")} per minute and video calls at ₹${getActualRate("video")} per minute, deducted in real time from your coin wallet. There is no subscription and no minimum commitment — top up once and spend only while a conversation is happening.`,
  },
  {
    question: "Are the companions real people or bots?",
    answer:
      "Every companion is a real person who clears an ID check and a conversation review before taking their first call. Bots are not allowed on TalkBuddys, and verified companions carry a badge on their profile.",
  },
  {
    question: "Do I need a subscription to use TalkBuddys?",
    answer:
      "No. TalkBuddys is pay-as-you-go: you add coins to your wallet and calls are billed per minute. There are no monthly fees, no lock-in and no hidden charges.",
  },
  {
    question: "How does TalkBuddys keep conversations safe?",
    answer:
      "Every companion is a verified adult who has agreed to our community guidelines. Conversations are covered by real-time AI monitoring plus a 24/7 human moderation team, and you can report, block or leave any session instantly. TalkBuddys is strictly non-adult.",
  },
  {
    question: "Is my conversation private?",
    answer:
      "Your conversation is private between you and your companion. We collect only what is needed to run the service, and we never sell your personal data. Full details are in our privacy policy.",
  },
  {
    question: "Can I become a companion and earn on TalkBuddys?",
    answer:
      "Yes. If you are 18 or older you can apply to become a companion, complete ID verification and start taking calls. You choose your own availability and can withdraw your earnings from the app.",
  },
  {
    question: "Can I get a refund?",
    answer:
      "Refunds are considered case by case for technical failures, duplicate transactions and unauthorised access when the request is made within 7 days of the transaction. The payment policy explains the full process.",
  },
] as const;

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 border-t border-border py-20 md:py-28">
      <Container>
        <SectionLabel>questions people ask before they call</SectionLabel>

        <h2 className="mt-6 max-w-2xl font-serif-display text-4xl leading-[1.1] text-foreground sm:text-5xl">
          everything you were{" "}
          <span className="italic text-primary">wondering about</span>
        </h2>

        <div className="mt-12 max-w-3xl divide-y divide-border border-y border-border">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="group py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-[15px] font-semibold text-foreground marker:content-none [&::-webkit-details-marker]:hidden">
                <h3 className="text-[15px] font-semibold text-foreground">
                  {item.question}
                </h3>
                <Plus
                  aria-hidden
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45"
                />
              </summary>
              <p className="reveal-content mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                {item.answer}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Cta to="/signup" size="lg">
            start talking
          </Cta>
          <TextLink href="mailto:info@talkbuddys.com" className="text-sm">
            still have a question? email us
          </TextLink>
        </div>
      </Container>
    </section>
  );
}
