import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X, Heart, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function Nav() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const savedTheme = window.localStorage.getItem("theme");
    const shouldUseDark = savedTheme
      ? savedTheme === "dark"
      : mediaQuery.matches;

    document.documentElement.classList.toggle("dark", shouldUseDark);
    setIsDarkMode(shouldUseDark);

    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      if (window.localStorage.getItem("theme")) return;
      document.documentElement.classList.toggle("dark", event.matches);
      setIsDarkMode(event.matches);
    };

    window.addEventListener("scroll", handleScroll);
    mediaQuery.addEventListener("change", handleSystemThemeChange);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
    };
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("theme", next ? "dark" : "light");
      return next;
    });
  };

  return (
    <nav
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        scrolled
          ? "bg-white/95 dark:bg-black/90 backdrop-blur-md border-b-2 border-black dark:border-white/10 py-3"
          : "bg-transparent border-transparent py-5",
      )}
    >
      <div className="container mx-auto px-8 md:px-16 lg:px-24 flex items-center justify-between">
        <Link to="/" className="group flex items-center gap-3">
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 bg-black dark:bg-white translate-x-1 translate-y-1 transition-transform group-hover:translate-x-1.5 group-hover:translate-y-1.5"></div>
            <div className="absolute inset-0 bg-white dark:bg-zinc-900 border-2 border-black dark:border-white/10 flex items-center justify-center p-1.5">
              <img src="/talkbuddys.svg" alt="TalkBuddys" className="w-full h-full" />
            </div>
          </div>
          <span className="text-2xl font-display font-black tracking-tighter text-black dark:text-white">
            TalkBuddys
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-10">
          <div className="flex items-center gap-8 font-bold text-sm uppercase tracking-wide text-black dark:text-white">
            <a
              href="#"
              className="hover:text-primary transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 after:h-0.5 after:bg-primary after:transition-all hover:after:w-full"
            >
              How it Works
            </a>
            <a
              href="#"
              className="hover:text-primary transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 after:h-0.5 after:bg-primary after:transition-all hover:after:w-full"
            >
              Features
            </a>
            <a
              href="#"
              className="hover:text-primary transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 after:h-0.5 after:bg-primary after:transition-all hover:after:w-full"
            >
              Safety
            </a>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={toggleDarkMode}
              className="w-10 h-10 rounded-full border-2 border-transparent hover:border-black/10 dark:hover:border-white/10 flex items-center justify-center text-black dark:text-white transition-colors"
            >
              {isDarkMode ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
            <Link
              to="/login"
              className="font-bold hover:text-primary text-black dark:text-white"
            >
              Log In
            </Link>
            <Link
              to="/signup"
              className="py-2.5 px-6 text-sm bg-black dark:bg-white text-white dark:text-black hover:bg-black/80 dark:hover:bg-white/90 hover:translate-x-0 hover:translate-y-0 hover:shadow-none shadow-[4px_4px_0px_0px_rgba(255,0,128,1)] border-transparent"
            >
              Sign Up
            </Link>
          </div>
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={toggleDarkMode}
            className="p-2 text-black dark:text-white"
          >
            {isDarkMode ? (
              <Sun className="w-6 h-6" />
            ) : (
              <Moon className="w-6 h-6" />
            )}
          </button>
          <button
            className="p-2 border-2 border-black dark:border-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-[2px_2px_0px_0px_rgba(255,255,255,1)] active:translate-y-0.5 active:shadow-none bg-white dark:bg-black text-black dark:text-white transition-all"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden absolute top-full left-0 right-0 bg-white dark:bg-black border-b-2 border-black dark:border-white/10 p-6 flex flex-col gap-6 shadow-[0px_4px_0px_0px_rgba(0,0,0,0.1)] animate-in slide-in-from-top-2 text-black dark:text-white">
          <a
            href="#"
            className="font-display font-bold text-2xl hover:text-primary"
          >
            How it Works
          </a>
          <a
            href="#"
            className="font-display font-bold text-2xl hover:text-primary"
          >
            Features
          </a>
          <a
            href="#"
            className="font-display font-bold text-2xl hover:text-primary"
          >
            Safety
          </a>
          <Link
            to="/login"
            className="font-display font-bold text-2xl hover:text-primary block"
          >
            Log In
          </Link>
          <div className="h-px bg-gray-200 dark:bg-gray-800 w-full my-2"></div>
          <Link
            to="/signup"
            className="w-full justify-center text-lg py-4 bg-black dark:bg-white text-white dark:text-black shadow-[4px_4px_0px_0px_rgba(255,0,128,1)]"
          >
            Sign Up
          </Link>
        </div>
      )}
    </nav>
  );
}
