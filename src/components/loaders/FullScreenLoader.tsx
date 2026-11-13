import React from 'react';

export interface FullScreenLoaderProps {
  message?: string;
  subMessage?: string;
  variant?: 'boot' | 'navigation' | 'action';
  isFadingOut?: boolean;
}

export const FullScreenLoader: React.FC<FullScreenLoaderProps> = ({
  message,
  subMessage,
  variant = 'action',
  isFadingOut = false,
}) => {
  const isBoot = variant === 'boot';
  const zIndexClass = variant === 'action' ? 'z-[9999]' : 'z-50';
  const backdropClass = isBoot
    ? 'bg-stone-950'
    : variant === 'navigation'
    ? 'bg-stone-950/95 backdrop-blur-md'
    : 'bg-stone-950/85 backdrop-blur-md';

  return (
    <div
      role="status"
      aria-live="assertive"
      aria-label={message || 'Loading'}
      className={`fixed inset-0 ${zIndexClass} flex flex-col items-center justify-center p-6 select-none overflow-hidden transition-opacity duration-300 ease-in-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${backdropClass}`}
    >
      {/* Ambient emerald radial glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-sm w-full flex flex-col items-center text-center space-y-5">
        {/* Clean Segmented Radial Spinner */}
        <div className="relative flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28">
          <div className="absolute inset-0 rounded-full bg-emerald-500/20 blur-2xl pointer-events-none" />
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, i) => (
              <div
                key={deg}
                className="absolute w-2 sm:w-2.5 h-5 sm:h-6 rounded-full bg-emerald-400"
                style={{
                  transform: `rotate(${deg}deg) translate(0, -28px)`,
                  opacity: Math.max(0.12, 1 - i * 0.075),
                  animation: 'spin 1.2s linear infinite',
                  animationDelay: `-${(12 - i) * 0.1}s`,
                }}
              />
            ))}
          </div>
        </div>

        {variant === 'action' ? (
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight text-center leading-snug">
              {message || 'Processing farm action...'}
            </h3>
            {subMessage && (
              <p className="text-xs text-stone-300/90 max-w-xs text-center leading-relaxed font-normal mx-auto">
                {subMessage}
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center text-xs sm:text-sm font-medium text-stone-300">
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
              <span className="truncate max-w-[280px]">{message || 'Loading...'}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
