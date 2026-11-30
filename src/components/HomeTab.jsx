import { useState } from 'react'
import { formatRp, formatPeriodLabel, getCurrentPeriod } from '../lib/helpers'
import { checkIsDue } from '../lib/notifications'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Users,
  TrendingUp,
  ChevronRight,
  BellRing,
} from 'lucide-react'

export default function HomeTab({ profile, settings, members, payments, expenses, onGoPay }) {
  const [period, setPeriod] = useState(getCurrentPeriod())
  const [filter, setFilter] = useState('all') // all | paid | unpaid
  const [search, setSearch] = useState('')

  const totalIn = payments
    .filter((p) => p.status === 'approved')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const totalOut = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)
  const balance = totalIn - totalOut

  const myPayment = payments.find(
    (p) => p.user_id === profile.id && p.period === period && p.status !== 'rejected'
  )
  const dueDay = Number(settings?.due_day || 5)
  const isCurrentPeriod = period === getCurrentPeriod()
  const isOverdue = isCurrentPeriod && checkIsDue(dueDay) && !myPayment

  const activeMembers = members.filter((m) => m.is_active !== false)
  const memberStatusList = activeMembers.map((m) => {
    const pay = payments.find(
      (p) => p.user_id === m.id && p.period === period && p.status !== 'rejected'
    )
    const status = pay ? pay.status : 'unpaid'
    return { ...m, status }
  })

  const paidCount = memberStatusList.filter((m) => m.status === 'approved').length
  const progressPct = activeMembers.length > 0
    ? Math.round((paidCount / activeMembers.length) * 100)
    : 0

  const filteredMembers = memberStatusList.filter((m) => {
    const matchFilter =
      filter === 'paid'
        ? m.status === 'approved'
        : filter === 'unpaid'
        ? m.status !== 'approved'
        : true

    const q = search.trim().toLowerCase()
    const matchSearch =
      !q ||
      m.full_name.toLowerCase().includes(q) ||
      m.nik.toLowerCase().includes(q)

    return matchFilter && matchSearch
  })

  return (
    <div className="space-y-4">
      {/* Kartu Saldo Futuristik */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white p-6 shadow-xl shadow-indigo-950/20 border border-white/10">
        {/* Ambient Glow */}
        <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-cyan-500/20 blur-3xl animate-float-glow pointer-events-none" />
        <div className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 bg-cyan-400/10 border border-cyan-400/20 px-3 py-1 rounded-full">
              <TrendingUp className="w-3.5 h-3.5" />
              {settings?.dept_name || 'Kas Departemen'}
            </span>
            <span className="text-xs font-medium text-slate-400">Saldo Aktif</span>
          </div>

          <h2 className="text-4xl font-extrabold tracking-tight mt-4 bg-gradient-to-r from-white via-white to-cyan-200 bg-clip-text text-transparent">
            {formatRp(balance)}
          </h2>

          <div className="grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-white/10">
            <div className="flex items-center gap-3 bg-white/5 rounded-2xl p-3 border border-white/5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Masuk</p>
                <p className="text-sm font-bold text-white truncate">{formatRp(totalIn)}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-white/5 rounded-2xl p-3 border border-white/5">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Keluar</p>
                <p className="text-sm font-bold text-white truncate">{formatRp(totalOut)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Banner Jatuh Tempo Otomatis */}
      {isOverdue && (
        <div className="rounded-3xl p-4 bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-lg shadow-rose-500/20 flex items-center justify-between gap-3 animate-fade-up">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">Waktunya Bayar Kas</p>
              <p className="text-xs text-rose-100 mt-0.5">
                Jatuh tempo setiap tanggal {dueDay}
              </p>
            </div>
          </div>
          <button
            onClick={onGoPay}
            className="px-3.5 py-2 rounded-xl bg-white text-rose-700 text-xs font-extrabold shrink-0 active:scale-95 transition"
          >
            Bayar
          </button>
        </div>
      )}

      {/* Kartu Status Tagihan Pribadi */}
      <div
        className={`rounded-3xl p-4 border shadow-xs flex items-center justify-between gap-3 transition-all ${
          myPayment?.status === 'approved'
            ? 'bg-emerald-50/80 border-emerald-200'
            : myPayment?.status === 'pending'
            ? 'bg-amber-50/80 border-amber-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              myPayment?.status === 'approved'
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                : myPayment?.status === 'pending'
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25'
                : 'bg-rose-500 text-white shadow-md shadow-rose-500/25'
            }`}
          >
            {myPayment?.status === 'approved' ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : myPayment?.status === 'pending' ? (
              <Clock className="w-6 h-6" />
            ) : (
              <AlertCircle className="w-6 h-6" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              Iuran {formatPeriodLabel(period)}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {myPayment?.status === 'approved'
                ? 'Pembayaran lunas'
                : myPayment?.status === 'pending'
                ? 'Menunggu verifikasi'
                : `Tagihan ${formatRp(settings?.monthly_fee || 25000)}`}
            </p>
          </div>
        </div>

        {!myPayment && (
          <button
            onClick={onGoPay}
            className="inline-flex items-center gap-1 px-4 py-2.5 rounded-2xl bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 active:scale-95 transition shadow-md shadow-slate-900/15 shrink-0"
          >
            Bayar
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Transparansi Anggota + Progress Bar */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">Status Anggota</h3>
              <p className="text-xs text-slate-500">
                {paidCount} dari {activeMembers.length} lunas ({progressPct}%)
              </p>
            </div>
          </div>

          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="text-xs font-semibold bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-400 rounded-full transition-all duration-700 ease-out"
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
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-slate-900 transition"
          />
        </div>

        {/* Filter */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'paid', label: 'Lunas' },
            { id: 'unpaid', label: 'Belum' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Daftar Anggota */}
        <div className="divide-y divide-slate-100">
          {filteredMembers.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">Tidak ada data</p>
          ) : (
            filteredMembers.map((m) => (
              <div
                key={m.id}
                className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 -mx-2 px-2 rounded-2xl transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white text-sm font-bold flex items-center justify-center shrink-0">
                    {m.full_name?.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{m.full_name}</p>
                    <p className="text-xs text-slate-400">{m.nik}</p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                    m.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-700'
                      : m.status === 'pending'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {m.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {m.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                  {m.status === 'unpaid' && <AlertCircle className="w-3.5 h-3.5" />}
                  {m.status === 'approved'
                    ? 'Lunas'
                    : m.status === 'pending'
                    ? 'Pending'
                    : 'Belum'}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}