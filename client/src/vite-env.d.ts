/// <reference types="vite/client" />

// Declaration for agora-signaling-sdk to avoid type errors
declare module 'agora-signaling-sdk' {
  interface AgoraSignalingClient {
    createClient: (config: any) => any;
  }
  
  const AgoraSignaling: any;
  export default AgoraSignaling;
}