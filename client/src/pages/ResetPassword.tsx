import { useState, useMemo } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { BrutalCard, BrutalButton } from "@/components/ui/brutal-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, ArrowLeft, Loader2, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { authClient } from "@/lib/auth";

function getQueryToken(): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  return params.get("token") || "";
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const token = useMemo(getQueryToken, []);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const passwordRules = useMemo(() => [
    { key: "length", label: "At least 10 characters", test: (p: string) => p.length >= 10 },
    { key: "uppercase", label: "At least 1 uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
    { key: "lowercase", label: "At least 1 lowercase letter", test: (p: string) => /[a-z]/.test(p) },
    { key: "number", label: "At least 1 number", test: (p: string) => /[0-9]/.test(p) },
    { key: "symbol", label: "At least 1 symbol", test: (p: string) => /[\W_]/.test(p) },
  ], []);

  const allRulesMet = useMemo(() =>
    passwordRules.every((r) => r.test(password)),
    [password, passwordRules],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!token) {
      toast({
        title: "Invalid reset link",
        description: "This link is missing a reset token. Please request a new one.",
        variant: "destructive",
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure both passwords match.",
        variant: "destructive",
      });
      return;
    }

    if (!allRulesMet) {
      toast({
        title: "Weak password",
        description: "Please meet all password requirements.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await authClient.resetPassword({
        token,
        newPassword: password,
      });

      if (error) {
        toast({
          title: "Reset failed",
          description: error.message ?? "This link may be invalid or expired. Please request a new one.",
          variant: "destructive",
        });
        return;
      }

      setSuccess(true);
    } catch {
      toast({
        title: "Something went wrong",
        description: "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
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
            to="/login"
            className="flex items-center gap-2 font-bold hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to login
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center pb-12">
          <div className="w-full max-w-md">
            <BrutalCard className="p-8 md:p-10 shadow-[8px_8px_0px_0px_hsl(var(--border))]">
              {success ? (
                <div className="text-center py-6">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 mb-6">
                    <ShieldCheck className="w-8 h-8 text-green-600 dark:text-green-400" />
                  </div>
                  <h1 className="text-3xl font-display font-black mb-3">
                    Password updated!
                  </h1>
                  <p className="text-muted-foreground mb-8 leading-relaxed">
                    Your password has been changed successfully. You can now
                    log in with your new password.
                  </p>
                  <BrutalButton
                    type="button"
                    onClick={() => navigate({ to: "/login" })}
                    className="w-full h-12 bg-black text-white dark:bg-white dark:text-black hover:bg-gray-900 dark:hover:bg-white/90 border-transparent shadow-[4px_4px_0px_0px_rgba(255,0,128,1)]"
                  >
                    Go to login
                  </BrutalButton>
                </div>
              ) : (
                <>
                  <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-6">
                      <ShieldCheck className="w-8 h-8 text-primary" />
                    </div>
                    <h1 className="text-3xl font-display font-black mb-2">
                      Create new password
                    </h1>
                    <p className="text-muted-foreground">
                      Choose a strong new password for your account.
                    </p>
                  </div>

                  {!token && (
                    <div className="mb-6 flex items-start gap-3 rounded-lg border-2 border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-4">
                      <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-sm text-amber-800 dark:text-amber-200">
                        <p className="font-bold">Invalid or missing reset link</p>
                        <p className="mt-1">
                          Please open the link from your reset email, or{" "}
                          <Link to="/forgot-password" className="underline font-semibold">
                            request a new one
                          </Link>
                          .
                        </p>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="password" className="font-bold">
                        New Password
                      </Label>
                      <Input
                        id="password"
                        type="password"
                        placeholder="••••••••"
                        required
                        minLength={10}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onFocus={() => setPasswordTouched(true)}
                        className="border-2 border-border h-12 shadow-[2px_2px_0px_0px_hsl(var(--border))] focus-visible:ring-primary focus-visible:ring-offset-0 focus-visible:shadow-[4px_4px_0px_0px_hsl(var(--border))] transition-all"
                      />
                      {passwordTouched && (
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

                    <div className="space-y-2">
                      <Label htmlFor="confirm-password" className="font-bold">
                        Confirm New Password
                      </Label>
                      <Input
                        id="confirm-password"
                        type="password"
                        placeholder="••••••••"
                        required
                        minLength={10}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="border-2 border-border h-12 shadow-[2px_2px_0px_0px_hsl(var(--border))] focus-visible:ring-primary focus-visible:ring-offset-0 focus-visible:shadow-[4px_4px_0px_0px_hsl(var(--border))] transition-all"
                      />
                      {confirmPassword && password !== confirmPassword && (
                        <p className="mt-2 text-sm font-medium text-red-500">
                          Passwords do not match.
                        </p>
                      )}
                    </div>

                    <BrutalButton
                      type="submit"
                      disabled={isLoading}
                      className="w-full h-14 text-lg bg-black text-white dark:bg-white dark:text-black hover:bg-gray-900 dark:hover:bg-white/90 border-transparent shadow-[4px_4px_0px_0px_rgba(255,0,128,1)] hover:shadow-[2px_2px_0px_0px_rgba(255,0,128,1)]"
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                      ) : (
                        "Reset password"
                      )}
                    </BrutalButton>
                  </form>

                  <div className="mt-8 text-center text-sm font-medium">
                    <p>
                      Changed your mind?{" "}
                      <Link
                        to="/login"
                        className="text-primary font-bold hover:underline"
                      >
                        Log in
                      </Link>
                    </p>
                  </div>
                </>
              )}
            </BrutalCard>
          </div>
        </main>
      </div>
    </div>
  );
}
