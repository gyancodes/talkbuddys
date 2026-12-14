import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, Moon, Sun, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CONTAINER } from "./Primitives";

const NAV_LINKS = [
  { label: "live now", href: "#live-now" },
  { label: "how it works", href: "#how-it-works" },
  { label: "pricing", href: "#pricing" },
  { label: "faq", href: "#faq" },
];

const THEME_STORAGE_KEY = "theme";

export function Nav() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(
    () => typeof window !== "undefined" && window.scrollY > 8,
  );
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    return savedTheme
      ? savedTheme === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      if (window.localStorage.getItem(THEME_STORAGE_KEY)) return;
      setIsDarkMode(event.matches);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    mediaQuery.addEventListener("change", handleSystemThemeChange);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
    };
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
      return next;
    });
  };

  const closeMenu = () => setIsOpen(false);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        scrolled
          ? "border-b border-border bg-background/85 backdrop-blur-md"
          : "border-b border-transparent",
      )}
    >
      <div className={cn(CONTAINER, "flex h-16 items-center justify-between")}>
        <Link to="/" className="flex items-baseline gap-1.5">
          <span className="font-serif-display text-2xl tracking-[-0.01em] text-foreground">
            talkbuddys
          </span>
          <span className="mb-0.5 inline-block h-1.5 w-1.5 rounded-full bg-primary" />
        </Link>

        <div className="landing-links hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
          <Link
            to="/safety"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            safety
          </Link>
        </div>

        <div className="hidden items-center gap-5 md:flex">
          <button
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            {isDarkMode ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <Link
            to="/login"
            className="text-sm text-foreground/70 transition-colors hover:text-foreground"
          >
            log in
          </Link>
          <Link
            to="/signup"
            className="landing-action inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-foreground/85"
          >
            start free
          </Link>
        </div>

        <div className="flex items-center gap-3 md:hidden">
          <button
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="text-muted-foreground"
          >
            {isDarkMode ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>
          <button
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={isOpen}
            className="text-foreground"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isOpen && (
        <div className="reveal-content border-t border-border bg-background md:hidden">
          <div className={cn(CONTAINER, "flex flex-col py-4")}>
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={closeMenu}
                className="border-b border-border py-3.5 text-base text-foreground"
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/safety"
              onClick={closeMenu}
              className="border-b border-border py-3.5 text-base text-foreground"
            >
              safety
            </Link>
            <Link
              to="/login"
              onClick={closeMenu}
              className="border-b border-border py-3.5 text-base text-foreground"
            >
              log in
            </Link>
            <Link
              to="/signup"
              onClick={closeMenu}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background"
            >
              start free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
