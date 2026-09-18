import { Link } from "@tanstack/react-router";
import { Heart, Instagram, Linkedin, Twitter } from "lucide-react";
import { Container, Cta, StoreButtons, TextLink } from "./Primitives";

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.threebrainstech.talkbuddys&hl=en_IN";

export function CTA() {
  return (
    <section className="border-t border-border py-20 md:py-28">
      <Container>
        <p className="text-sm font-medium text-muted-foreground">
          ready when you are
        </p>

        <h2 className="mt-6 max-w-3xl font-serif-display text-4xl leading-[1.08] text-foreground sm:text-6xl">
          just want someone{" "}
          <span className="italic text-primary">to talk to?</span>
        </h2>

        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-lg">
          no scheduling, no awkwardness, no commitments. open the app, pick a
          companion, and have a conversation that actually goes somewhere.
        </p>

        <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Cta to="/signup" size="lg">
            create free account
          </Cta>
          <Cta to="/login" variant="outline" size="lg">
            log in
          </Cta>
        </div>

        <StoreButtons className="mt-9" />
      </Container>
    </section>
  );
}

const LEGAL_LINKS = [
  { label: "privacy policy", to: "/privacy-policy" },
  { label: "terms of service", to: "/terms-of-use" },
  { label: "payment policy", to: "/payment-policy" },
  { label: "csae policy", to: "/csae-policy" },
] as const;

const RESOURCES = [
  { label: "trust & safety", to: "/safety" },
  { label: "community guidelines", to: "/community-guidelines" },
  { label: "delete account", to: "/deletion-request" },
  { label: "become a companion", to: "/signup" },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-border">
      <Container className="py-16 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          {/* Brand */}
          <div>
            <Link to="/" className="flex items-baseline gap-1.5">
              <span className="font-serif-display text-3xl text-foreground">
                talkbuddys
              </span>
              <span className="mb-1 inline-block h-1.5 w-1.5 rounded-full bg-primary" />
            </Link>
            <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
              real conversations with real people. talk it out, feel heard, and
              remember you don&apos;t have to carry everything by yourself.
            </p>
            <p className="mt-6 text-sm text-muted-foreground">
              want to become a companion?{" "}
              <Link
                to="/signup"
                className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                apply here
              </Link>
            </p>
          </div>

          {/* Link groups */}
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <p className="text-sm font-medium text-foreground">connect</p>
              <ul className="mt-4 space-y-3">
                <li>
                  <a
                    href="mailto:info@talkbuddys.com"
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    info@talkbuddys.com
                  </a>
                </li>
                <li>
                  <TextLink href={PLAY_STORE_URL} className="text-sm">
                    get the app
                  </TextLink>
                </li>
              </ul>

              <p className="mt-8 text-sm font-medium text-foreground">follow</p>
              <div className="mt-4 flex gap-4">
                {[Instagram, Twitter, Linkedin].map((Icon, i) => (
                  <a
                    key={i}
                    href="#"
                    aria-label="talkbuddys social profile"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-foreground">resources</p>
              <ul className="mt-4 space-y-3">
                {RESOURCES.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      onClick={() => window.scrollTo(0, 0)}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a
                    href="/#faq"
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    frequently asked questions
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-sm font-medium text-foreground">legal</p>
              <ul className="mt-4 space-y-3">
                {LEGAL_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      onClick={() => window.scrollTo(0, 0)}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border pt-8 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>&copy; 2026 talkbuddys. all rights reserved.</p>
          <p className="flex items-center gap-1.5">
            made with <Heart className="h-3 w-3 fill-primary text-primary" />{" "}
            for real human connection
          </p>
        </div>

        <p className="mt-8 max-w-3xl text-xs leading-relaxed text-muted-foreground/80">
          talkbuddys is committed to ethical practices and genuine human
          connection. we strictly prohibit adult content, harassment, and any
          form of exploitation. all companions are verified adults who have
          agreed to our community guidelines. by using talkbuddys, you agree to
          treat all companions with respect and dignity.
        </p>
      </Container>
    </footer>
  );
}