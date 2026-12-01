import { useState } from 'react'
import { createPortal } from 'react-dom'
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
  Coins,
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

export default function HistoryTab({ members, payments, expenses, otherIncomes = [] }) {
  const [filter, setFilter] = useState('all') // all | in | out
  const [previewImg, setPreviewImg] = useState(null)

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]))

  const approvedPayments = payments.filter((p) => p.status === 'approved')

  let kasIn = 0
  let happyIn = 0
  for (const p of approvedPayments) {
    const k = Number(p.kas_amount || 0)
    const h = Number(p.happy_amount || 0)
    if (k === 0 && h === 0) kasIn += Number(p.amount || 0)
    else {
      kasIn += k
      happyIn += h
    }
  }

  for (const inc of otherIncomes) {
    const amt = Number(inc.amount || 0)
    if (inc.fund_type === 'happy') happyIn += amt
    else kasIn += amt
  }
  const totalIn = kasIn + happyIn

  let kasOut = 0
  let happyOut = 0
  for (const e of expenses) {
    const amt = Number(e.amount || 0)
    if (e.fund_type === 'happy') happyOut += amt
    else kasOut += amt
  }
  const totalOut = kasOut + happyOut

  const incomeItems = approvedPayments.map((p) => {
    const k = Number(p.kas_amount || 0)
    const h = Number(p.happy_amount || 0)
    let fundLabel = 'Kas'
    if (k > 0 && h > 0) fundLabel = `Kas ${formatRp(k)} • Happy ${formatRp(h)}`
    else if (h > 0 && k === 0) fundLabel = 'Dana Happy'

    return {
      id: `in-${p.id}`,
      type: 'in',
      kind: 'payment',
      category: 'Iuran',
      fundBadge: k > 0 && h > 0 ? 'Kas + Happy' : h > 0 ? 'Happy' : 'Kas',
      fundTone: h > 0 && k === 0 ? 'happy' : 'kas',
      title: memberMap[p.user_id]?.full_name || 'Anggota',
      subtitle: `${formatPeriodLabel(p.period)} • ${fundLabel}${p.note ? ` • ${p.note}` : ''}`,
      amount: Number(p.amount),
      date: p.updated_at || p.created_at,
      imageUrl: p.proof_url,
    }
  })

  const otherIncomeItems = otherIncomes.map((inc) => ({
    id: `other-${inc.id}`,
    type: 'in',
    kind: 'other',
    category: 'Tambahan',
    fundBadge: inc.fund_type === 'happy' ? 'Happy' : 'Kas',
    fundTone: inc.fund_type === 'happy' ? 'happy' : 'kas',
    title: inc.title,
    subtitle: `Pemasukan Lain • ${inc.fund_type === 'happy' ? 'Dana Happy' : 'Kas'}${
      inc.note ? ` • ${inc.note}` : ''
    }`,
    amount: Number(inc.amount),
    date: inc.income_date || inc.created_at,
    imageUrl: inc.receipt_url,
  }))

  const expenseItems = expenses.map((e) => ({
    id: `out-${e.id}`,
    type: 'out',
    kind: 'expense',
    category: e.category,
    fundBadge: e.fund_type === 'happy' ? 'Happy' : 'Kas',
    fundTone: e.fund_type === 'happy' ? 'happy' : 'kas',
    title: e.title,
    subtitle: `${e.category} • ${e.fund_type === 'happy' ? 'Dana Happy' : 'Kas'}`,
    amount: Number(e.amount),
    date: e.expense_date || e.created_at,
    imageUrl: e.receipt_url,
  }))

  const allItems = [...incomeItems, ...otherIncomeItems, ...expenseItems]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .filter((item) => (filter === 'all' ? true : item.type === filter))

  return (
    <div className="space-y-4">
      {/* Ringkasan Cepat + Rincian Pos Dana */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-3xl p-4 border border-slate-200/70 shadow-2xs">
          <div className="flex items-center gap-2 text-[#0b6b52] mb-1.5">
            <div className="w-7 h-7 rounded-xl bg-[#e8f5f1] flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Total Masuk</span>
          </div>
          <p className="text-base font-extrabold text-slate-900">{formatRp(totalIn)}</p>
          <p className="text-[10px] text-slate-400 mt-1 truncate">
            Kas {formatRp(kasIn)} • Happy {formatRp(happyIn)}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-4 border border-slate-200/70 shadow-2xs">
          <div className="flex items-center gap-2 text-rose-600 mb-1.5">
            <div className="w-7 h-7 rounded-xl bg-rose-50 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold">Total Keluar</span>
          </div>
          <p className="text-base font-extrabold text-slate-900">{formatRp(totalOut)}</p>
          <p className="text-[10px] text-slate-400 mt-1 truncate">
            Kas {formatRp(kasOut)} • Happy {formatRp(happyOut)}
          </p>
        </div>
      </div>

      {/* Filter Mutasi */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-100/90 p-1 rounded-full">
        {[
          { id: 'all', label: 'Semua' },
          { id: 'in', label: 'Masuk' },
          { id: 'out', label: 'Keluar' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`py-2 rounded-full text-xs font-bold transition-all ${
              filter === tab.id
                ? 'bg-[#0b6b52] text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Riwayat */}
      <div className="bg-white rounded-3xl border border-slate-200/70 shadow-2xs divide-y divide-slate-100 overflow-hidden">
        {allItems.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-400">Belum ada transaksi</p>
          </div>
        ) : (
          allItems.map((item) => {
            const Icon =
              item.kind === 'other'
                ? Coins
                : item.type === 'in'
                ? Wallet
                : getCategoryIcon(item.category)
            return (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-[#f7faf9] transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      item.kind === 'other'
                        ? 'bg-teal-50 text-teal-700'
                        : item.type === 'in'
                        ? 'bg-[#e8f5f1] text-[#0b6b52]'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                          item.fundTone === 'happy'
                            ? 'bg-amber-100/80 text-amber-700'
                            : 'bg-[#e8f5f1] text-[#0b6b52]'
                        }`}
                      >
                        {item.fundBadge}
                      </span>
                    </div>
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
                      item.type === 'in' ? 'text-[#0b6b52]' : 'text-rose-600'
                    }`}
                  >
                    {item.type === 'in' ? '+' : '-'}
                    {formatRp(item.amount)}
                  </p>
                  {item.imageUrl && (
                    <button
                      onClick={() => setPreviewImg(item.imageUrl)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#0b6b52] bg-[#e8f5f1] hover:bg-[#d7efe8] active:scale-95 px-2.5 py-1 rounded-full transition"
                    >
                      <ImageIcon className="w-3 h-3" />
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
      {previewImg &&
        createPortal(
          <div
            onClick={() => setPreviewImg(null)}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-3.5 max-w-sm w-full space-y-2.5 shadow-2xl animate-scale-in"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-sm font-extrabold text-slate-900">Lampiran Bukti</span>
                <button
                  onClick={() => setPreviewImg(null)}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={previewImg}
                alt="Bukti Transaksi"
                className="w-full max-h-[70dvh] object-contain rounded-2xl bg-slate-50"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}