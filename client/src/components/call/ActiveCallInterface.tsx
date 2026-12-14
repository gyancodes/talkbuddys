import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Phone,
  SwitchCamera,
  AlertTriangle,
  Volume2,
  PhoneCall,
  Loader2,
} from "lucide-react";
import AgoraRTC from "agora-rtc-sdk-ng";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { BillingDisplay } from "./BillingDisplay";
import { analytics } from "@/lib/analytics";
import type {
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
} from "agora-rtc-sdk-ng";

interface ActiveCallInterfaceProps {
  /** Whether the call is active */
  isActive: boolean;
  /** Call type */
  callType: "video" | "voice";
  /** Session ID */
  sessionId: string;
  /** Remote participant name */
  remoteName: string;
  /** Remote participant avatar */
  remoteAvatar?: string;
  /** Local audio track */
  localAudioTrack: IMicrophoneAudioTrack | null;
  /** Local video track */
  localVideoTrack: ICameraVideoTrack | null;
  /** Remote users from Agora */
  remoteUsers: IAgoraRTCRemoteUser[];
  /** Audio muted state */
  isAudioMuted: boolean;
  /** Video muted state */
  isVideoMuted: boolean;
  /** Connection state */
  connectionState: string;
  /** Billing rate per minute */
  ratePerMinute: number;
  /** User wallet balance */
  walletBalance: number;
  /** Whether the current user is the caller (paying user) */
  isCaller?: boolean;
  /** Callbacks */
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onSwitchCamera: () => void;
  onEndCall: () => void;
  onLowBalance?: (remainingMinutes: number) => void;
  onBalanceExhausted?: () => void;
  /** Switch the call between voice and video mid-call (rate changes server-side). */
  onSwitchCallType?: (newCallType: "video" | "voice") => void;
  /** True while a call-type switch request is in flight. */
  isSwitchingCallType?: boolean;
}

export function ActiveCallInterface({
  isActive,
  callType,
  sessionId,
  remoteName,
  remoteAvatar,
  localVideoTrack,
  remoteUsers,
  isAudioMuted,
  isVideoMuted,
  connectionState,
  ratePerMinute,
  walletBalance,
  isCaller = false,
  onToggleAudio,
  onToggleVideo,
  onSwitchCamera,
  onEndCall,
  onLowBalance,
  onBalanceExhausted,
  onSwitchCallType,
  isSwitchingCallType = false,
}: ActiveCallInterfaceProps) {
  const localVideoRef = useRef<HTMLDivElement>(null);
  const remoteVideoRef = useRef<HTMLDivElement>(null);
  // Voice calls default to earpiece (handheld), video calls default to speaker
  const [isSpeaker, setIsSpeaker] = useState(callType === "video");

  const toggleSpeaker = async () => {
    try {
      const devices = await AgoraRTC.getPlaybackDevices();
      const targetMode = !isSpeaker;
      const targetDevice = devices.find(d => targetMode 
        ? d.label.toLowerCase().includes('speaker') 
        : (d.label.toLowerCase().includes('earpiece') || d.label.toLowerCase().includes('phone'))
      ) || devices[0];

      if (targetDevice && remoteUsers.length > 0) {
        const audioTrack = remoteUsers[0].audioTrack;
        if (audioTrack && audioTrack.setPlaybackDevice) {
           await audioTrack.setPlaybackDevice(targetDevice.deviceId);
        }
      }
      setIsSpeaker(targetMode);
    } catch (e) {
      // Fallback state toggle even if device switching fails or is not supported
      setIsSpeaker(!isSpeaker);
    }
  };
  // Controls visibility removed - always show controls

  // Play local video track
  useEffect(() => {
    if (localVideoTrack && localVideoRef.current && callType === "video") {
      localVideoTrack.play(localVideoRef.current);
    }
    return () => {
      localVideoTrack?.stop();
    };
  }, [localVideoTrack, callType]);

  // Play remote video track
  useEffect(() => {
    const remoteUser = remoteUsers[0];
    if (
      remoteUser?.videoTrack &&
      remoteVideoRef.current &&
      callType === "video"
    ) {
      remoteUser.videoTrack.play(remoteVideoRef.current);
    }
    return () => {
      remoteUser?.videoTrack?.stop();
    };
  }, [remoteUsers, callType]);

  // Auto-hide controls removed
  const isReconnecting = connectionState === "RECONNECTING";

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-gray-900 flex flex-col"
        >
          {/* Connection status banner */}
          {connectionState === "RECONNECTING" && (
            <div className="absolute top-0 left-0 right-0 z-20 bg-yellow-500 text-black text-center py-2 text-sm font-semibold flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Connection unstable — reconnecting...
            </div>
          )}
          {connectionState === "DISCONNECTED" && (
            <div className="absolute top-0 left-0 right-0 z-20 bg-red-500 text-white text-center py-2 text-sm font-semibold flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Connection lost — ending call
            </div>
          )}

          {/* Main video area */}
          {callType === "video" ? (
            <div className="flex-1 relative">
              {/* Remote video (full screen) */}
              <div
                ref={remoteVideoRef}
                className="absolute inset-0 bg-gray-800"
              >
                {remoteUsers.length === 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center mb-4 border-3 border-white/30">
                      {remoteAvatar ? (
                        <img
                          src={remoteAvatar}
                          alt={remoteName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-3xl font-bold">
                          {remoteName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <p className="text-lg font-semibold">{remoteName}</p>
                    <p className="text-sm text-gray-400 mt-1">Connecting...</p>
                  </div>
                )}
              </div>

              {/* Local video (picture-in-picture) */}
              <div
                ref={localVideoRef}
                className={cn(
                  "absolute bottom-24 right-4 w-32 h-44 md:w-40 md:h-56 rounded-2xl overflow-hidden border-2 border-white/30 shadow-xl z-10 bg-gray-700",
                  isVideoMuted && "bg-gray-800",
                )}
              >
                {isVideoMuted && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <VideoOff className="w-8 h-8 text-gray-400" />
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Voice call UI */
            <div className="flex-1 flex flex-col items-center justify-center text-white">
              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="w-32 h-32 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center mb-6 border-3 border-white/30"
              >
                {remoteAvatar ? (
                  <img
                    src={remoteAvatar}
                    alt={remoteName}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-bold">
                    {remoteName.charAt(0).toUpperCase()}
                  </span>
                )}
              </motion.div>
              <h2 className="text-2xl font-bold mb-2">{remoteName}</h2>
              <p className="text-gray-400">
                {remoteUsers.length > 0
                  ? "Voice call connected"
                  : "Connecting..."}
              </p>

              {/* Audio visualization placeholder */}
              {remoteUsers.length > 0 && (
                <div className="flex items-center gap-1 mt-6">
                  {[...Array(5)].map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{
                        height: [8, 24 + Math.random() * 16, 8],
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 0.8 + Math.random() * 0.4,
                        delay: i * 0.1,
                      }}
                      className="w-1.5 bg-purple-400 rounded-full"
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Top bar with billing (Duration only for companion, everything for caller) */}
          <AnimatePresence>
            {(ratePerMinute > 0 || !isCaller) && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="absolute top-4 left-4 right-4 z-10 flex justify-center"
              >
                <BillingDisplay
                  ratePerMinute={ratePerMinute}
                  walletBalance={walletBalance}
                  isActive={isActive}
                  callType={callType}
                  onLowBalance={onLowBalance}
                  onBalanceExhausted={onBalanceExhausted}
                  hideCoins={!isCaller}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom controls */}
          <AnimatePresence>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="absolute bottom-0 left-0 right-0 z-10 pb-8 pt-16 bg-gradient-to-t from-black/80 to-transparent"
              >
                <div className="call-controls flex items-center justify-center gap-4 md:gap-6">
                  {/* Mute Audio */}
                  <button
                    aria-label="Mute microphone"
                    aria-pressed={isAudioMuted}
                    onClick={() => {
                      analytics.call.mediaToggled(sessionId, "audio", !isAudioMuted);
                      onToggleAudio();
                    }}
                    className={cn(
                      "w-14 h-14 rounded-full flex items-center justify-center transition-all",
                      isAudioMuted
                        ? "bg-red-500 text-white"
                        : "bg-white/20 text-white hover:bg-white/30",
                    )}
                  >
                    {isAudioMuted ? (
                      <MicOff className="w-6 h-6" />
                    ) : (
                      <Mic className="w-6 h-6" />
                    )}
                  </button>

                  {/* Mute Video (only for video calls) */}
                  {callType === "video" && (
                    <button
                      aria-label="Turn off camera"
                      aria-pressed={isVideoMuted}
                      onClick={() => {
                        analytics.call.mediaToggled(sessionId, "video", !isVideoMuted);
                        onToggleVideo();
                      }}
                      className={cn(
                        "w-14 h-14 rounded-full flex items-center justify-center transition-all",
                        isVideoMuted
                          ? "bg-red-500 text-white"
                          : "bg-white/20 text-white hover:bg-white/30",
                      )}
                    >
                      {isVideoMuted ? (
                        <VideoOff className="w-6 h-6" />
                      ) : (
                        <Video className="w-6 h-6" />
                      )}
                    </button>
                  )}

                  {/* Speaker / Earpiece Toggle */}
                  <button
                    onClick={toggleSpeaker}
                    className={cn(
                      "w-14 h-14 rounded-full flex items-center justify-center transition-all",
                      isSpeaker
                        ? "bg-white/20 text-white hover:bg-white/30"
                        : "bg-purple-600 text-white",
                    )}
                    title={isSpeaker ? "Switch to earpiece" : "Switch to speaker"}
                  >
                    {isSpeaker ? (
                      <Volume2 className="w-6 h-6" />
                    ) : (
                      <PhoneCall className="w-6 h-6" />
                    )}
                  </button>

                  {/* Switch voice ↔ video (rate changes server-side) */}
                  {onSwitchCallType && (
                    <button
                      onClick={() => {
                        const targetType = callType === "video" ? "voice" : "video";
                        analytics.call.mediaToggled(sessionId, targetType, true);
                        onSwitchCallType(targetType);
                      }}
                      disabled={isSwitchingCallType}
                      className={cn(
                        "w-14 h-14 rounded-full flex items-center justify-center transition-all",
                        "bg-white/20 text-white hover:bg-white/30",
                        isSwitchingCallType &&
                          "opacity-60 cursor-not-allowed",
                      )}
                      title={
                        callType === "video"
                          ? "Switch to voice call"
                          : "Switch to video call"
                      }
                    >
                      {isSwitchingCallType ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : callType === "video" ? (
                        <Phone className="w-6 h-6" />
                      ) : (
                        <Video className="w-6 h-6" />
                      )}
                    </button>
                  )}

                  {/* End Call — shown for caller always, for companion when connection lost */}
                  {(isCaller || connectionState !== "CONNECTED") && (
                    <button
                      onClick={onEndCall}
                      className="w-16 h-16 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-all shadow-lg"
                    >
                      <PhoneOff className="w-7 h-7" />
                    </button>
                  )}

                  {/* Switch Camera (only for video calls) */}
                  {callType === "video" && (
                    <button
                      onClick={onSwitchCamera}
                      className="w-14 h-14 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 transition-all"
                    >
                      <SwitchCamera className="w-6 h-6" />
                    </button>
                  )}
                </div>
              </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
