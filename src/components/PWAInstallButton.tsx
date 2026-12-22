import { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'primary' | 'glass';
}

export function PWAInstallButton({ compact = false, variant = 'primary' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const baseClass =
    variant === 'primary'
      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-blue-500'
      : 'glass-panel-strong text-slate-800 hover:bg-white';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-4 py-2 text-sm min-h-[42px]'
        } ${baseClass}`}
        aria-label="Install SmartHazri App"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>

      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
            onClick={() => setShowGuide(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="glass-panel-strong w-full max-w-sm rounded-3xl p-6 text-slate-800"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="SmartHazri icon"
                    className="w-11 h-11 rounded-2xl shadow-sm"
                  />
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">Install SmartHazri</h3>
                    <p className="text-xs text-slate-500">Add to Home Screen for offline use</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                  aria-label="Close guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-5 space-y-3 text-sm text-slate-700">
                {isIOS ? (
                  <>
                    <div className="flex items-start gap-3">
                      <Share className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                      <p>1. Safari mein neeche <strong>Share</strong> button tap karein.</p>
                    </div>
                    <div className="flex items-start gap-3">
                      <PlusSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <p>2. Scroll karke <strong>Add to Home Screen</strong> choose karein aur <strong>Add</strong> tap karein.</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <Smartphone className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                      <p><strong>Android / Chrome:</strong> Browser menu (3 dots) kholein aur <strong>Install app</strong> ya <strong>Add to Home screen</strong> tap karein.</p>
                    </div>
                    <div className="flex items-start gap-3">
                      <Download className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <p><strong>Desktop:</strong> Address bar ke right side mein install icon click karein.</p>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-6 w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
