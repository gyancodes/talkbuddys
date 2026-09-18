import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { BrutalCard, BrutalButton } from "@/components/ui/brutal-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, Loader2, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { signIn, useSession } from "@/lib/auth";
import { getAdminBasePath } from "@/lib/subdomain";
import { NOINDEX_NOFOLLOW_ROBOTS, useSeo } from "@/lib/seo";

export default function AdminLogin() {
  useSeo({
    title: "TalkBuddys Admin Login",
    description: "Sign in to the TalkBuddys administration panel.",
    path: "/admin/login",
    robots: NOINDEX_NOFOLLOW_ROBOTS,
  });

  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { data: session, isPending: isSessionLoading } = useSession();

  // Auto-redirect if already logged in as admin
  useEffect(() => {
    if (!isSessionLoading && session?.user) {
      if ((session.user as any).role === "admin") {
        const target = getAdminBasePath() || "/";
        window.location.href = target;
      }
    }
  }, [session, isSessionLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data, error } = await signIn.email({
        email,
        password,
      });

      if (error) {
        toast({
          title: "Login failed",
          description: error.message ?? "Invalid admin credentials.",
          variant: "destructive",
        });
        return;
      }

      const user = data?.user as any;
      if (user?.role !== "admin") {
        toast({
          title: "Access Denied",
          description: "This portal is for administrators only.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Welcome back, Admin",
        description: "Accessing control panel...",
      });

      // Navigate to admin dashboard using window.location to ensure fresh session state
      const target = getAdminBasePath() || "/";
      window.location.href = target;
    } catch (err) {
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
    <div className="min-h-screen w-full bg-zinc-950 flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-full h-full overflow-hidden z-0 pointer-events-none opacity-20">
        <div className="absolute -top-20 -right-20 w-[600px] h-[600px] bg-red-600/30 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-zinc-600/20 rounded-full blur-[100px]" />
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="flex items-center justify-center gap-3 mb-10">
          <div className="w-12 h-12 bg-red-600 border-2 border-white flex items-center justify-center text-white shadow-[4px_4px_0px_0px_rgba(255,255,255,0.2)]">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <span className="text-3xl font-display font-black tracking-tighter text-white uppercase">
            Admin Portal
          </span>
        </div>

        <BrutalCard className="p-8 md:p-10 bg-zinc-900 border-zinc-700 text-white shadow-[12px_12px_0px_0px_rgba(255,0,0,0.5)]">
          <div className="mb-8 text-center md:text-left">
            <h1 className="text-2xl font-display font-black mb-2 uppercase tracking-wide">
              Secure Access
            </h1>
            <p className="text-zinc-400 text-sm">
              Enter your administrative credentials to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="font-bold text-zinc-300 uppercase text-xs tracking-widest"
              >
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="info@talkbuddys.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-zinc-800 border-zinc-700 text-white h-12 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus-visible:ring-red-600"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="password"
                className="font-bold text-zinc-300 uppercase text-xs tracking-widest"
              >
                Admin Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-zinc-800 border-zinc-700 text-white h-12 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus-visible:ring-red-600"
              />
            </div>

            <BrutalButton
              type="submit"
              disabled={isLoading}
              className="w-full h-14 text-lg bg-red-600 text-white hover:bg-red-700 border-transparent shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-0.5 hover:translate-y-0.5"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "AUTHENTICATE"
              )}
            </BrutalButton>
          </form>

          <Link
            to="/"
            className="mt-8 flex items-center justify-center gap-2 text-zinc-500 hover:text-white transition-colors text-sm font-bold uppercase tracking-tighter"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Main Application
          </Link>
        </BrutalCard>

        <p className="mt-8 text-center text-zinc-600 text-[10px] uppercase tracking-widest leading-relaxed">
          Authorized personnel only. All access attempts are logged and
          monitored. <br />
          System violation may lead to immediate suspension.
        </p>
      </div>
    </div>
  );
}
