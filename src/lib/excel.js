import * as XLSX from 'xlsx'
import {
  calculateBalances,
  formatPeriodLabel,
  getCurrentPeriod,
  getFeeConfig,
  getMemberArrears,
  isValidPeriod,
} from './helpers'

const excelSerialToDate = (serial) => {
  const utcDays = Math.floor(serial - 25569)
  return new Date(utcDays * 86400 * 1000)
}

const normalizePeriod = (val) => {
  if (val === null || val === undefined || val === '') return ''
  if (typeof val === 'number') {
    const d = excelSerialToDate(val)
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  }
  const str = String(val).trim()
  if (isValidPeriod(str)) return str

  const matchYmd = str.match(/^(\d{4})[-/](\d{1,2})/)
  if (matchYmd) {
    const res = `${matchYmd[1]}-${String(matchYmd[2]).padStart(2, '0')}`
    return isValidPeriod(res) ? res : ''
  }

  const matchMy = str.match(/^(\d{1,2})[-/](\d{4})$/)
  if (matchMy) {
    const res = `${matchMy[2]}-${String(matchMy[1]).padStart(2, '0')}`
    return isValidPeriod(res) ? res : ''
  }

  return str
}

const normalizeDate = (val) => {
  if (val === null || val === undefined || val === '') {
    return new Date().toISOString().slice(0, 10)
  }
  if (typeof val === 'number') {
    const d = excelSerialToDate(val)
    return d.toISOString().slice(0, 10)
  }
  const str = String(val).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str

  const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  if (dmy) {
    return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`
  }

  const parsed = new Date(str)
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  return new Date().toISOString().slice(0, 10)
}

const toNumber = (val) => {
  if (typeof val === 'number') return Math.round(val)
  const clean = String(val || '').replace(/[^\d-]/g, '')
  return Number(clean) || 0
}

export const downloadImportTemplate = (settings) => {
  const { kasFee, happyFee } = getFeeConfig(settings)
  const currentPeriod = getCurrentPeriod()
  const today = new Date().toISOString().slice(0, 10)

  const pemasukanSample = [
    {
      NIK: '202401',
      Periode: currentPeriod,
      Kas: kasFee,
      Happy: happyFee,
      Status: 'approved',
      Catatan: 'Migrasi Excel',
    },
    {
      NIK: '202402',
      Periode: currentPeriod,
      Kas: kasFee,
      Happy: happyFee,
      Status: 'approved',
      Catatan: 'Migrasi Excel',
    },
  ]

  const pengeluaranSample = [
    {
      Tanggal: today,
      Keperluan: 'Beli 2 Galon Air',
      Kategori: 'Galon',
      Sumber: 'kas',
      Nominal: 14000,
    },
    {
      Tanggal: today,
      Keperluan: 'Makan Bersama Tim',
      Kategori: 'Konsumsi',
      Sumber: 'happy',
      Nominal: 150000,
    },
  ]

  const wb = XLSX.utils.book_new()

  const wsIn = XLSX.utils.json_to_sheet(pemasukanSample)
  wsIn['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 24 }]
  XLSX.utils.book_append_sheet(wb, wsIn, 'Pemasukan')

  const wsOut = XLSX.utils.json_to_sheet(pengeluaranSample)
  wsOut['!cols'] = [{ wch: 14 }, { wch: 26 }, { wch: 14 }, { wch: 12 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(wb, wsOut, 'Pengeluaran')

  XLSX.writeFile(wb, 'Template_Import_MYBILL.xlsx')
}

export const parseImportExcel = async ({ file, members, payments, settings, adminId }) => {
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })

  const { kasFee, happyFee } = getFeeConfig(settings)
  const memberByNik = new Map(members.map((m) => [String(m.nik || '').trim().toUpperCase(), m]))
  const existingKey = new Set(
    payments
      .filter((p) => p.status !== 'rejected')
      .map((p) => `${p.user_id}__${String(p.period || '').trim()}`)
  )

  const paymentsToInsert = []
  const expensesToInsert = []
  const errors = []
  let skippedDuplicates = 0

  // 1. Baca Sheet Pemasukan
  const inSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('pemasukan'))
  if (inSheetName) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[inSheetName], { defval: '' })
    rows.forEach((row, idx) => {
      const line = idx + 2
      const rawNik = String(row.NIK ?? row.nik ?? '').trim().toUpperCase()
      const rawPeriod = row.Periode ?? row.periode ?? row['Periode (YYYY-MM)'] ?? ''
      if (!rawNik && !rawPeriod) return

      const member = memberByNik.get(rawNik)
      if (!member) {
        errors.push(`Pemasukan baris ${line}: NIK "${rawNik}" belum terdaftar`)
        return
      }

      const period = normalizePeriod(rawPeriod)
      if (!period) {
        errors.push(`Pemasukan baris ${line}: Periode kosong/tidak valid`)
        return
      }

      const dupKey = `${member.id}__${period}`
      if (existingKey.has(dupKey)) {
        skippedDuplicates += 1
        return
      }

      let kasAmt = toNumber(row.Kas ?? row.kas ?? row['Nominal Kas'])
      let happyAmt = toNumber(row.Happy ?? row.happy ?? row['Dana Happy'] ?? row['Nominal Happy'])
      if (kasAmt === 0 && happyAmt === 0) {
        kasAmt = kasFee
        happyAmt = happyFee
      }

      const rawStatus = String(row.Status ?? row.status ?? 'approved').trim().toLowerCase()
      const status = ['approved', 'pending', 'rejected'].includes(rawStatus) ? rawStatus : 'approved'
      const note = String(row.Catatan ?? row.catatan ?? 'Import Excel').trim()

      existingKey.add(dupKey)
      paymentsToInsert.push({
        user_id: member.id,
        period,
        amount: kasAmt + happyAmt,
        kas_amount: kasAmt,
        happy_amount: happyAmt,
        status,
        note,
        verified_by: status === 'approved' ? adminId : null,
      })
    })
  }

  // 2. Baca Sheet Pengeluaran
  const outSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('pengeluaran'))
  if (outSheetName) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[outSheetName], { defval: '' })
    rows.forEach((row, idx) => {
      const line = idx + 2
      const title = String(row.Keperluan ?? row.keperluan ?? row.Judul ?? '').trim()
      const amount = toNumber(row.Nominal ?? row.nominal ?? row.Jumlah)
      if (!title && amount === 0) return

      if (!title || amount <= 0) {
        errors.push(`Pengeluaran baris ${line}: Keperluan atau nominal tidak valid`)
        return
      }

      const category = String(row.Kategori ?? row.kategori ?? 'Lainnya').trim() || 'Lainnya'
      const rawSource = String(row.Sumber ?? row.sumber ?? row['Sumber Dana'] ?? 'kas')
        .trim()
        .toLowerCase()
      const fundType = rawSource.includes('happy') ? 'happy' : 'kas'
      const expenseDate = normalizeDate(row.Tanggal ?? row.tanggal)

      expensesToInsert.push({
        title,
        category,
        amount,
        fund_type: fundType,
        expense_date: expenseDate,
        created_by: adminId,
      })
    })
  }

  return { paymentsToInsert, expensesToInsert, errors, skippedDuplicates }
}

export const exportAdminReport = ({ settings, members, payments, expenses }) => {
  const { kasFee, happyFee, totalFee } = getFeeConfig(settings)
  const bal = calculateBalances({ settings, payments, expenses })
  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]))
  const today = new Date().toISOString().slice(0, 10)
  const currentPeriod = getCurrentPeriod()

  const wb = XLSX.utils.book_new()

  // Sheet 1: Ringkasan Saldo
  const summaryRows = [
    { Keterangan: 'Nama Departemen', Nilai: settings?.dept_name || 'Kas Departemen' },
    { Keterangan: 'Tanggal Export', Nilai: today },
    { Keterangan: 'Periode Mulai Pencatatan', Nilai: formatPeriodLabel(settings?.start_period || currentPeriod) },
    { Keterangan: 'Iuran Kas / Bulan', Nilai: kasFee },
    { Keterangan: 'Dana Happy / Bulan', Nilai: happyFee },
    { Keterangan: 'Total Iuran Wajib / Bulan', Nilai: totalFee },
    { Keterangan: '', Nilai: '' },
    { Keterangan: 'Saldo Awal Kas', Nilai: bal.openingKas },
    { Keterangan: 'Total Pemasukan Kas', Nilai: bal.kasIn },
    { Keterangan: 'Total Pengeluaran Kas', Nilai: bal.kasOut },
    { Keterangan: 'Saldo Akhir Kas', Nilai: bal.kasBalance },
    { Keterangan: '', Nilai: '' },
    { Keterangan: 'Saldo Awal Dana Happy', Nilai: bal.openingHappy },
    { Keterangan: 'Total Pemasukan Dana Happy', Nilai: bal.happyIn },
    { Keterangan: 'Total Pengeluaran Dana Happy', Nilai: bal.happyOut },
    { Keterangan: 'Saldo Akhir Dana Happy', Nilai: bal.happyBalance },
    { Keterangan: '', Nilai: '' },
    { Keterangan: 'TOTAL SALDO AKTIF (KAS + HAPPY)', Nilai: bal.totalBalance },
  ]
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows)
  wsSummary['!cols'] = [{ wch: 32 }, { wch: 24 }]
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan')

  // Sheet 2: Rekap & Tunggakan Anggota
  const arrearsRows = members.map((m, i) => {
    const arr = getMemberArrears(m, payments, settings, currentPeriod)
    return {
      No: i + 1,
      NIK: m.nik,
      'Nama Lengkap': m.full_name,
      'Status Akun': m.is_active !== false ? 'Aktif' : 'Nonaktif',
      'Mulai Iuran': formatPeriodLabel(arr.startPeriod),
      'Jml Bulan Tunggakan': m.is_active !== false ? arr.unpaidCount : 0,
      'Periode Tunggakan': m.is_active !== false ? arr.rangeLabel || '-' : '-',
      'Total Tunggakan (Rp)': m.is_active !== false ? arr.unpaidAmount : 0,
      Keterangan:
        m.is_active === false
          ? 'Nonaktif'
          : arr.unpaidCount === 0
          ? 'Lunas'
          : `Nunggak ${arr.unpaidCount} bulan`,
    }
  })
  const wsArrears = XLSX.utils.json_to_sheet(arrearsRows)
  wsArrears['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 24 },
    { wch: 12 },
    { wch: 14 },
    { wch: 18 },
    { wch: 26 },
    { wch: 20 },
    { wch: 18 },
  ]
  XLSX.utils.book_append_sheet(wb, wsArrears, 'Tunggakan Anggota')

  // Sheet 3: Riwayat Pemasukan
  const incomeRows = payments.map((p) => {
    const user = memberMap[p.user_id]
    const k = Number(p.kas_amount || 0)
    const h = Number(p.happy_amount || 0)
    const kasVal = k === 0 && h === 0 ? Number(p.amount || 0) : k
    return {
      Tanggal: (p.updated_at || p.created_at || '').slice(0, 10),
      NIK: user?.nik || '-',
      Nama: user?.full_name || 'Anggota',
      Periode: formatPeriodLabel(p.period),
      'Kas (Rp)': kasVal,
      'Dana Happy (Rp)': h,
      'Total (Rp)': Number(p.amount || 0),
      Status: p.status,
      Catatan: p.note || '',
    }
  })
  const wsIncome = XLSX.utils.json_to_sheet(incomeRows)
  wsIncome['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
  ]
  XLSX.utils.book_append_sheet(wb, wsIncome, 'Riwayat Pemasukan')

  // Sheet 4: Riwayat Pengeluaran
  const expenseRows = expenses.map((e) => ({
    Tanggal: e.expense_date || (e.created_at || '').slice(0, 10),
    Keperluan: e.title,
    Kategori: e.category,
    'Sumber Dana': e.fund_type === 'happy' ? 'Dana Happy' : 'Kas',
    'Nominal (Rp)': Number(e.amount || 0),
  }))
  const wsExpense = XLSX.utils.json_to_sheet(expenseRows)
  wsExpense['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 16 }]
  XLSX.utils.book_append_sheet(wb, wsExpense, 'Riwayat Pengeluaran')

  const safeDept = (settings?.dept_name || 'KasDept').replace(/[^a-zA-Z0-9_-]/g, '_')
  XLSX.writeFile(wb, `Laporan_MYBILL_${safeDept}_${today}.xlsx`)
}