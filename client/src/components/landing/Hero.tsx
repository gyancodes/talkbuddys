import { motion } from "framer-motion";
import { useNavigate } from "@tanstack/react-router";
import { BrutalButton } from "@/components/ui/brutal-card";
import { ShieldCheck } from "lucide-react";

export function Hero() {
  const navigate = useNavigate();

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
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[5rem] xl:text-[5.5rem] font-display font-black leading-[1.1] md:leading-[0.95] mb-6 md:mb-8 tracking-tight text-foreground break-words">
              Real <br className="hidden md:block" />
              Conversations. <br />
              <span className="inline-block bg-gradient-to-r from-primary via-purple-600 to-primary text-white px-4 py-1 mt-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                Real People.
              </span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground mb-8 md:mb-10 max-w-xl mx-auto lg:mx-0 font-medium leading-relaxed px-4 md:px-0">
              Talk one-on-one with verified companions anytime, anywhere — real
              conversations, real people.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 md:gap-5 justify-center lg:justify-start px-4 md:px-0">
              <BrutalButton
                onClick={() => void navigate({ to: "/signup" })}
                className="text-base md:text-lg py-3 md:py-4 px-6 md:px-8 bg-black text-white dark:bg-white dark:text-black hover:bg-black/90 dark:hover:bg-white/90 shadow-[6px_6px_0px_0px_rgba(255,0,128,1)] border-transparent hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(255,0,128,1)] w-full sm:w-auto"
              >
                Sign Up
              </BrutalButton>
              <BrutalButton
                variant="secondary"
                onClick={() => void navigate({ to: "/login" })}
                className="text-base md:text-lg py-3 md:py-4 px-6 md:px-8 flex items-center justify-center w-full sm:w-auto"
              >
                Log In
              </BrutalButton>
              <a
                href="https://play.google.com/store/apps/details?id=com.threebrainstech.talkbuddys&hl=en_IN"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <BrutalButton
                  variant="outline"
                  className="text-base md:text-lg py-3 md:py-4 px-6 md:px-8 flex items-center justify-center w-full"
                >
                  Download App
                </BrutalButton>
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="hidden lg:block flex-1 relative w-full lg:h-[600px] px-4 md:px-0"
          >
            {/* Floating Avatars Composition */}
            <div className="absolute inset-0 flex items-center justify-center scale-[0.6] sm:scale-75 md:scale-95 lg:scale-100 origin-center">
               <div className="relative w-full max-w-[500px] h-full">
                  {/* Center glowing element */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-primary/20 rounded-full blur-3xl animate-pulse" />
                  
                  {/* Floating Companion 1 */}
                  <motion.div
                    animate={{ y: [0, -15, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute top-[5%] left-[5%] md:left-[10%] bg-white dark:bg-zinc-900 border-2 border-black dark:border-zinc-300 rounded-2xl p-2.5 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-[150px] md:w-[170px] rotate-[-6deg]"
                  >
                     <div className="relative rounded-xl overflow-hidden aspect-[4/5] mb-2">
                        <img src="https://i.pravatar.cc/300?img=47" alt="Priya" className="w-full h-full object-cover" />
                        <div className="absolute top-2 right-2">
                           <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-[10px] font-bold text-white border border-white/10">
                             <span className="relative flex h-2 w-2">
                               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                               <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                             </span>
                             LIVE
                           </span>
                        </div>
                     </div>
                     <div className="text-center pb-1">
                       <p className="font-bold text-sm md:text-base text-black dark:text-white">Priya, 24</p>
                       <p className="text-[11px] md:text-xs text-primary font-semibold">Video Call</p>
                     </div>
                  </motion.div>

                  {/* Floating Companion 2 */}
                  <motion.div
                    animate={{ y: [0, 20, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                    className="absolute top-[25%] right-[0%] md:right-[5%] bg-white dark:bg-zinc-900 border-2 border-black dark:border-zinc-300 rounded-2xl p-2.5 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-[160px] md:w-[190px] rotate-[4deg] z-20"
                  >
                     <div className="relative rounded-xl overflow-hidden aspect-[4/5] mb-2">
                        <img src="https://i.pravatar.cc/300?img=44" alt="Ananya" className="w-full h-full object-cover" />
                        <div className="absolute top-2 right-2">
                           <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-[10px] font-bold text-white border border-white/10">
                             <span className="relative flex h-2 w-2">
                               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                               <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                             </span>
                             LIVE
                           </span>
                        </div>
                     </div>
                     <div className="text-center pb-1">
                       <p className="font-bold text-sm md:text-base text-black dark:text-white">Ananya, 22</p>
                       <p className="text-[11px] md:text-xs text-emerald-500 font-semibold">Voice Call</p>
                     </div>
                  </motion.div>

                  {/* Floating Companion 3 */}
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                    className="absolute bottom-[5%] md:bottom-[10%] left-[20%] md:left-[30%] bg-white dark:bg-zinc-900 border-2 border-black dark:border-zinc-300 rounded-2xl p-2.5 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-[140px] md:w-[160px] rotate-[-2deg] z-10"
                  >
                     <div className="relative rounded-xl overflow-hidden aspect-[4/5] mb-2">
                        <img src="https://i.pravatar.cc/300?img=49" alt="Neha" className="w-full h-full object-cover" />
                        <div className="absolute top-2 right-2">
                           <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-[10px] font-bold text-white border border-white/10">
                             <span className="relative flex h-2 w-2">
                               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                               <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                             </span>
                             LIVE
                           </span>
                        </div>
                     </div>
                     <div className="text-center pb-1">
                       <p className="font-bold text-sm md:text-base text-black dark:text-white">Neha, 25</p>
                       <p className="text-[11px] md:text-xs text-purple-500 font-semibold">Ready to chat</p>
                     </div>
                  </motion.div>

               </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
