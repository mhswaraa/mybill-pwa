import { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'
import { supabase, nikToEmail } from '../lib/supabase'
import { formatRp, formatPeriodLabel, getCurrentPeriod, uploadBukti } from '../lib/helpers'
import {
  Check,
  X,
  Upload,
  Trash2,
  UserPlus,
  Image as ImageIcon,
  Loader2,
  ClipboardCheck,
  Receipt,
  Users,
  Settings,
  Landmark,
  QrCode,
  Building2,
  CheckCircle2,
  AlertCircle,
  Pencil,
  KeyRound,
  Eye,
  EyeOff,
  Share2,
  BellRing,
  Send,
} from 'lucide-react'

export default function AdminTab({ profile, settings, members, payments, expenses, onRefresh }) {
  const [subTab, setSubTab] = useState('verify') // verify | expense | members | settings
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [previewImg, setPreviewImg] = useState(null)

  // Form Pengeluaran
  const [expTitle, setExpTitle] = useState('')
  const [expCategory, setExpCategory] = useState('Galon')
  const [expAmount, setExpAmount] = useState('')
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10))
  const [expFile, setExpFile] = useState(null)

  // Form Tambah Anggota
  const [newNik, setNewNik] = useState('')
  const [newName, setNewName] = useState('')
  const [newPass, setNewPass] = useState('123456')
  const [newRole, setNewRole] = useState('member')

  // State Modal Edit Anggota
  const [editMember, setEditMember] = useState(null)
  const [editNik, setEditNik] = useState('')
  const [editName, setEditName] = useState('')
  const [editRole, setEditRole] = useState('member')
  const [editPass, setEditPass] = useState('')
  const [showEditPass, setShowEditPass] = useState(false)

  // Form Pengaturan, Bank & QRIS
  const [deptName, setDeptName] = useState(settings?.dept_name || 'Kas Departemen')
  const [monthlyFee, setMonthlyFee] = useState(settings?.monthly_fee || 25000)
  const [dueDay, setDueDay] = useState(settings?.due_day || 5)
  const [bankName, setBankName] = useState(settings?.bank_name || 'Bank Mandiri')
  const [bankAccount, setBankAccount] = useState(settings?.bank_account || '')
  const [bankHolder, setBankHolder] = useState(settings?.bank_holder || 'Bendahara')
  const [qrisFile, setQrisFile] = useState(null)
  const [qrisPreview, setQrisPreview] = useState('')

  useEffect(() => {
    if (!settings) return
    setDeptName(settings.dept_name || 'Kas Departemen')
    setMonthlyFee(settings.monthly_fee || 25000)
    setBankName(settings.bank_name || 'Bank Mandiri')
    setBankAccount(settings.bank_account || '')
    setBankHolder(settings.bank_holder || settings.bank_info || 'Bendahara')
    setDueDay(settings.due_day || 5)
  }, [settings])

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]))
  const pendingPayments = payments.filter((p) => p.status === 'pending')

  const notify = (type, text) => {
    setMsg({ type, text })
    setTimeout(() => setMsg({ type: '', text: '' }), 3500)
  }

  // 1. Verifikasi Pembayaran
  const handleVerify = async (paymentId, status) => {
    setBusy(true)
    const { error } = await supabase
      .from('payments')
      .update({
        status,
        verified_by: profile.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', paymentId)

    if (error) notify('error', error.message)
    else {
      notify('success', status === 'approved' ? 'Pembayaran disetujui' : 'Pembayaran ditolak')
      await onRefresh()
    }
    setBusy(false)
  }

  // 2. Input Pengeluaran
  const handleAddExpense = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      let receiptUrl = null
      if (expFile) receiptUrl = await uploadBukti(expFile, 'expenses')

      const { error } = await supabase.from('expenses').insert({
        title: expTitle.trim(),
        category: expCategory,
        amount: Number(expAmount),
        expense_date: expDate,
        receipt_url: receiptUrl,
        created_by: profile.id,
      })
      if (error) throw error

      setExpTitle('')
      setExpAmount('')
      setExpFile(null)
      notify('success', 'Pengeluaran dicatat')
      await onRefresh()
    } catch (err) {
      notify('error', err.message || 'Gagal mencatat pengeluaran')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteExpense = async (id) => {
    if (!confirm('Hapus catatan pengeluaran ini?')) return
    setBusy(true)
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (error) notify('error', error.message)
    else {
      notify('success', 'Pengeluaran dihapus')
      await onRefresh()
    }
    setBusy(false)
  }

  // 3. Tambah Anggota Baru
  const handleAddMember = async (e) => {
    e.preventDefault()
    if (newPass.length < 6) {
      notify('error', 'Password minimal 6 karakter')
      return
    }
    setBusy(true)
    try {
      const tempSupabase = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      )

      const cleanNik = newNik.trim().toUpperCase()
      const { data: authData, error: authErr } = await tempSupabase.auth.signUp({
        email: nikToEmail(cleanNik),
        password: newPass,
      })

      if (authErr) throw authErr
      if (!authData.user) throw new Error('Gagal membuat akun user')

      const { error: profErr } = await supabase.from('profiles').insert({
        id: authData.user.id,
        nik: cleanNik,
        full_name: newName.trim(),
        role: newRole,
        is_active: true,
      })

      if (profErr) throw profErr

      setNewNik('')
      setNewName('')
      setNewPass('123456')
      setNewRole('member')
      notify('success', `Anggota ${cleanNik} ditambahkan`)
      await onRefresh()
    } catch (err) {
      notify('error', err.message || 'Gagal menambah anggota')
    } finally {
      setBusy(false)
    }
  }

  const handleToggleActive = async (member) => {
    setBusy(true)
    const { error } = await supabase
      .from('profiles')
      .update({ is_active: !member.is_active })
      .eq('id', member.id)
    if (error) notify('error', error.message)
    else await onRefresh()
    setBusy(false)
  }

  const openEditMember = (member) => {
    setEditMember(member)
    setEditNik(member.nik || '')
    setEditName(member.full_name || '')
    setEditRole(member.role || 'member')
    setEditPass('')
    setShowEditPass(false)
  }

  const handleUpdateMember = async (e) => {
    e.preventDefault()
    if (editPass.trim() && editPass.trim().length < 6) {
      notify('error', 'Password baru minimal 6 karakter')
      return
    }

    setBusy(true)
    try {
      const { error } = await supabase.rpc('admin_update_member', {
        target_user_id: editMember.id,
        new_nik: editNik.trim().toUpperCase(),
        new_name: editName.trim(),
        new_role: editRole,
        new_password: editPass.trim() || null,
      })

      if (error) throw error

      setEditMember(null)
      notify('success', `Data ${editNik.trim().toUpperCase()} diperbarui`)
      await onRefresh()
    } catch (err) {
      notify('error', err.message || 'Gagal memperbarui anggota')
    } finally {
      setBusy(false)
    }
  }

  // 4. Simpan Pengaturan, Rekening & QRIS
  const handleQrisPick = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setQrisFile(f)
    setQrisPreview(URL.createObjectURL(f))
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      let qrisUrl = settings?.qris_url || null
      if (qrisFile) qrisUrl = await uploadBukti(qrisFile, 'qris')

      const { error } = await supabase
        .from('app_settings')
        .update({
          dept_name: deptName.trim(),
          monthly_fee: Number(monthlyFee),
          bank_name: bankName.trim(),
          bank_account: bankAccount.trim(),
          bank_holder: bankHolder.trim(),
          bank_info: `${bankName.trim()} - ${bankHolder.trim()}`,
          qris_url: qrisUrl,
          due_day: Number(dueDay),
        })
        .eq('id', 1)

      if (error) throw error

      setQrisFile(null)
      setQrisPreview('')
      notify('success', 'Pengaturan tersimpan')
      await onRefresh()
    } catch (err) {
      notify('error', err.message || 'Gagal menyimpan pengaturan')
    } finally {
      setBusy(false)
    }
  }

  const handleShareWaReminder = () => {
    const currentPeriod = getCurrentPeriod()
    const unpaid = members.filter((m) => {
      if (m.is_active === false) return false
      const paid = payments.some(
        (p) => p.user_id === m.id && p.period === currentPeriod && p.status !== 'rejected'
      )
      return !paid
    })

    const listText =
      unpaid.length > 0
        ? unpaid.map((m, i) => `${i + 1}. ${m.full_name}`).join('\n')
        : 'Semua anggota sudah lunas.'

    const text =
      `*Pengingat Kas ${settings?.dept_name || 'Departemen'}*\n` +
      `Periode: ${formatPeriodLabel(currentPeriod)}\n` +
      `Iuran: ${formatRp(settings?.monthly_fee || 25000)} (Jatuh tempo tgl ${dueDay})\n\n` +
      `Belum bayar (${unpaid.length} orang):\n${listText}\n\n` +
      `Silakan bayar dan upload bukti di aplikasi MYBILL.`

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }
  const handleSendPush = async (target = 'unpaid') => {
    setBusy(true)
    try {
      const { data, error } = await supabase.functions.invoke('send-push', {
        body: { target },
      })
      if (error) {
        let detail = error.message
        if (error.context) {
          const errBody = await error.context.json().catch(() => null)
          if (errBody?.error || errBody?.message) {
            detail = errBody.error || errBody.message
          }
        }
        throw new Error(detail)
      }
      if (data?.error) throw new Error(data.error)
      notify('success', data?.message || 'Push notifikasi terkirim')
    } catch (err) {
      notify('error', err.message || 'Gagal mengirim push notifikasi')
    } finally {
      setBusy(false)
    }
  }

  const subTabs = [
    { id: 'verify', label: 'Cek', icon: ClipboardCheck, count: pendingPayments.length },
    { id: 'expense', label: 'Keluar', icon: Receipt },
    { id: 'members', label: 'Anggota', icon: Users },
    { id: 'settings', label: 'Atur', icon: Settings },
  ]

  return (
    <div className="space-y-4">
      {/* Sub-Navigasi Admin dengan Ikon */}
      <div className="grid grid-cols-4 gap-1 bg-slate-200/70 p-1 rounded-2xl">
        {subTabs.map((t) => {
          const Icon = t.icon
          const active = subTab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`relative py-2 rounded-xl flex flex-col items-center gap-0.5 text-[11px] font-semibold transition-all ${
                active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {t.count > 0 && (
                <span className="absolute top-1 right-2 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {msg.text && (
        <div
          className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
            msg.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {msg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* SUB-TAB 1: VERIFIKASI */}
      {subTab === 'verify' && (
        <div className="space-y-3">
          {pendingPayments.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200/80 text-center space-y-2">
              <ClipboardCheck className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-xs font-medium text-slate-400">
                Semua pembayaran sudah diverifikasi
              </p>
            </div>
          ) : (
            pendingPayments.map((p) => {
              const user = memberMap[p.user_id]
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{user?.full_name || 'Anggota'}</p>
                      <p className="text-[11px] text-slate-500">
                        {user?.nik} • {formatPeriodLabel(p.period)}
                      </p>
                      {p.note && <p className="text-[11px] text-slate-400 mt-0.5">{p.note}</p>}
                    </div>
                    <p className="text-sm font-bold text-slate-900">{formatRp(p.amount)}</p>
                  </div>

                  {p.proof_url && (
                    <button
                      onClick={() => setPreviewImg(p.proof_url)}
                      className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Lihat Bukti
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={busy}
                      onClick={() => handleVerify(p.id, 'rejected')}
                      className="py-2.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-semibold flex items-center justify-center gap-1 transition"
                    >
                      <X className="w-4 h-4" /> Tolak
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => handleVerify(p.id, 'approved')}
                      className="py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold flex items-center justify-center gap-1 transition"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2: PENGELUARAN */}
      {subTab === 'expense' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddExpense}
            className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-slate-500" />
              Catat Pengeluaran
            </h3>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Keperluan (misal: Beli 2 Galon)"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="Galon">Galon</option>
                <option value="Jenguk">Jenguk</option>
                <option value="Konsumsi">Konsumsi</option>
                <option value="Lainnya">Lainnya</option>
              </select>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <input
              type="number"
              required
              min="500"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="Nominal (Rp)"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-xl py-3 text-xs font-medium text-slate-600 cursor-pointer hover:bg-slate-50 transition">
              <Upload className="w-4 h-4 text-slate-400" />
              {expFile ? expFile.name : 'Upload Nota (Opsional)'}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setExpFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan'}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {expenses.slice(0, 10).map((e) => (
              <div key={e.id} className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{e.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {e.category} • {e.expense_date}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-rose-600">{formatRp(e.amount)}</span>
                  <button
                    onClick={() => handleDeleteExpense(e.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ANGGOTA */}
      {subTab === 'members' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddMember}
            className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-slate-500" />
              Tambah Anggota
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newNik}
                onChange={(e) => setNewNik(e.target.value)}
                placeholder="NIK (202401)"
                className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl uppercase"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="member">Karyawan</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama Lengkap"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              required
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Password awal (min. 6 huruf)"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 transition"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Daftarkan'}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {members.map((m) => (
              <div key={m.id} className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800 flex items-center gap-1.5 truncate">
                    {m.full_name}
                    {m.role === 'admin' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-900 text-white shrink-0">
                        Admin
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-400">{m.nik}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditMember(m)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition active:scale-95"
                    title="Edit Anggota"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  {m.id !== profile.id && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleActive(m)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                        m.is_active !== false
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {m.is_active !== false ? 'Aktif' : 'Nonaktif'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PENGATURAN REKENING & QRIS */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-4">
          {/* Info Kas */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-slate-500" />
              Info Departemen
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Kas</label>
              <input
                type="text"
                required
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Iuran Bulanan (Rp)</label>
              <input
                type="number"
                required
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tanggal Jatuh Tempo (1 - 28)
              </label>
              <input
                type="number"
                required
                min="1"
                max="28"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <button
              type="button"
              onClick={handleShareWaReminder}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              Kirim Pengingat WA
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSendPush('test')}
                className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <BellRing className="w-4 h-4" />
                Tes Push
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSendPush('unpaid')}
                className="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <Send className="w-4 h-4" />
                Kirim Push
              </button>
            </div>

          {/* Opsi Rekening Bank */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-slate-500" />
              Rekening Transfer
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Bank</label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="Bank Mandiri">Bank Mandiri</option>
                <option value="BCA">BCA</option>
                <option value="BRI">BRI</option>
                <option value="BNI">BNI</option>
                <option value="BSI">BSI</option>
                <option value="SeaBank">SeaBank</option>
                <option value="CIMB Niaga">CIMB Niaga</option>
                <option value="Bank Jateng">Bank Jateng</option>
                <option value="Dana / E-Wallet">Dana / E-Wallet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nomor Rekening</label>
              <input
                type="text"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="Contoh: 1380012345678"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Atas Nama</label>
              <input
                type="text"
                required
                value={bankHolder}
                onChange={(e) => setBankHolder(e.target.value)}
                placeholder="Nama Pemilik Rekening"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {/* Opsi QRIS Statis */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-slate-500" />
              QRIS Statis
            </h3>
            {(qrisPreview || settings?.qris_url) && (
              <img
                src={qrisPreview || settings.qris_url}
                alt="QRIS Saat Ini"
                className="w-40 h-40 object-contain mx-auto rounded-2xl border border-slate-200 p-2 bg-white"
              />
            )}
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-xl py-3 text-xs font-medium text-slate-600 cursor-pointer hover:bg-slate-50 transition">
              <Upload className="w-4 h-4 text-slate-400" />
              {qrisFile ? qrisFile.name : 'Upload QRIS Baru'}
              <input type="file" accept="image/*" onChange={handleQrisPick} className="hidden" />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-2xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.99] transition"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan Pengaturan'}
          </button>
        </form>
      )}

      {/* Modal Preview Bukti */}
      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-3 max-w-sm w-full space-y-2"
          >
            <div className="flex justify-end">
              <button
                onClick={() => setPreviewImg(null)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewImg}
              alt="Bukti Transfer"
              className="w-full max-h-[70vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
      {/* Modal Edit Anggota & Reset Password */}
      {editMember && (
        <div
          onClick={() => setEditMember(null)}
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl border border-slate-200 animate-scale-in"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Edit Anggota</h3>
                  <p className="text-xs text-slate-400">{editMember.nik}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditMember(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateMember} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">NIK</label>
                  <input
                    type="text"
                    required
                    value={editNik}
                    onChange={(e) => setEditNik(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl uppercase focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    disabled={editMember.id === profile.id}
                    className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl disabled:opacity-60"
                  >
                    <option value="member">Karyawan</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  Reset Password (Opsional)
                </label>
                <div className="relative">
                  <input
                    type={showEditPass ? 'text' : 'password'}
                    value={editPass}
                    onChange={(e) => setEditPass(e.target.value)}
                    placeholder="Kosongkan jika tetap"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPass(!showEditPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showEditPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditMember(null)}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}