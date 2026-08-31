import { WifiOff } from "lucide-react";
import { Databuddy } from "@databuddy/sdk/react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { cn } from "../lib/utils";

function OfflineBanner() {
  const isOnline = useOnlineStatus();

  return (
    <div
      className={cn(
        "fixed top-0 left-0 right-0 z-[9999] flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium transition-all duration-300",
        isOnline
          ? "-translate-y-full opacity-0"
          : "translate-y-0 opacity-100 bg-red-600 text-white",
      )}
    >
      <WifiOff className="w-4 h-4" />
      <span>No internet connection. Some features may be unavailable.</span>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const databuddyClientId =
    import.meta.env.VITE_DATABUDDY_CLIENT_ID ||
    "53c79234-bd08-41ee-acca-d464da7568ee";

  return (
    <>
      <Databuddy
        clientId={databuddyClientId}
        trackPerformance={true}
        trackWebVitals={true}
        trackErrors={true}
        trackInteractions={true}
        trackOutgoingLinks={true}
        trackAttributes={true}
        enableBatching={true}
        batchSize={20}
        batchTimeout={5000}
        enableRetries={true}
      />
      <OfflineBanner />
      {children}
    </>
  );
}
