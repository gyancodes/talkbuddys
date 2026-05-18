import { Databuddy } from "@databuddy/sdk/react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Databuddy
        clientId="ef8387b2-c16c-43cd-865c-48a9659fd449"
        trackHashChanges={true}
        trackAttributes={true}
        trackOutgoingLinks={true}
        trackInteractions={true}
        trackWebVitals={true}
        trackErrors={true}
      />
    </>
  );
}
