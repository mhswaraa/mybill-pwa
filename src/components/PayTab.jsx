import { useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  formatRp,
  formatPeriodLabel,
  getCurrentPeriod,
  getMemberFeeConfig,
  getMemberArrears,
  uploadBukti,
} from '../lib/helpers'
import {
  QrCode,
  Landmark,
  Copy,
  Check,
  Upload,
  Download,
  Loader2,
  Calendar,
  Tag,
  FileText,
  X,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Lock,
} from 'lucide-react'

export default function PayTab({
  profile,
  settings,
  payments = [],
  manualArrears = [],
  onSuccess,
}) {
  const defaultMemberFee = getMemberFeeConfig(profile, settings)
  const myArrears = getMemberArrears(
    profile,
    payments,
    settings,
    getCurrentPeriod(),
    manualArrears
  )

  const [method, setMethod] = useState(settings?.qris_url ? 'qris' : 'bank') // qris | bank
  const [payType, setPayType] = useState('monthly') // monthly | incidental
  const [period, setPeriod] = useState(
    myArrears.unpaidPeriods[0] || getCurrentPeriod()
  )
  const [incidentalTitle, setIncidentalTitle] = useState('')
  const [incidentalAmount, setIncidentalAmount] = useState(defaultMemberFee.totalFee)
  const [incidentalFund, setIncidentalFund] = useState('kas') // kas | happy
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

  // Jika periode terpilih adalah tunggakan manual dengan nominal khusus, gunakan nominal tersebut
  const matchedManual = myArrears.unpaidDetails.find(
    (d) => d.period === period && d.isManual
  )
  const kasFee = matchedManual ? matchedManual.kasFee : defaultMemberFee.kasFee
  const happyFee = matchedManual ? matchedManual.happyFee : defaultMemberFee.happyFee
  const totalFee = matchedManual ? matchedManual.amount : defaultMemberFee.totalFee

  const activeAmount = payType === 'monthly' ? totalFee : Number(incidentalAmount || 0)

  // Cek apakah periode bulanan ini sudah lunas atau sedang menunggu verifikasi
  const existingMonthlyPayment =
    payType === 'monthly'
      ? payments.find(
          (p) =>
            p.user_id === profile.id &&
            p.period === period &&
            p.status !== 'rejected'
        )
      : null

  const handleCopy = (text, key) => {
    if (!text) return
    navigator.clipboard.writeText(String(text))
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(''), 1800)
  }

  const handleDownloadQris = async () => {
    if (!settings?.qris_url) return
    try {
      const res = await fetch(settings.qris_url)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'QRIS-MYBILL.png'
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      window.open(settings.qris_url, '_blank')
    }
  }

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0]
    if (!selected) return
    setFile(selected)
    setPreview(URL.createObjectURL(selected))
  }

  const clearFile = () => {
    setFile(null)
    setPreview('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage({ type: '', text: '' })

    if (existingMonthlyPayment) {
      setMessage({
        type: 'error',
        text:
          existingMonthlyPayment.status === 'approved'
            ? `Iuran ${formatPeriodLabel(period)} sudah lunas.`
            : `Bukti ${formatPeriodLabel(period)} sudah dikirim dan sedang menunggu verifikasi.`,
      })
      return
    }

    if (!file) {
      setMessage({ type: 'error', text: 'Lampirkan bukti transfer terlebih dahulu.' })
      return
    }

    if (activeAmount < 1000) {
      setMessage({ type: 'error', text: 'Nominal minimal Rp 1.000.' })
      return
    }

    const finalPeriod =
      payType === 'monthly' ? period : `Insidental - ${incidentalTitle.trim() || 'Kas'}`
    const methodLabel = method === 'qris' ? 'QRIS' : `Transfer ${settings?.bank_name || 'Bank'}`
    const finalNote = note.trim() ? `${methodLabel} • ${note.trim()}` : methodLabel

    const finalKas =
      payType === 'monthly' ? kasFee : incidentalFund === 'kas' ? activeAmount : 0
    const finalHappy =
      payType === 'monthly' ? happyFee : incidentalFund === 'happy' ? activeAmount : 0

    setSubmitting(true)
    try {
      const proofUrl = await uploadBukti(file, 'payments')

      const { error } = await supabase.from('payments').insert({
        user_id: profile.id,
        period: finalPeriod,
        amount: finalKas + finalHappy,
        kas_amount: finalKas,
        happy_amount: finalHappy,
        status: 'pending',
        proof_url: proofUrl,
        note: finalNote,
      })

      if (error) throw error

      clearFile()
      setNote('')
      setIncidentalTitle('')
      setMessage({
        type: 'success',
        text: 'Bukti terkirim. Menunggu verifikasi bendahara.',
      })
      onSuccess?.()
    } catch (err) {
      const isDuplicate =
        err?.code === '23505' ||
        String(err?.message || '').includes('payments_unique_monthly_active')
      setMessage({
        type: 'error',
        text: isDuplicate
          ? `Iuran ${formatPeriodLabel(period)} sudah tercatat sebelumnya.`
          : err.message || 'Gagal mengirim bukti.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const bankName = settings?.bank_name || 'Bank Mandiri'
  const bankAccount = settings?.bank_account || ''
  const bankHolder = settings?.bank_holder || settings?.bank_info || 'Bendahara'

  return (
    <div className="space-y-4">
      {/* Pemilih Metode Pembayaran */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200/70 shadow-2xs space-y-4">
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-full">
          <button
            type="button"
            onClick={() => setMethod('qris')}
            className={`py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              method === 'qris'
                ? 'bg-[#0b6b52] text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <QrCode className="w-4 h-4" />
            Scan QRIS
          </button>
          <button
            type="button"
            onClick={() => setMethod('bank')}
            className={`py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              method === 'bank'
                ? 'bg-[#0b6b52] text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Landmark className="w-4 h-4" />
            Transfer Bank
          </button>
        </div>

        {/* Konten Opsi 1: QRIS */}
        {method === 'qris' && (
          <div className="text-center space-y-3.5 pt-1 animate-fade-up">
            {settings?.qris_url ? (
              <div className="space-y-3.5">
                <div className="inline-block p-3.5 rounded-3xl bg-[#f7faf9] border border-[#c8eadc] shadow-2xs">
                  <img
                    src={settings.qris_url}
                    alt="QRIS Kas"
                    className="w-52 h-52 object-contain mx-auto rounded-2xl bg-white p-1"
                  />
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadQris}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#e8f5f1] hover:bg-[#d7efe8] text-[#0b6b52] text-xs font-bold transition active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh QRIS
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(activeAmount, 'amount')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0b6b52] hover:bg-[#085641] text-white text-xs font-bold transition active:scale-95 shadow-xs"
                  >
                    {copiedKey === 'amount' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-200" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        {formatRp(activeAmount)}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-7 px-4 rounded-2xl border-2 border-dashed border-slate-200 bg-[#f7faf9] space-y-2.5">
                <QrCode className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-500">QRIS belum tersedia</p>
                <button
                  type="button"
                  onClick={() => setMethod('bank')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0b6b52] text-white text-xs font-bold"
                >
                  <Landmark className="w-3.5 h-3.5" />
                  Lihat Rekening
                </button>
              </div>
            )}
          </div>
        )}

        {/* Konten Opsi 2: Transfer Bank */}
        {method === 'bank' && (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#032d23] via-[#06523e] to-[#0e7c61] text-white p-5 space-y-4 shadow-lg shadow-[#04392c]/20 animate-fade-up">
            <div className="absolute -top-10 -right-10 w-36 h-36 rounded-3xl bg-white/10 rotate-12 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold tracking-wide text-emerald-100">
                <Landmark className="w-3.5 h-3.5 text-emerald-300" />
                {bankName}
              </span>
              <Wallet className="w-4 h-4 text-emerald-200/70" />
            </div>

            <div className="relative z-10">
              <p className="text-[11px] text-emerald-100/75">Nomor Rekening</p>
              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-lg font-extrabold tracking-wider font-mono text-white">
                  {bankAccount || 'Belum diatur Admin'}
                </p>
                {bankAccount && (
                  <button
                    type="button"
                    onClick={() => handleCopy(bankAccount, 'rek')}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold transition active:scale-95 shrink-0"
                  >
                    {copiedKey === 'rek' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] text-emerald-100/75">Atas Nama</p>
                <p className="text-xs font-bold text-white truncate">{bankHolder}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(activeAmount, 'amount')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#04392c] text-xs font-extrabold hover:bg-emerald-50 transition active:scale-95 shrink-0"
              >
                {copiedKey === 'amount' ? (
                  <Check className="w-3.5 h-3.5 text-[#0b6b52]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#0b6b52]" />
                )}
                {formatRp(activeAmount)}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Form Konfirmasi Pembayaran */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-2xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Konfirmasi Bayar</h3>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#e8f5f1] text-[#0b6b52]">
            {method === 'qris' ? 'Via QRIS' : `Via ${bankName}`}
          </span>
        </div>

        {/* Jenis Iuran */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-full">
          <button
            type="button"
            onClick={() => setPayType('monthly')}
            className={`py-2 rounded-full text-xs font-bold transition ${
              payType === 'monthly'
                ? 'bg-[#0b6b52] text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => setPayType('incidental')}
            className={`py-2 rounded-full text-xs font-bold transition ${
              payType === 'incidental'
                ? 'bg-[#0b6b52] text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Insidental
          </button>
        </div>

        {payType === 'monthly' ? (
          <>
            {/* Chip Pilih Cepat Bulan Tunggakan */}
            {myArrears.unpaidDetails.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500">
                  Pilih Bulan Tunggakan Anda ({myArrears.unpaidDetails.length} bln)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {myArrears.unpaidDetails.map((d) => {
                    const active = period === d.period
                    return (
                      <button
                        key={d.period}
                        type="button"
                        onClick={() => setPeriod(d.period)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition active:scale-95 ${
                          active
                            ? 'bg-[#0b6b52] text-white shadow-xs'
                            : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                        }`}
                      >
                        {formatPeriodLabel(d.period)}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#0b6b52]" />
                Periode
              </label>
              <input
                type="month"
                required
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full px-4 py-3 text-sm font-medium bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
              />
            </div>

            {existingMonthlyPayment && (
              <div
                className={`p-3 rounded-2xl text-xs font-medium flex items-center gap-2 ${
                  existingMonthlyPayment.status === 'approved'
                    ? 'bg-[#eef8f4] text-[#04392c] border border-[#c8eadc]'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {existingMonthlyPayment.status === 'approved' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0b6b52]" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {existingMonthlyPayment.status === 'approved'
                    ? `Iuran ${formatPeriodLabel(period)} sudah lunas.`
                    : `Bukti ${formatPeriodLabel(period)} sudah terkirim (menunggu verifikasi).`}
                </span>
              </div>
            )}

            {/* Rincian Nominal Terkunci Sesuai Tarif Karyawan / Tunggakan Manual */}
            <div className="rounded-2xl bg-[#f7faf9] border border-[#c8eadc] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#04392c]">
                  <Lock className="w-3.5 h-3.5 text-[#0b6b52]" />
                  {matchedManual
                    ? `Tunggakan ${formatPeriodLabel(matchedManual.period)}`
                    : `Iuran Wajib${profile?.section ? ` (${profile.section})` : ''}`}
                </span>
                <span className="text-base font-extrabold text-[#0b6b52]">
                  {formatRp(totalFee)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#d7efe8] grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-slate-100">
                  <span className="text-slate-500">Kas</span>
                  <span className="font-bold text-slate-800">{formatRp(kasFee)}</span>
                </div>
                <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-slate-100">
                  <span className="text-slate-500">Dana Happy</span>
                  <span className="font-bold text-slate-800">{formatRp(happyFee)}</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                <Tag className="w-3.5 h-3.5 text-[#0b6b52]" />
                Keperluan
              </label>
              <input
                type="text"
                required
                value={incidentalTitle}
                onChange={(e) => setIncidentalTitle(e.target.value)}
                placeholder="Contoh: Jenguk Teman Sakit"
                className="w-full px-4 py-3 text-sm font-medium bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                  <Wallet className="w-3.5 h-3.5 text-[#0b6b52]" />
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min="1000"
                  value={incidentalAmount}
                  onChange={(e) => setIncidentalAmount(e.target.value)}
                  className="w-full px-4 py-3 text-sm font-bold bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Alokasi Dana
                </label>
                <select
                  value={incidentalFund}
                  onChange={(e) => setIncidentalFund(e.target.value)}
                  className="w-full px-4 py-3 text-sm font-medium bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
                >
                  <option value="kas">Kas</option>
                  <option value="happy">Dana Happy</option>
                </select>
              </div>
            </div>
          </>
        )}

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
            <Upload className="w-3.5 h-3.5 text-[#0b6b52]" />
            Bukti Transfer
          </label>
          {preview ? (
            <div className="relative rounded-2xl border border-[#c8eadc] bg-[#f7faf9] p-2.5">
              <img
                src={preview}
                alt="Preview"
                className="max-h-44 mx-auto rounded-xl object-contain"
              />
              <button
                type="button"
                onClick={clearFile}
                className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-[#04392c]/85 text-white hover:bg-[#04392c] transition"
                title="Hapus gambar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl p-5 cursor-pointer hover:bg-[#f7faf9] hover:border-[#0b6b52]/50 transition">
              <div className="w-10 h-10 rounded-2xl bg-[#e8f5f1] text-[#0b6b52] flex items-center justify-center mb-2">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-700">Pilih Bukti Bayar</span>
              <span className="text-[11px] text-slate-400 mt-0.5">JPG atau PNG</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          )}
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
            <FileText className="w-3.5 h-3.5 text-[#0b6b52]" />
            Catatan (Opsional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Via Livin Mandiri"
            className="w-full px-4 py-3 text-sm font-medium bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
          />
        </div>

        {message.text && (
          <div
            className={`p-3 rounded-2xl text-xs font-medium flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-[#e8f5f1] text-[#04392c] border border-[#c8eadc]'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0b6b52]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || Boolean(existingMonthlyPayment)}
          className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-sm font-bold tracking-wide shadow-lg shadow-[#0b6b52]/25 hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : existingMonthlyPayment?.status === 'approved' ? (
            'Bulan Ini Sudah Lunas'
          ) : existingMonthlyPayment?.status === 'pending' ? (
            'Menunggu Verifikasi'
          ) : (
            'Kirim Bukti'
          )}
        </button>
      </form>
    </div>
  )
}