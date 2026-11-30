import { useEffect, useState, useCallback } from "react";
import { supabase } from "./lib/supabase";
import Login from "./components/Login";
import HomeTab from "./components/HomeTab";
import PayTab from "./components/PayTab";
import HistoryTab from "./components/HistoryTab";
import AdminTab from "./components/AdminTab";
import ChangePasswordModal from "./components/ChangePasswordModal";
import InstallPrompt from './components/InstallPrompt'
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

  const fetchAllData = useCallback(async () => {
    setRefreshing(true);
    const [setRes, memRes, payRes, expRes] = await Promise.all([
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
    ]);

    if (setRes.data) setSettings(setRes.data);
    if (memRes.data) setMembers(memRes.data);
    if (payRes.data) setPayments(payRes.data);
    if (expRes.data) setExpenses(expRes.data);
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
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/30 animate-pulse">
          <Wallet className="w-7 h-7 text-white" />
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Login />
        <InstallPrompt />
      </>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-center space-y-3">
          <p className="text-base font-bold text-rose-600">
            Profil belum terdaftar
          </p>
          <p className="text-xs text-slate-500 break-all">
            UID: {session.user.id}
          </p>
          <button
            onClick={handleLogout}
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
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
    <div className="min-h-screen bg-slate-200/80 flex justify-center">
      <div className="w-full max-w-md bg-[#f4f7fb] min-h-screen flex flex-col relative shadow-2xl shadow-slate-900/10">
        {/* Header Futuristik */}
        <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xl text-white px-5 py-4 border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 flex items-center justify-center shadow-md shadow-indigo-500/30 shrink-0">
                <Wallet className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-extrabold tracking-tight leading-tight flex items-center gap-2">
                  MYBILL
                  {isAdmin && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">
                      Admin
                    </span>
                  )}
                </h1>
                <p className="text-xs text-slate-300 truncate mt-0.5">
                  {profile.full_name} • {profile.nik}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {notifPermission !== "unsupported" && (
                <button
                  onClick={handleEnableNotif}
                  className={`p-2.5 rounded-xl active:scale-95 transition ${
                    notifPermission === "granted"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300 animate-pulse"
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
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-slate-200 transition"
                title="Muat Ulang"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? "animate-spin text-cyan-300" : ""}`}
                />
              </button>
              <button
                onClick={() => setShowPassModal(true)}
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-slate-200 transition"
                title="Ganti Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button
                onClick={handleLogout}
                className="p-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 text-rose-300 transition"
                title="Keluar"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Konten Utama dengan Animasi Perpindahan Tab */}
        <main key={activeTab} className="flex-1 p-4 pb-28 animate-fade-up">
          {activeTab === "home" && (
            <HomeTab
              profile={profile}
              settings={settings}
              members={members}
              payments={payments}
              expenses={expenses}
              onGoPay={() => setActiveTab("pay")}
            />
          )}

          {activeTab === "pay" && (
            <PayTab
              profile={profile}
              settings={settings}
              onSuccess={fetchAllData}
            />
          )}

          {activeTab === "history" && (
            <HistoryTab
              members={members}
              payments={payments}
              expenses={expenses}
            />
          )}

          {activeTab === "admin" && isAdmin && (
            <AdminTab
              profile={profile}
              settings={settings}
              members={members}
              payments={payments}
              expenses={expenses}
              onRefresh={fetchAllData}
            />
          )}
        </main>

        {/* Floating Glassmorphic Bottom Navigation */}
        <div className="fixed bottom-3 left-0 right-0 flex justify-center px-4 z-30 pointer-events-none">
          <nav className="pointer-events-auto w-full max-w-[416px] bg-slate-950/90 backdrop-blur-xl border border-white/10 rounded-3xl px-2 py-2 flex justify-around shadow-2xl shadow-slate-950/30">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex-1 flex flex-col items-center justify-center gap-1 py-2 rounded-2xl transition-all duration-200 active:scale-95 ${
                    active
                      ? "bg-gradient-to-b from-indigo-500/25 to-cyan-500/15 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 transition-transform duration-200 ${
                      active ? "scale-110 text-cyan-300 stroke-[2.3]" : ""
                    }`}
                  />
                  {item.badge > 0 && (
                    <span className="absolute top-1.5 right-4 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm shadow-rose-500/50 animate-pulse">
                      {item.badge}
                    </span>
                  )}
                  <span
                    className={`text-xs ${active ? "font-bold text-white" : "font-medium"}`}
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
        
      </div>
    </div>
  );
}
