import { useEffect } from "react";
import { useSession } from "../lib/auth";
import {
  registerServiceWorker,
  subscribeWebPush,
  requestNotificationPermission,
} from "../lib/pushNotifications";

export function PushNotificationInitializer() {
  const { data: session } = useSession();

  useEffect(() => {
    if (!session?.user) return;

    const init = async () => {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        return;
      }

      if (Notification.permission === "granted") {
        const registration = await registerServiceWorker();
        if (registration) {
          await subscribeWebPush(registration);
        }
      } else if (Notification.permission === "default") {
        Notification.requestPermission().then((permission) => {
          if (permission === "granted") {
            registerServiceWorker().then((reg) => {
              if (reg) subscribeWebPush(reg);
            });
          }
        });
      }
    };

    init();
  }, [session?.user]);

  return null;
}
