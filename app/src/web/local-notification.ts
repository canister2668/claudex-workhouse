// Page-originated system notifications. Chrome on Android (and installed PWAs)
// reject `new Notification()` with "Illegal constructor", so notifications go
// through the service worker registration whenever one is available. The tag
// matches the server push tag so a local notice and a push for the same task
// collapse into one system notification. This helper never throws: it is called
// from reactive status updates, where an exception would abort the flush.
export type LocalTaskNotification = {
  title: string;
  body: string;
  kind: "completed" | "failed";
  taskId: string;
  provider?: string | null;
};

export function showTaskNotification(notice: LocalTaskNotification): void {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
  } catch {
    return;
  }
  const options: NotificationOptions = {
    body: notice.body,
    tag: `claudex-workhouse:${notice.kind}:${notice.taskId}`,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { deepLink: { taskId: notice.taskId, provider: notice.provider ?? null, view: "session" } },
  };
  void (async () => {
    try {
      const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      if (registration) {
        await registration.showNotification(notice.title, options);
        return;
      }
    } catch {
      // Fall through to the page constructor below.
    }
    try {
      new Notification(notice.title, options);
    } catch {
      // Constructor-less platforms without a service worker: nothing to show.
    }
  })();
}
