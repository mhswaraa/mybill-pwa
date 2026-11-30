import { supabase } from "./supabase";
import { formatRp, formatPeriodLabel, getCurrentPeriod } from "./helpers";

export const isNotificationSupported = () =>
  typeof window !== "undefined" && "Notification" in window;

export const requestNotificationPermission = async () => {
  if (!isNotificationSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  return await Notification.requestPermission();
};

export const checkIsDue = (dueDay = 5) => {
  const today = new Date().getDate();
  return today >= Number(dueDay || 5);
};

const urlBase64ToUint8Array = (base64String) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const subscribeUserToPush = async (userId) => {
  if (
    !userId ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return { ok: false, reason: "unsupported" };
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    console.warn("VITE_VAPID_PUBLIC_KEY belum diatur di .env");
    return { ok: false, reason: "missing_key" };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const subJson = sub.toJSON();
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: userId,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );

    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Gagal subscribe push:", err);
    return { ok: false, reason: err.message };
  }
};

export const showLocalNotification = async (title, body) => {
  if (!isNotificationSupported() || Notification.permission !== "granted")
    return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: "./icon-192.png",
          badge: "./icon-192.png",
          tag: "mybill-monthly-reminder",
          renotify: false,
        });
        return;
      }
    }
    new Notification(title, { body, icon: "/vite.svg" });
  } catch {
    // Abaikan jika browser memblokir notifikasi lokal
  }
};

export const triggerMonthlyReminderIfDue = async ({
  profile,
  settings,
  payments,
}) => {
  if (!profile || !settings) return;

  const dueDay = Number(settings.due_day || 5);
  if (!checkIsDue(dueDay)) return;

  const currentPeriod = getCurrentPeriod();
  const hasPaidOrPending = payments.some(
    (p) =>
      p.user_id === profile.id &&
      p.period === currentPeriod &&
      p.status !== "rejected",
  );
  if (hasPaidOrPending) return;

  const todayKey = `mybill_notif_${profile.id}_${new Date().toISOString().slice(0, 10)}`;
  if (localStorage.getItem(todayKey)) return;

  await showLocalNotification(
    `Pengingat Kas ${formatPeriodLabel(currentPeriod)}`,
    `Iuran sebesar ${formatRp(settings.monthly_fee || 25000)} sudah masuk tanggal jatuh tempo (tgl ${dueDay}).`,
  );
  localStorage.setItem(todayKey, "1");
};
