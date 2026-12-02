import { supabase } from './supabase'

export const formatRp = (num) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(num) || 0)
}

export const getCurrentPeriod = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export const isValidPeriod = (period) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(period || '').trim())

export const getPreviousPeriod = (period = getCurrentPeriod()) => {
  if (!isValidPeriod(period)) return getCurrentPeriod()
  const [y, m] = period.split('-').map(Number)
  if (m === 1) return `${y - 1}-12`
  return `${y}-${String(m - 1).padStart(2, '0')}`
}

export const getPreviousPeriods = (beforePeriod = getCurrentPeriod(), count = 5) => {
  if (!isValidPeriod(beforePeriod)) return []
  let [y, m] = beforePeriod.split('-').map(Number)
  const result = []
  for (let i = 0; i < count; i++) {
    m -= 1
    if (m < 1) {
      m = 12
      y -= 1
    }
    result.unshift(`${y}-${String(m).padStart(2, '0')}`)
  }
  return result
}

export const formatPeriodLabel = (period) => {
  if (!period || !period.includes('-')) return period
  const [y, m] = period.split('-')
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ]
  const idx = parseInt(m, 10) - 1
  return months[idx] ? `${months[idx]} ${y}` : period
}

export const getFeeConfig = (settings) => {
  const kasFee = Number(settings?.kas_fee ?? 20000)
  const happyFee = Number(settings?.happy_fee ?? 15000)
  const sum = kasFee + happyFee
  const totalFee = sum > 0 ? sum : Number(settings?.monthly_fee ?? 35000)
  return { kasFee, happyFee, totalFee }
}

export const getMemberFeeConfig = (member, settings) => {
  const hasCustomKas =
    member?.custom_kas_fee !== null &&
    member?.custom_kas_fee !== undefined &&
    member?.custom_kas_fee !== ''
  const hasCustomHappy =
    member?.custom_happy_fee !== null &&
    member?.custom_happy_fee !== undefined &&
    member?.custom_happy_fee !== ''

  if (hasCustomKas || hasCustomHappy) {
    const kasFee = Number(member.custom_kas_fee || 0)
    const happyFee = Number(member.custom_happy_fee || 0)
    return {
      kasFee,
      happyFee,
      totalFee: kasFee + happyFee,
      isCustom: true,
    }
  }

  return { ...getFeeConfig(settings), isCustom: false }
}

export const calculateBalances = ({
  settings,
  payments = [],
  expenses = [],
  otherIncomes = [],
}) => {
  const openingKas = Number(settings?.opening_kas || 0)
  const openingHappy = Number(settings?.opening_happy || 0)

  const approved = payments.filter((p) => p.status === 'approved')

  let kasPaymentIn = 0
  let happyPaymentIn = 0
  for (const p of approved) {
    const k = Number(p.kas_amount || 0)
    const h = Number(p.happy_amount || 0)
    if (k === 0 && h === 0) {
      kasPaymentIn += Number(p.amount || 0)
    } else {
      kasPaymentIn += k
      happyPaymentIn += h
    }
  }

  let kasOtherIn = 0
  let happyOtherIn = 0
  for (const inc of otherIncomes) {
    const amt = Number(inc.amount || 0)
    if (inc.fund_type === 'happy') happyOtherIn += amt
    else kasOtherIn += amt
  }

  const kasIn = kasPaymentIn + kasOtherIn
  const happyIn = happyPaymentIn + happyOtherIn

  let kasOut = 0
  let happyOut = 0
  for (const e of expenses) {
    const amt = Number(e.amount || 0)
    if (e.fund_type === 'happy') happyOut += amt
    else kasOut += amt
  }

  const kasBalance = openingKas + kasIn - kasOut
  const happyBalance = openingHappy + happyIn - happyOut
  const totalBalance = kasBalance + happyBalance

  return {
    openingKas,
    openingHappy,
    kasPaymentIn,
    happyPaymentIn,
    kasOtherIn,
    happyOtherIn,
    kasIn,
    happyIn,
    totalIn: kasIn + happyIn,
    kasOut,
    happyOut,
    totalOut: kasOut + happyOut,
    kasBalance,
    happyBalance,
    totalBalance,
  }
}

export const getPeriodRange = (startPeriod, endPeriod = getCurrentPeriod()) => {
  if (!isValidPeriod(startPeriod) || !isValidPeriod(endPeriod)) return []
  if (startPeriod > endPeriod) return []

  const [sy, sm] = startPeriod.split('-').map(Number)
  const [ey, em] = endPeriod.split('-').map(Number)

  const result = []
  let y = sy
  let m = sm
  let guard = 0

  while ((y < ey || (y === ey && m <= em)) && guard < 120) {
    result.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
    guard += 1
  }
  return result
}

const isNextPeriod = (prev, curr) => {
  const [py, pm] = prev.split('-').map(Number)
  const [cy, cm] = curr.split('-').map(Number)
  return (cy === py && cm === pm + 1) || (cy === py + 1 && pm === 12 && cm === 1)
}

export const formatPeriodRangeSummary = (periods = []) => {
  if (!periods.length) return ''
  const sorted = [...periods].sort()

  const groups = []
  let start = sorted[0]
  let prev = sorted[0]

  for (let i = 1; i < sorted.length; i++) {
    if (isNextPeriod(prev, sorted[i])) {
      prev = sorted[i]
    } else {
      groups.push([start, prev])
      start = sorted[i]
      prev = sorted[i]
    }
  }
  groups.push([start, prev])

  return groups
    .map(([a, b]) => {
      if (a === b) return formatPeriodLabel(a)
      const [ay] = a.split('-')
      const [by] = b.split('-')
      if (ay === by) {
        const startMonth = formatPeriodLabel(a).split(' ')[0]
        return `${startMonth} - ${formatPeriodLabel(b)}`
      }
      return `${formatPeriodLabel(a)} - ${formatPeriodLabel(b)}`
    })
    .join(', ')
}

export const getMemberArrears = (
  member,
  payments = [],
  settings,
  upToPeriod = getCurrentPeriod(),
  manualArrears = []
) => {
  const { kasFee, happyFee, totalFee, isCustom } = getMemberFeeConfig(member, settings)
  const settingsStart = isValidPeriod(settings?.start_period)
    ? settings.start_period
    : upToPeriod
  const memberStart = isValidPeriod(member?.join_period)
    ? member.join_period
    : settingsStart
  const rawStart = memberStart > settingsStart ? memberStart : settingsStart

  const requiredPeriods = getPeriodRange(rawStart, upToPeriod)
  const userPayments = payments.filter((p) => p.user_id === member.id && p.status !== 'rejected')

  const approvedSet = new Set(
    userPayments.filter((p) => p.status === 'approved').map((p) => p.period)
  )
  const pendingSet = new Set(
    userPayments.filter((p) => p.status === 'pending').map((p) => p.period)
  )

  const userManualMap = new Map()
  for (const ma of manualArrears) {
    if (ma.user_id !== member.id) continue
    if (!isValidPeriod(ma.period)) continue
    if (isValidPeriod(upToPeriod) && ma.period > upToPeriod) continue
    userManualMap.set(ma.period, ma)
  }

  const allPeriods = [...new Set([...requiredPeriods, ...userManualMap.keys()])].sort()

  const unpaidPeriods = []
  const unpaidDetails = []
  const pendingPeriods = []
  const pendingDetails = []

  for (const per of allPeriods) {
    if (approvedSet.has(per)) continue

    const manual = userManualMap.get(per)
    const rawKas = manual ? Number(manual.kas_amount || 0) : kasFee
    const rawHappy = manual ? Number(manual.happy_amount || 0) : happyFee
    const itemAmount = manual
      ? Number(manual.amount || rawKas + rawHappy || totalFee)
      : totalFee

    const detail = {
      period: per,
      amount: itemAmount,
      kasFee: manual && rawKas === 0 && rawHappy === 0 ? itemAmount : rawKas,
      happyFee: manual && rawKas === 0 && rawHappy === 0 ? 0 : rawHappy,
      isManual: Boolean(manual),
      manualId: manual?.id || null,
      note: manual?.note || '',
    }

    if (pendingSet.has(per)) {
      pendingPeriods.push(per)
      pendingDetails.push(detail)
    } else {
      unpaidPeriods.push(per)
      unpaidDetails.push(detail)
    }
  }

  const unpaidAmount = unpaidDetails.reduce((sum, item) => sum + Number(item.amount || 0), 0)

  return {
    startPeriod: rawStart,
    feePerMonth: totalFee,
    kasFee,
    happyFee,
    isCustom,
    unpaidPeriods,
    unpaidDetails,
    pendingPeriods,
    pendingDetails,
    unpaidCount: unpaidDetails.length,
    unpaidAmount,
    manualCount: unpaidDetails.filter((d) => d.isManual).length,
    rangeLabel: formatPeriodRangeSummary(unpaidPeriods),
  }
}

const compressImage = (file, maxDimension = 1080, quality = 0.72) =>
  new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)

      let { width, height } = img
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width)
          width = maxDimension
        } else {
          width = Math.round((width * maxDimension) / height)
          height = maxDimension
        }
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (!ctx) return resolve(file)

      // Isi background putih agar PNG transparan tidak berubah jadi hitam saat dikonversi ke JPG
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file)
          const compressed = new File([blob], 'bukti.jpg', {
            type: 'image/jpeg',
            lastModified: Date.now(),
          })
          resolve(compressed)
        },
        'image/jpeg',
        quality
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }

    img.src = objectUrl
  })

export const uploadBukti = async (file, folder = 'payments') => {
  let fileToUpload = file

  // Kompres bukti bayar & nota jika > 150 KB; biarkan QRIS tetap tajam tanpa kompresi
  const shouldCompress =
    folder !== 'qris' &&
    file?.type?.startsWith('image/') &&
    file.size > 150 * 1024

  if (shouldCompress) {
    fileToUpload = await compressImage(file)
  }

  const ext =
    fileToUpload.type === 'image/jpeg'
      ? 'jpg'
      : fileToUpload.name.split('.').pop() || 'png'
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error } = await supabase.storage
    .from('kas-bukti')
    .upload(fileName, fileToUpload, {
      upsert: false,
      contentType: fileToUpload.type || undefined,
    })

  if (error) throw error

  const { data } = supabase.storage.from('kas-bukti').getPublicUrl(fileName)
  return data.publicUrl
}