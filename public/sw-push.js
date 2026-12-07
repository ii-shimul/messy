self.addEventListener("push", (event) => {
  if (!event.data) {
    return;
  }

  let data = { title: "messy", body: "New update", url: "/" };
  try {
    const parsed = event.data.json();
    data = {
      title: parsed.title || "messy",
      body: parsed.body || "New update",
      url: parsed.url || "/",
    };
  } catch {
    data.body = event.data.text() || "New update";
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      data: { url: data.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
