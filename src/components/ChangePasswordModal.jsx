import { useState } from 'react'
import { supabase, nikToEmail } from '../lib/supabase'
import {
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

export default function ChangePasswordModal({ profile, onClose }) {
  const [oldPass, setOldPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMsg({ type: '', text: '' })

    if (newPass.length < 6) {
      setMsg({ type: 'error', text: 'Password baru minimal 6 karakter.' })
      return
    }

    if (newPass !== confirmPass) {
      setMsg({ type: 'error', text: 'Konfirmasi password tidak cocok.' })
      return
    }

    if (oldPass === newPass) {
      setMsg({ type: 'error', text: 'Password baru harus berbeda dari password lama.' })
      return
    }

    setLoading(true)
    try {
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: nikToEmail(profile.nik),
        password: oldPass,
      })

      if (verifyErr) {
        throw new Error('Password lama salah.')
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPass,
      })

      if (updateErr) throw updateErr

      setOldPass('')
      setNewPass('')
      setConfirmPass('')
      setMsg({ type: 'success', text: 'Password berhasil diperbarui.' })
      setTimeout(() => onClose?.(), 1500)
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Gagal mengganti password.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200/70 space-y-4 animate-scale-in"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0b6b52] text-white flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Ganti Password</h3>
              <p className="text-[11px] text-slate-400">{profile.nik}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Password Lama
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                placeholder="Password saat ini"
                className="w-full pl-10 pr-10 py-3 text-sm bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0b6b52]"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Password Baru
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full pl-10 pr-4 py-3 text-sm bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Ulangi Password Baru
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Ketik ulang password baru"
                className="w-full pl-10 pr-4 py-3 text-sm bg-slate-100/80 border border-transparent rounded-2xl focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
              />
            </div>
          </div>

          {msg.text && (
            <div
              className={`p-3 rounded-2xl text-xs font-medium flex items-center gap-2 ${
                msg.type === 'success'
                  ? 'bg-[#e8f5f1] text-[#04392c] border border-[#c8eadc]'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {msg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0b6b52]" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{msg.text}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="py-2.5 rounded-full bg-[#0b6b52] hover:bg-[#085641] text-white text-xs font-bold transition disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}