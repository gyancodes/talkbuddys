import { Check } from "lucide-react";
import { getActualRate, getDisplayedRate } from "@/lib/callRates";
import { Container, Cta, Hairline, SectionLabel } from "./Primitives";

const voiceShown = getDisplayedRate("voice");
const videoShown = getDisplayedRate("video");
const voiceActual = getActualRate("voice");
const videoActual = getActualRate("video");

const INCLUDED = [
  "instant access to every online companion",
  "hd voice and video calling",
  "free text chat when you'd rather type",
  "live wallet balance and full history",
  "support that actually responds",
];

export function Pricing() {
  return (
    <section
      id="pricing"
      className="scroll-mt-20 border-t border-border py-20 md:py-28"
    >
      <Container>
        <SectionLabel>simple, honest pricing</SectionLabel>

        <h2 className="mt-6 max-w-2xl font-serif-display text-4xl leading-[1.1] text-foreground sm:text-5xl">
          pay for the minutes you talk.{" "}
          <span className="italic text-primary">nothing else.</span>
        </h2>

        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          no subscriptions, no hidden fees, no minimum commitment. top up your
          wallet once, then spend only while a conversation is actually
          happening.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* Wallet */}
          <div className="rounded-3xl border border-border bg-card p-7 sm:p-9">
            <p className="text-sm font-medium text-muted-foreground">
              your coin wallet
            </p>
            <div className="mt-5 flex items-baseline gap-3">
              <span className="font-serif-display text-5xl text-foreground sm:text-6xl">
                1 INR
              </span>
              <span className="text-lg text-muted-foreground">= 1 coin</span>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">
              add coins with UPI, cards or net banking through Razorpay.
              billing runs in real time while you&apos;re connected, and every
              charge lands in your transaction history.
            </p>

            <div className="mt-8">
              <Hairline />
              <div className="flex items-baseline justify-between py-5">
                <span className="text-sm font-medium text-foreground">
                  voice call
                </span>
                <span className="text-right text-sm text-muted-foreground">
                  ₹{voiceActual}/min billed
                  <span className="block text-xs">
                    shown in-app as ₹{voiceShown}*/min
                  </span>
                </span>
              </div>
              <Hairline />
              <div className="flex items-baseline justify-between py-5">
                <span className="text-sm font-medium text-foreground">
                  video call
                </span>
                <span className="text-right text-sm text-muted-foreground">
                  ₹{videoActual}/min billed
                  <span className="block text-xs">
                    shown in-app as ₹{videoShown}*/min
                  </span>
                </span>
              </div>
              <Hairline />
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Cta to="/signup" size="lg" className="flex-1">
                start with ₹100 balance
              </Cta>
            </div>
          </div>

          {/* Included */}
          <div className="flex flex-col justify-between rounded-3xl border border-border bg-card p-7 sm:p-9">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                everything included
              </p>
              <ul className="mt-7 space-y-4">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/10">
                      <Check className="h-2.5 w-2.5 text-primary" />
                    </span>
                    <span className="text-[15px] leading-relaxed text-foreground/85">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-10 rounded-2xl border border-border bg-background p-5 text-xs leading-relaxed text-muted-foreground">
              refunds are considered case by case for technical failures,
              duplicate transactions and unauthorised access — requests within
              7 days of the transaction. premium companions may set their own
              rates, always shown before you connect.
            </p>
          </div>
        </div>

        <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
          *rates marked with an asterisk are promotional display rates that
          help you compare companions quickly — the amount billed from your
          wallet is the actual rate shown above. full details in the{" "}
          <a
            href="/payment-policy"
            className="underline decoration-border underline-offset-2 hover:decoration-foreground"
          >
            payment policy
          </a>
          .
        </p>
      </Container>
    </section>
  );
}