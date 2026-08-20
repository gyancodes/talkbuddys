import { BrutalButton } from "@/components/ui/brutal-card";
import { Heart, Instagram, Twitter, Linkedin } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function CTA() {
  return (
    <section className="py-24 bg-gradient-to-r from-pink-50 via-purple-50 to-red-50 dark:from-zinc-900 dark:via-zinc-950 dark:to-zinc-900 text-zinc-900 dark:text-zinc-50 border-t-2 border-border relative overflow-hidden">
      <div className="container mx-auto px-8 md:px-16 lg:px-24 relative z-10">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-16">
          <div className="flex-1 text-center lg:text-left">
            <span className="inline-block px-3 py-1 mb-6 text-xs font-bold uppercase tracking-widest text-primary border-2 border-border bg-card shadow-[4px_4px_0px_0px_hsl(var(--border))]">
              Start Your Journey
            </span>
            <h2 className="text-4xl md:text-6xl font-display font-black mb-6 leading-tight">
              Just Want Someone <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-600 to-primary animate-gradient">
                To Talk To?
              </span>
            </h2>
            <p className="text-xl md:text-2xl mb-10 text-muted-foreground font-medium max-w-lg mx-auto lg:mx-0 leading-relaxed">
              No scheduling, no awkwardness. Just hop on and chat with someone
              friendly whenever you feel like it.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <BrutalButton className="flex items-center gap-3 h-16 bg-black text-white dark:bg-white dark:text-black hover:bg-gray-900 dark:hover:bg-white/90 shadow-[6px_6px_0px_0px_rgba(255,0,128,1)] border-transparent px-8">
                <div className="text-left">
                  <div className="text-[10px] uppercase font-bold tracking-wider opacity-80">
                    Coming Soon to
                  </div>
                  <div className="text-xl font-bold leading-none">
                    App Store
                  </div>
                </div>
              </BrutalButton>

              <a
                href="https://play.google.com/store/apps/details?id=com.threebrainstech.talkbuddys&hl=en_IN"
                target="_blank"
                rel="noopener noreferrer"
              >
                <BrutalButton
                  variant="secondary"
                  className="flex items-center gap-3 h-16 shadow-[6px_6px_0px_0px_hsl(var(--border))] px-8"
                >
                  <div className="text-left">
                    <div className="text-[10px] uppercase font-bold tracking-wider opacity-80">
                      Get it on
                    </div>
                    <div className="text-xl font-bold leading-none">
                      Google Play
                    </div>
                  </div>
                </BrutalButton>
              </a>
            </div>
          </div>

          <div className="flex-1 flex justify-center lg:justify-end relative w-full max-w-md">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-gradient-to-tr from-pink-200 to-purple-200 dark:from-primary/30 dark:to-purple-500/30 rounded-full blur-[80px] opacity-60"></div>
            <div className="relative z-10 rotate-3 transition-transform hover:rotate-0 duration-500">
              <div className="absolute inset-0 bg-black dark:bg-zinc-200 rounded-[2.5rem] translate-x-3 translate-y-3"></div>
              <img
                src="/app-mockup.png"
                alt="App Mockup"
                className="relative z-10 w-full rounded-[2.5rem] border-4 border-black dark:border-zinc-200 bg-white dark:bg-zinc-900"
              />

              {/* Floating Elements */}
              <div className="absolute -top-6 -right-6 bg-card border-2 border-border p-4 shadow-[4px_4px_0px_0px_hsl(var(--border))] animate-bounce duration-[4000ms]">
                <Heart className="w-8 h-8 text-red-500 fill-current" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer>
      {/* Become a Companion Banner */}
      <div className="bg-primary text-white border-t-2 border-black py-12 px-8 md:px-16 lg:px-24">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
          <div>
            <h3 className="text-3xl font-display font-black mb-2 uppercase">
              Want to become a companion?
            </h3>
            <p className="text-lg font-medium opacity-90">
              Have meaningful conversations and help people feel heard. Flexible
              hours, your own schedule.
            </p>
          </div>
          <Link to="/signup" onClick={() => window.scrollTo(0, 0)}>
            <BrutalButton className="bg-card text-card-foreground hover:bg-secondary px-8 py-4 text-lg border-2 border-border shadow-[4px_4px_0px_0px_hsl(var(--border))]">
              APPLY NOW
            </BrutalButton>
          </Link>
        </div>
      </div>

      {/* Main Footer */}
      <div className="bg-black text-white pt-20 pb-12 border-t-2 border-black">
        <div className="container mx-auto px-8 md:px-16 lg:px-24">
          <div className="flex flex-col lg:flex-row justify-between gap-16 mb-20">
            {/* Brand Column */}
            <div className="lg:w-1/3">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-white border-2 border-white flex items-center justify-center p-1.5">
                  <img src="/talkbuddys.svg" alt="TalkBuddys" className="w-full h-full" />
                </div>
                <span className="text-2xl font-display font-black tracking-tighter text-white">
                  TALKBUDDYS
                </span>
              </div>
              <p className="text-gray-400 leading-relaxed mb-8 max-w-sm">
                Real conversations with real people. Connect with verified
                companions for emotional support and meaningful chats.
              </p>
              <div className="flex gap-4">
                {[Instagram, Twitter, Linkedin].map((Icon, i) => (
                  <a
                    key={i}
                    href="#"
                    className="w-10 h-10 border-2 border-white/20 hover:border-white hover:bg-white hover:text-black flex items-center justify-center transition-all"
                  >
                    <Icon className="w-5 h-5" />
                  </a>
                ))}
              </div>
            </div>

            {/* Links Columns */}
            <div className="lg:w-2/3 grid grid-cols-2 md:grid-cols-4 gap-8">
              <div>
                <h4 className="font-bold text-primary mb-6 uppercase tracking-wider text-sm">
                  Company
                </h4>
                <ul className="space-y-4 text-gray-400 text-sm">
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      About
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      Careers
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      Press
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      Blog
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-primary mb-6 uppercase tracking-wider text-sm">
                  Product
                </h4>
                <ul className="space-y-4 text-gray-400 text-sm">
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      How It Works
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      Features
                    </a>
                  </li>

                  <li>
                    <a
                      href="https://play.google.com/store/apps/details?id=com.threebrainstech.talkbuddys&hl=en_IN"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors"
                    >
                      Download App
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-primary mb-6 uppercase tracking-wider text-sm">
                  Safety
                </h4>
                <ul className="space-y-4 text-gray-400 text-sm">
                  <li>
                    <Link to="/safety" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      Trust & Safety
                    </Link>
                  </li>
                  <li>
                    <Link to="/community-guidelines" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      Community Guidelines
                    </Link>
                  </li>
                  <li>
                    <Link to="/deletion-request" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      Delete Account
                    </Link>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      Report an Issue
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white transition-colors">
                      Support
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-primary mb-6 uppercase tracking-wider text-sm">
                  Legal
                </h4>
                <ul className="space-y-4 text-gray-400 text-sm">
                  <li>
                    <Link to="/privacy-policy" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/terms-of-use" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      Terms of Service
                    </Link>
                  </li>
                  <li>
                    <Link to="/payment-policy" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      Payment Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/csae-policy" onClick={() => window.scrollTo(0, 0)} className="hover:text-white transition-colors">
                      CSAE Policy
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-gray-500">
            <p>&copy; 2026 TalkBuddys. All rights reserved.</p>
            <p className="flex items-center gap-1">
              Made with <Heart className="w-3 h-3 text-red-500 fill-current" />{" "}
              for real human connection
            </p>
          </div>

          {/* Disclaimer Box */}
          <div className="mt-12 p-6 bg-white/5 border border-white/10 rounded-lg text-xs text-gray-500 leading-relaxed text-center md:text-left">
            <p>
              TalkBuddys is committed to ethical practices and genuine human
              connection. We strictly prohibit adult content, harassment, and
              any form of exploitation. All companions are verified adults who
              have agreed to our community guidelines. By using TalkBuddys, you
              agree to treat all companions with respect and dignity.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
