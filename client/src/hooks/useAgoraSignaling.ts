/**
 * Agora Signaling Hook for Real-Time Communication
 * Handles call invitations, presence, and messaging
 * 
 * Following Agora Signaling SDK documentation:
 * https://docs.agora.io/en/signaling/overview/agora_signaling?platform=web
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import AgoraSignaling from 'agora-signaling-sdk';
import { useToast } from '@/hooks/use-toast';

// Types for signaling events
export interface CallInvitation {
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  channelName: string;
  callType: 'video' | 'voice';
  ratePerMinute: number;
  timestamp: number;
}

export interface SignalingUser {
  userId: string;
  displayName: string;
  avatar?: string;
  isOnline: boolean;
}

interface UseAgoraSignalingOptions {
  appId: string;
  userId: string;
  displayName?: string;
  avatar?: string;
  onCallInvitation?: (invitation: CallInvitation) => void;
  onCallAccepted?: (channelName: string) => void;
  onCallDeclined?: (channelName: string, reason?: string) => void;
  onCallCanceled?: (channelName: string) => void;
  onUserOnline?: (userId: string) => void;
  onUserOffline?: (userId: string) => void;
}

interface UseAgoraSignalingReturn {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  sendCallInvitation: (calleeId: string, invitation: Omit<CallInvitation, 'callerId' | 'timestamp'>) => Promise<boolean>;
  acceptCall: (callerId: string, channelName: string) => Promise<boolean>;
  declineCall: (callerId: string, channelName: string, reason?: string) => Promise<boolean>;
  cancelCall: (calleeId: string, channelName: string) => Promise<boolean>;
  setUserOnline: () => Promise<void>;
  setUserOffline: () => Promise<void>;
  subscribeToUserPresence: (userId: string) => Promise<void>;
  unsubscribeFromUserPresence: (userId: string) => Promise<void>;
  getOnlineUsers: () => Promise<string[]>;
}

export function useAgoraSignaling(options: UseAgoraSignalingOptions): UseAgoraSignalingReturn {
  const {
    appId,
    userId,
    displayName = 'User',
    avatar,
    onCallInvitation,
    onCallAccepted,
    onCallDeclined,
    onCallCanceled,
    onUserOnline,
    onUserOffline,
  } = options;

  const { toast } = useToast();
  
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Refs for signaling client and event handlers
  const signalingClientRef = useRef<any>(null);
  const pendingInvitationsRef = useRef<Map<string, CallInvitation>>(new Map());
  const sentInvitationsRef = useRef<Map<string, { calleeId: string; channelName: string }>>(new Map());

  /**
   * Connect to Agora Signaling
   */
  const connect = useCallback(async () => {
    if (isConnected || isConnecting) return;
    
    setIsConnecting(true);
    setError(null);
    
    try {
      // Create signaling client
      // Note: Agora Signaling SDK v4.x uses different initialization
      const client = AgoraSignaling.createClient({
        appId,
        userId,
        // Token will be fetched from server for security
      });
      
      signalingClientRef.current = client;
      
      // Set up event listeners
      setupEventListeners(client);
      
      // Connect to signaling server
      await client.connect();
      
      setIsConnected(true);
      console.log('[AgoraSignaling] Connected successfully');
      
    } catch (err: any) {
      console.error('[AgoraSignaling] Connection failed:', err);
      setError(err.message || 'Failed to connect to signaling server');
      setIsConnected(false);
    } finally {
      setIsConnecting(false);
    }
  }, [appId, userId, isConnected, isConnecting]);

  /**
   * Disconnect from Agora Signaling
   */
  const disconnect = useCallback(async () => {
    if (!signalingClientRef.current) return;
    
    try {
      await signalingClientRef.current.disconnect();
      signalingClientRef.current = null;
      setIsConnected(false);
      console.log('[AgoraSignaling] Disconnected successfully');
    } catch (err: any) {
      console.error('[AgoraSignaling] Disconnect failed:', err);
    }
  }, []);

  /**
   * Set up event listeners for the signaling client
   */
  const setupEventListeners = useCallback((client: any) => {
    // Connection state changed
    client.on('ConnectionStateChanged', (state: string, reason: string) => {
      console.log('[AgoraSignaling] Connection state:', state, reason);
      
      if (state === 'CONNECTED') {
        setIsConnected(true);
        setError(null);
      } else if (state === 'DISCONNECTED') {
        setIsConnected(false);
      } else if (state === 'CONNECTING') {
        setIsConnecting(true);
      }
    });

    // Call invitation received
    client.on('CallInvitationReceived', (event: any) => {
      console.log('[AgoraSignaling] Call invitation received:', event);
      
      const invitation: CallInvitation = {
        callerId: event.callerId,
        callerName: event.callerName || 'Unknown',
        callerAvatar: event.callerAvatar,
        channelName: event.channelName,
        callType: event.callType || 'video',
        ratePerMinute: event.ratePerMinute || 0,
        timestamp: Date.now(),
      };
      
      // Store pending invitation
      pendingInvitationsRef.current.set(event.channelName, invitation);
      
      // Notify via callback
      if (onCallInvitation) {
        onCallInvitation(invitation);
      }
      
      // Show toast notification
      toast({
        title: 'Incoming Call',
        description: `${invitation.callerName} is calling you`,
        variant: 'default',
      });
    });

    // Call invitation accepted by callee
    client.on('CallInvitationAccepted', (event: any) => {
      console.log('[AgoraSignaling] Call invitation accepted:', event);
      
      const { channelName } = event;
      
      // Remove from sent invitations
      sentInvitationsRef.current.delete(channelName);
      
      // Notify via callback
      if (onCallAccepted) {
        onCallAccepted(channelName);
      }
    });

    // Call invitation rejected by callee
    client.on('CallInvitationRejected', (event: any) => {
      console.log('[AgoraSignaling] Call invitation rejected:', event);
      
      const { channelName, reason } = event;
      
      // Remove from sent invitations
      sentInvitationsRef.current.delete(channelName);
      
      // Notify via callback
      if (onCallDeclined) {
        onCallDeclined(channelName, reason);
      }
      
      toast({
        title: 'Call Declined',
        description: 'The companion declined your call',
        variant: 'destructive',
      });
    });

    // Call invitation canceled by caller
    client.on('CallInvitationCanceled', (event: any) => {
      console.log('[AgoraSignaling] Call invitation canceled:', event);
      
      const { channelName } = event;
      
      // Remove from pending invitations
      pendingInvitationsRef.current.delete(channelName);
      
      // Notify via callback
      if (onCallCanceled) {
        onCallCanceled(channelName);
      }
    });

    // User presence changed
    client.on('UserPresenceChanged', (event: any) => {
      console.log('[AgoraSignaling] User presence changed:', event);
      
      const { userId, state } = event;
      
      if (state === 'ONLINE' && onUserOnline) {
        onUserOnline(userId);
      } else if (state === 'OFFLINE' && onUserOffline) {
        onUserOffline(userId);
      }
    });

    // Error handling
    client.on('Error', (err: any) => {
      console.error('[AgoraSignaling] Error:', err);
      setError(err.message || 'Signaling error');
    });
  }, [onCallInvitation, onCallAccepted, onCallDeclined, onCallCanceled, onUserOnline, onUserOffline, toast]);

  /**
   * Send a call invitation to a specific user
   */
  const sendCallInvitation = useCallback(async (
    calleeId: string,
    invitation: Omit<CallInvitation, 'callerId' | 'timestamp'>
  ): Promise<boolean> => {
    if (!signalingClientRef.current || !isConnected) {
      console.error('[AgoraSignaling] Not connected');
      return false;
    }

    try {
      const client = signalingClientRef.current;
      
      // Create call invitation
      const callInvitation = client.createCallInvitation({
        calleeId,
        channelName: invitation.channelName,
        callType: invitation.callType,
        callerName: displayName,
        callerAvatar: avatar,
        ratePerMinute: invitation.ratePerMinute,
      });
      
      // Send the invitation
      await callInvitation.send();
      
      // Track sent invitation
      sentInvitationsRef.current.set(invitation.channelName, {
        calleeId,
        channelName: invitation.channelName,
      });
      
      console.log('[AgoraSignaling] Call invitation sent to:', calleeId);
      return true;
      
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to send call invitation:', err);
      return false;
    }
  }, [isConnected, displayName, avatar]);

  /**
   * Accept an incoming call invitation
   */
  const acceptCall = useCallback(async (
    callerId: string,
    channelName: string
  ): Promise<boolean> => {
    if (!signalingClientRef.current || !isConnected) {
      console.error('[AgoraSignaling] Not connected');
      return false;
    }

    try {
      const client = signalingClientRef.current;
      
      // Get the pending invitation
      const invitation = pendingInvitationsRef.current.get(channelName);
      if (!invitation) {
        console.error('[AgoraSignaling] No pending invitation found');
        return false;
      }
      
      // Accept the call
      await client.acceptCallInvitation({
        callerId,
        channelName,
      });
      
      // Remove from pending
      pendingInvitationsRef.current.delete(channelName);
      
      console.log('[AgoraSignaling] Call accepted');
      return true;
      
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to accept call:', err);
      return false;
    }
  }, [isConnected]);

  /**
   * Decline an incoming call invitation
   */
  const declineCall = useCallback(async (
    callerId: string,
    channelName: string,
    reason?: string
  ): Promise<boolean> => {
    if (!signalingClientRef.current || !isConnected) {
      console.error('[AgoraSignaling] Not connected');
      return false;
    }

    try {
      const client = signalingClientRef.current;
      
      // Decline the call
      await client.rejectCallInvitation({
        callerId,
        channelName,
        reason: reason || 'declined',
      });
      
      // Remove from pending
      pendingInvitationsRef.current.delete(channelName);
      
      console.log('[AgoraSignaling] Call declined');
      return true;
      
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to decline call:', err);
      return false;
    }
  }, [isConnected]);

  /**
   * Cancel a sent call invitation
   */
  const cancelCall = useCallback(async (
    calleeId: string,
    channelName: string
  ): Promise<boolean> => {
    if (!signalingClientRef.current || !isConnected) {
      console.error('[AgoraSignaling] Not connected');
      return false;
    }

    try {
      const client = signalingClientRef.current;
      
      // Cancel the call
      await client.cancelCallInvitation({
        calleeId,
        channelName,
      });
      
      // Remove from sent
      sentInvitationsRef.current.delete(channelName);
      
      console.log('[AgoraSignaling] Call canceled');
      return true;
      
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to cancel call:', err);
      return false;
    }
  }, [isConnected]);

  /**
   * Set user as online in presence system
   */
  const setUserOnline = useCallback(async () => {
    if (!signalingClientRef.current || !isConnected) return;
    
    try {
      await signalingClientRef.current.setUserStatus('ONLINE', {
        displayName,
        avatar,
      });
      console.log('[AgoraSignaling] User set as online');
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to set user online:', err);
    }
  }, [isConnected, displayName, avatar]);

  /**
   * Set user as offline in presence system
   */
  const setUserOffline = useCallback(async () => {
    if (!signalingClientRef.current || !isConnected) return;
    
    try {
      await signalingClientRef.current.setUserStatus('OFFLINE');
      console.log('[AgoraSignaling] User set as offline');
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to set user offline:', err);
    }
  }, [isConnected]);

  /**
   * Subscribe to a user's presence updates
   */
  const subscribeToUserPresence = useCallback(async (targetUserId: string) => {
    if (!signalingClientRef.current || !isConnected) return;
    
    try {
      await signalingClientRef.current.subscribeUserPresence(targetUserId);
      console.log('[AgoraSignaling] Subscribed to user presence:', targetUserId);
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to subscribe to user presence:', err);
    }
  }, [isConnected]);

  /**
   * Unsubscribe from a user's presence updates
   */
  const unsubscribeFromUserPresence = useCallback(async (targetUserId: string) => {
    if (!signalingClientRef.current || !isConnected) return;
    
    try {
      await signalingClientRef.current.unsubscribeUserPresence(targetUserId);
      console.log('[AgoraSignaling] Unsubscribed from user presence:', targetUserId);
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to unsubscribe from user presence:', err);
    }
  }, [isConnected]);

  /**
   * Get list of online users
   */
  const getOnlineUsers = useCallback(async (): Promise<string[]> => {
    if (!signalingClientRef.current || !isConnected) {
      return [];
    }
    
    try {
      const users = await signalingClientRef.current.getOnlineUsers();
      return users || [];
    } catch (err: any) {
      console.error('[AgoraSignaling] Failed to get online users:', err);
      return [];
    }
  }, [isConnected]);

  // Auto-connect when userId is available
  useEffect(() => {
    if (userId && !isConnected && !isConnecting) {
      connect();
    }
    
    return () => {
      // Cleanup on unmount
      if (signalingClientRef.current) {
        disconnect();
      }
    };
  }, [userId, isConnected, isConnecting, connect, disconnect]);

  return {
    isConnected,
    isConnecting,
    error,
    connect,
    disconnect,
    sendCallInvitation,
    acceptCall,
    declineCall,
    cancelCall,
    setUserOnline,
    setUserOffline,
    subscribeToUserPresence,
    unsubscribeFromUserPresence,
    getOnlineUsers,
  };
}
