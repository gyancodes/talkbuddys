import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { RouterProvider } from "@tanstack/react-router";
import router from "./router/index.tsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient.ts";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PushNotificationInitializer } from "./components/PushNotificationInitializer";

// TalkBuddys - Connecting the world, one talk at a time.
console.log(
  "%cTalkBuddys%c - Production Environment ready.\n%cStart talking with your favorite buddies at talkbuddys.com!",
  "color: #7c3aed; font-size: 24px; font-weight: bold; text-shadow: 2px 2px 4px rgba(0,0,0,0.2);",
  "color: #6d28d9; font-size: 14px; font-weight: normal;",
  "color: #4b5563; font-size: 12px; font-style: italic;",
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <PushNotificationInitializer />
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>,
);
