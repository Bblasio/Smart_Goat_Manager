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
  ArrowRight,
  ShieldCheck,
  Briefcase,
  UserCheck
} from 'lucide-react';

export const AuthView: React.FC = () => {
  const { login, resetPassword, farmName: contextFarmName, enterDemoMode, setActiveRole, setActiveStaffUser, workers } = useFarm();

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
      setErrorMsg('Please enter both your staff username/email and password.');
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
                error: 'Authentication request timed out. Please check your network connection and retry.',
              }),
            12000
          )
        ),
      ]);

      if (!res.success) {
        if (!cleanId.includes('@')) {
          const retryRes = await login(`${cleanId.toLowerCase()}@farm.com`, password);
          if (retryRes.success) {
            setInfoMsg('Staff credentials verified! Opening system...');
            return;
          }
        }
        setErrorMsg(res.error || 'Invalid login details');
        setIsLoading(false);
      } else {
        setInfoMsg('Staff credentials verified! Opening system...');
      }
    } catch (err: any) {
      setErrorMsg('Invalid login details');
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
      {/* LEFT COLUMN: FULL SCREEN GOAT HERO (WELL-ARRANGED, 100% VISIBLE)          */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-1/2 xl:w-7/12 h-80 sm:h-96 lg:h-full relative overflow-hidden bg-gradient-to-br from-stone-900 via-emerald-950 to-stone-950 flex items-center justify-center p-4 sm:p-8 lg:p-10 shrink-0">
        <img
          src="/app.png"
          alt="Lula Farm SGM System Goat"
          className="w-full h-full max-h-full max-w-full object-contain object-center drop-shadow-2xl"
        />
      </div>

      {/* ========================================================================= */}
      {/* RIGHT COLUMN: FULL SCREEN POS STAFF SIGN IN FORM                          */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-1/2 xl:w-5/12 flex-1 flex flex-col justify-center px-6 py-8 sm:px-12 sm:py-12 lg:px-12 xl:px-16 bg-white dark:bg-stone-900 overflow-y-auto transition-colors">
        
        <div className="max-w-md w-full mx-auto my-auto space-y-6">
          
          {/* Header */}
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-emerald-800 dark:text-emerald-400 tracking-tight">
              Lula Farm SGM System
            </h1>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight pt-0.5">
              Sign in
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
              Enter your staff credentials to open the system.
            </p>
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
          {/* SIGN IN FORM (STAFF LOGIN ONLY - NO ACCOUNT CREATION)     */}
          {/* ========================================================= */}
          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {/* Username or Email Input Field */}
              <div>
                <label
                  htmlFor="input-staff-identifier"
                  className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  Username or email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="input-staff-identifier"
                    type="text"
                    placeholder="e.g. farm@gmail.com"
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    required
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-800/80 text-stone-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white dark:focus:bg-stone-850 transition-all placeholder:text-stone-400 shadow-2xs"
                  />
                </div>
              </div>

              {/* Password Input Field */}
              <div>
                <label
                  htmlFor="input-staff-password"
                  className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5"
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
                    placeholder="••••••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-800/80 text-stone-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white dark:focus:bg-stone-850 transition-all placeholder:text-stone-400 shadow-2xs font-mono"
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
                <label className="flex items-center gap-2 cursor-pointer select-none text-stone-600 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={e => setRememberDevice(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                  />
                  <span className="font-medium">Remember this device</span>
                </label>

                <button
                  type="button"
                  id="btn-staff-forgot-password"
                  onClick={() => {
                    setMode('reset');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              {/* Big Green POS Sign In Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  id="btn-staff-sign-in"
                  disabled={isLoading}
                  className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-sm sm:text-base shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-white" />
                      <span>Verifying credentials...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {/* Direct Role Access (RBAC) */}
              <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 text-center">
                  Direct Role Access &amp; Testing
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      enterDemoMode();
                      setActiveRole('Owner');
                      setActiveStaffUser(null);
                    }}
                    className="p-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/70 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 text-left transition-all cursor-pointer group shadow-2xs"
                    title="Direct use as Farm Owner (Admin)"
                  >
                    <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300 font-bold text-xs">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Owner</span>
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-tight">
                      Full system access &amp; staff management
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      enterDemoMode();
                      setActiveRole('Manager');
                      setActiveStaffUser(null);
                    }}
                    className="p-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-left transition-all cursor-pointer group shadow-2xs"
                    title="Direct use as Farm Manager"
                  >
                    <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 font-bold text-xs">
                      <Briefcase className="w-3.5 h-3.5 shrink-0" />
                      <span>Manager</span>
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-tight">
                      Daily ops, supervision &amp; reports
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      enterDemoMode();
                      setActiveRole('Staff');
                      const sampleStaff = workers && workers.length > 0 ? workers.find(w => w.role === 'Staff') || workers[0] : null;
                      setActiveStaffUser(sampleStaff || null);
                    }}
                    className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-left transition-all cursor-pointer group shadow-2xs"
                    title="Direct use as Farm Staff Operator"
                  >
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Staff</span>
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-tight">
                      Simplified tasks, herd care &amp; logs
                    </p>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* Password Reset Mode */
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label
                  htmlFor="input-reset-email"
                  className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  Staff email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="input-reset-email"
                    type="email"
                    placeholder="staff@farm.com"
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    required
                    className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-800/80 text-stone-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-all placeholder:text-stone-400"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="submit"
                  id="btn-submit-reset"
                  disabled={isLoading}
                  className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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

      </div>

    </div>
  );
};
