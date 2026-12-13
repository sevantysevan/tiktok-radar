self.addEventListener("install", event => { self.skipWaiting(); });
self.addEventListener("activate", event => { event.waitUntil(self.clients.claim()); });
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SHOW_TEST_NOTIFICATION") {
    self.registration.showNotification("TikTok Radar", {
      body: "Тестовое уведомление. Реальный мониторинг ещё не подключён.",
      icon: "./icon.svg",
      badge: "./icon.svg"
    });
  }
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.openWindow("./"));
});
