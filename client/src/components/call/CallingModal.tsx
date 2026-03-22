import { useEffect, useState } from "react";
import { PhoneOff, Video, Phone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface CallingModalProps {
  isOpen: boolean;
  companionName: string;
  companionAvatar?: string;
  callType: "video" | "voice";
  onCancel: () => void;
}

export function CallingModal({
  isOpen,
  companionName,
  companionAvatar,
  callType,
  onCancel,
}: CallingModalProps) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);

    const audio = new Audio("/ringtone.mp3");
    audio.loop = true;
    audio.play().catch(e => console.error("Error playing ringtone:", e));

    return () => {
      clearInterval(interval);
      audio.pause();
      audio.currentTime = 0;
    };
  }, [isOpen]);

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
            {/* Avatar with ringing animation */}
            <div className="relative mx-auto mb-6 w-24 h-24">
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute inset-0 rounded-full bg-purple-200"
              />
              <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ repeat: Infinity, duration: 2, delay: 0.3 }}
                className="absolute inset-1 rounded-full bg-purple-300"
              />
              <div className="absolute inset-3 rounded-full border-3 border-black bg-gradient-to-br from-purple-200 to-pink-200 overflow-hidden flex items-center justify-center">
                {companionAvatar ? (
                  <img
                    src={companionAvatar}
                    alt={companionName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-bold text-purple-600">
                    {companionName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            {/* Call info */}
            <h2 className="text-xl font-bold mb-1">{companionName}</h2>
            <p className="text-gray-500 mb-1 flex items-center justify-center gap-1.5">
              {callType === "video" ? (
                <Video className="w-4 h-4" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
              {callType === "video" ? "Video" : "Voice"} calling{dots}
            </p>
            <p className="text-sm text-gray-400 mb-6">Ringing</p>

            {/* Cancel button */}
            <button
              onClick={onCancel}
              className="flex flex-col items-center gap-2 mx-auto"
            >
              <div className="w-16 h-16 rounded-full bg-red-500 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center hover:bg-red-600 active:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all">
                <PhoneOff className="w-7 h-7 text-white" />
              </div>
              <span className="text-sm font-semibold text-red-600">Cancel</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
