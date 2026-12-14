import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { Apple, Play } from "lucide-react";

// ── Layout ─────────────────────────────────────────────────────

export const CONTAINER = "mx-auto w-full max-w-6xl px-6 lg:px-8";

export function Container({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn(CONTAINER, className)}>{children}</div>;
}

// ── Section label (small, quiet) ──────────────────────────────

export function SectionLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-sm font-medium text-muted-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}

// ── Hairline divider ──────────────────────────────────────────

export function Hairline({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-px w-full bg-border", className)} />;
}

// ── Buttons ───────────────────────────────────────────────────

type RoutePath = "/login" | "/signup";

const ctaVariants = {
  solid: "bg-foreground text-background hover:bg-foreground/85",
  brand: "bg-primary text-primary-foreground hover:bg-primary/90",
  outline:
    "border border-border text-foreground hover:border-foreground/30 hover:bg-secondary/60",
  ghost: "text-foreground/70 hover:text-foreground",
};

const ctaSizes = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-11 px-6 text-sm",
  lg: "h-13 px-7 text-[15px]",
};

export function Cta({
  children,
  className,
  variant = "solid",
  size = "md",
  to,
  href,
  target,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  variant?: keyof typeof ctaVariants;
  size?: keyof typeof ctaSizes;
  to?: RoutePath;
  href?: string;
  target?: string;
  onClick?: () => void;
}) {
  const classes = cn(
    "landing-action",
    "inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60",
    ctaSizes[size],
    ctaVariants[variant],
    className,
  );

  if (to) {
    return (
      <Link to={to} className={classes} onClick={onClick}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        className={classes}
        onClick={onClick}
        {...(target ? { target, rel: "noopener noreferrer" as const } : {})}
      >
        {children}
      </a>
    );
  }

  return (
    <button type="button" className={classes} onClick={onClick}>
      {children}
    </button>
  );
}

// ── Big calm ticker (repeated display text) ───────────────────

export function Ticker({
  children,
  reverse = false,
  className,
  repeat = 4,
}: {
  children: ReactNode;
  reverse?: boolean;
  className?: string;
  repeat?: number;
}) {
  const items = Array.from({ length: repeat * 2 });

  return (
    <div aria-hidden className={cn("pause-on-hover overflow-hidden", className)}>
      <div
        className={cn(
          "ticker-track",
          reverse ? "animate-ticker-reverse" : "animate-ticker-slow",
        )}
      >
        {items.map((_, i) => (
          <span key={i} className="inline-flex items-baseline">
            {children}
            <span className="mx-6 inline-block h-2 w-2 rounded-full bg-primary/70" />
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Avatar stack ──────────────────────────────────────────────

export function AvatarStack({ className }: { className?: string }) {
  const faces = [47, 12, 44, 32, 68];
  return (
    <div className={cn("flex items-center", className)}>
      {faces.map((f, i) => (
        <img
          key={f}
          src={`https://i.pravatar.cc/80?img=${f}`}
          alt=""
          loading="lazy"
          decoding="async"
          width={80}
          height={80}
          className={cn(
            "h-8 w-8 rounded-full border border-background bg-secondary object-cover",
            i > 0 && "-ml-2.5",
          )}
        />
      ))}
    </div>
  );
}

// ── Store buttons (flat) ──────────────────────────────────────

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.threebrainstech.talkbuddys&hl=en_IN";

export function StoreButtons({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row", className)}>
      <a
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-12 items-center gap-3 rounded-2xl border border-border bg-card px-5 transition-colors duration-200 hover:border-foreground/25"
      >
        <Play className="h-4 w-4 text-foreground" />
        <span className="text-left leading-tight">
          <span className="block text-[11px] font-medium text-muted-foreground">
            get it on
          </span>
          <span className="block text-sm font-semibold text-foreground">
            Google Play
          </span>
        </span>
      </a>

      <div className="flex h-12 cursor-default items-center gap-3 rounded-2xl border border-dashed border-border px-5">
        <Apple className="h-4 w-4 text-muted-foreground" />
        <span className="text-left leading-tight">
          <span className="block text-[11px] font-medium text-muted-foreground">
            coming soon to
          </span>
          <span className="block text-sm font-semibold text-muted-foreground">
            App Store
          </span>
        </span>
      </div>
    </div>
  );
}

// ── Quiet text link (underline on hover) ──────────────────────

export function TextLink({
  children,
  href,
  to,
  className,
  onClick,
}: {
  children: ReactNode;
  href?: string;
  to?: RoutePath;
  className?: string;
  onClick?: () => void;
}) {
  const classes = cn(
    "text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground",
    className,
  );

  if (to) {
    return (
      <Link to={to} className={classes} onClick={onClick}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={classes} onClick={onClick}>
      {children}
    </a>
  );
}
