import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { AlertTriangle, Trash2, X, RotateCcw } from 'lucide-react';
import { useActionLoading } from './ActionLoadingContext';

export interface ConfirmDialogOptions {
  title?: string;
  message?: string;
  itemName?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  isUser?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void | Promise<void>;
}

interface ConfirmDialogContextType {
  confirmDelete: (options: ConfirmDialogOptions) => void;
  closeConfirm: () => void;
}

const ConfirmDialogContext = createContext<ConfirmDialogContextType | undefined>(undefined);

export const ConfirmDialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dialogOptions, setDialogOptions] = useState<ConfirmDialogOptions | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  const confirmDelete = useCallback((options: ConfirmDialogOptions) => {
    setDialogOptions(options);
    setIsOpen(true);
    setIsProcessing(false);
  }, []);

  const closeConfirm = useCallback(async () => {
    if (isProcessing) return;
    setIsOpen(false);
    setDialogOptions(null);
  }, [isProcessing]);

  const handleCancelClick = async () => {
    if (isProcessing) return;
    if (dialogOptions?.onCancel) {
      try {
        setIsProcessing(true);
        await dialogOptions.onCancel();
      } catch (err) {
        console.error('Error in dialog onCancel handler:', err);
      } finally {
        setIsProcessing(false);
      }
    }
    setIsOpen(false);
    setDialogOptions(null);
  };

  // Focus cancel button on open so accidental Enter won't delete
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        cancelButtonRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Escape key support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isProcessing) {
        closeConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isProcessing, closeConfirm]);

  const { runWithLoading } = useActionLoading();

  const handleConfirmAction = async () => {
    if (!dialogOptions || isProcessing) return;
    const targetOptions = dialogOptions;
    const itemName = targetOptions.itemName ? ` "${targetOptions.itemName}"` : '';
    const label = targetOptions.title || 'Deleting record...';
    try {
      setIsProcessing(true);
      setIsOpen(false);
      await runWithLoading(
        async () => {
          await targetOptions.onConfirm();
        },
        label.replace(/\?$/, '...'),
        `Removing${itemName} from farm database`
      );
      setDialogOptions(null);
    } catch (error) {
      console.error('Error during confirmed deletion:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const isUserDialog = dialogOptions?.isUser || (dialogOptions?.title && dialogOptions.title.toLowerCase().includes('user'));
  const defaultTitle = isUserDialog ? 'Delete User?' : 'Delete Record?';
  const defaultMessage = isUserDialog
    ? 'Are you sure you want to delete this user? This action cannot be undone.'
    : 'Are you sure you want to delete this record? This action cannot be undone.';

  return (
    <ConfirmDialogContext.Provider value={{ confirmDelete, closeConfirm }}>
      {children}
      {isOpen && dialogOptions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden p-6 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header / Icon */}
            <div className="flex items-start gap-4">
              <div className="shrink-0 w-11 h-11 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-200 dark:border-rose-900/40">
                <AlertTriangle className="w-5 h-5 animate-pulse" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id="confirm-dialog-title"
                    className="text-lg font-bold text-stone-900 dark:text-stone-100 leading-snug"
                  >
                    {dialogOptions.title || defaultTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={closeConfirm}
                    disabled={isProcessing}
                    className="p-1 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-50"
                    aria-label="Close dialog"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {dialogOptions.itemName && (
                  <div className="mt-2 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800/80 border border-stone-200/80 dark:border-stone-700/60 inline-flex items-center gap-1.5 max-w-full">
                    <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                      {dialogOptions.itemName}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Warning Message */}
            <div className="mt-4 text-sm text-stone-600 dark:text-stone-300 leading-relaxed bg-stone-50 dark:bg-stone-800/50 p-3.5 rounded-xl border border-stone-200/60 dark:border-stone-800">
              <p>
                {dialogOptions.message || defaultMessage}
              </p>
            </div>

            {/* Action Buttons: Cancel / Back to Farm and Confirm Delete */}
            <div className="mt-6 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                ref={cancelButtonRef}
                type="button"
                id="btn-cancel-or-back-to-farm"
                onClick={handleCancelClick}
                disabled={isProcessing}
                className={`w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer border text-center flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                  (dialogOptions.cancelText && dialogOptions.cancelText.toLowerCase().includes('back to'))
                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800/80 font-semibold'
                    : 'text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 border-stone-200/60 dark:border-stone-700/60'
                }`}
              >
                {(dialogOptions.cancelText && dialogOptions.cancelText.toLowerCase().includes('back to')) && <RotateCcw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                <span>{dialogOptions.cancelText || 'Cancel'}</span>
              </button>

              <button
                type="button"
                id="btn-confirm-delete-action"
                onClick={handleConfirmAction}
                disabled={isProcessing}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>{dialogOptions.confirmText || 'Delete'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmDialogContext.Provider>
  );
};

export const useConfirmDialog = () => {
  const context = useContext(ConfirmDialogContext);
  if (!context) {
    throw new Error('useConfirmDialog must be used within a ConfirmDialogProvider');
  }
  return context;
};
