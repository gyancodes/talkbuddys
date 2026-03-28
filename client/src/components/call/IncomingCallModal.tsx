import { useEffect, useState } from "react";
import { Phone, PhoneOff, Video } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface IncomingCallModalProps {
  isOpen: boolean;
  callerName: string;
  callerAvatar?: string;
  callType: "video" | "voice";
  onAccept: () => void;
  onDecline: () => void;
  timeoutSeconds?: number;
}

export function IncomingCallModal({
  isOpen,
  callerName,
  callerAvatar,
  callType,
  onAccept,
  onDecline,
  timeoutSeconds = 30,
}: IncomingCallModalProps) {
  const [countdown, setCountdown] = useState(timeoutSeconds);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(timeoutSeconds);
      return;
    }

    // Play ringing sound for the companion receiving the call
    const audio = new Audio("/ringtone.mp3");
    audio.loop = true;
    audio.play().catch(e => console.error("Error playing ringtone:", e));

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onDecline();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      audio.pause();
      audio.currentTime = 0;
    };
  }, [isOpen, timeoutSeconds, onDecline]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            className="bg-white rounded-3xl border-3 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] p-8 max-w-sm w-full mx-4 text-center"
          >
            {/* Ringing animation */}
            <div className="relative mx-auto mb-6 w-24 h-24">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="absolute inset-0 rounded-full bg-green-100 opacity-50"
              />
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }}
                className="absolute inset-2 rounded-full bg-green-200 opacity-50"
              />
              <div className="absolute inset-4 rounded-full border-3 border-black bg-gradient-to-br from-purple-200 to-pink-200 overflow-hidden flex items-center justify-center">
                {callerAvatar ? (
                  <img
                    src={callerAvatar}
                    alt={callerName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-bold text-purple-600">
                    {callerName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            {/* Call info */}
            <h2 className="text-xl font-bold mb-1">{callerName}</h2>
            <p className="text-gray-500 mb-1 flex items-center justify-center gap-1.5">
              {callType === "video" ? (
                <Video className="w-4 h-4" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
              Incoming {callType} call
            </p>
            <p className="text-sm text-gray-400 mb-6">
              Auto-decline in {countdown}s
            </p>

            {/* Action buttons */}
            <div className="flex items-center justify-center gap-6">
              <button
                onClick={onDecline}
                className="flex flex-col items-center gap-2"
              >
                <div className="w-16 h-16 rounded-full bg-red-500 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center hover:bg-red-600 active:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all">
                  <PhoneOff className="w-7 h-7 text-white" />
                </div>
                <span className="text-sm font-semibold text-red-600">Decline</span>
              </button>

              <button
                onClick={onAccept}
                className="flex flex-col items-center gap-2"
              >
                <motion.div
                  animate={{ rotate: [0, 15, -15, 15, -15, 0] }}
                  transition={{ repeat: Infinity, duration: 1.5, repeatDelay: 0.5 }}
                  className="w-16 h-16 rounded-full bg-green-500 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center hover:bg-green-600 active:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all"
                >
                  <Phone className="w-7 h-7 text-white" />
                </motion.div>
                <span className="text-sm font-semibold text-green-600">Accept</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
