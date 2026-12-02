import { useEffect, useState, useCallback } from "react";
import { supabase } from "./lib/supabase";
import Login from "./components/Login";
import HomeTab from "./components/HomeTab";
import PayTab from "./components/PayTab";
import SavingsTab from "./components/SavingsTab";
import HistoryTab from "./components/HistoryTab";
import AdminTab from "./components/AdminTab";
import ChangePasswordModal from "./components/ChangePasswordModal";
import InstallPrompt from "./components/InstallPrompt";
import {
  isNotificationSupported,
  requestNotificationPermission,
  triggerMonthlyReminderIfDue,
  showLocalNotification,
  subscribeUserToPush,
} from "./lib/notifications";
import {
  Home,
  QrCode,
  PiggyBank,
  Receipt,
  ShieldCheck,
  LogOut,
  Loader2,
  RefreshCw,
  KeyRound,
  Wallet,
  Bell,
  BellRing,
} from "lucide-react";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat Pagi,";
  if (hour < 15) return "Selamat Siang,";
  if (hour < 19) return "Selamat Sore,";
  return "Selamat Malam,";
};

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("home");
  const [showPassModal, setShowPassModal] = useState(false);
  const [notifPermission, setNotifPermission] = useState(
    isNotificationSupported() ? Notification.permission : "unsupported",
  );

  const [settings, setSettings] = useState(null);
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [otherIncomes, setOtherIncomes] = useState([]);
  const [manualArrears, setManualArrears] = useState([]);

  const fetchAllData = useCallback(async () => {
    setRefreshing(true);
    const [setRes, memRes, payRes, expRes, otherRes, arrearRes] =
      await Promise.all([
        supabase.from("app_settings").select("*").eq("id", 1).single(),
        supabase
          .from("profiles")
          .select("*")
          .order("full_name", { ascending: true }),
        supabase
          .from("payments")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("expenses")
          .select("*")
          .order("expense_date", { ascending: false }),
        supabase
          .from("other_incomes")
          .select("*")
          .order("income_date", { ascending: false }),
        supabase
          .from("manual_arrears")
          .select("*")
          .order("period", { ascending: true }),
      ]);

    if (setRes.data) setSettings(setRes.data);
    if (memRes.data) setMembers(memRes.data);
    if (payRes.data) setPayments(payRes.data);
    if (expRes.data) setExpenses(expRes.data);
    if (otherRes.data) setOtherIncomes(otherRes.data);
    if (arrearRes.data) setManualArrears(arrearRes.data);
    setRefreshing(false);
  }, []);

  const fetchProfile = useCallback(
    async (userId) => {
      setLoading(true);
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      setProfile(data || null);
      if (data) await fetchAllData();
      setLoading(false);
    },
    [fetchAllData],
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchProfile(session.user.id);
      else setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchProfile(session.user.id);
      else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  useEffect(() => {
    if (profile && settings && notifPermission === "granted") {
      subscribeUserToPush(profile.id);
      triggerMonthlyReminderIfDue({ profile, settings, payments });
    }
  }, [profile, settings, payments, notifPermission]);

  const handleEnableNotif = async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    if (result === "granted" && profile) {
      const subRes = await subscribeUserToPush(profile.id);
      if (!subRes.ok) {
        alert(`Gagal mendaftarkan Push: ${subRes.reason}`);
        return;
      }
      showLocalNotification(
        "Notifikasi MYBILL Aktif",
        "Perangkat berhasil terdaftar di database.",
      );
      alert("Perangkat berhasil terdaftar di push_subscriptions!");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setActiveTab("home");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#032b22] via-[#064e3b] to-[#0e7c61] flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg animate-pulse">
          <Wallet className="w-7 h-7 text-emerald-200" />
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-emerald-300" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Login />
        <InstallPrompt />
      </>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#edf3f1] flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm text-center space-y-3">
          <p className="text-base font-bold text-rose-600">
            Profil belum terdaftar
          </p>
          <p className="text-xs text-slate-500 break-all">
            UID: {session.user.id}
          </p>
          <button
            onClick={handleLogout}
            className="px-5 py-2.5 rounded-full bg-[#0b6b52] text-white text-sm font-semibold"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const isAdmin = profile.role === "admin";
  const pendingCount = payments.filter((p) => p.status === "pending").length;

  const navItems = [
    { id: "home", label: "Beranda", icon: Home },
    { id: "pay", label: "Bayar", icon: QrCode },
    { id: "savings", label: "Tabungan", icon: PiggyBank },
    { id: "history", label: "Riwayat", icon: Receipt },
    ...(isAdmin
      ? [
          {
            id: "admin",
            label: "Admin",
            icon: ShieldCheck,
            badge: pendingCount,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#e6f0ed] flex justify-center">
      <div className="w-full max-w-md bg-[#f7faf9] min-h-screen flex flex-col relative shadow-2xl shadow-[#04392c]/10">
        {/* Header Minimalis Terang */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xl px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#04392c] to-[#0e7c61] flex items-center justify-center shadow-sm shadow-[#0b6b52]/20 shrink-0">
                <Wallet className="w-5 h-5 text-emerald-100" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-400 leading-tight">
                  {getGreeting()}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <h1 className="text-sm font-extrabold text-slate-900 truncate leading-tight">
                    {profile.full_name}
                  </h1>
                  {isAdmin && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#e8f5f1] text-[#0b6b52] shrink-0">
                      Admin
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {notifPermission !== "unsupported" && (
                <button
                  onClick={handleEnableNotif}
                  className={`p-2 rounded-xl active:scale-95 transition ${
                    notifPermission === "granted"
                      ? "bg-[#e8f5f1] text-[#0b6b52]"
                      : "bg-amber-50 text-amber-600 animate-pulse"
                  }`}
                  title={
                    notifPermission === "granted"
                      ? "Notifikasi Aktif"
                      : "Aktifkan Notifikasi"
                  }
                >
                  {notifPermission === "granted" ? (
                    <BellRing className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                onClick={fetchAllData}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 active:scale-95 text-slate-600 transition"
                title="Muat Ulang"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? "animate-spin text-[#0b6b52]" : ""}`}
                />
              </button>
              <button
                onClick={() => setShowPassModal(true)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 active:scale-95 text-slate-600 transition"
                title="Ganti Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button
                onClick={handleLogout}
                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-600 transition"
                title="Keluar"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Konten Utama */}
        <main key={activeTab} className="flex-1 p-4 pb-24 animate-fade-up">
          {activeTab === "home" && (
            <HomeTab
              profile={profile}
              settings={settings}
              members={members}
              payments={payments}
              expenses={expenses}
              otherIncomes={otherIncomes}
              manualArrears={manualArrears}
              refreshing={refreshing}
              onRefresh={fetchAllData}
              onGoPay={() => setActiveTab("pay")}
              onGoHistory={() => setActiveTab("history")}
              onGoAdmin={isAdmin ? () => setActiveTab("admin") : undefined}
              onOpenPass={() => setShowPassModal(true)}
            />
          )}

          {activeTab === "pay" && (
            <PayTab
              profile={profile}
              settings={settings}
              payments={payments}
              manualArrears={manualArrears}
              onSuccess={fetchAllData}
            />
          )}

          {activeTab === "savings" && (
            <SavingsTab
              profile={profile}
              settings={settings}
              onGoHome={() => setActiveTab("home")}
            />
          )}

          {activeTab === "history" && (
            <HistoryTab
              members={members}
              payments={payments}
              expenses={expenses}
              otherIncomes={otherIncomes}
            />
          )}

          {activeTab === "admin" && isAdmin && (
            <AdminTab
              profile={profile}
              settings={settings}
              members={members}
              payments={payments}
              expenses={expenses}
              otherIncomes={otherIncomes}
              manualArrears={manualArrears}
              onRefresh={fetchAllData}
            />
          )}
        </main>

        {/* Bottom Navigation Putih Minimalis */}
        <div className="fixed bottom-0 left-0 right-0 flex justify-center z-30 pointer-events-none">
          <nav className="pointer-events-auto w-full max-w-md bg-white/95 backdrop-blur-xl border-t border-slate-200/70 px-2 pt-2 pb-3 flex justify-around shadow-[0_-8px_30px_rgba(4,57,44,0.06)]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition-all duration-200 active:scale-95 ${
                    active
                      ? "text-[#0b6b52]"
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <div
                    className={`relative px-3 py-1 rounded-full transition-all duration-200 ${
                      active ? "bg-[#e8f5f1]" : "bg-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 transition-transform duration-200 ${
                        active ? "scale-105 stroke-[2.3]" : "stroke-[1.9]"
                      }`}
                    />
                    {item.badge > 0 && (
                      <span className="absolute -top-1 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10.5px] truncate ${
                      active ? "font-bold text-[#0b6b52]" : "font-medium"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Modal Ganti Password */}
        {showPassModal && (
          <ChangePasswordModal
            profile={profile}
            onClose={() => setShowPassModal(false)}
          />
        )}

        {/* Saran Install PWA */}
        <InstallPrompt />
      </div>
    </div>
  );
}