import { useState, useRef, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  AlertCircle,
  User,
  Lock,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Phone,
  KeyRound,
  Copy,
  Check,
  Unlock,
} from 'lucide-react';
import { useBilling } from '../context/useBilling';
import {
  authenticateStaffMember,
  isRecoveryPhoneMatch,
  normalizePhoneDigits,
  DEFAULT_ADMIN_USER,
  DEFAULT_ADMIN_PASS,
} from '../utils/staffConfig';
import logo1 from '../assets/Logo/Logo_1.png';

const REMEMBER_KEY = 'bk_remember_user';

type FocusedField = 'username' | 'password' | null;
type AuthMode = 'signin' | 'recovery';

interface LoginPageProps {
  onLogin: () => void;
}

export default function LoginPage({ onLogin }: LoginPageProps) {
  const { storeSettings, staffList, setCurrentUser, recoverMasterAccess } = useBilling();
  const displayStoreName = (storeSettings?.storeName || 'Broasted Kozhi').trim();
  const formattedAddress = (storeSettings?.address || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(', ');
  const rawPhone = (storeSettings?.phone || '').trim();
  const digitsOnly = rawPhone.replace(/\D/g, '');
  const formattedPhone = !rawPhone
    ? ''
    : rawPhone.startsWith('+')
    ? rawPhone
    : digitsOnly.length === 10
    ? `+91 ${digitsOnly.slice(0, 5)} ${digitsOnly.slice(5)}`
    : rawPhone;
  const lowerAddr = formattedAddress.toLowerCase();
  const terminalLabel = lowerAddr.includes('villianur')
    ? 'Villianur Terminal'
    : lowerAddr.includes('pondicherry') || lowerAddr.includes('puducherry')
    ? 'Puducherry Terminal'
    : `${displayStoreName} Terminal`;

  const [username, setUsername] = useState<string>(() => {
    try {
      return localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_KEY));
    } catch {
      return false;
    }
  });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [errorReason, setErrorReason] = useState('');
  const [shakeError, setShakeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [signedInName, setSignedInName] = useState('');
  const [focusedField, setFocusedField] = useState<FocusedField>(null);
  const [animKey, setAnimKey] = useState(0);
  const [spinReplay, setSpinReplay] = useState(false);

  // Emergency / Master Recovery via Phone Number
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [recoveryPass, setRecoveryPass] = useState('');
  const [showRecoveryPass, setShowRecoveryPass] = useState(true);
  const [copiedDefault, setCopiedDefault] = useState(false);
  const recoveryPassInputRef = useRef<HTMLInputElement | null>(null);

  const phoneDigitsCount = normalizePhoneDigits(recoveryPhone).length;
  const phoneVerified = isRecoveryPhoneMatch(recoveryPhone, storeSettings?.phone);

  const openRecoveryMode = () => {
    setError('');
    setErrorReason('');
    setRecoveryPhone('');
    setRecoveryPass('');
    setShowRecoveryPass(true);
    setAuthMode('recovery');
  };

  const backToSignIn = () => {
    setError('');
    setErrorReason('');
    setAuthMode('signin');
  };

  const triggerReplay = () => {
    setSpinReplay(true);
    setAnimKey((k) => k + 1);
    setTimeout(() => setSpinReplay(false), 550);
  };

  const triggerError = (msg: string, reason = '') => {
    setError(msg);
    setErrorReason(reason);
    setShakeError(true);
    setTimeout(() => setShakeError(false), 450);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setErrorReason('');
    if (!username.trim() || !password) {
      triggerError('Please enter both username and password.', 'missing');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      const auth = authenticateStaffMember(staffList, username, password);
      if (auth.ok) {
        const cleanUser = auth.staff.username || username.trim();
        try {
          if (rememberMe) {
            localStorage.setItem(REMEMBER_KEY, cleanUser);
          } else {
            localStorage.removeItem(REMEMBER_KEY);
          }
        } catch {
          // ignore
        }
        setCurrentUser({
          id: auth.staff.id,
          name: auth.staff.name,
          username: cleanUser,
          role: auth.staff.role,
          shift: auth.staff.shift,
          status: auth.staff.status,
        });
        setSignedInName(auth.staff.name);
        setLoginSuccess(true);
        localStorage.setItem('bk_auth', '1');
        setTimeout(() => {
          onLogin();
        }, 420);
      } else {
        setLoading(false);
        triggerError(
          auth.message || 'Invalid username or password. Please try again.',
          auth.reason || 'invalid'
        );
      }
    }, 520);
  };

  const handleRecoveryPhoneChange = (val: string) => {
    const digitsOnlyVal = String(val || '').replace(/\D/g, '');
    const cleanPhone =
      digitsOnlyVal.length > 10 && digitsOnlyVal.startsWith('91')
        ? digitsOnlyVal.slice(2, 12)
        : digitsOnlyVal.slice(0, 10);

    setRecoveryPhone(cleanPhone);
    setError('');
    setErrorReason('');
    if (isRecoveryPhoneMatch(cleanPhone, storeSettings?.phone)) {
      setRecoveryPass(DEFAULT_ADMIN_PASS);
      setShowRecoveryPass(true);
      setTimeout(() => {
        recoveryPassInputRef.current?.focus();
      }, 120);
    } else if (recoveryPass) {
      setRecoveryPass('');
    }
  };

  const handleRecoverySubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setErrorReason('');

    if (!phoneVerified) {
      triggerError('Please enter the registered owner recovery phone number.', 'recovery');
      return;
    }

    const enteredPass = recoveryPass || DEFAULT_ADMIN_PASS;
    if (enteredPass !== DEFAULT_ADMIN_PASS) {
      triggerError('Password does not match the revealed default password.', 'recovery');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const recovered = recoverMasterAccess();
      const cleanUser = recovered?.username || DEFAULT_ADMIN_USER;
      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_KEY, cleanUser);
        }
      } catch {
        // ignore
      }
      setSignedInName(recovered?.name || 'Admin Manager');
      setLoginSuccess(true);
      localStorage.setItem('bk_auth', '1');
      setTimeout(() => {
        onLogin();
      }, 450);
    }, 450);
  };

  return (
    <div className="min-h-screen w-screen flex bg-white overflow-hidden select-none">
      {/* ── LEFT PANEL: Clean Sign-In Form ── */}
      <div
        key={`left-${animKey}`}
        className="w-full lg:w-[47%] flex flex-col justify-between px-6 sm:px-12 xl:px-16 py-7 bg-white relative z-20"
      >
        {/* Top Bar: Brand + Replay Animation */}
        <div className="flex items-center justify-between gap-3 animate-login-left">
          <div className="flex items-center gap-3.5">
            <div className="relative">
              <div className="absolute -inset-1.5 rounded-2xl bg-gradient-to-tr from-bk-red/25 via-bk-gold/30 to-bk-red/20 blur-md opacity-80 animate-pulse" />
              <div className="relative w-12 h-12 rounded-2xl bg-white shadow-md border border-bk-gold/40 flex items-center justify-center p-1.5">
                <img
                  src={logo1}
                  alt="Broasted Kozhi"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-bk-charcoal leading-none">
                {displayStoreName === 'Broasted Kozhi' ? (
                  <>
                    Broasted <span className="text-bk-red">Kozhi</span>
                  </>
                ) : (
                  displayStoreName
                )}
              </h1>
              <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-gray-400 mt-1">
                Unified POS, Billing &amp; Analytics
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={triggerReplay}
            title="Replay entrance animation"
            className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-bk-charcoal/70 hover:text-bk-red bg-[#fdf8f0] hover:bg-red-50 border border-bk-gold/40 hover:border-bk-red/40 px-3 py-1.5 rounded-xl transition-all duration-200 active:scale-95 shadow-2xs"
          >
            <RotateCcw
              size={13}
              className={`transition-transform duration-500 ${spinReplay ? '-rotate-360' : ''}`}
            />
            <span>Replay Animation</span>
          </button>
        </div>

        {/* Center Sign-In / Owner Phone Recovery Box */}
        <div className="w-full max-w-[390px] mx-auto my-auto py-6">
          {authMode === 'signin' ? (
            <div key="signin-pane" className="animate-fadeSlideUp">
              <div
                className="mb-7 animate-login-left"
                style={{ animationDelay: '70ms' }}
              >
                <h2 className="text-3xl font-black text-bk-charcoal tracking-tight">
                  Sign In
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-1.5">
                  Please enter your credentials to access your store terminal.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className={`space-y-4 ${shakeError ? 'animate-shake' : ''}`}
                noValidate
              >
                {/* Username Field */}
                <div
                  className="animate-login-left"
                  style={{ animationDelay: '130ms' }}
                >
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-bk-charcoal/80 mb-1.5"
                  >
                    Username / Staff ID
                  </label>
                  <div className="relative flex items-center">
                    <User
                      size={17}
                      className={`absolute left-3.5 transition-colors duration-200 pointer-events-none ${
                        focusedField === 'username' ? 'text-bk-red' : 'text-gray-400'
                      }`}
                    />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onFocus={() => setFocusedField('username')}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setError('');
                        setErrorReason('');
                      }}
                      placeholder="Enter your Username / Staff ID"
                      className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-3 text-sm font-medium text-bk-charcoal bg-white shadow-2xs outline-none focus:border-bk-red focus:ring-4 focus:ring-bk-red/10 transition-all placeholder:text-gray-400"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div
                  className="animate-login-left"
                  style={{ animationDelay: '190ms' }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-bold text-bk-charcoal/80"
                    >
                      Password / PIN
                    </label>
                    <button
                      type="button"
                      onClick={openRecoveryMode}
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-bk-red hover:text-bk-red-dark hover:underline transition cursor-pointer"
                    >
                      <Phone size={11} />
                      <span>Phone Recovery / Unlock</span>
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <Lock
                      size={17}
                      className={`absolute left-3.5 transition-colors duration-200 pointer-events-none ${
                        focusedField === 'password' ? 'text-bk-red' : 'text-gray-400'
                      }`}
                    />
                    <input
                      id="login-password"
                      type={showPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError('');
                        setErrorReason('');
                      }}
                      placeholder="Enter your password"
                      className="w-full border border-gray-200 rounded-xl pl-10 pr-11 py-3 text-sm font-medium text-bk-charcoal bg-white shadow-2xs outline-none focus:border-bk-red focus:ring-4 focus:ring-bk-red/10 transition-all placeholder:text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3.5 text-gray-400 hover:text-bk-red transition p-0.5 rounded-md cursor-pointer"
                      tabIndex={-1}
                      title={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Row */}
                <div
                  className="flex items-center justify-between pt-0.5 animate-login-left"
                  style={{ animationDelay: '240ms' }}
                >
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-bk-charcoal/75 hover:text-bk-charcoal">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300 accent-bk-red cursor-pointer"
                    />
                    <span>Remember me</span>
                  </label>
                  <span className="text-[11px] font-bold text-bk-red/80">
                    {terminalLabel}
                  </span>
                </div>

                {/* Error Alert (with One-Click Unlock CTA when On Leave) */}
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded-xl animate-fadeSlideUp space-y-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={15} className="shrink-0 text-red-600" />
                      <span>{error}</span>
                    </div>
                    {errorReason === 'on_leave' && (
                      <button
                        type="button"
                        onClick={openRecoveryMode}
                        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-gradient-to-r from-[#2A1B1B] to-[#3d2020] text-[#FFC72C] hover:text-white text-[11px] font-extrabold shadow-xs transition active:scale-95 cursor-pointer"
                      >
                        <Unlock size={13} />
                        <span>Unlock with Recovery Phone Number →</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Submit Button */}
                <div
                  className="pt-1 animate-login-left"
                  style={{ animationDelay: '290ms' }}
                >
                  <button
                    id="login-submit"
                    type="submit"
                    disabled={loading}
                    className={`btn-sheen w-full flex items-center justify-center gap-2 text-white font-extrabold text-sm py-3.5 rounded-xl shadow-lg transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-75 disabled:cursor-not-allowed group cursor-pointer ${
                      loginSuccess
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/30'
                        : 'bg-gradient-to-r from-[#E4212B] via-[#d91a24] to-[#B8151E] shadow-[0_8px_22px_rgba(228,33,43,0.34)] hover:shadow-[0_12px_28px_rgba(228,33,43,0.42)]'
                    }`}
                  >
                    {loginSuccess ? (
                      <>
                        <CheckCircle2 size={18} className="animate-pop-badge" />
                        <span>Welcome, {signedInName || displayStoreName}!</span>
                      </>
                    ) : loading ? (
                      <>
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-85"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v8z"
                          />
                        </svg>
                        <span>Verifying Terminal…</span>
                      </>
                    ) : (
                      <>
                        <span>Login</span>
                        <ArrowRight
                          size={17}
                          className="transition-transform duration-300 group-hover:translate-x-1"
                        />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div key="recovery-pane" className="animate-fadeSlideUp space-y-5">
              {/* Recovery Header */}
              <div>
                <button
                  type="button"
                  onClick={backToSignIn}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-bk-charcoal/70 hover:text-bk-red mb-4 transition cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back to Sign In</span>
                </button>

                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2A1B1B] to-[#4a2b2b] text-bk-gold flex items-center justify-center shadow-md shrink-0 border border-bk-gold/40">
                    <KeyRound size={20} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-bk-charcoal tracking-tight leading-tight">
                      Owner Recovery
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Enter owner phone number to reveal default password &amp; unlock access.
                    </p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleRecoverySubmit}
                className={`space-y-4 ${shakeError ? 'animate-shake' : ''}`}
                noValidate
              >
                {/* Recovery Phone Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="recovery-phone"
                      className="block text-xs font-bold text-bk-charcoal/80"
                    >
                      Registered Recovery Phone Number
                    </label>
                    <span
                      className={`text-[10.5px] font-extrabold ${
                        phoneVerified
                          ? 'text-emerald-600'
                          : phoneDigitsCount > 0
                          ? 'text-bk-gold-dark'
                          : 'text-gray-400'
                      }`}
                    >
                      {phoneVerified ? '✓ Verified Owner' : `${phoneDigitsCount}/10 digits`}
                    </span>
                  </div>

                  <div className="relative flex items-center">
                    <span className="absolute left-3 inline-flex items-center gap-1 text-xs font-extrabold text-bk-charcoal/70 bg-[#fff8ee] border border-bk-gold/40 px-2 py-1 rounded-lg pointer-events-none">
                      <Phone size={12} className="text-bk-red" />
                      +91
                    </span>
                    <input
                      id="recovery-phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={10}
                      autoFocus
                      value={recoveryPhone}
                      onChange={(e) => handleRecoveryPhoneChange(e.target.value)}
                      placeholder="Enter 10-digit owner phone"
                      className={`w-full rounded-xl pl-18 pr-10 py-3 text-sm font-bold text-bk-charcoal bg-white shadow-2xs outline-none transition-all placeholder:text-gray-400 placeholder:font-medium border ${
                        phoneVerified
                          ? 'border-emerald-500 ring-4 ring-emerald-500/15'
                          : 'border-gray-200 focus:border-bk-red focus:ring-4 focus:ring-bk-red/10'
                      }`}
                    />
                    {phoneVerified && (
                      <CheckCircle2
                        size={18}
                        className="absolute right-3.5 text-emerald-500 animate-pop-badge"
                      />
                    )}
                  </div>
                </div>

                {/* Animated Default Password Reveal Card (Expands Smoothly on Verified Phone) */}
                {phoneVerified && (
                  <div className="space-y-3 animate-fadeSlideUp">
                    <div
                      className="rounded-2xl p-4 text-white border border-emerald-400/50 shadow-lg space-y-3"
                      style={{
                        background:
                          'linear-gradient(145deg, #2A1B1B 0%, #3a2222 55%, #170d0e 100%)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 px-2.5 py-0.5 rounded-full">
                          <ShieldCheck size={12} /> Default Password Revealed
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator?.clipboard?.writeText) {
                              navigator.clipboard.writeText(DEFAULT_ADMIN_PASS).catch(() => {});
                            }
                            setCopiedDefault(true);
                            setTimeout(() => setCopiedDefault(false), 1500);
                          }}
                          className="inline-flex items-center gap-1 text-[10.5px] font-bold bg-white/10 hover:bg-white/20 text-bk-gold px-2.5 py-1 rounded-lg transition cursor-pointer"
                        >
                          {copiedDefault ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedDefault ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/10">
                          <p className="text-[9.5px] font-bold uppercase tracking-wider text-white/55">
                            Username
                          </p>
                          <p className="text-xs font-black text-white mt-0.5">
                            {DEFAULT_ADMIN_USER}
                          </p>
                        </div>
                        <div className="bg-emerald-500/15 rounded-xl px-3 py-2 border border-emerald-400/35">
                          <p className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-200/80">
                            Default Password
                          </p>
                          <p className="text-xs font-mono font-black text-[#FFC72C] mt-0.5">
                            {DEFAULT_ADMIN_PASS}
                          </p>
                        </div>
                      </div>

                      <p className="text-[11px] text-white/75 leading-snug">
                        Press <strong className="text-bk-gold">Enter</strong> or click{' '}
                        <strong>Unlock &amp; Login</strong> to restore Admin status and sign in.
                      </p>
                    </div>

                    {/* Password Field (Pre-filled & Focused for Instant Enter Login) */}
                    <div>
                      <label
                        htmlFor="recovery-password"
                        className="block text-xs font-bold text-bk-charcoal/80 mb-1.5"
                      >
                        Default Password (Ready to Login)
                      </label>
                      <div className="relative flex items-center">
                        <Lock
                          size={17}
                          className="absolute left-3.5 text-emerald-600 pointer-events-none"
                        />
                        <input
                          ref={recoveryPassInputRef}
                          id="recovery-password"
                          type={showRecoveryPass ? 'text' : 'password'}
                          value={recoveryPass}
                          onChange={(e) => {
                            setRecoveryPass(e.target.value);
                            setError('');
                          }}
                          placeholder="Enter revealed default password"
                          className="w-full border border-emerald-400 rounded-xl pl-10 pr-11 py-3 text-sm font-bold text-bk-charcoal bg-emerald-50/40 shadow-2xs outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/15 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRecoveryPass((v) => !v)}
                          className="absolute right-3.5 text-gray-500 hover:text-bk-red transition p-0.5 rounded-md cursor-pointer"
                          title={showRecoveryPass ? 'Hide password' : 'Show password'}
                        >
                          {showRecoveryPass ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded-xl animate-fadeSlideUp">
                    <AlertCircle size={15} className="shrink-0 text-red-600" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={`btn-sheen w-full flex items-center justify-center gap-2 text-white font-extrabold text-sm py-3.5 rounded-xl shadow-lg transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-75 group cursor-pointer ${
                    loginSuccess
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/30'
                      : phoneVerified
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-700 shadow-emerald-600/30'
                      : 'bg-gradient-to-r from-[#E4212B] via-[#d91a24] to-[#B8151E] shadow-[0_8px_22px_rgba(228,33,43,0.34)]'
                  }`}
                >
                  {loginSuccess ? (
                    <>
                      <CheckCircle2 size={18} className="animate-pop-badge" />
                      <span>Account Unlocked! Opening POS…</span>
                    </>
                  ) : loading ? (
                    <span>Restoring Admin Access…</span>
                  ) : phoneVerified ? (
                    <>
                      <Unlock size={17} />
                      <span>Unlock &amp; Login Now</span>
                      <ArrowRight
                        size={17}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </>
                  ) : (
                    <>
                      <span>Verify Phone &amp; Reveal Password</span>
                      <ArrowRight
                        size={17}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Bottom Status Bar */}
        <div
          className="pt-4 border-t border-gray-100 space-y-2 animate-login-left"
          style={{ animationDelay: '340ms' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping opacity-75" />
              <span className="w-2 h-2 rounded-full bg-emerald-500 -ml-3.5" />
              Terminal Online &amp; Synced
            </span>
            <span className="text-gray-400">Protected Access</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-gray-400">
            <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
            <span>Authorized Store Operators Only · Local Backup Enabled</span>
          </div>
          <p className="text-center text-[10.5px] font-bold text-gray-500">
            Copyright &copy; {new Date().getFullYear()}{' '}
            <span className="text-bk-red font-extrabold">Lucidargo</span> · All rights reserved
          </p>
        </div>
      </div>

      {/* Seamless Vector S-Wave ClipPath Definition */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <clipPath id="bkLoginWaveClip" clipPathUnits="objectBoundingBox">
            <path d="M 0.11 0 C 0.03 0.23, 0.16 0.42, 0.07 0.66 C 0.01 0.82, 0.09 0.93, 0.13 1 L 1 1 L 1 0 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* ── RIGHT PANEL: Smooth Unified S-Wave Slide From Right To Left ── */}
      <div
        key={`right-${animKey}`}
        className="hidden lg:flex lg:w-[53%] relative overflow-hidden flex-col justify-between items-center text-white pl-20 xl:pl-28 pr-10 py-10 animate-right-curtain"
        style={{
          background:
            'linear-gradient(135deg, #E4212B 0%, #C41620 48%, #6D0D14 100%)',
          clipPath: 'url(#bkLoginWaveClip)',
        }}
      >
        {/* Ambient Warm Glow Blobs */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-bk-gold/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-12 w-80 h-80 rounded-full bg-black/25 blur-3xl pointer-events-none" />

        {/* Top Headline */}
        <div className="relative z-10 text-center max-w-md mt-4 animate-login-hero">
          <h2 className="text-3xl xl:text-4xl font-black leading-tight tracking-tight drop-shadow-sm">
            It&apos;s not just about billing.
            <br />
            <span className="text-bk-gold">It&apos;s about speed &amp; taste.</span>
          </h2>
          <p className="text-sm text-white/85 font-medium mt-3">
            Welcome to {displayStoreName} POS Hub!
          </p>
        </div>

        {/* Animated Custom SVG Illustration (Terminal + Operators + Key + Lock) */}
        <div
          className="relative z-10 w-full max-w-[360px] my-auto animate-login-hero"
          style={{ animationDelay: '180ms' }}
        >
          <svg
            viewBox="0 0 380 280"
            className="w-full h-auto drop-shadow-[0_20px_35px_rgba(0,0,0,0.28)]"
          >
            <defs>
              <linearGradient id="bkTermBody" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#fff7eb" />
              </linearGradient>
              <linearGradient id="bkGoldGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFE17D" />
                <stop offset="100%" stopColor="#E8A800" />
              </linearGradient>
              <linearGradient id="bkLeafGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFC72C" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#E8A800" stopOpacity="0.7" />
              </linearGradient>
            </defs>

            {/* Ground Shadow */}
            <ellipse cx="195" cy="242" rx="135" ry="11" fill="rgba(0,0,0,0.22)" />

            {/* Decorative Swaying Leaves Left & Right */}
            <g className="animate-sway">
              <path
                d="M 88 232 C 50 198, 44 135, 76 96 C 102 128, 108 184, 88 232 Z"
                fill="url(#bkLeafGrad)"
              />
              <path
                d="M 86 232 C 74 190, 74 148, 76 105"
                stroke="#fff7eb"
                strokeOpacity="0.45"
                strokeWidth="2"
                fill="none"
              />
            </g>
            <g className="animate-sway" style={{ animationDelay: '0.8s' }}>
              <path
                d="M 294 232 C 334 198, 338 138, 304 100 C 280 132, 274 186, 294 232 Z"
                fill="url(#bkLeafGrad)"
              />
              <path
                d="M 296 232 C 306 190, 306 148, 304 108"
                stroke="#fff7eb"
                strokeOpacity="0.45"
                strokeWidth="2"
                fill="none"
              />
            </g>

            {/* Monitor Stand */}
            <rect x="178" y="198" width="34" height="32" rx="6" fill="#2A1B1B" />
            <rect x="150" y="226" width="90" height="10" rx="5" fill="#2A1B1B" />

            {/* Monitor Frame */}
            <rect
              x="95"
              y="48"
              width="200"
              height="156"
              rx="18"
              fill="#2A1B1B"
              stroke="rgba(255,199,44,0.45)"
              strokeWidth="2"
            />
            {/* Screen Surface */}
            <rect x="104" y="57" width="182" height="138" rx="12" fill="url(#bkTermBody)" />

            {/* Browser Window Dots */}
            <circle cx="118" cy="70" r="3.5" fill="#E4212B" />
            <circle cx="129" cy="70" r="3.5" fill="#FFC72C" />
            <circle cx="140" cy="70" r="3.5" fill="#10B981" />

            {/* User Avatar Ring Inside Screen */}
            <circle
              cx="195"
              cy="98"
              r="18"
              fill={focusedField === 'username' ? '#FFC72C' : '#fde8e8'}
              stroke="#E4212B"
              strokeWidth="2.5"
              className="transition-all duration-300"
            />
            <circle cx="195" cy="94" r="5.5" fill="#E4212B" />
            <path d="M 184 109 C 186 102, 204 102, 206 109" fill="#E4212B" />

            {/* Screen Username Bar */}
            <rect
              x="138"
              y="126"
              width="114"
              height="14"
              rx="7"
              fill="#f3ebe0"
              stroke={focusedField === 'username' ? '#E4212B' : 'transparent'}
              strokeWidth="1.5"
            />
            <rect
              x="148"
              y="131"
              width={username ? Math.min(82, Math.max(24, username.length * 8)) : 52}
              height="4"
              rx="2"
              fill="#2A1B1B"
              fillOpacity="0.45"
            />

            {/* Screen Password Dots Bar */}
            <rect
              x="138"
              y="146"
              width="114"
              height="14"
              rx="7"
              fill="#f3ebe0"
              stroke={focusedField === 'password' ? '#E4212B' : 'transparent'}
              strokeWidth="1.5"
            />
            {[0, 1, 2, 3, 4, 5].map((dotIdx) => (
              <circle
                key={dotIdx}
                cx={150 + dotIdx * 10}
                cy="153"
                r="2.4"
                fill={
                  password.length > dotIdx
                    ? '#E4212B'
                    : focusedField === 'password'
                    ? '#E8A800'
                    : '#b5a89c'
                }
              />
            ))}

            {/* Screen Mini Login CTA */}
            <rect
              x="160"
              y="168"
              width="70"
              height="15"
              rx="7.5"
              fill={loginSuccess ? '#10B981' : '#E4212B'}
            />

            {/* Left Operator Figure + Floating Golden Key */}
            <g className="animate-float-slow">
              {/* Character Legs */}
              <rect x="86" y="188" width="7" height="44" rx="3.5" fill="#1F1414" />
              <rect x="97" y="188" width="7" height="44" rx="3.5" fill="#1F1414" />
              {/* Torso */}
              <rect x="81" y="146" width="28" height="46" rx="11" fill="#FFC72C" />
              {/* Head */}
              <circle cx="95" cy="130" r="11.5" fill="#2A1B1B" />
              <circle cx="95" cy="132" r="8" fill="#f7c8a0" />
              {/* Arm Holding Key */}
              <path
                d="M 104 156 L 130 165"
                stroke="#FFC72C"
                strokeWidth="7"
                strokeLinecap="round"
              />
              {/* Oversized Security Key */}
              <g
                transform={
                  focusedField === 'password'
                    ? 'translate(132, 154) rotate(-8)'
                    : 'translate(130, 158) rotate(6)'
                }
              >
                <circle
                  cx="0"
                  cy="8"
                  r="11"
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="5"
                />
                <circle
                  cx="0"
                  cy="8"
                  r="11"
                  fill="none"
                  stroke="url(#bkGoldGrad)"
                  strokeWidth="2.5"
                />
                <rect x="10" y="5.5" width="32" height="5" rx="2.5" fill="#f1f5f9" />
                <rect x="29" y="10" width="4" height="7" rx="1.5" fill="#f1f5f9" />
                <rect x="36" y="10" width="4" height="5" rx="1.5" fill="#f1f5f9" />
              </g>
            </g>

            {/* Right Security Figure + Animated Padlock */}
            <g className="animate-float-reverse">
              {/* Legs */}
              <rect x="284" y="190" width="7" height="42" rx="3.5" fill="#1F1414" />
              <rect x="295" y="190" width="7" height="42" rx="3.5" fill="#1F1414" />
              {/* Torso */}
              <rect x="279" y="148" width="28" height="46" rx="11" fill="#2A1B1B" />
              <rect x="284" y="152" width="18" height="22" rx="6" fill="#E4212B" />
              {/* Head */}
              <circle cx="293" cy="132" r="11" fill="#f7c8a0" />
              <path d="M 282 130 C 282 119, 304 119, 304 130 Z" fill="#1F1414" />
              {/* Glowing Golden Padlock */}
              <g transform="translate(245, 174)">
                <path
                  d={
                    loginSuccess
                      ? 'M 10 14 L 10 4 C 10 -6, 30 -6, 30 0'
                      : 'M 10 16 L 10 8 C 10 -2, 30 -2, 30 8 L 30 16'
                  }
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <rect
                  x="2"
                  y="14"
                  width="36"
                  height="32"
                  rx="8"
                  fill={loginSuccess ? '#10B981' : 'url(#bkGoldGrad)'}
                  stroke="#ffffff"
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                />
                <circle cx="20" cy="28" r="4" fill="#2A1B1B" />
                <rect x="18.5" y="30" width="3" height="7" rx="1.5" fill="#2A1B1B" />
              </g>
            </g>

            {/* Twinkling Golden Sparkles */}
            <path
              d="M 74 68 L 77 75 L 84 78 L 77 81 L 74 88 L 71 81 L 64 78 L 71 75 Z"
              fill="#FFC72C"
              className="animate-twinkle"
            />
            <path
              d="M 314 56 L 316.5 62 L 322.5 64.5 L 316.5 67 L 314 73 L 311.5 67 L 305.5 64.5 L 311.5 62 Z"
              fill="#FFE17D"
              className="animate-twinkle"
              style={{ animationDelay: '0.9s' }}
            />
            <path
              d="M 332 104 L 334 108 L 338 110 L 334 112 L 332 116 L 330 112 L 326 110 L 330 108 Z"
              fill="#ffffff"
              className="animate-twinkle"
              style={{ animationDelay: '1.6s' }}
            />
          </svg>
        </div>

        {/* Bottom Store Footer (Live Synced with Settings) */}
        <div
          className="relative z-10 w-full max-w-md pt-4 border-t border-white/20 text-center lg:text-left animate-login-hero"
          style={{ animationDelay: '260ms' }}
        >
          {formattedAddress && (
            <p className="text-[11px] font-medium text-white/85 leading-relaxed">
              {formattedAddress}
            </p>
          )}
          <div className="flex items-center justify-center lg:justify-start gap-4 mt-1 text-[11px] font-bold flex-wrap">
            {formattedPhone && <span className="text-bk-gold">{formattedPhone}</span>}
            <span className="text-white/70">{displayStoreName} v1.0.11</span>
            <span className="text-white/60">&copy; {new Date().getFullYear()} Lucidargo</span>
          </div>
        </div>
      </div>
    </div>
  );
}
