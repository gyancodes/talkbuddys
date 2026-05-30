import { useEffect, useState, useCallback } from "react";
import { useSession } from "../lib/auth";
import {
  registerServiceWorker,
  subscribeWebPush,
  unsubscribeWebPush,
  requestNotificationPermission,
} from "../lib/pushNotifications";

export function usePushNotifications() {
  const { data: session } = useSession();
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    const supported =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setIsSupported(supported);

    if (supported) {
      setPermission(Notification.permission);
    } else {
      setPermission("unsupported");
    }
  }, []);

  const enable = useCallback(async () => {
    if (!session?.user) return;

    const granted = await requestNotificationPermission();
    if (!granted) return;

    setPermission("granted");

    const registration = await registerServiceWorker();
    if (!registration) return;

    const subscribed = await subscribeWebPush(registration);
    setIsSubscribed(subscribed);
  }, [session?.user]);

  const disable = useCallback(async () => {
    await unsubscribeWebPush();
    setIsSubscribed(false);
  }, []);

  useEffect(() => {
    if (session?.user && permission === "granted") {
      (async () => {
        const registration = await registerServiceWorker();
        if (!registration) return;
        const subscription = await registration.pushManager.getSubscription();
        setIsSubscribed(!!subscription);
      })();
    }
  }, [session?.user, permission]);

  return {
    isSupported,
    permission,
    isSubscribed,
    enable,
    disable,
  };
}
