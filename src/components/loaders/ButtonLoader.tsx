import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonSpinnerProps {
  className?: string;
}

export const ButtonSpinner: React.FC<ButtonSpinnerProps> = ({ className = 'w-4 h-4' }) => (
  <Loader2 className={`animate-spin-calibrated shrink-0 ${className}`} aria-hidden="true" />
);

export interface ButtonLoaderProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  loadingText?: string;
  icon?: React.ReactNode;
  spinnerClassName?: string;
}

export const ButtonLoader: React.FC<ButtonLoaderProps> = ({
  isLoading = false,
  loadingText,
  icon,
  spinnerClassName = 'w-4 h-4',
  disabled,
  children,
  className = '',
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {isLoading ? (
        <>
          <ButtonSpinner className={spinnerClassName} />
          <span>{loadingText ?? children}</span>
        </>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
};
