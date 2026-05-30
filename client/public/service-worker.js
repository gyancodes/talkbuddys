self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data ? JSON.parse(event.data.text()) : {};
  } catch {
    data = { title: "TalkBuddys", body: event.data?.text() || "" };
  }

  const { type, title, body, icon, badge, tag, requireInteraction, imageUrl, ...rest } = data;

  const notificationTitle = title || "TalkBuddys";
  const options = {
    body: body || "",
    icon: icon || "/favicon.ico",
    badge: badge || "/favicon.ico",
    tag: tag || "default",
    requireInteraction: requireInteraction === true,
    image: imageUrl || undefined,
    vibrate: type === "incoming_call" ? [200, 100, 200] : undefined,
    data: { type, url: rest.url || "/", ...rest },
    actions:
      type === "incoming_call"
        ? [
            { action: "accept", title: "Accept" },
            { action: "decline", title: "Decline" },
          ]
        : undefined,
    timestamp: Date.now(),
  };

  event.waitUntil(self.registration.showNotification(notificationTitle, options));
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  const action = event.action;

  notification.close();

  const urlToOpen = data.url || "/";

  if (data.type === "incoming_call") {
    if (action === "accept") {
      const sessionId = data.sessionId;
      const channelName = data.channelName;
      clients.openWindow(`/call?sessionId=${sessionId}&channelName=${channelName}&action=accept`);
      return;
    }
    if (action === "decline") {
      clients.openWindow(`/call?sessionId=${data.sessionId}&action=decline`);
      return;
    }
  }

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url === urlToOpen && "focus" in client) {
            return client.focus();
          }
        }
        return clients.openWindow(urlToOpen);
      }),
  );
});
