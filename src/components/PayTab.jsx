import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatRp, getCurrentPeriod, uploadBukti } from '../lib/helpers'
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
} from 'lucide-react'

export default function PayTab({ profile, settings, onSuccess }) {
  const defaultFee = Number(settings?.monthly_fee || 25000)

  const [method, setMethod] = useState(settings?.qris_url ? 'qris' : 'bank') // qris | bank
  const [payType, setPayType] = useState('monthly') // monthly | incidental
  const [period, setPeriod] = useState(getCurrentPeriod())
  const [incidentalTitle, setIncidentalTitle] = useState('')
  const [amount, setAmount] = useState(defaultFee)
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })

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

    if (!file) {
      setMessage({ type: 'error', text: 'Lampirkan bukti transfer terlebih dahulu.' })
      return
    }

    const finalPeriod =
      payType === 'monthly' ? period : `Insidental - ${incidentalTitle.trim() || 'Kas'}`
    const methodLabel = method === 'qris' ? 'QRIS' : `Transfer ${settings?.bank_name || 'Bank'}`
    const finalNote = note.trim() ? `${methodLabel} • ${note.trim()}` : methodLabel

    setSubmitting(true)
    try {
      const proofUrl = await uploadBukti(file, 'payments')

      const { error } = await supabase.from('payments').insert({
        user_id: profile.id,
        period: finalPeriod,
        amount: Number(amount),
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
      setMessage({ type: 'error', text: err.message || 'Gagal mengirim bukti.' })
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
      <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-4">
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setMethod('qris')}
            className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              method === 'qris'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <QrCode className="w-4 h-4" />
            Scan QRIS
          </button>
          <button
            type="button"
            onClick={() => setMethod('bank')}
            className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              method === 'bank'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Landmark className="w-4 h-4" />
            Transfer Bank
          </button>
        </div>

        {/* Konten Opsi 1: QRIS */}
        {method === 'qris' && (
          <div className="text-center space-y-3 pt-1">
            {settings?.qris_url ? (
              <div className="space-y-3">
                <div className="inline-block p-3 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <img
                    src={settings.qris_url}
                    alt="QRIS Kas"
                    className="w-52 h-52 object-contain mx-auto rounded-xl"
                  />
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadQris}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh QRIS
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(amount, 'amount')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold transition active:scale-95"
                  >
                    {copiedKey === 'amount' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        {formatRp(amount)}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-7 px-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 space-y-2.5">
                <QrCode className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-xs font-medium text-slate-500">QRIS belum tersedia</p>
                <button
                  type="button"
                  onClick={() => setMethod('bank')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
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
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-4 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-semibold tracking-wide">
                <Landmark className="w-3.5 h-3.5 text-amber-400" />
                {bankName}
              </span>
              <Wallet className="w-4 h-4 text-slate-400" />
            </div>

            <div>
              <p className="text-[11px] text-slate-400">Nomor Rekening</p>
              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-lg font-bold tracking-wider font-mono">
                  {bankAccount || 'Belum diatur Admin'}
                </p>
                {bankAccount && (
                  <button
                    type="button"
                    onClick={() => handleCopy(bankAccount, 'rek')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition active:scale-95 shrink-0"
                  >
                    {copiedKey === 'rek' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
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

            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-400">Atas Nama</p>
                <p className="text-xs font-semibold text-slate-100">{bankHolder}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(amount, 'amount')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/30 transition"
              >
                {copiedKey === 'amount' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {formatRp(amount)}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Form Konfirmasi Pembayaran */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">Konfirmasi Bayar</h3>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {method === 'qris' ? 'Via QRIS' : `Via ${bankName}`}
          </span>
        </div>

        {/* Jenis Iuran */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setPayType('monthly')
              setAmount(defaultFee)
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition ${
              payType === 'monthly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => setPayType('incidental')}
            className={`py-1.5 rounded-lg text-xs font-semibold transition ${
              payType === 'incidental' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            Insidental
          </button>
        </div>

        {payType === 'monthly' ? (
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Periode
            </label>
            <input
              type="month"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        ) : (
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              Keperluan
            </label>
            <input
              type="text"
              required
              value={incidentalTitle}
              onChange={(e) => setIncidentalTitle(e.target.value)}
              placeholder="Contoh: Jenguk Teman Sakit"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        )}

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
            <Wallet className="w-3.5 h-3.5 text-slate-400" />
            Nominal (Rp)
          </label>
          <input
            type="number"
            required
            min="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
            <Upload className="w-3.5 h-3.5 text-slate-400" />
            Bukti Transfer
          </label>
          {preview ? (
            <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-2">
              <img src={preview} alt="Preview" className="max-h-44 mx-auto rounded-xl object-contain" />
              <button
                type="button"
                onClick={clearFile}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-slate-900"
                title="Hapus gambar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl p-5 cursor-pointer hover:bg-slate-50 hover:border-slate-300 transition">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mb-2">
                <Upload className="w-5 h-5 text-slate-500" />
              </div>
              <span className="text-xs font-semibold text-slate-700">Pilih Bukti Bayar</span>
              <span className="text-[11px] text-slate-400 mt-0.5">JPG atau PNG</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          )}
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Catatan (Opsional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Via Livin Mandiri"
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        {message.text && (
          <div
            className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-2xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:scale-[0.99] transition disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Kirim Bukti'}
        </button>
      </form>
    </div>
  )
}