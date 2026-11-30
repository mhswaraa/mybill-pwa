import { useEffect, useState } from 'react'
import { Download, X, Smartphone, Share } from 'lucide-react'

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showBanner, setShowBanner] = useState(false)
  const [isIos, setIsIos] = useState(false)

  useEffect(() => {
    // Jangan tampilkan jika sudah ter-install (mode standalone)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    if (isStandalone) return

    const iosDevice = /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    setIsIos(iosDevice)
    if (iosDevice) {
      setShowBanner(true)
      return
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setShowBanner(true)
    }

    const handleAppInstalled = () => {
      setShowBanner(false)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setShowBanner(false)
    }
    setDeferredPrompt(null)
  }

  if (!showBanner) return null

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 animate-fade-up">
      <div className="w-full max-w-md rounded-3xl bg-slate-950/95 backdrop-blur-xl text-white p-4 border border-cyan-400/30 shadow-2xl shadow-slate-950/50">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/30">
            <Smartphone className="w-5 h-5 text-white" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">Install Aplikasi MYBILL</h4>
              <button
                type="button"
                onClick={() => setShowBanner(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Ketuk ikon <Share className="w-3.5 h-3.5 inline mx-0.5 text-cyan-300" /> lalu pilih{' '}
                <span className="font-semibold text-white">Tambah ke Layar Utama</span>.
              </p>
            ) : (
              <>
                <p className="text-xs text-slate-300 mt-0.5">
                  Akses lebih cepat & terima notifikasi langsung di HP Android.
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={handleInstall}
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Install Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBanner(false)}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition"
                  >
                    Nanti
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}