import React, { useState, useEffect, useRef } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, X } from 'lucide-react';
import { IOSInstallModal } from './PWAInstallButton';

const POPUP_DURATION_MS = 8000;
const SESSION_DISMISSED_KEY = 'sgm_pwa_popup_dismissed_session';

export const MobileTabletInstallPopup: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [isVisible, setIsVisible] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [progressPercent, setProgressPercent] = useState(100);
  const popupRef = useRef<HTMLDivElement>(null);
  const dismissTimerRef = useRef<NodeJS.Timeout | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isInteractingRef = useRef<boolean>(false);

  const handleDismiss = () => {
    setIsVisible(false);
    try {
      sessionStorage.setItem(SESSION_DISMISSED_KEY, 'true');
    } catch {
      // ignore
    }
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
  };

  useEffect(() => {
    // 1. If already running as an installed standalone PWA, do not display
    if (isInstalled) {
      return;
    }

    // 2. If already dismissed in this session, do not display
    try {
      if (sessionStorage.getItem(SESSION_DISMISSED_KEY) === 'true') {
        return;
      }
    } catch {
      // ignore
    }

    // 3. Delayed appearance when visitor arrives at the site
    const delayTimer = setTimeout(() => {
      setIsVisible(true);

      const startTime = Date.now();
      // Progress bar animation interval
      progressIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, POPUP_DURATION_MS - elapsed);
        const pct = (remaining / POPUP_DURATION_MS) * 100;
        setProgressPercent(pct);
        if (remaining <= 0) {
          if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
        }
      }, 100);

      // Auto-dismiss countdown timer - disappears automatically
      dismissTimerRef.current = setTimeout(() => {
        handleDismiss();
      }, POPUP_DURATION_MS);
    }, 1500);

    return () => {
      clearTimeout(delayTimer);
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [isInstalled]);

  // Note: Popup displays on visit for POPUP_DURATION_MS, showing progress, then auto-disappears gracefully

  const handleActionClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    isInteractingRef.current = true;
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);

    if (isInstallable) {
      setIsVisible(false);
      const res = await install();
      if (!res) {
        setShowGuideModal(true);
      }
    } else {
      setIsVisible(false);
      setShowGuideModal(true);
    }
  };

  if (!isVisible && !showGuideModal) {
    return null;
  }

  return (
    <>
      {isVisible && (
        <div
          ref={popupRef}
          id="pwa-install-popup"
          className="fixed bottom-20 sm:bottom-6 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-xs z-40 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border border-emerald-500/40 dark:border-emerald-600/40 rounded-2xl p-3.5 shadow-2xl transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in"
          role="dialog"
          aria-label="Install Smart Goat Manager App"
        >
          {/* Visual duration progress bar */}
          <div className="w-full bg-stone-100 dark:bg-stone-800 rounded-full h-1 mb-2.5 overflow-hidden">
            <div
              className="bg-emerald-600 dark:bg-emerald-500 h-full transition-all duration-100 ease-linear rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl overflow-hidden border border-emerald-500/30 bg-[#02241E] flex items-center justify-center shadow-xs shrink-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Smart Goat Manager"
                  className="w-full h-full object-contain p-0.5"
                />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  Smart Goat Manager
                </h4>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                  Install app on device
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                id="btn-popup-install"
                onClick={handleActionClick}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold shadow-xs transition-transform flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install app</span>
              </button>

              <button
                type="button"
                id="btn-popup-dismiss"
                onClick={handleDismiss}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Dismiss install prompt"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {showGuideModal && (
        <IOSInstallModal
          isIOS={isIOS}
          isInIframe={isInIframe}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
};
