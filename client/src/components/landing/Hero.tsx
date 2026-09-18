import { ArrowRight } from "lucide-react";
import {
  AvatarStack,
  Cta,
  Ticker,
  TextLink,
} from "./Primitives";

export function Hero() {
  return (
    <section className="relative pt-32 pb-20 sm:pt-40 md:pb-28">
      <h1 className="sr-only">
        Real conversations with real, verified people — anytime you need to
        talk.
      </h1>

      {/* Giant calm headline ticker */}
      <div className="select-none">
        <Ticker>
          <span className="font-serif-display text-6xl text-foreground/90 sm:text-7xl md:text-[6.5rem]">
            real conversations,{" "}
          </span>
          <span className="font-serif-display text-6xl italic text-primary/90 sm:text-7xl lg:text-[6.5rem]">
            real people
          </span>
        </Ticker>
      </div>

      <div className="mx-auto mt-14 max-w-2xl px-6 text-center">
        <p className="text-balance-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">
          TalkBuddys is a friendly space to talk it out with real, verified
          people — over a call or a chat, whenever life feels like a lot.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Cta to="/signup" size="lg">
            start feeling heard
            <ArrowRight className="h-4 w-4" />
          </Cta>
          <TextLink href="#live-now" className="text-sm">
            see who&apos;s online
          </TextLink>
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <AvatarStack />
          <p className="text-sm text-muted-foreground">
            real people — checked before they go live
          </p>
        </div>
      </div>

      {/* Quiet trust line */}
      <div className="mx-auto mt-16 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-2 px-6 text-sm text-muted-foreground">
        <span>no bots</span>
        <span className="text-border">·</span>
        <span>no judgement</span>
        <span className="text-border">·</span>
        <span>no subscriptions</span>
        <span className="text-border">·</span>
        <span>private by default</span>
      </div>
    </section>
  );
}