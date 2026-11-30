import { useState } from 'react'
import { formatRp, formatPeriodLabel } from '../lib/helpers'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Image as ImageIcon,
  X,
  Droplets,
  HeartHandshake,
  Coffee,
  Tag,
  Wallet,
  Receipt,
} from 'lucide-react'

const getCategoryIcon = (category) => {
  switch (category) {
    case 'Galon':
      return Droplets
    case 'Jenguk':
      return HeartHandshake
    case 'Konsumsi':
      return Coffee
    default:
      return Tag
  }
}

export default function HistoryTab({ members, payments, expenses }) {
  const [filter, setFilter] = useState('all') // all | in | out
  const [previewImg, setPreviewImg] = useState(null)

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]))

  const approvedPayments = payments.filter((p) => p.status === 'approved')
  const totalIn = approvedPayments.reduce((s, p) => s + Number(p.amount || 0), 0)
  const totalOut = expenses.reduce((s, e) => s + Number(e.amount || 0), 0)

  const incomeItems = approvedPayments.map((p) => ({
    id: `in-${p.id}`,
    type: 'in',
    category: 'Iuran',
    title: memberMap[p.user_id]?.full_name || 'Anggota',
    subtitle: `Iuran ${formatPeriodLabel(p.period)}${p.note ? ` • ${p.note}` : ''}`,
    amount: Number(p.amount),
    date: p.updated_at || p.created_at,
    imageUrl: p.proof_url,
  }))

  const expenseItems = expenses.map((e) => ({
    id: `out-${e.id}`,
    type: 'out',
    category: e.category,
    title: e.title,
    subtitle: e.category,
    amount: Number(e.amount),
    date: e.expense_date || e.created_at,
    imageUrl: e.receipt_url,
  }))

  const allItems = [...incomeItems, ...expenseItems]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .filter((item) => (filter === 'all' ? true : item.type === filter))

  return (
    <div className="space-y-4">
      {/* Ringkasan Cepat */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2 text-emerald-600 mb-1">
            <ArrowDownLeft className="w-4 h-4" />
            <span className="text-xs font-bold">Total Masuk</span>
          </div>
          <p className="text-base font-extrabold text-slate-900">{formatRp(totalIn)}</p>
        </div>

        <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2 text-rose-600 mb-1">
            <ArrowUpRight className="w-4 h-4" />
            <span className="text-xs font-bold">Total Keluar</span>
          </div>
          <p className="text-base font-extrabold text-slate-900">{formatRp(totalOut)}</p>
        </div>
      </div>

      {/* Filter Mutasi */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-200/80 p-1 rounded-2xl">
        {[
          { id: 'all', label: 'Semua' },
          { id: 'in', label: 'Masuk' },
          { id: 'out', label: 'Keluar' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              filter === tab.id
                ? 'bg-slate-950 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Riwayat */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
        {allItems.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-400">Belum ada transaksi</p>
          </div>
        ) : (
          allItems.map((item) => {
            const Icon = item.type === 'in' ? Wallet : getCategoryIcon(item.category)
            return (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      item.type === 'in'
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        : 'bg-rose-50 text-rose-600 border border-rose-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                    <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                      {new Date(item.date).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p
                    className={`text-sm font-extrabold ${
                      item.type === 'in' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {item.type === 'in' ? '+' : '-'}
                    {formatRp(item.amount)}
                  </p>
                  {item.imageUrl && (
                    <button
                      onClick={() => setPreviewImg(item.imageUrl)}
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 active:scale-95 px-2.5 py-1 rounded-xl transition"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {item.type === 'in' ? 'Bukti' : 'Nota'}
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Modal Preview Gambar */}
      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-3.5 max-w-sm w-full space-y-2.5 shadow-2xl animate-scale-in"
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-bold text-slate-800">Lampiran Bukti</span>
              <button
                onClick={() => setPreviewImg(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewImg}
              alt="Bukti Transaksi"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  )
}