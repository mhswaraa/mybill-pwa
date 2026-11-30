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

export const formatPeriodLabel = (period) => {
  if (!period || !period.includes('-')) return period
  const [y, m] = period.split('-')
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ]
  const idx = parseInt(m, 10) - 1
  return months[idx] ? `${months[idx]} ${y}` : period
}

export const uploadBukti = async (file, folder = 'payments') => {
  const ext = file.name.split('.').pop()
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error } = await supabase.storage
    .from('kas-bukti')
    .upload(fileName, file, { upsert: false })

  if (error) throw error

  const { data } = supabase.storage.from('kas-bukti').getPublicUrl(fileName)
  return data.publicUrl
}