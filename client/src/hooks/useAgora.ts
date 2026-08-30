/**
 * useAgora Hook — Agora Video SDK for Web Integration
 *
 * Follows the official Agora documentation:
 * https://docs.agora.io/en/video-calling/get-started/get-started-sdk?platform=web
 *
 * Implements:
 * - createClient() with mode "rtc" and codec "vp8"
 * - join() with appId, channel, token, uid
 * - createMicrophoneAudioTrack() and createCameraVideoTrack()
 * - Event handling: user-published, user-unpublished, user-joined, user-left
 * - connection-state-change for network interruption handling
 * - token-privilege-will-expire for mid-call token refresh
 * - Proper cleanup: leave() and close() on local tracks
 */

import { useState, useCallback, useRef, useEffect } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import type {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  ConnectionState,
  ConnectionDisconnectedReason,
} from "agora-rtc-sdk-ng";

// Set Agora log level (0=DEBUG, 1=INFO, 2=WARNING, 3=ERROR, 4=NONE)
AgoraRTC.setLogLevel(2);

export type CallType = "video" | "voice";

export interface AgoraCallState {
  isJoined: boolean;
  isConnecting: boolean;
  connectionState: ConnectionState;
  localAudioTrack: IMicrophoneAudioTrack | null;
  localVideoTrack: ICameraVideoTrack | null;
  remoteUsers: IAgoraRTCRemoteUser[];
  isAudioMuted: boolean;
  isVideoMuted: boolean;
  error: string | null;
}

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:3001");

export function useAgora() {
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localAudioTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);

  const [state, setState] = useState<AgoraCallState>({
    isJoined: false,
    isConnecting: false,
    connectionState: "DISCONNECTED",
    localAudioTrack: null,
    localVideoTrack: null,
    remoteUsers: [],
    isAudioMuted: false,
    isVideoMuted: false,
    error: null,
  });

  // Store channel info for token refresh
  const channelInfoRef = useRef<{
    channelName: string;
    uid: number;
    appId: string;
  } | null>(null);

  /**
   * Initialize the Agora RTC client.
   * Per Agora docs: AgoraRTC.createClient({ mode: "rtc", codec: "vp8" })
   * mode "rtc" is for 1-to-1 or small group calls
   */
  const initClient = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = AgoraRTC.createClient({
        mode: "rtc",
        codec: "vp8",
      });
    }
    return clientRef.current;
  }, []);

  /**
   * Join an Agora channel with the provided credentials.
   *
   * Per Agora docs:
   * 1. client.join(appId, channel, token, uid)
   * 2. AgoraRTC.createMicrophoneAudioTrack()
   * 3. AgoraRTC.createCameraVideoTrack() (for video calls)
   * 4. client.publish([audioTrack, videoTrack])
   */
  const joinChannel = useCallback(
    async (
      appId: string,
      channelName: string,
      token: string,
      uid: number,
      callType: CallType = "video",
    ) => {
      try {
        setState((prev) => ({ ...prev, isConnecting: true, error: null }));

        const client = initClient();

        // Store channel info for token refresh
        channelInfoRef.current = { channelName, uid, appId };

        // ─── Set up event handlers BEFORE joining ─────────────────

        // Handle remote user publishing tracks
        client.on("user-published", async (user, mediaType) => {
          // Subscribe to the remote user's track
          await client.subscribe(user, mediaType);
          // Log removed for production

          if (mediaType === "video") {
            // Remote video track is now available
            setState((prev) => ({
              ...prev,
              remoteUsers: [...client.remoteUsers],
            }));
          }

          if (mediaType === "audio") {
            // Play the remote audio track
            const remoteAudioTrack = user.audioTrack;
            remoteAudioTrack?.play();
            setState((prev) => ({
              ...prev,
              remoteUsers: [...client.remoteUsers],
            }));
          }
        });

        // Handle remote user unpublishing tracks
        client.on("user-unpublished", (user, mediaType) => {
          // Log removed for production
          setState((prev) => ({
            ...prev,
            remoteUsers: [...client.remoteUsers],
          }));
        });

        // Handle remote user joining
        client.on("user-joined", (user) => {
          // Log removed for production
          setState((prev) => ({
            ...prev,
            remoteUsers: [...client.remoteUsers],
          }));
        });

        // Handle remote user leaving
        client.on("user-left", (user, reason) => {
          // Log removed for production
          setState((prev) => ({
            ...prev,
            remoteUsers: client.remoteUsers.filter((u) => u.uid !== user.uid),
          }));
        });

        // Handle connection state changes for network interruption
        client.on(
          "connection-state-change",
          (
            curState: ConnectionState,
            prevState: ConnectionState,
            reason?: ConnectionDisconnectedReason,
          ) => {
            setState((prev) => ({
              ...prev,
              connectionState: curState,
            }));
          },
        );

        // Handle token expiry — refresh token mid-call
        client.on("token-privilege-will-expire", async () => {
          try {
            const info = channelInfoRef.current;
            if (info) {
              const res = await fetch(
                `${API_BASE}/api/sessions/refresh-token`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  credentials: "include",
                  body: JSON.stringify({
                    channelName: info.channelName,
                    uid: info.uid,
                  }),
                },
              );
              const data = await res.json();
              if (data.success && data.data.token) {
                await client.renewToken(data.data.token);
              }
            }
          } catch (err) {
            // Network drop timer will handle the disconnection if it occurs
          }
        });

        // ─── Join the channel ─────────────────────────────────────
        await client.join(appId, channelName, token, uid);
        // Log removed for production

        // ─── Create local tracks ──────────────────────────────────
        let audioTrack: IMicrophoneAudioTrack | null = null;
        let videoTrack: ICameraVideoTrack | null = null;

        // Always create audio track
        audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
        localAudioTrackRef.current = audioTrack;

        // Create video track only for video calls
        if (callType === "video") {
          videoTrack = await AgoraRTC.createCameraVideoTrack();
          localVideoTrackRef.current = videoTrack;
        }

        // ─── Publish local tracks ─────────────────────────────────
        const tracksToPublish = [audioTrack, videoTrack].filter(Boolean) as (
          | IMicrophoneAudioTrack
          | ICameraVideoTrack
        )[];

        if (tracksToPublish.length > 0) {
          await client.publish(tracksToPublish);
          // Log removed for production
        }

        setState((prev) => ({
          ...prev,
          isJoined: true,
          isConnecting: false,
          connectionState: "CONNECTED",
          localAudioTrack: audioTrack,
          localVideoTrack: videoTrack,
          remoteUsers: [...client.remoteUsers],
        }));

        return true;
      } catch (error: any) {
        // Error hidden for production
        setState((prev) => ({
          ...prev,
          isConnecting: false,
          error: error.message || "Failed to join channel",
        }));
        return false;
      }
    },
    [initClient],
  );

  /**
   * Leave the Agora channel and clean up all resources.
   * Per Agora docs: close local tracks, then client.leave()
   */
  const leaveChannel = useCallback(async () => {
    try {
      // Close local audio track
      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.close();
        localAudioTrackRef.current = null;
      }

      // Close local video track
      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.close();
        localVideoTrackRef.current = null;
      }

      // Leave the channel
      if (clientRef.current) {
        clientRef.current.removeAllListeners();
        await clientRef.current.leave();
        // Log removed for production
      }

      channelInfoRef.current = null;

      setState({
        isJoined: false,
        isConnecting: false,
        connectionState: "DISCONNECTED",
        localAudioTrack: null,
        localVideoTrack: null,
        remoteUsers: [],
        isAudioMuted: false,
        isVideoMuted: false,
        error: null,
      });
    } catch (error: any) {
      // Error hidden for production
    }
  }, []);

  /**
   * Toggle local audio mute/unmute
   */
  const toggleAudio = useCallback(async () => {
    if (localAudioTrackRef.current) {
      const newMuted = !state.isAudioMuted;
      await localAudioTrackRef.current.setEnabled(!newMuted);
      setState((prev) => ({ ...prev, isAudioMuted: newMuted }));
    }
  }, [state.isAudioMuted]);

  /**
   * Toggle local video mute/unmute
   */
  const toggleVideo = useCallback(async () => {
    if (localVideoTrackRef.current) {
      const newMuted = !state.isVideoMuted;
      await localVideoTrackRef.current.setEnabled(!newMuted);
      setState((prev) => ({ ...prev, isVideoMuted: newMuted }));
    }
  }, [state.isVideoMuted]);

  /**
   * Upgrade a voice call to video mid-call: create a camera track if needed,
   * enable it, and publish it to the channel. No rejoin required.
   */
  const startVideo = useCallback(async (): Promise<boolean> => {
    if (!clientRef.current || !localAudioTrackRef.current) return false;
    try {
      // Guard: if a video track is already published, just enable it
      const alreadyPublishedVideo = clientRef.current.localTracks?.find(
        (t) => t.trackMediaType === "video",
      );
      if (alreadyPublishedVideo) {
        await alreadyPublishedVideo.setEnabled(true);
        localVideoTrackRef.current =
          alreadyPublishedVideo as ICameraVideoTrack;
        setState((prev) => ({
          ...prev,
          localVideoTrack:
            alreadyPublishedVideo as ICameraVideoTrack,
          isVideoMuted: false,
        }));
        return true;
      }

      let videoTrack = localVideoTrackRef.current;
      if (!videoTrack) {
        videoTrack = await AgoraRTC.createCameraVideoTrack();
        localVideoTrackRef.current = videoTrack;
      } else {
        await videoTrack.setEnabled(true);
      }

      await clientRef.current.publish(videoTrack);

      setState((prev) => ({
        ...prev,
        localVideoTrack: videoTrack,
        isVideoMuted: false,
      }));
      return true;
    } catch (error) {
      return false;
    }
  }, []);

  /**
   * Downgrade a video call to voice mid-call: unpublish the camera track
   * and disable it. Keeps the caller's microphone active.
   */
  const stopVideo = useCallback(async (): Promise<void> => {
    const videoTrack = localVideoTrackRef.current;
    if (!videoTrack) return;
    try {
      const published = clientRef.current?.localTracks?.includes(videoTrack);
      if (published) {
        await clientRef.current?.unpublish(videoTrack);
      }
      await videoTrack.setEnabled(false);
      setState((prev) => ({ ...prev, isVideoMuted: true }));
    } catch (error) {
      // Error hidden for production
    }
  }, []);

  /**
   * Switch camera (front/back on mobile, or between available cameras)
   */
  const switchCamera = useCallback(async () => {
    if (localVideoTrackRef.current && clientRef.current) {
      try {
        const devices = await AgoraRTC.getCameras();
        if (devices.length > 1) {
          // Get current device
          const currentLabel = localVideoTrackRef.current.getTrackLabel();
          const currentIndex = devices.findIndex(
            (d) => d.label === currentLabel,
          );
          const nextIndex = (currentIndex + 1) % devices.length;

          // Close old track
          localVideoTrackRef.current.close();

          // Create new track with next camera
          const newVideoTrack = await AgoraRTC.createCameraVideoTrack({
            cameraId: devices[nextIndex].deviceId,
          });

          // Unpublish old, publish new
          await clientRef.current.unpublish();
          localVideoTrackRef.current = newVideoTrack;

          const tracksToPublish = [
            localAudioTrackRef.current,
            newVideoTrack,
          ].filter(Boolean) as any[];
          await clientRef.current.publish(tracksToPublish);

          setState((prev) => ({
            ...prev,
            localVideoTrack: newVideoTrack,
          }));
        }
      } catch (error) {
        // Error hidden for production
      }
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      leaveChannel();
    };
  }, [leaveChannel]);

  return {
    ...state,
    joinChannel,
    leaveChannel,
    toggleAudio,
    toggleVideo,
    startVideo,
    stopVideo,
    switchCamera,
    client: clientRef.current,
  };
}
