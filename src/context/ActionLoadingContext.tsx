import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { FullScreenLoader } from '../components/loaders';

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
        <FullScreenLoader
          variant="action"
          message={loadingState.message}
          subMessage={loadingState.subMessage}
        />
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
