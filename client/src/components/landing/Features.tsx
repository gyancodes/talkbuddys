import { BrutalButton } from "@/components/ui/brutal-card";
import { MessageSquare, Phone, UserCheck, Heart, Shield, Clock, User, CreditCard } from "lucide-react";

const features = [
  {
    icon: UserCheck,
    title: "Verified Humans",
    description: "Every companion is ID-verified and interviewed. No bots, no fakes, just real connections.",
    tag: "100% REAL"
  },
  {
    icon: Phone,
    title: "Voice & Chat",
    description: "Choose how you want to connect. Have a deep conversation over voice or a quick chat via text.",
    tag: "YOUR CHOICE"
  },
  {
    icon: Clock,
    title: "Pay Per Minute",
    description: "Transparent pricing starting at ₹15/min. No subscriptions, no hidden fees.",
    tag: "TRANSPARENT"
  },
  {
    icon: Shield,
    title: "Safe & Private",
    description: "Your privacy is our priority. Encrypted conversations and strict community guidelines.",
    tag: "SECURE"
  },
  {
    icon: Heart,
    title: "Interest Matching",
    description: "Find someone who loves what you love. Music, movies, career, or just life advice.",
    tag: "SMART MATCH"
  },
  {
    icon: MessageSquare,
    title: "Always Available",
    description: "Feeling lonely at 2 AM? Our global community ensures there's always someone ready to listen.",
    tag: "24/7 SUPPORT"
  }
];

export function Features() {
  return (
    <section className="py-24 bg-background border-t-2 border-border text-foreground">
      <div className="container mx-auto px-8 md:px-16 lg:px-24">
        <div className="text-center mb-16">
            <span className="font-bold uppercase tracking-[0.2em] text-sm text-muted-foreground mb-2 block">Premium Features</span>
            <h2 className="text-4xl md:text-5xl font-display font-black flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4">
                WHY CHOOSE <span className="inline-block bg-gradient-to-r from-primary via-purple-600 to-primary text-white px-3 py-1 border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">REALTALK</span>
            </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mt-6">
            We're bringing human connection back to the digital age with safety, trust, and premium quality.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div key={index} className="group relative flex flex-col border-2 border-border p-6 md:p-8 bg-card text-card-foreground shadow-[8px_8px_0px_0px_hsl(var(--border))] hover:shadow-[12px_12px_0px_0px_hsl(var(--border))] hover:-translate-y-1 transition-all duration-300 h-full">
              {/* Icon Box */}
              <div className="w-14 h-14 bg-gradient-to-br from-pink-100 to-purple-100 border-2 border-border flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_hsl(var(--border))] group-hover:shadow-[4px_4px_0px_0px_rgba(255,0,128,0.2)] transition-shadow">
                <feature.icon className="w-6 h-6 text-primary" strokeWidth={2.5} />
              </div>
              
              <h3 className="text-xl font-black font-display uppercase tracking-tight mb-4">{feature.title}</h3>
              <p className="text-muted-foreground leading-relaxed text-sm mb-8 flex-grow">{feature.description}</p>
              
              {/* Footer Bar */}
              <div className="w-full bg-foreground py-2 px-4 text-background text-xs font-bold uppercase tracking-wider text-center flex items-center justify-center gap-2 mt-auto">
                  {feature.tag}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
    { 
        num: "01", 
        title: "CHOOSE A COMPANION", 
        desc: "Browse verified companions based on interests, language, or mood. Find someone who truly gets you.",
        footer: "GIRL OR BOY - YOUR CHOICE",
        icon: User
    },
    { 
        num: "02", 
        title: "START A SESSION", 
        desc: "Connect instantly via voice call or text chat. No scheduling, no waiting — just genuine conversation.",
        footer: "VOICE • TEXT • ANYTIME",
        icon: MessageSquare
    },
    { 
        num: "03", 
        title: "PAY PER MINUTE", 
        desc: "Only pay for the time you talk. No subscriptions, no hidden fees. Complete transparency.",
        footer: "₹15/MIN - NO SURPRISES",
        icon: CreditCard
    },
]

export function HowItWorks() {
    return (
        <section className="py-24 bg-background border-t-2 border-border text-foreground">
             <div className="container mx-auto px-8 md:px-16 lg:px-24">
                <div className="text-center mb-20">
                    <span className="font-bold uppercase tracking-[0.2em] text-sm text-muted-foreground mb-2 block">Simple Process</span>
                    <h2 className="text-4xl md:text-5xl font-display font-black flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4">
                        HOW IT <span className="inline-block bg-gradient-to-r from-primary via-purple-600 to-primary text-white px-3 py-1 border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">WORKS</span>
                    </h2>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {steps.map((step, i) => (
                        <div key={i} className="group relative flex flex-col border-2 border-border p-6 md:p-8 bg-card text-card-foreground shadow-[8px_8px_0px_0px_hsl(var(--border))] hover:shadow-[12px_12px_0px_0px_hsl(var(--border))] hover:-translate-y-1 transition-all duration-300">
                            {/* Number Tag */}
                            <div className="w-10 h-10 bg-foreground text-background font-bold flex items-center justify-center text-sm border-2 border-border mb-6">
                                {step.num}
                            </div>

                            {/* Icon Box */}
                            <div className="w-14 h-14 bg-gradient-to-br from-pink-100 to-purple-100 border-2 border-border flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_hsl(var(--border))] group-hover:shadow-[4px_4px_0px_0px_rgba(255,0,128,0.2)] transition-shadow">
                                <step.icon className="w-6 h-6 text-primary" strokeWidth={2.5} />
                            </div>
                            
                            <h3 className="text-xl font-black font-display uppercase tracking-tight mb-4">{step.title}</h3>
                            <p className="text-muted-foreground leading-relaxed text-sm mb-8 flex-grow">{step.desc}</p>
                            
                            {/* Footer Bar */}
                            <div className="w-full bg-foreground py-2 px-4 text-background text-xs font-bold uppercase tracking-wider text-center flex items-center justify-center gap-2 mt-auto">
                                {step.footer}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-16 text-center">
                    <p className="text-muted-foreground mb-8 text-sm">It's that simple. No complicated sign-ups, no commitments.</p>
                    <BrutalButton className="bg-gradient-to-r from-primary via-purple-600 to-primary text-white px-10 py-5 text-sm font-bold tracking-widest uppercase hover:opacity-90 border-2 border-border shadow-[4px_4px_0px_0px_hsl(var(--border))] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0px_0px_hsl(var(--border))] transition-all bg-[length:200%_auto] animate-gradient">
                        Get Started Now
                    </BrutalButton>
                </div>
             </div>
        </section>
    )
}
