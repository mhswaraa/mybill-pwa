import { useState } from "react";
import {
  formatRp,
  formatPeriodLabel,
  getCurrentPeriod,
  getMemberFeeConfig,
  calculateBalances,
  getMemberArrears,
} from "../lib/helpers";
import { checkIsDue } from "../lib/notifications";
import {
  Wallet,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Users,
  ChevronRight,
  BellRing,
  Eye,
  EyeOff,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  KeyRound,
} from "lucide-react";

export default function HomeTab({
  profile,
  settings,
  members,
  payments,
  expenses,
  otherIncomes = [],
  refreshing,
  onRefresh,
  onGoPay,
  onGoHistory,
  onGoAdmin,
  onOpenPass,
}) {
  const [period, setPeriod] = useState(getCurrentPeriod());
  const [filter, setFilter] = useState("all"); // all | paid | unpaid
  const [search, setSearch] = useState("");
  const [hideBalance, setHideBalance] = useState(false);

  const myFee = getMemberFeeConfig(profile, settings);
  const bal = calculateBalances({ settings, payments, expenses, otherIncomes });

  const myArrears = getMemberArrears(profile, payments, settings, period);
  const myCurrentPayment = payments.find(
    (p) =>
      p.user_id === profile.id &&
      p.period === period &&
      p.status !== "rejected",
  );

  const dueDay = Number(settings?.due_day || 5);
  const isCurrentPeriod = period === getCurrentPeriod();
  const isOverdue =
    isCurrentPeriod && checkIsDue(dueDay) && myArrears.unpaidCount > 0;

  const activeMembers = members.filter((m) => m.is_active !== false);
  const memberStatusList = activeMembers.map((m) => {
    const arrears = getMemberArrears(m, payments, settings, period);
    const status =
      arrears.unpaidCount > 0
        ? "unpaid"
        : arrears.pendingPeriods.length > 0
          ? "pending"
          : "approved";
    return { ...m, status, arrears };
  });

  const paidCount = memberStatusList.filter(
    (m) => m.status === "approved",
  ).length;
  const totalArrearsAll = memberStatusList.reduce(
    (sum, m) => sum + Number(m.arrears.unpaidAmount || 0),
    0,
  );
  const progressPct =
    activeMembers.length > 0
      ? Math.round((paidCount / activeMembers.length) * 100)
      : 0;

  const filteredMembers = memberStatusList.filter((m) => {
    const matchFilter =
      filter === "paid"
        ? m.status === "approved"
        : filter === "unpaid"
          ? m.status !== "approved"
          : true;

    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      m.full_name.toLowerCase().includes(q) ||
      m.nik.toLowerCase().includes(q) ||
      String(m.section || "")
        .toLowerCase()
        .includes(q);

    return matchFilter && matchSearch;
  });

  const quickActions = [
    { label: "Bayar", icon: QrCode, onClick: onGoPay },
    { label: "Riwayat", icon: Receipt, onClick: onGoHistory },
    {
      label: "Segarkan",
      icon: RefreshCw,
      onClick: onRefresh,
      spin: refreshing,
    },
    onGoAdmin
      ? { label: "Admin", icon: ShieldCheck, onClick: onGoAdmin }
      : { label: "Sandi", icon: KeyRound, onClick: onOpenPass },
  ];

  return (
    <div className="space-y-4">
      {/* Kartu Saldo Emerald: Total + Rincian Kas & Dana Happy */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#032d23] via-[#06523e] to-[#0e7c61] text-white p-5 shadow-xl shadow-[#04392c]/20">
        <div className="absolute -top-10 -right-8 w-40 h-40 rounded-3xl bg-white/10 rotate-12 pointer-events-none" />
        <div className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-emerald-400/20 blur-3xl animate-float-glow pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-emerald-100/80">
              Total Saldo Aktif
            </span>
            <span className="text-[11px] font-bold tracking-wide px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-100 backdrop-blur-xs">
              {settings?.dept_name || "CASH IE"}
            </span>
          </div>

          <div className="flex items-center gap-2.5 mt-2">
            <h2 className="text-3xl font-extrabold tracking-tight text-white">
              {hideBalance ? "Rp •••••••" : formatRp(bal.totalBalance)}
            </h2>
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-emerald-100 transition active:scale-95"
              title={hideBalance ? "Tampilkan Saldo" : "Sembunyikan Saldo"}
            >
              {hideBalance ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          <p className="text-[11px] text-emerald-100/75 mt-1">
            Iuran Anda {formatRp(myFee.totalFee)}/bln • {profile.nik}
            {profile.section ? ` • ${profile.section}` : ""}
          </p>

          {/* Rincian 2 Pos Dana: Saldo Kas & Saldo Dana Happy */}
          <div className="grid grid-cols-2 gap-2.5 mt-5 pt-4 border-t border-white/15">
            <div className="flex items-center gap-2.5 bg-white/10 rounded-2xl p-2.5 backdrop-blur-xs">
              <div className="w-8 h-8 rounded-xl bg-emerald-400/20 text-emerald-200 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-emerald-100/75">Saldo Kas</p>
                <p className="text-xs font-bold text-white truncate">
                  {hideBalance ? "••••" : formatRp(bal.kasBalance)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 bg-white/10 rounded-2xl p-2.5 backdrop-blur-xs">
              <div className="w-8 h-8 rounded-xl bg-amber-300/20 text-amber-200 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-emerald-100/75">Dana Happy</p>
                <p className="text-xs font-bold text-white truncate">
                  {hideBalance ? "••••" : formatRp(bal.happyBalance)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Aksi Cepat */}
      <div className="grid grid-cols-4 gap-2.5 px-1">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className="flex flex-col items-center gap-1.5 group active:scale-95 transition"
            >
              <div className="w-13 h-13 rounded-2xl bg-[#e8f5f1] group-hover:bg-[#d7efe8] text-[#0b6b52] flex items-center justify-center shadow-2xs transition">
                <Icon className={`w-5 h-5 ${act.spin ? "animate-spin" : ""}`} />
              </div>
              <span className="text-xs font-semibold text-slate-700">
                {act.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Banner Jatuh Tempo Otomatis */}
      {isOverdue && (
        <div className="rounded-3xl p-4 bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-lg shadow-rose-500/20 flex items-center justify-between gap-3 animate-fade-up">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 animate-bounce" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight">
                Waktunya Bayar Kas
              </p>
              <p className="text-xs text-rose-100 mt-0.5 truncate">
                {myArrears.unpaidCount} bln ({myArrears.rangeLabel}) •{" "}
                {formatRp(myArrears.unpaidAmount)}
              </p>
            </div>
          </div>
          <button
            onClick={onGoPay}
            className="px-4 py-2 rounded-full bg-white text-rose-700 text-xs font-extrabold shrink-0 active:scale-95 transition"
          >
            Bayar
          </button>
        </div>
      )}

      {/* Kartu Status Tagihan Pribadi */}
      <div
        className={`rounded-3xl p-4 border shadow-2xs flex items-center justify-between gap-3 transition-all ${
          myArrears.unpaidCount === 0 && myArrears.pendingPeriods.length === 0
            ? "bg-[#eef8f4] border-[#c8eadc]"
            : myArrears.unpaidCount === 0
              ? "bg-amber-50/90 border-amber-200/80"
              : "bg-white border-slate-200/80"
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              myArrears.unpaidCount === 0 &&
              myArrears.pendingPeriods.length === 0
                ? "bg-[#0b6b52] text-white shadow-sm shadow-[#0b6b52]/25"
                : myArrears.unpaidCount === 0
                  ? "bg-amber-500 text-white shadow-sm shadow-amber-500/25"
                  : "bg-rose-500 text-white shadow-sm shadow-rose-500/25"
            }`}
          >
            {myArrears.unpaidCount === 0 &&
            myArrears.pendingPeriods.length === 0 ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : myArrears.unpaidCount === 0 ? (
              <Clock className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900">
              Status Iuran Saya
            </p>
            {myArrears.unpaidCount === 0 &&
            myArrears.pendingPeriods.length === 0 ? (
              <p className="text-xs text-[#0b6b52] font-semibold mt-0.5">
                Lunas s/d {formatPeriodLabel(period)}
              </p>
            ) : myArrears.unpaidCount === 0 ? (
              <p className="text-xs text-amber-700 font-medium mt-0.5">
                Menunggu verifikasi ({myArrears.pendingPeriods.length} bln)
              </p>
            ) : (
              <p className="text-xs text-rose-600 font-semibold mt-0.5 truncate">
                Tunggakan {myArrears.unpaidCount} bln ({myArrears.rangeLabel}) •{" "}
                {formatRp(myArrears.unpaidAmount)}
              </p>
            )}
          </div>
        </div>

        {(myArrears.unpaidCount > 0 || !myCurrentPayment) && (
          <button
            onClick={onGoPay}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#0b6b52] text-white text-xs font-bold hover:bg-[#085641] active:scale-95 transition shadow-sm shadow-[#0b6b52]/20 shrink-0"
          >
            Bayar
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Transparansi & Tunggakan Semua Anggota */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 leading-tight">
                Status & Tunggakan
              </h3>
              <p className="text-xs text-slate-500">
                {paidCount}/{activeMembers.length} lunas ({progressPct}%)
              </p>
            </div>
          </div>

          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="text-xs font-semibold bg-slate-100/90 border border-slate-200/80 rounded-xl px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0b6b52] shrink-0"
          />
        </div>

        {/* Ringkasan Total Tunggakan */}
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#f7faf9] border border-slate-200/70 text-xs">
          <span className="text-slate-500 font-medium">
            Total Tunggakan s/d {formatPeriodLabel(period)}
          </span>
          <span
            className={`font-extrabold ${
              totalArrearsAll > 0 ? "text-rose-600" : "text-[#0b6b52]"
            }`}
          >
            {formatRp(totalArrearsAll)}
          </span>
        </div>

        {/* Progress Bar Emerald */}
        <div className="w-full h-2.5 bg-[#e8f5f1] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] rounded-full transition-all duration-700 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Pencarian */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NIK..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
          />
        </div>

        {/* Filter Pill */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-100/90 p-1 rounded-full">
          {[
            { id: "all", label: "Semua" },
            { id: "paid", label: "Lunas" },
            { id: "unpaid", label: "Nunggak" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`py-2 rounded-full text-xs font-bold transition-all ${
                filter === tab.id
                  ? "bg-[#0b6b52] text-white shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Daftar Semua Anggota + Detail Tunggakan */}
        <div className="divide-y divide-slate-100">
          {filteredMembers.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              Tidak ada data
            </p>
          ) : (
            filteredMembers.map((m) => {
              const { arrears } = m;
              return (
                <div
                  key={m.id}
                  className="py-3.5 flex items-start justify-between gap-3 hover:bg-[#f7faf9] -mx-2 px-2 rounded-2xl transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                        m.status === "approved"
                          ? "bg-[#e8f5f1] text-[#0b6b52]"
                          : m.status === "pending"
                            ? "bg-amber-100/80 text-amber-700"
                            : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {m.full_name?.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-800 truncate">
                        {m.full_name}
                      </p>
                      <p className="text-[11px] text-slate-400">NIK - {m.nik}</p>

                      {arrears.unpaidCount > 0 ? (
                        <p className="text-xs font-semibold text-rose-600 mt-1 leading-snug">
                          {arrears.rangeLabel}
                          {(profile.role === "admin" || m.id === profile.id) &&
                            ` • ${formatRp(arrears.unpaidAmount)}`}
                        </p>
                      ) : arrears.pendingPeriods.length > 0 ? (
                        <p className="text-xs font-medium text-amber-700 mt-1">
                          Verifikasi {arrears.pendingPeriods.length} bln
                        </p>
                      ) : (
                        <p className="text-xs font-medium text-[#0b6b52] mt-1">
                          Tidak ada tunggakan
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 mt-0.5 ${
                      m.status === "approved"
                        ? "bg-[#e8f5f1] text-[#0b6b52]"
                        : m.status === "pending"
                          ? "bg-amber-100/80 text-amber-700"
                          : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {m.status === "approved" && (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {m.status === "pending" && (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {m.status === "unpaid" && (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {m.status === "approved"
                      ? "Lunas"
                      : m.status === "pending"
                        ? "Pending"
                        : `${arrears.unpaidCount} Bln`}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
