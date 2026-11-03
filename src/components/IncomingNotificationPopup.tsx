import React, { useEffect } from 'react';
import { Bell, X } from 'lucide-react';
import { RoleFarmAlert } from '../utils/notificationHelper';

interface IncomingNotificationPopupProps {
  notification: RoleFarmAlert | null;
  onClose: () => void;
  onOpenCenter: () => void;
}

export const IncomingNotificationPopup: React.FC<IncomingNotificationPopupProps> = ({
  notification,
  onClose,
  onOpenCenter,
}) => {
  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => {
      onClose();
    }, 6000);
    return () => clearTimeout(timer);
  }, [notification, onClose]);

  if (!notification) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="fixed top-4 right-4 z-50 max-w-sm w-full mx-auto sm:mx-0 p-4 bg-white dark:bg-[#151514] border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl animate-in slide-in-from-top-4 fade-in duration-300 transition-all text-gray-900 dark:text-gray-100"
    >
      <div className="flex items-start gap-3">
        {/* Dark green badge icon */}
        <div className="w-10 h-10 rounded-xl bg-[#0e382c] text-white flex items-center justify-center shrink-0 shadow-xs">
          <Bell className="w-5 h-5 stroke-[2]" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {notification.category}
            </span>
            <span className="text-[10px] text-gray-400 font-mono">
              {notification.timestamp ? notification.timestamp.split('•')[1] || notification.timestamp : 'Just now'}
            </span>
          </div>

          <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-tight mt-0.5">
            {notification.title}
          </h4>

          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 line-clamp-2 leading-relaxed">
            {notification.description}
          </p>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCenter();
              }}
              className="px-2.5 py-1 bg-[#0e382c] hover:bg-[#09261e] text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer shadow-2xs"
            >
              Open Notification Center
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 text-[11px] font-medium transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-md transition-colors cursor-pointer"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
