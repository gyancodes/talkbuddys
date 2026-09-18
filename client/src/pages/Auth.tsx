import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, CheckCircle2, XCircle, User, Headphones } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { signIn, signUp, useSession, authClient } from "@/lib/auth";
import { api } from "@/lib/api";
import { analytics } from "@/lib/analytics";
import { getAdminBasePath } from "@/lib/subdomain";
import { NOINDEX_NOFOLLOW_ROBOTS, useSeo } from "@/lib/seo";

type EmailStatus = "idle" | "checking" | "available" | "taken";

export default function AuthPage({
  mode = "login",
}: {
  mode?: "login" | "signup";
}) {
  useSeo(
    mode === "signup"
      ? {
          title: "Create Your Free TalkBuddys Account",
          description:
            "Sign up for TalkBuddys in minutes and start a voice or video call with an ID-verified companion. You only pay per minute from your wallet — no subscription.",
          path: "/signup",
        }
      : {
          title: "Log In to TalkBuddys",
          description:
            "Log in to your TalkBuddys account to call verified companions, top up your coin wallet and see your conversation history.",
          path: "/login",
          robots: NOINDEX_NOFOLLOW_ROBOTS,
        },
  );

  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isCompanion, setIsCompanion] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailStatus>("idle");
  const [showOtp, setShowOtp] = useState(false);
  const [otp, setOtp] = useState("");
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const { data: session, isPending: isSessionLoading } = useSession();

  const passwordRules = useMemo(() => [
    { key: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
    { key: "alphanumeric", label: "Only letters and numbers", test: (p: string) => /^[a-zA-Z0-9]+$/.test(p) },
  ], []);

  const allRulesMet = useMemo(() =>
    passwordRules.every((r) => r.test(password)),
    [password, passwordRules],
  );

  // Auto-redirect if already logged in (e.g. user revisits the page after
  // completing signup). Don't redirect if we're mid-flow on the OTP step
  // — that would skip the remaining signup steps.
  useEffect(() => {
    if (showOtp) return;
    if (!isSessionLoading && session?.user) {
      const role = (session.user as { role?: string } | undefined)?.role;
      if (role === "admin") {
        window.location.href = getAdminBasePath() || "/admin";
      } else if (role === "companion") {
        navigate({ to: "/companion" });
      } else {
        navigate({ to: "/dashboard" });
      }
    }
  }, [session, isSessionLoading, navigate, showOtp]);

  // Debounced real-time email availability check for signup
  useEffect(() => {
    if (mode !== "signup") return;

    const trimmed = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      setEmailStatus("idle");
      return;
    }

    let cancelled = false;
    setEmailStatus("checking");

    const timer = setTimeout(async () => {
      try {
        const { exists } = await api.user.checkEmail(trimmed);
        if (!cancelled) setEmailStatus(exists ? "taken" : "available");
      } catch {
        if (!cancelled) setEmailStatus("idle");
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [email, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (mode === "signup") {
        if (emailStatus === "taken") {
          toast({
            title: "Email already in use",
            description:
              "This email is already registered. Please log in or use a different email.",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }
        if (!allRulesMet) {
          toast({
            title: "Weak password",
            description: "Please meet all password requirements before signing up.",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }
        const { error } = await signUp.email({
          name,
          email,
          password,
          role: isCompanion ? "companion" : "user",
        } as {
          name: string;
          email: string;
          password: string;
          role: "companion" | "user";
        });

        if (error) {
          analytics.auth.loginFailed(error.message || "Signup failed", { email, role: isCompanion ? "companion" : "user" });
          toast({
            title: "Sign up failed",
            description:
              error.message ?? "Please check your details and try again.",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }

        analytics.auth.signupSuccess({ role: isCompanion ? "companion" : "user", email });

        if (isCompanion) {
          // Send OTP for companion — verifies email ownership
          // and is what creates the session. The voice sample is
          // recorded LATER on the companion dashboard, not here.
          const { error: otpError } = await authClient.emailOtp.sendVerificationOtp({
            email,
            type: "email-verification",
          });

          if (otpError) {
            toast({
              title: "Warning",
              description: "Account created, but we couldn't send the verification code. Please log in to request a new one.",
              variant: "destructive",
            });
            navigate({ to: "/companion" });
            return;
          }

          toast({
            title: "Account created!",
            description: "Please check your email for the verification code.",
          });

          setShowOtp(true);
          setIsLoading(false);
          return;
        } else {
          // For regular users, automatically sign in without OTP
          const { error: signInError } = await signIn.email({
            email,
            password,
          });

          if (signInError) {
            toast({
              title: "Warning",
              description: "Account created but we couldn't log you in automatically. Please log in manually.",
              variant: "destructive",
            });
            setIsLoading(false);
            return;
          }

          analytics.auth.loginSuccess({ role: "user", email });

          toast({
            title: "Account created!",
            description: "Welcome to TalkBuddys!",
          });

          navigate({ to: "/dashboard" });
          return;
        }
      } else {
        const { data, error } = await signIn.email({
          email,
          password,
        });

        if (error) {
          analytics.auth.loginFailed(error.message || "Invalid credentials", { email });
          toast({
            title: "Login failed",
            description: error.message ?? "Invalid email or password.",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }

        const user = data?.user as
          | { id?: string; role?: string }
          | undefined;
        analytics.auth.loginSuccess({ userId: user?.id, role: user?.role, email });

        toast({
          title: "Welcome back!",
          description: "Redirecting...",
        });

        // Redirect based on role in user object
        if (user?.role === "admin") {
          window.location.href = getAdminBasePath() || "/admin";
        } else if (user?.role === "companion") {
          window.location.href = "/companion";
        } else {
          window.location.href = "/dashboard";
        }
      }
    } catch {
      toast({
        title: "Something went wrong",
        description: "Please try again later.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifyingOtp(true);

    try {
      const { error } = await authClient.emailOtp.verifyEmail({
        email,
        otp,
      });

      if (error) {
        toast({
          title: "Verification failed",
          description: error.message || "Invalid or expired code.",
          variant: "destructive",
        });
        return;
      }

      // Log the user in — creates the authenticated session.
      await signIn.email({
        email,
        password,
      });

      // Regular users get a welcome email. Companions don't — they get
      // an "under review" email later when they upload their voice
      // sample from the companion dashboard.
      if (!isCompanion) {
        api.user.sendWelcomeEmail().catch(() => {});
      }

      toast({
        title: "Email verified!",
        description: isCompanion
          ? "Welcome! Next, introduce yourself with a short voice recording."
          : "Redirecting to dashboard...",
      });

      if (isCompanion) {
        window.location.href = "/companion";
      } else {
        window.location.href = "/dashboard";
      }
    } catch {
      toast({
        title: "Verification failed",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-8">
        <header className="mb-10 flex items-center justify-between md:mb-14">
          <Link to="/" className="flex items-baseline gap-1.5">
            <span className="font-serif-display text-2xl tracking-[-0.01em] text-foreground">
              talkbuddys
            </span>
            <span className="mb-0.5 inline-block h-1.5 w-1.5 rounded-full bg-primary" />
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> back to home
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center pb-12">
          <div className="w-full max-w-md">
            <div className="rounded-3xl border border-border bg-card p-8 sm:p-10">
              <div className="mb-8">
                <h1 className="font-serif-display text-4xl leading-[1.1] text-foreground sm:text-[2.75rem]">
                  {showOtp
                    ? "check your email"
                    : mode === "login"
                    ? "welcome back"
                    : "create your account"}
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  {showOtp
                    ? `we sent a 6-digit code to ${email}.`
                    : mode === "login"
                    ? "log in to pick up where you left off."
                    : "sign up to start connecting with real people."}
                </p>
              </div>

              {showOtp ? (
                <form onSubmit={handleVerifyOtp} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="otp" className="text-sm font-medium">
                      verification code
                    </Label>
                    <Input
                      id="otp"
                      placeholder="123456"
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="h-12 rounded-xl border-border bg-background text-center text-xl tracking-[0.4em] focus-visible:ring-primary/40"
                      maxLength={6}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isVerifyingOtp}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-[15px] font-medium text-background transition-colors hover:bg-foreground/85 disabled:opacity-60"
                  >
                    {isVerifyingOtp ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "verify & continue"
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {mode === "signup" && (
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-sm font-medium">
                      full name
                    </Label>
                    <Input
                      id="name"
                      placeholder="jane doe"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-12 rounded-xl border-border bg-background focus-visible:ring-primary/40"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">
                    email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="jane@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 rounded-xl border-border bg-background focus-visible:ring-primary/40"
                  />
                  {mode === "signup" && emailStatus !== "idle" && (
                    <div className="flex items-center gap-2 text-sm mt-1">
                      {emailStatus === "checking" && (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">
                            Checking availability...
                          </span>
                        </>
                      )}
                      {emailStatus === "available" && (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                          <span className="text-green-600 dark:text-green-400">
                            Email is available
                          </span>
                        </>
                      )}
                      {emailStatus === "taken" && (
                        <>
                          <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                          <span className="text-red-600 dark:text-red-400">
                            This email is already registered. Try logging in instead.
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-sm font-medium">
                      password
                    </Label>
                    {mode === "login" && (
                      <Link
                        to="/forgot-password"
                        className="text-xs text-muted-foreground underline decoration-border underline-offset-2 transition-colors hover:text-foreground hover:decoration-foreground"
                      >
                        forgot?
                      </Link>
                    )}
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setPasswordTouched(true)}
                    className="h-12 rounded-xl border-border bg-background focus-visible:ring-primary/40"
                  />
                  {mode === "signup" && passwordTouched && (
                    <div className="mt-3 space-y-1.5">
                      {passwordRules.map((rule) => {
                        const met = rule.test(password);
                        return (
                          <div key={rule.key} className="flex items-center gap-2 text-sm">
                            {met ? (
                              <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                            )}
                            <span className={met ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}>
                              {rule.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-[15px] font-medium text-background transition-colors hover:bg-foreground/85 disabled:opacity-60"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : mode === "login" ? (
                    "log in"
                  ) : (
                    "create account"
                  )}
                </button>

                {mode === "signup" && (
                  <div className="space-y-3 pt-2">
                    <Label className="text-sm font-medium">
                      i want to join as
                    </Label>
                    <div className="space-y-2.5">
                      {[
                        {
                          value: false,
                          icon: User,
                          title: "a member",
                          hint: "find someone to talk to",
                        },
                        {
                          value: true,
                          icon: Headphones,
                          title: "a companion",
                          hint: "listen and get paid",
                        },
                      ].map((option) => {
                        const selected = isCompanion === option.value;
                        return (
                          <button
                            key={option.title}
                            type="button"
                            onClick={() => setIsCompanion(option.value)}
                            className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-colors ${
                              selected
                                ? "border-foreground/50 bg-secondary/60"
                                : "border-border bg-card hover:border-foreground/25"
                            }`}
                          >
                            <span
                              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                                selected
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <option.icon className="h-4 w-4" />
                            </span>
                            <span>
                              <span className="block text-sm font-medium text-foreground">
                                {option.title}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                {option.hint}
                              </span>
                            </span>
                            <span
                              aria-hidden
                              className={`ml-auto inline-block h-4 w-4 rounded-full border ${
                                selected
                                  ? "border-primary bg-primary"
                                  : "border-border"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {isCompanion && (
                      <div className="mt-4 animate-in rounded-2xl border border-border bg-muted/50 p-4 text-xs leading-relaxed text-muted-foreground fade-in slide-in-from-top-2">
                        <span className="mb-1 block font-semibold text-foreground">
                          companion onboarding:
                        </span>
                        after verifying your email you&apos;ll be asked to
                        record a short voice introduction, which our team will
                        review before you can take calls.
                      </div>
                    )}
                  </div>
                )}
                </form>
              )}

              {!showOtp && (
                <div className="mt-8 text-center text-sm text-muted-foreground">
                  {mode === "login" ? (
                    <p>
                      new here?{" "}
                      <Link
                        to="/signup"
                        className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
                      >
                        create an account
                      </Link>
                    </p>
                  ) : (
                    <p>
                      already have an account?{" "}
                      <Link
                        to="/login"
                        className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
                      >
                        log in
                      </Link>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
