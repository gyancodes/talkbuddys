import { BrutalCard, BrutalButton } from "@/components/ui/brutal-card";
import { Check } from "lucide-react";

export function Pricing() {
  return (
    <section className="py-24 bg-background border-t-2 border-border text-foreground">
      <div className="container mx-auto px-8 md:px-16 lg:px-24 text-center">
        <h2 className="text-4xl md:text-5xl font-display font-bold mb-16">Simple, Transparent Pricing</h2>
        
        <div className="max-w-md mx-auto relative">
            <div className="absolute -top-6 -right-6 z-20">
                <div className="bg-yellow-300 border-2 border-border px-4 py-2 font-bold shadow-[4px_4px_0px_0px_hsl(var(--border))] rotate-6">
                    Best Value
                </div>
            </div>
            
            <BrutalCard className="p-8 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-pink-500 to-purple-600"></div>
                
                <h3 className="text-2xl font-bold text-muted-foreground mb-4">Pay As You Go</h3>
                <div className="flex items-baseline justify-center gap-1 mb-6">
                    <span className="text-6xl font-display font-bold">₹15</span>
                    <span className="text-xl font-medium text-muted-foreground">/ min</span>
                </div>
                
                <p className="text-muted-foreground mb-8">
                    No subscriptions. No hidden fees. Just load your wallet and start talking.
                </p>
                
                <div className="space-y-4 mb-8 text-left max-w-xs mx-auto">
                    {[
                        "Instant access to all companions",
                        "High-quality voice & chat",
                        "Secure & private connection",
                        "24/7 Support",
                        "Refund for dropped calls"
                    ].map((item, i) => (
                        <div key={i} className="flex items-center gap-3">
                            <div className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/30 border-2 border-border flex items-center justify-center flex-shrink-0">
                                <Check className="w-3 h-3 text-black dark:text-green-300" />
                            </div>
                            <span className="font-medium">{item}</span>
                        </div>
                    ))}
                </div>
                
                <BrutalButton className="w-full text-lg">
                    Start With ₹100 Balance
                </BrutalButton>
                <p className="mt-4 text-xs text-muted-foreground">
                    *Premium companions may have dynamic rates. Displayed clearly before you connect.
                </p>
            </BrutalCard>
        </div>
      </div>
    </section>
  );
}
