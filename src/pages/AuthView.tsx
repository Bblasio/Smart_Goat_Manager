import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  User,
  Lock,
  Mail,
  ArrowRight,
} from 'lucide-react';

interface AuthViewProps {
  onLoginSuccess?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onLoginSuccess }) => {
  const { login, resetPassword, farmName: contextFarmName } = useFarm();

  // Mode: Only 'login' and 'reset' (Self-registration is strictly disabled; accounts are provisioned directly in database)
  const [mode, setMode] = useState<'login' | 'reset'>('login');

  // Form Fields
  const [identifier, setIdentifier] = useState(() => {
    try {
      return localStorage.getItem('sgm_saved_staff_id') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);

  // Feedback states
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const displayFarmName = contextFarmName && contextFarmName !== 'Smart Goat Farm' ? contextFarmName : 'Lula Farm';

  useEffect(() => {
    try {
      if (localStorage.getItem('sgm_session_expired') === 'true') {
        setErrorMsg('You were automatically logged out after 10 minutes of inactivity for security. Please sign in to resume.');
        localStorage.removeItem('sgm_session_expired');
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (rememberDevice && identifier.trim()) {
      try {
        localStorage.setItem('sgm_saved_staff_id', identifier.trim());
      } catch {
        // ignore
      }
    }
  }, [rememberDevice, identifier]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      setErrorMsg('Invalid login details, contact the admin');
      return;
    }

    setIsLoading(true);

    try {
      const res = await Promise.race([
        login(cleanId, password),
        new Promise<{ success: boolean; error?: string }>(resolve =>
          setTimeout(
            () =>
              resolve({
                success: false,
                error: 'Invalid login details, contact the admin',
              }),
            12000
          )
        ),
      ]);

      if (!res.success) {
        if (!cleanId.includes('@') && !res.error?.includes('deleted')) {
          const retryRes = await login(`${cleanId.toLowerCase()}@farm.com`, password);
          if (retryRes.success) {
            setInfoMsg('Staff credentials verified! Opening dashboard...');
            if (onLoginSuccess) {
              onLoginSuccess();
            }
            return;
          }
        }
        setErrorMsg(res.error || 'Invalid login details, contact the admin');
        setIsLoading(false);
      } else {
        setInfoMsg('Staff credentials verified! Opening dashboard...');
        if (onLoginSuccess) {
          onLoginSuccess();
        }
      }
    } catch {
      setErrorMsg('Invalid login details, contact the admin');
      setIsLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMsg('Please enter your registered staff email address.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetPassword(cleanId);
      if (res.success) {
        setInfoMsg('Password recovery instructions sent to your email address.');
        setTimeout(() => {
          setMode('login');
          setInfoMsg('');
        }, 2800);
      } else {
        setErrorMsg(res.error || 'Unable to send password reset email. Contact your farm administrator.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send password reset instructions.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen h-screen w-full flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-white dark:bg-stone-900 select-none">
      
      {/* ========================================================================= */}
      {/* LEFT COLUMN: HERO GOAT PHOTO WITH OVERLAY WRITINGS                        */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-1/2 xl:w-7/12 h-80 sm:h-96 lg:h-full relative overflow-hidden bg-stone-900 shrink-0">
        <img
          src="/landing.jpg"
          alt="Smart Goat Management System"
          className="w-full h-full object-cover object-center"
        />
        {/* Subtle dark gradient overlay at bottom for maximum legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/30 to-transparent pointer-events-none" />

        {/* Text overlay on photo: SMART GOAT MANAGEMENT SYSTEM & Healthy goats... */}
        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10 lg:p-12 xl:p-16 text-white z-10 space-y-3">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-stone-200 drop-shadow-sm">
            SMART GOAT MANAGEMENT SYSTEM
          </p>
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-white leading-tight tracking-tight drop-shadow-md max-w-xl">
            Healthy goats, higher productivity, a sustainable future
          </h2>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT COLUMN: LOGIN FORM                                                  */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-1/2 xl:w-5/12 flex-1 flex flex-col justify-between px-6 py-8 sm:px-12 sm:py-12 lg:px-12 xl:px-16 bg-white dark:bg-stone-900 overflow-y-auto transition-colors">
        
        <div className="max-w-md w-full mx-auto my-auto space-y-6 pt-4">
          
          {/* Header */}
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400">
              WELCOME BACK
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#00684A] dark:text-emerald-400 tracking-tight leading-tight pt-1">
              Lula SGM<br />System
            </h1>
            <div className="pt-4">
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight">
                Sign in
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 pt-1">
                Enter your credentials to access your farm management system.
              </p>
            </div>
          </div>

          {/* Error Notification */}
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs rounded-xl flex items-start gap-2.5 animate-in fade-in duration-200 shadow-2xs">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{errorMsg}</div>
            </div>
          )}

          {/* Success Info Notification */}
          {infoMsg && (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs rounded-xl flex items-center gap-2.5 animate-in fade-in duration-200 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-medium">{infoMsg}</span>
            </div>
          )}

          {/* ========================================================= */}
          {/* SIGN IN FORM                                              */}
          {/* ========================================================= */}
          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {/* Email Address Input Field */}
              <div>
                <label
                  htmlFor="input-staff-identifier"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="input-staff-identifier"
                    type="text"
                    placeholder="Enter your email address"
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    required
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F8FAF9] dark:bg-stone-800/80 text-stone-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00684A] focus:bg-white dark:focus:bg-stone-850 transition-all placeholder:text-stone-400 shadow-2xs"
                  />
                </div>
              </div>

              {/* Password Input Field */}
              <div>
                <label
                  htmlFor="input-staff-password"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="input-staff-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F8FAF9] dark:bg-stone-800/80 text-stone-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00684A] focus:bg-white dark:focus:bg-stone-850 transition-all placeholder:text-stone-400 shadow-2xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Options Row: Remember Device & Forgot Password */}
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={e => setRememberDevice(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 text-[#00684A] focus:ring-[#00684A] cursor-pointer accent-[#00684A]"
                  />
                  <span>Remember this device</span>
                </label>

                <button
                  type="button"
                  id="btn-staff-forgot-password"
                  onClick={() => {
                    setMode('reset');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="font-medium text-[#00684A] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              {/* Green Sign In Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  id="btn-staff-sign-in"
                  disabled={isLoading}
                  className="w-full py-3 px-5 rounded-lg bg-[#00684A] hover:bg-[#00523a] active:bg-[#00402d] text-white font-medium text-sm sm:text-base shadow-xs hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-white" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* Password Reset Mode */
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label
                  htmlFor="input-reset-email"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="input-reset-email"
                    type="email"
                    placeholder="Enter your email address"
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    required
                    className="w-full pl-10 pr-3.5 py-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F8FAF9] dark:bg-stone-800 text-stone-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00684A] transition-all placeholder:text-stone-400"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  id="btn-submit-reset"
                  disabled={isLoading}
                  className="w-full py-3 px-5 rounded-lg bg-[#00684A] hover:bg-[#00523a] text-white font-medium text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isLoading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                  <span>Send Password Reset Instructions</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="w-full py-2.5 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}

        </div>

        {/* Footer */}
        <div className="w-full text-center text-xs text-stone-400 dark:text-stone-500 py-4 mt-auto">
          © 2026 Lula Farm
        </div>

      </div>

    </div>
  );
};
