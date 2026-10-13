import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  Download,
  Share2,
  PlusSquare,
  Smartphone,
  Monitor,
  CheckCircle2,
  X,
  ExternalLink,
  Info
} from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'card' | 'inline';
  className?: string;
  showTextOnMobile?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'card',
  className = '',
  showTextOnMobile = false,
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // If already installed in standalone mode
  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Installed as standalone application</span>
        </div>
      );
    }
    return null;
  }

  const handleInstallClick = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (isInstallable) {
      const success = await install();
      if (!success) {
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  // Header Variant
  if (variant === 'header') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#E7F4EE] hover:bg-[#0F6E56] text-[#0F6E56] hover:text-white dark:bg-[#04342C] dark:hover:bg-[#0F6E56] dark:text-[#5DCAA5] dark:hover:text-white transition-all shadow-2xs border border-[#1D9E75]/30 cursor-pointer ${className}`}
          title="Install Smart Goat App to your device"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className={showTextOnMobile ? 'inline' : 'hidden md:inline'}>Install App</span>
        </button>

        {showGuideModal && (
          <InstallGuideModal
            isIOS={isIOS}
            isInIframe={isInIframe}
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  // Sidebar Variant
  if (variant === 'sidebar') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg bg-[#085041]/80 hover:bg-[#0F6E56] text-[#E7F4EE] hover:text-white transition-colors cursor-pointer border border-[#1D9E75]/30 ${className}`}
        >
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-[#5DCAA5]" />
            <span>Install App</span>
          </div>
          <span className="text-[10px] bg-[#02241E] text-[#5DCAA5] px-1.5 py-0.5 rounded font-mono">PWA</span>
        </button>

        {showGuideModal && (
          <InstallGuideModal
            isIOS={isIOS}
            isInIframe={isInIframe}
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  // Inline Variant
  if (variant === 'inline') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer ${className}`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>

        {showGuideModal && (
          <InstallGuideModal
            isIOS={isIOS}
            isInIframe={isInIframe}
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  // Card Variant (default for Settings)
  return (
    <>
      <div className={`p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-3 ${className}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Install Smart Goat App
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Add to Home Screen or Desktop for fast offline access and app launcher integration.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{isIOS ? 'Install on iPhone / iPad' : 'Install to Device / Desktop'}</span>
        </button>
      </div>

      {showGuideModal && (
        <InstallGuideModal
          isIOS={isIOS}
          isInIframe={isInIframe}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
};

// Unified Guide Modal for all platforms & browsers
export const InstallGuideModal: React.FC<{
  isIOS: boolean;
  isInIframe: boolean;
  onClose: () => void;
}> = ({ isIOS, isInIframe, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg overflow-hidden border border-emerald-500/30 bg-[#02241E] flex items-center justify-center shrink-0">
              <img
                src="/pwa-192x192.png"
                alt="Smart Goat Manager"
                className="w-full h-full object-contain p-0.5"
              />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Install Smart Goat App
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Progressive Web App (PWA)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content based on environment */}
        {isInIframe ? (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Preview Mode Detected:</span> Browsers disable PWA installation inside embedded preview frames.
              </div>
            </div>
            <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
              To install Smart Goat Manager directly to your computer, phone, or tablet:
            </p>
            <ol className="list-decimal pl-5 space-y-1.5 text-stone-700 dark:text-stone-300">
              <li>Open the app in its own standalone browser tab.</li>
              <li>Click the <strong>Install</strong> icon in your browser address bar or menu.</li>
            </ol>
            <div className="pt-2">
              <a
                href={typeof window !== 'undefined' ? window.location.href : '/'}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-2xs"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open in Standalone Tab to Install</span>
              </a>
            </div>
          </div>
        ) : isIOS ? (
          <div className="space-y-3 text-xs">
            <p className="text-stone-600 dark:text-stone-300">
              Follow these simple steps in Safari to add Smart Goat Manager to your iPhone or iPad home screen:
            </p>
            <div className="space-y-2.5">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/80">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shrink-0 text-xs mt-0.5">
                  1
                </div>
                <div>
                  <div className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <span>Tap the</span>
                    <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded">
                      <Share2 className="w-3 h-3" /> Share
                    </span>
                    <span>button</span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    At the bottom bar on iPhone, or top bar on iPad.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/80">
                <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shrink-0 text-xs mt-0.5">
                  2
                </div>
                <div>
                  <div className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <span>Scroll down and tap</span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                      <PlusSquare className="w-3 h-3" /> Add to Home Screen
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    Then tap <strong>Add</strong> in the top-right corner.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <p className="text-stone-600 dark:text-stone-300">
              Install Smart Goat Manager directly through your browser:
            </p>
            <div className="space-y-2.5">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/80">
                <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 text-xs mt-0.5">
                  <Monitor className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="font-semibold text-stone-900 dark:text-stone-100">
                    On Desktop (Chrome, Edge, Brave):
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    Click the <strong>Install</strong> icon in the right side of the address bar, or click browser menu (<strong>⋮</strong>) &rarr; <strong>Install Smart Goat...</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/80">
                <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 text-xs mt-0.5">
                  <Smartphone className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="font-semibold text-stone-900 dark:text-stone-100">
                    On Android:
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    Tap the browser menu (<strong>⋮</strong>) &rarr; <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-white text-white dark:text-stone-900 font-bold text-xs transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
};

// Backwards compatibility export for existing imports
export const IOSInstallModal = InstallGuideModal;
