import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { BrutalCard, BrutalButton } from "@/components/ui/brutal-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Loader2, CheckCircle2, XCircle, User, Headphones } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { signIn, signUp, useSession, authClient } from "@/lib/auth";
import { api } from "@/lib/api";
import { analytics } from "@/lib/analytics";
import { getAdminBasePath } from "@/lib/subdomain";

type EmailStatus = "idle" | "checking" | "available" | "taken";

export default function AuthPage({
  mode = "login",
}: {
  mode?: "login" | "signup";
}) {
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
      const role = (session.user as any).role;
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
        } as any);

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

        const user = data?.user as any;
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
    } catch (err) {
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
    } catch (err) {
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
    <div className="min-h-screen w-full bg-background flex flex-col relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute -top-20 -right-20 w-[600px] h-[600px] bg-gradient-to-br from-primary/20 to-purple-500/20 rounded-full blur-[100px] opacity-60" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-yellow-300/20 rounded-full blur-[80px] opacity-40" />
      </div>

      <div className="container mx-auto px-6 py-8 relative z-10 flex-1 flex flex-col">
        <header className="flex justify-between items-center mb-8 md:mb-12">
          <Link to="/" className="group flex items-center gap-3">
            <div className="relative w-10 h-10">
              <div className="absolute inset-0 bg-black dark:bg-zinc-200 translate-x-1 translate-y-1 transition-transform group-hover:translate-x-1.5 group-hover:translate-y-1.5"></div>
              <div className="absolute inset-0 bg-white dark:bg-zinc-900 border-2 border-border flex items-center justify-center p-1.5">
                <img src="/talkbuddys.svg" alt="TalkBuddys" className="w-full h-full" />
              </div>
            </div>
            <span className="text-2xl font-display font-black tracking-tighter">
              TalkBuddys
            </span>
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 font-bold hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center pb-12">
          <div className="w-full max-w-md">
            <BrutalCard className="p-8 md:p-10 shadow-[8px_8px_0px_0px_hsl(var(--border))]">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-display font-black mb-2">
                  {showOtp
                    ? "Verify your email"
                    : mode === "login"
                    ? "Welcome Back"
                    : "Create Your Account"}
                </h1>
                <p className="text-muted-foreground">
                  {showOtp
                    ? `We've sent a 6-digit code to ${email}.`
                    : mode === "login"
                    ? "Enter your credentials to access your account."
                    : "Sign up to start connecting with real people."}
                </p>
              </div>

              {showOtp ? (
                <form onSubmit={handleVerifyOtp} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="otp" className="font-bold">
                      Verification Code
                    </Label>
                    <Input
                      id="otp"
                      placeholder="123456"
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="border-2 border-border h-12 text-center text-2xl tracking-widest shadow-[2px_2px_0px_0px_hsl(var(--border))] focus-visible:ring-primary focus-visible:ring-offset-0 focus-visible:shadow-[4px_4px_0px_0px_hsl(var(--border))] transition-all"
                      maxLength={6}
                    />
                  </div>
                  <BrutalButton
                    type="submit"
                    disabled={isVerifyingOtp}
                    className="w-full h-14 text-lg bg-black text-white dark:bg-white dark:text-black hover:bg-gray-900 dark:hover:bg-white/90 border-transparent shadow-[4px_4px_0px_0px_rgba(255,0,128,1)] hover:shadow-[2px_2px_0px_0px_rgba(255,0,128,1)]"
                  >
                    {isVerifyingOtp ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      "Verify & Continue"
                    )}
                  </BrutalButton>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {mode === "signup" && (
                  <div className="space-y-2">
                    <Label htmlFor="name" className="font-bold">
                      Full Name
                    </Label>
                    <Input
                      id="name"
                      placeholder="Jane Doe"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="border-2 border-border h-12 shadow-[2px_2px_0px_0px_hsl(var(--border))] focus-visible:ring-primary focus-visible:ring-offset-0 focus-visible:shadow-[4px_4px_0px_0px_hsl(var(--border))] transition-all"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email" className="font-bold">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="jane@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="border-2 border-border h-12 shadow-[2px_2px_0px_0px_hsl(var(--border))] focus-visible:ring-primary focus-visible:ring-offset-0 focus-visible:shadow-[4px_4px_0px_0px_hsl(var(--border))] transition-all"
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
                  <div className="flex justify-between items-center">
                    <Label htmlFor="password" className="font-bold">
                      Password
                    </Label>
                    {mode === "login" && (
                      <Link
                        to="/forgot-password"
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        Forgot?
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
                    className="border-2 border-border h-12 shadow-[2px_2px_0px_0px_hsl(var(--border))] focus-visible:ring-primary focus-visible:ring-offset-0 focus-visible:shadow-[4px_4px_0px_0px_hsl(var(--border))] transition-all"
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

                <BrutalButton
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-14 text-lg bg-black text-white dark:bg-white dark:text-black hover:bg-gray-900 dark:hover:bg-white/90 border-transparent shadow-[4px_4px_0px_0px_rgba(255,0,128,1)] hover:shadow-[2px_2px_0px_0px_rgba(255,0,128,1)]"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : mode === "login" ? (
                    "Log In"
                  ) : (
                    "Sign Up"
                  )}
                </BrutalButton>

                {mode === "signup" && (
                  <div className="space-y-3 pt-4">
                    <Label className="font-bold text-base">I want to join as a:</Label>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => setIsCompanion(false)}
                        className={`flex flex-col items-center justify-center p-4 border-2 rounded-xl transition-all ${
                          !isCompanion 
                            ? "border-primary bg-primary/10 shadow-[4px_4px_0px_0px_hsl(var(--primary))] scale-[1.02]" 
                            : "border-border bg-card hover:bg-accent hover:border-primary/50"
                        }`}
                      >
                        <div className={`p-3 rounded-full mb-2 ${!isCompanion ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                          <User className="w-6 h-6" />
                        </div>
                        <span className="font-bold text-base">User</span>
                        <span className="text-[10px] text-muted-foreground mt-1 text-center leading-tight">Find someone<br/>to talk to</span>
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => setIsCompanion(true)}
                        className={`flex flex-col items-center justify-center p-4 border-2 rounded-xl transition-all ${
                          isCompanion 
                            ? "border-primary bg-primary/10 shadow-[4px_4px_0px_0px_hsl(var(--primary))] scale-[1.02]" 
                            : "border-border bg-card hover:bg-accent hover:border-primary/50"
                        }`}
                      >
                        <div className={`p-3 rounded-full mb-2 ${isCompanion ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                          <Headphones className="w-6 h-6" />
                        </div>
                        <span className="font-bold text-base">Companion</span>
                        <span className="text-[10px] text-muted-foreground mt-1 text-center leading-tight">Listen and<br/>get paid</span>
                      </button>
                    </div>

                    {isCompanion && (
                      <div className="text-xs text-muted-foreground bg-muted/50 border border-border/50 rounded-md p-3 mt-4 animate-in fade-in slide-in-from-top-2">
                        <span className="font-semibold block mb-1 text-foreground">Companion Onboarding:</span>
                        After verifying your email you'll be asked to record a
                        short voice introduction, which our admin team will
                        review before you can take calls.
                      </div>
                    )}
                  </div>
                )}
                </form>
              )}

              {!showOtp && (
                <div className="mt-8 text-center text-sm font-medium">
                  {mode === "login" ? (
                    <p>
                      Don't have an account?{" "}
                      <Link
                        to="/signup"
                        className="text-primary font-bold hover:underline"
                      >
                        Sign up
                      </Link>
                    </p>
                  ) : (
                    <p>
                      Already have an account?{" "}
                      <Link
                        to="/login"
                        className="text-primary font-bold hover:underline"
                      >
                        Log in
                      </Link>
                    </p>
                  )}
                </div>
              )}
            </BrutalCard>
          </div>
        </main>
      </div>
    </div>
  );
}
