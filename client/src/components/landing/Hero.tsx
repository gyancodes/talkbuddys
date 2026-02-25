import { motion } from "framer-motion";
import { BrutalButton } from "@/components/ui/brutal-card";
import { ShieldCheck, Star, ArrowRight } from "lucide-react";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-background pt-24 pb-12 md:pt-32 md:pb-20 lg:min-h-screen lg:flex lg:items-center">
      {/* Abstract Background Shapes */}
      <div className="absolute top-0 right-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute -top-20 -right-20 w-[600px] h-[600px] bg-gradient-to-br from-primary/20 to-purple-500/20 rounded-full blur-[100px] opacity-60 animate-pulse duration-[5000ms]" />
        <div className="absolute top-1/2 left-0 w-[400px] h-[400px] bg-yellow-300/20 rounded-full blur-[80px] opacity-40 mix-blend-multiply" />
      </div>
      
      <div className="container mx-auto px-8 md:px-16 lg:px-24 relative z-10">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="flex-1 text-center lg:text-left pt-4 md:pt-8"
          >
            <div className="inline-flex items-center gap-2 mb-6 md:mb-8 px-4 py-2 bg-card text-card-foreground border-2 border-border shadow-[4px_4px_0px_0px_hsl(var(--border))] rounded-full">
              <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
              <span className="font-bold text-xs uppercase tracking-widest">2,408 Companions Online</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[5rem] xl:text-[5.5rem] font-display font-black leading-[1.1] md:leading-[0.95] mb-6 md:mb-8 tracking-tight text-foreground break-words">
              Real <br className="hidden md:block" />
              Conversations. <br />
              <span className="inline-block bg-gradient-to-r from-primary via-purple-600 to-primary text-white px-4 py-1 mt-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">Real People.</span>
            </h1>
            
            <p className="text-lg md:text-xl text-muted-foreground mb-8 md:mb-10 max-w-xl mx-auto lg:mx-0 font-medium leading-relaxed px-4 md:px-0">
              Talk one-on-one with verified companions anytime, anywhere — pay only for the minutes you use.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 md:gap-5 justify-center lg:justify-start px-4 md:px-0">
              <BrutalButton className="text-base md:text-lg py-3 md:py-4 px-6 md:px-8 bg-black text-white dark:bg-white dark:text-black hover:bg-black/90 dark:hover:bg-white/90 shadow-[6px_6px_0px_0px_rgba(255,0,128,1)] border-transparent hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(255,0,128,1)] w-full sm:w-auto">
                Join Waitlist
              </BrutalButton>
              <BrutalButton variant="secondary" className="text-base md:text-lg py-3 md:py-4 px-6 md:px-8 flex items-center justify-center gap-2 group w-full sm:w-auto">
                Learn More <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </BrutalButton>
            </div>
            
            <div className="mt-8 md:mt-12 flex items-center justify-center lg:justify-start gap-6 md:gap-8 border-t-2 border-black/5 dark:border-white/10 pt-6 md:pt-8">
                <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                        {[1,2,3].map(i => (
                            <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-gray-200 overflow-hidden ring-2 ring-black dark:ring-zinc-200">
                                <img src={`https://i.pravatar.cc/100?img=${i+25}`} alt="User" className="w-full h-full object-cover" />
                            </div>
                        ))}
                    </div>
                    <div className="text-sm font-bold text-left">
                        <span className="block">2k+</span>
                        <span className="text-xs text-muted-foreground uppercase">Waiting</span>
                    </div>
                </div>
                <div className="w-px h-10 bg-black/10 dark:bg-white/20"></div>
                <div className="flex items-center gap-2">
                    <Star className="w-8 h-8 text-yellow-400 fill-current drop-shadow-[2px_2px_0_rgba(0,0,0,1)]" />
                    <div className="text-sm font-bold text-left">
                        <span className="block">Coming Soon</span>
                        <span className="text-xs text-muted-foreground uppercase">App Store</span>
                    </div>
                </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="flex-1 relative w-full max-w-[400px] lg:max-w-none px-4 md:px-0"
          >
            {/* Main Visual Composition */}
            <div className="relative mt-8 lg:mt-0 flex justify-center">
                
                {/* Main Image Container */}
                <div className="relative z-10 bg-white dark:bg-zinc-900 border-2 border-black dark:border-zinc-200 p-3 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-[8px_8px_0px_0px_rgba(244,244,245,0.4)] md:shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] rotate-2 transition-transform hover:rotate-1 max-w-[320px] md:max-w-[400px] lg:max-w-[480px] w-full mx-auto">
                    <div className="absolute inset-0 bg-gradient-to-tr from-black/0 to-black/5 pointer-events-none z-10"></div>
                    <img 
                        src="/hero-people.png" 
                        alt="Real Connections" 
                        className="w-full aspect-[4/5] object-cover grayscale-[10%] contrast-110"
                    />
                    
                    {/* Overlay Tag */}
                    <div className="absolute bottom-4 left-4 right-4 md:bottom-6 md:left-6 md:right-6 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm border-2 border-black dark:border-zinc-200 p-3 md:p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(244,244,245,0.35)]">
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-xs md:text-sm bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full border border-yellow-800 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-yellow-600 animate-pulse"></span> Beta
                            </span>
                            <ShieldCheck className="w-4 h-4 md:w-5 md:h-5 text-primary" />
                        </div>
                        <p className="font-bold text-base md:text-lg leading-tight">Sarah, 24</p>
                        <p className="text-xs md:text-sm text-gray-600 dark:text-zinc-300 truncate">Looking for beta testers! 🚀</p>
                    </div>
                </div>

                {/* Background Layer Element */}
                <div className="absolute top-4 left-4 md:left-8 w-full h-full bg-primary border-2 border-black dark:border-zinc-200 -z-10 -rotate-1 max-w-[320px] md:max-w-[400px] lg:max-w-[480px]"></div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
