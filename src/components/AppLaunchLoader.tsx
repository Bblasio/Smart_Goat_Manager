import React, { useState, useEffect } from 'react';

interface AppLaunchLoaderProps {
  statusMessage?: string;
  isNavigation?: boolean;
  customTitle?: string;
  logoUrl?: string;
  farmName?: string;
  onComplete?: () => void;
}

export const AppLaunchLoader: React.FC<AppLaunchLoaderProps> = ({
  statusMessage,
  isNavigation = false,
  logoUrl,
  farmName,
  onComplete,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const steps = [
    'Initializing Smart Goat Management...',
    'Loading herd registry & livestock records...',
    'Synchronizing feed stockpiles & vet supplies...',
    'Farm ledger ready.',
  ];

  useEffect(() => {
    if (isNavigation) {
      // Graceful swift transition for navigation
      const tFade = setTimeout(() => {
        setIsFadingOut(true);
      }, 420);

      const tDone = setTimeout(() => {
        onComplete?.();
      }, 620);

      return () => {
        clearTimeout(tFade);
        clearTimeout(tDone);
      };
    }

    const stepTimer = setInterval(() => {
      setCurrentStepIndex(prev => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 500);

    return () => {
      clearInterval(stepTimer);
    };
  }, [isNavigation, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 select-none overflow-hidden transition-opacity duration-300 ease-in-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${
        isNavigation
          ? 'bg-stone-950/95 backdrop-blur-md'
          : 'bg-stone-950'
      }`}
    >
      {/* Subtle radial ambient background emerald glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-sm w-full flex flex-col items-center text-center space-y-6">
        {/* Clean Segmented Radial Spinner (Matching Reference, No Farm Icon, in Brand Emerald) */}
        <div className="relative flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28">
          <div className="absolute inset-0 rounded-full bg-emerald-500/20 blur-2xl pointer-events-none" />
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, i) => (
              <div
                key={deg}
                className="absolute w-2 sm:w-2.5 h-5 sm:h-6 rounded-full bg-emerald-400"
                style={{
                  transform: `rotate(${deg}deg) translate(0, -28px)`,
                  opacity: Math.max(0.12, 1 - (i * 0.075)),
                  animation: 'spin 1.2s linear infinite',
                  animationDelay: `-${(12 - i) * 0.1}s`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Status Message */}
        <div className="flex items-center justify-center text-xs sm:text-sm font-medium text-stone-300">
          <span className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
            <span className="truncate max-w-[280px]">{statusMessage || steps[currentStepIndex]}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
