import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

export interface ActionLoadingState {
  isLoading: boolean;
  message: string;
  subMessage?: string;
}

interface ActionLoadingContextType {
  loadingState: ActionLoadingState;
  startAction: (message: string, subMessage?: string) => void;
  stopAction: () => void;
  runWithLoading: <T>(
    actionFn: () => Promise<T>,
    message: string,
    subMessage?: string
  ) => Promise<T>;
}

const ActionLoadingContext = createContext<ActionLoadingContextType | undefined>(undefined);

export const ActionLoadingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loadingState, setLoadingState] = useState<ActionLoadingState>({
    isLoading: false,
    message: '',
    subMessage: undefined,
  });

  const startAction = useCallback((message: string, subMessage?: string) => {
    setLoadingState({
      isLoading: true,
      message,
      subMessage,
    });
  }, []);

  const stopAction = useCallback(() => {
    setLoadingState({
      isLoading: false,
      message: '',
      subMessage: undefined,
    });
  }, []);

  const runWithLoading = useCallback(
    async <T,>(
      actionFn: () => Promise<T>,
      message: string,
      subMessage?: string
    ): Promise<T> => {
      startAction(message, subMessage);
      try {
        const result = await actionFn();
        return result;
      } finally {
        stopAction();
      }
    },
    [startAction, stopAction]
  );

  const value = useMemo(
    () => ({
      loadingState,
      startAction,
      stopAction,
      runWithLoading,
    }),
    [loadingState, startAction, stopAction, runWithLoading]
  );

  return (
    <ActionLoadingContext.Provider value={value}>
      {children}
      {loadingState.isLoading && (
        <div
          role="status"
          aria-live="assertive"
          aria-label={loadingState.message || 'Processing farm action'}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center p-4 bg-stone-950/80 backdrop-blur-md select-none animate-in fade-in duration-200"
        >
          {/* Subtle Ambient Emerald Glows */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
          <div className="absolute bottom-1/3 left-1/2 -translate-x-1/2 translate-y-1/2 w-64 h-64 bg-teal-500/20 rounded-full blur-3xl pointer-events-none" />

          {/* Dialog Container */}
          <div className="relative z-10 max-w-sm w-full mx-auto p-6 sm:p-7 rounded-3xl bg-stone-900/90 border border-stone-700/70 shadow-2xl flex flex-col items-center text-center">
            {/* Multi-Ring Rotating Loading Animation matching brand design */}
            <div className="relative flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 mb-5">
              {/* Outer ambient aura */}
              <div className="absolute -inset-2 rounded-full bg-emerald-500/30 blur-lg pointer-events-none" />
              {/* Outer dashed spinning ring */}
              <div
                className="absolute inset-0 rounded-full border-2 border-dashed border-emerald-400/60 animate-spin"
                style={{ animationDuration: '3.5s' }}
              />
              {/* Middle spinning gradient ring (reverse direction) */}
              <div
                className="absolute inset-1.5 rounded-full border-2 border-t-emerald-400 border-r-teal-400 border-b-transparent border-l-transparent shadow-md animate-spin"
                style={{ animationDirection: 'reverse', animationDuration: '1.8s' }}
              />
              {/* Inner Glowing Center Core with Farm Icon */}
              <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-emerald-400/90 flex items-center justify-center shadow-lg bg-stone-950 p-1">
                <img
                  src="/app.png"
                  alt="Smart Goat Management"
                  className="w-full h-full object-cover rounded-full"
                  onError={e => {
                    // Fallback to icon SVG if app.png fails
                    (e.currentTarget as HTMLImageElement).src = '/icon.svg';
                  }}
                />
              </div>
            </div>

            {/* Action Title */}
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
              {loadingState.message || 'Processing Action...'}
            </h3>

            {/* Sub-Message or Progress Note */}
            <p className="text-xs text-stone-300/90 mt-1.5 max-w-xs leading-relaxed">
              {loadingState.subMessage && !loadingState.subMessage.toLowerCase().includes('synchroniz')
                ? loadingState.subMessage
                : 'Please wait...'}
            </p>

            {/* Animated Pulsing Indeterminate Progress Indicator */}
            <div className="w-full mt-5 space-y-1.5">
              <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden border border-stone-700/60 p-0.5">
                <div className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 rounded-full w-2/5 animate-[indeterminate_1.5s_infinite_ease-in-out]" />
              </div>
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-400 font-medium pt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                <span>Please wait...</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </ActionLoadingContext.Provider>
  );
};

export const useActionLoading = (): ActionLoadingContextType => {
  const context = useContext(ActionLoadingContext);
  if (!context) {
    throw new Error('useActionLoading must be used within an ActionLoadingProvider');
  }
  return context;
};
