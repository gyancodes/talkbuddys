import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Container, Cta, Hairline, SectionLabel, Ticker, TextLink } from "./Primitives";

// ── How it works ("support that feels easy") ──────────────────

const steps = [
  {
    title: "find someone who gets it",
    description:
      "Browse verified companions by language, mood or vibe. Rates are shown upfront, so there are no surprises later.",
  },
  {
    title: "start talking in seconds",
    description:
      "Tap voice or video and you're connected. Prefer to type? Text chat is always one tap away.",
  },
  {
    title: "talk as long as you like",
    description:
      "End whenever you want. You pay per minute from your wallet — no subscriptions, no lock-in.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-20 md:py-28">
      <Container>
        <SectionLabel>support that feels easy</SectionLabel>

        <h2 className="mt-6 max-w-2xl font-serif-display text-4xl leading-[1.1] text-foreground sm:text-5xl">
          three small steps and you&apos;re{" "}
          <span className="italic text-primary">talking to someone</span>
        </h2>

        <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className={cnStep(index)}
            >
              <span className="text-sm font-medium text-primary">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-[-0.01em] text-foreground">
                {step.title}
              </h3>
              <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Cta to="/signup" size="lg">
            get started free
          </Cta>
          <Cta to="/login" variant="outline" size="lg">
            i already have an account
          </Cta>
        </div>
      </Container>
    </section>
  );
}

function cnStep(index: number) {
  return [
    "flex flex-col",
    index > 0 ? "md:border-l md:border-border md:pl-10" : "",
    index < 2 ? "md:pr-10" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// ── Moments ticker ("people call when...") ────────────────────

const MOMENTS = [
  "when the day was too much",
  "before a hard conversation",
  "when the house feels quiet",
  "on a sleepless night",
  "when good news needs sharing",
  "just to hear a voice",
  "when your friends are busy",
  "because typing is exhausting",
];

export function Moments() {
  return (
    <section className="overflow-hidden border-y border-border py-16 md:py-20">
      <Container>
        <SectionLabel>people call when life feels like a lot</SectionLabel>
      </Container>

      <div className="mt-10 select-none">
        <Ticker reverse>
          <span className="inline-flex items-center">
            {MOMENTS.slice(0, 4).map((moment) => (
              <MomentCard key={moment} text={moment} />
            ))}
          </span>
        </Ticker>
        <div className="mt-5">
          <Ticker>
            <span className="inline-flex items-center">
              {MOMENTS.slice(4).map((moment) => (
                <MomentCard key={moment} text={moment} />
              ))}
            </span>
          </Ticker>
        </div>
      </div>
    </section>
  );
}

function MomentCard({ text }: { text: string }) {
  return (
    <span className="mx-2.5 inline-flex w-72 flex-col rounded-2xl border border-border bg-card px-5 py-4 sm:w-80">
      <span className="font-serif-display text-xl italic leading-snug text-foreground">
        “{text}”
      </span>
      <span className="mt-2 text-xs text-muted-foreground">
        a real moment on talkbuddys
      </span>
    </span>
  );
}

// ── Features (editorial list) ─────────────────────────────────

const features = [
  {
    title: "verified humans, never bots",
    description:
      "Every companion clears an ID check and a conversation review before they take their first call.",
  },
  {
    title: "voice, video or text",
    description:
      "Pick the format that fits your mood — and switch mid-conversation whenever you like.",
  },
  {
    title: "match on what matters",
    description:
      "Filter by language, mood and interests, so conversations start somewhere real.",
  },
  {
    title: "safe and moderated",
    description:
      "Report and block tools live inside every session, backed by strict community guidelines.",
  },
  {
    title: "always someone online",
    description:
      "2 am or 2 pm — companions are online across time zones, every day of the week.",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-20 md:py-28">
      <Container>
        <SectionLabel>small things that make it easier</SectionLabel>

        <h2 className="mt-6 max-w-2xl font-serif-display text-4xl leading-[1.1] text-foreground sm:text-5xl">
          everything you need to feel{" "}
          <span className="italic text-primary">a little lighter</span>
        </h2>

        <div className="mt-14">
          {features.map((feature, index) => (
            <div key={feature.title}>
              {index > 0 && <Hairline />}
              <div className="grid gap-2 py-7 sm:grid-cols-[240px_1fr] sm:gap-10">
                <h3 className="text-[15px] font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-5 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">
                respect is the baseline, not a feature.
              </span>{" "}
              TalkBuddys is strictly non-adult. Harassment and exploitation are
              removed at the door, and every companion is a verified adult who
              agreed to our guidelines.
            </p>
          </div>
          <Link
            to="/safety"
            className="shrink-0 text-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            read trust &amp; safety →
          </Link>
        </div>

        <p className="mt-10 text-sm text-muted-foreground">
          wondering where to begin?{" "}
          <TextLink href="#live-now">see who&apos;s online right now</TextLink>
        </p>
      </Container>
    </section>
  );
}