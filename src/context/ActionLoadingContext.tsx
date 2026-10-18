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
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center p-4 bg-stone-950/85 backdrop-blur-md select-none animate-in fade-in duration-200"
        >
          {/* Subtle Ambient Emerald Aura behind the spinner */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />

          {/* Central Modal Content */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full px-4">
            
            {/* Default Clean Segmented Radial Spinner (Brand Emerald) */}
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

            {/* Operation Title (e.g. "Syncing daily schedules & pending tasks...", "Adding livestock...", etc.) */}
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight mt-6 text-center leading-snug">
              {loadingState.message || 'Processing farm action...'}
            </h3>

            {/* Sub-Message */}
            {loadingState.subMessage && (
              <p className="text-xs text-stone-300/90 mt-1 max-w-xs text-center leading-relaxed font-normal">
                {loadingState.subMessage}
              </p>
            )}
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
