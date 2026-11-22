import { useState, useEffect, useCallback, useRef } from 'react';

interface RemoteVersionManifest {
  buildId?: string;
  builtAt?: string;
  version?: string;
}

const POLL_INTERVAL_MS = 3 * 60 * 1000; // Check every 3 minutes while open
const MIN_CHECK_GAP_MS = 30 * 1000; // Throttle focus/visibility checks to 30s
const INITIAL_DELAY_MS = 15 * 1000; // Wait 15s after initial boot

export interface AppUpdateState {
  updateAvailable: boolean;
  isUpdating: boolean;
  currentVersion: string;
  latestVersion: string | null;
  latestBuiltAt: string | null;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  checkNow: () => Promise<void>;
}

/**
 * Checks `/version.json` (generated automatically on every `npm run build`)
 * and Service Worker registrations to notify open browser sessions when a newer version is live.
 */
export function useAppUpdateCheck(): AppUpdateState {
  const [availableBuildId, setAvailableBuildId] = useState<string | null>(null);
  const [dismissedBuildId, setDismissedBuildId] = useState<string | null>(null);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [latestBuiltAt, setLatestBuiltAt] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const lastCheckedRef = useRef<number>(0);
  const currentVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.5.1';
  const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : `v${currentVersion}-dev`;

  const checkForUpdate = useCallback(
    async (force = false) => {
      if (!import.meta.env.PROD && !force) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      const now = Date.now();
      if (!force && now - lastCheckedRef.current < MIN_CHECK_GAP_MS) {
        return;
      }
      lastCheckedRef.current = now;

      // Also ask any active PWA Service Worker to check for updates in the background
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            reg.update().catch(() => {});
            if (reg.waiting) {
              setAvailableBuildId(prev => prev || `sw-waiting-${now}`);
            }
          }
        } catch {
          // Ignore service worker lookup errors
        }
      }

      try {
        const res = await fetch(`/version.json?t=${now}`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });
        if (!res.ok) return;

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;

        const data = (await res.json()) as RemoteVersionManifest;
        const remoteId = typeof data?.buildId === 'string' ? data.buildId.trim() : '';
        const remoteVer = typeof data?.version === 'string' ? data.version.trim() : '';

        const versionChanged = Boolean(remoteVer && remoteVer !== currentVersion);
        const buildChanged = Boolean(remoteId && currentBuildId && remoteId !== currentBuildId);

        if (versionChanged || buildChanged) {
          setAvailableBuildId(remoteId || remoteVer);
          setLatestVersion(remoteVer || null);
          setLatestBuiltAt(typeof data.builtAt === 'string' ? data.builtAt : null);
        }
      } catch {
        // Silent fail when offline or temporarily unreachable
      }
    },
    [currentBuildId, currentVersion]
  );

  useEffect(() => {
    if (!import.meta.env.PROD) {
      // Allow testing the banner in dev via console: window.dispatchEvent(new CustomEvent('sgm:simulate-update'))
      const onSimulate = () => {
        setAvailableBuildId(`preview-${Date.now()}`);
        setLatestVersion(currentVersion);
        setLatestBuiltAt(new Date().toISOString());
      };
      window.addEventListener('sgm:simulate-update', onSimulate);
      return () => window.removeEventListener('sgm:simulate-update', onSimulate);
    }

    const initialTimer = window.setTimeout(() => {
      checkForUpdate(false);
    }, INITIAL_DELAY_MS);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForUpdate(false);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate(false);
      }
    };

    const handleFocus = () => {
      checkForUpdate(false);
    };

    const handleOnline = () => {
      checkForUpdate(true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    // Watch Service Worker update lifecycle in PWA mode
    let swReg: ServiceWorkerRegistration | undefined;
    const handleUpdateFound = () => {
      const installing = swReg?.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          setAvailableBuildId(prev => prev || `sw-update-${Date.now()}`);
        }
      });
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then(reg => {
          if (!reg) return;
          swReg = reg;
          if (reg.waiting) {
            setAvailableBuildId(prev => prev || `sw-waiting-${Date.now()}`);
          }
          reg.addEventListener('updatefound', handleUpdateFound);
        })
        .catch(() => {});
    }

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      if (swReg) {
        swReg.removeEventListener('updatefound', handleUpdateFound);
      }
    };
  }, [checkForUpdate]);

  const applyUpdate = useCallback(async () => {
    setIsUpdating(true);
    try {
      // Clear browser caches so the reload fetches the brand-new HTML & JS chunks
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }

      // Activate any waiting Service Worker cleanly
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async reg => {
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            try {
              await reg.update();
            } catch {
              // ignore
            }
          })
        );
      }
    } catch {
      // Proceed to reload even if cache cleanup throws
    }

    window.location.reload();
  }, []);

  const dismissUpdate = useCallback(() => {
    if (availableBuildId) {
      setDismissedBuildId(availableBuildId);
    }
  }, [availableBuildId]);

  const checkNow = useCallback(async () => {
    await checkForUpdate(true);
  }, [checkForUpdate]);

  const updateAvailable = Boolean(availableBuildId && availableBuildId !== dismissedBuildId);

  return {
    updateAvailable,
    isUpdating,
    currentVersion,
    latestVersion,
    latestBuiltAt,
    applyUpdate,
    dismissUpdate,
    checkNow,
  };
}
