import {
  PiggyBank,
  Wrench,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  ShieldCheck,
  ChevronLeft,
} from "lucide-react";

export default function SavingsTab({ profile, settings, onGoHome }) {
  const upcomingItems = [
    {
      icon: ArrowDownLeft,
      title: "Setor Tabungan",
      desc: "Catat setoran via transfer atau tunai ke bendahara",
    },
    {
      icon: ArrowUpRight,
      title: "Tarik Saldo",
      desc: "Pengajuan pencairan tabungan tercatat rapi",
    },
    {
      icon: History,
      title: "Mutasi Pribadi",
      desc: "Pantau total saldo dan riwayat setoran kapan saja",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Kartu Header Emerald-Teal */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#032d23] via-[#06523e] to-[#0e7c61] text-white p-5 shadow-xl shadow-[#04392c]/20">
        <div className="absolute -top-10 -right-8 w-40 h-40 rounded-3xl bg-white/10 rotate-12 pointer-events-none" />
        <div className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-emerald-400/20 blur-3xl animate-float-glow pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-emerald-100/80">
              Tabungan Karyawan
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wide px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-100 backdrop-blur-xs">
              <Wrench className="w-3 h-3" />
              Segera Hadir
            </span>
          </div>

          <div className="flex items-center gap-3 mt-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/15 flex items-center justify-center shrink-0">
              <PiggyBank className="w-6 h-6 text-emerald-200" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold tracking-tight text-white leading-tight">
                Dalam Pengembangan
              </h2>
              <p className="text-[11px] text-emerald-100/75 mt-0.5 truncate">
                {settings?.dept_name || "CASH IE"} • {profile?.nik}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Kartu Informasi Utama */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/70 shadow-2xs text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center mx-auto">
          <PiggyBank className="w-7 h-7" />
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-extrabold text-slate-900">
            Fitur sedang dalam pengembangan
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
            Menu Tabungan sedang disiapkan agar setiap karyawan dapat menabung
            dan memantau riwayat setorannya secara transparan di MYBILL.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#eef8f4] border border-[#c8eadc] text-[11px] font-bold text-[#0b6b52]">
          <ShieldCheck className="w-3.5 h-3.5" />
          Data kas utama tetap aman & aktif
        </div>
      </div>

      {/* Pratinjau Modul Mendatang */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-3">
        <p className="text-xs font-extrabold text-slate-900">Rencana Fitur</p>

        <div className="space-y-2.5">
          {upcomingItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center gap-3 p-3 rounded-2xl bg-[#f7faf9] border border-slate-100"
              >
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {onGoHome && (
          <button
            type="button"
            onClick={onGoHome}
            className="w-full mt-1 py-2.5 rounded-full bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali ke Beranda
          </button>
        )}
      </div>
    </div>
  );
}