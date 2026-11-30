import { useState } from 'react'
import { supabase, nikToEmail } from '../lib/supabase'
import { Wallet, Lock, User, Loader2, Eye, EyeOff, AlertCircle } from 'lucide-react'

export default function Login() {
  const [nik, setNik] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: nikToEmail(nik),
      password,
    })

    if (authError) {
      setError('NIK atau password salah. Silakan cek kembali.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#e6f0ed] flex items-center justify-center sm:p-4">
      <div className="w-full max-w-md min-h-screen sm:min-h-[700px] bg-white sm:rounded-[36px] shadow-2xl shadow-[#04392c]/15 overflow-hidden flex flex-col">
        {/* Header Lengkung Atas (Curved Emerald-Teal Panel) */}
        <div className="relative bg-gradient-to-br from-[#032b22] via-[#064e3b] to-[#0e7c61] text-white pt-14 pb-12 px-8 rounded-b-[56px] text-center overflow-hidden animate-slide-down">
          {/* Ambient Glow */}
          <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-emerald-400/20 blur-3xl animate-float-glow pointer-events-none" />
          <div className="absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-teal-300/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center mb-4 shadow-lg">
              <Wallet className="w-6 h-6 text-emerald-200" />
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight">
              Hello, Welcome
            </h1>
            <p className="text-xs text-emerald-100/80 mt-1.5">
              Transparansi Kas Departemen
            </p>

            <div className="mt-5 inline-flex items-center px-6 py-2 rounded-full border border-white/40 bg-white/5 text-xs font-bold tracking-widest uppercase text-white">
              MYBILL • CASH IE
            </div>
          </div>
        </div>

        {/* Form Login */}
        <div className="flex-1 flex flex-col justify-center px-8 py-10 animate-fade-up">
          <h2 className="text-2xl font-extrabold text-slate-900 text-center mb-7 tracking-tight">
            Login
          </h2>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Input NIK (Ikon di Kanan sesuai Referensi) */}
            <div className="relative">
              <input
                type="text"
                required
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="NIK Karyawan"
                className="w-full pl-4 pr-11 py-3.5 text-sm font-medium bg-slate-100/90 text-slate-800 placeholder:text-slate-400 rounded-2xl border border-transparent focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 uppercase transition"
              />
              <User className="w-5 h-5 text-slate-500 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Input Password */}
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full pl-4 pr-11 py-3.5 text-sm font-medium bg-slate-100/90 text-slate-800 placeholder:text-slate-400 rounded-2xl border border-transparent focus:border-[#0b6b52] focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0b6b52] transition"
                title={showPass ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </button>
            </div>

            <p className="text-center text-xs text-slate-400 pt-0.5">
              Lupa password? Hubungi Admin Kas
            </p>

            {error && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-600 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 rounded-full bg-gradient-to-r from-[#04392c] via-[#0b6b52] to-[#14b88a] text-white text-sm font-bold tracking-wide shadow-lg shadow-[#0b6b52]/25 hover:opacity-95 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Masuk'}
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-400 mt-10">
            Akses internal khusus anggota departemen
          </p>
        </div>
      </div>
    </div>
  )
}