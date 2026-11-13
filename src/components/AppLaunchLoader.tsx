import React, { useState, useEffect } from 'react';
import { FullScreenLoader } from './loaders';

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
    <FullScreenLoader
      variant={isNavigation ? 'navigation' : 'boot'}
      message={statusMessage || steps[currentStepIndex]}
      isFadingOut={isFadingOut}
    />
  );
};
