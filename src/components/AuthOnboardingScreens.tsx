import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { HoneylyLogo } from './HoneylyLogo';
import { CustomDialog } from './CustomDialog';
import { DatePickerSheet } from './DatePickerSheet';
import { triggerNativeHaptic } from '../utils/nativeHaptics';
import { ArrowLeft, ChevronRight, Link, LogOut } from 'lucide-react';

export interface AuthScreenProps {
  signUp: (email: string, password: string, displayName: string) => Promise<{ data: any; error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signInWithGoogle: () => Promise<{ error: any }>;
  setIsLocalMode: (val: boolean) => void;
  loadDemoData: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  signUp,
  signIn,
  signInWithGoogle,
  setIsLocalMode,
  loadDemoData,
}) => {
  const { showAlert } = useApp();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email || !password || (isSignUp && !displayName)) {
      const msg = 'Please fill in all required fields.';
      setErrorMsg(msg);
      await showAlert('Validation Error', msg);
      return;
    }
    setLoading(true);
    try {
      if (isSignUp) {
        const { data, error } = await signUp(email, password, displayName);
        if (error) {
          setErrorMsg(error.message);
          await showAlert('Registration Failed', error.message || 'An error occurred during registration.');
        } else if (data?.user && !data?.session) {
          await showAlert(
            'Registration Successful',
            'Please check your email inbox and click the verification link to activate your account before logging in. ✉️'
          );
          setIsSignUp(false);
        }
      } else {
        const { error } = await signIn(email, password);
        if (error) {
          setErrorMsg(error.message);
          await showAlert('Login Failed', error.message || 'Invalid credentials or connection error.');
        }
      }
    } catch (err: any) {
      const errMsg = err.message || 'Authentication failed.';
      setErrorMsg(errMsg);
      await showAlert('Error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg(error.message);
        await showAlert('Google Login Failed', error.message || 'An error occurred during Google authentication.');
      }
    } catch (err: any) {
      const errMsg = err.message || 'Google login failed.';
      setErrorMsg(errMsg);
      await showAlert('Error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="mobile-shell"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem 1.1rem',
        backgroundColor: 'var(--bg-app)',
        height: '100dvh',
        position: 'relative',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none',
      }}
    >
      <style>{`
        .auth-input {
          background: none;
          border: none;
          border-bottom: var(--border-weight, 1px) solid var(--border-color);
          color: var(--text-primary);
          font-size: 0.85rem;
          padding: 0.35rem 0;
          outline: none;
          width: 100%;
          transition: border-color 0.25s ease;
        }
        .auth-input:focus {
          border-bottom-color: var(--accent) !important;
        }
        .google-btn {
          background: var(--bg-card);
          border: var(--border-weight, 1px) solid var(--border-color);
          color: var(--text-primary);
          padding: 0.55rem;
          border-radius: var(--radius-full);
          font-size: 0.75rem;
          font-weight: 700;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .google-btn:hover {
          background: var(--bg-opacity-04);
          border-color: var(--text-muted);
        }
        .privacy-card {
          transition: all 0.25s ease;
        }
        .privacy-card:hover {
          transform: translateY(-1px);
          border-color: var(--accent) !important;
          background: var(--accent-light) !important;
          box-shadow: var(--shadow-sm);
        }
      `}</style>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.35rem',
          marginTop: '0.25rem',
          marginBottom: '0.85rem',
          textAlign: 'center',
          flexShrink: 0,
        }}
      >
        <HoneylyLogo size={56} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.1rem' }}>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-title)',
              fontSize: '1.5rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              letterSpacing: '-0.03em',
            }}
          >
            honeyly
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '0.74rem',
              color: 'var(--text-muted)',
              fontFamily: 'var(--font-sans)',
              fontWeight: 500,
            }}
          >
            Shared Finances, Together
          </p>
        </div>
      </div>

      {/* Log In / Sign Up Card (Primary Focus, Above the Fold) */}
      <div
        className="fold-inner-card"
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          padding: '1rem 1.1rem',
          marginBottom: '1.25rem',
          flexShrink: 0,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="segment-tabs" style={{ display: 'flex', width: '100%' }}>
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', localStorage.getItem('us_finance_haptic_feedback') !== 'false');
              setIsSignUp(false);
              setErrorMsg(null);
            }}
            className={`segment-tab ${!isSignUp ? 'active' : ''}`}
            style={{
              flex: 1,
              border: 'none',
              fontSize: '0.82rem',
              padding: '0.45rem 0',
              cursor: 'pointer',
            }}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              triggerNativeHaptic('light', localStorage.getItem('us_finance_haptic_feedback') !== 'false');
              setIsSignUp(true);
              setErrorMsg(null);
            }}
            className={`segment-tab ${isSignUp ? 'active' : ''}`}
            style={{
              flex: 1,
              border: 'none',
              fontSize: '0.82rem',
              padding: '0.45rem 0',
              cursor: 'pointer',
            }}
          >
            Sign Up
          </button>
        </div>

        {errorMsg && (
          <div
            style={{
              backgroundColor: 'var(--semantic-negative-bg)',
              border: '1px solid var(--semantic-negative-border)',
              borderRadius: '12px',
              padding: '0.6rem 0.75rem',
              fontSize: '0.73rem',
              fontWeight: 600,
              color: 'var(--semantic-negative)',
              textAlign: 'left',
            }}
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {isSignUp && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <label
                style={{
                  fontSize: '0.65rem',
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Your Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Partner A"
                className="auth-input"
              />
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label
              style={{
                fontSize: '0.65rem',
                color: 'var(--text-muted)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
              className="auth-input"
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label
              style={{
                fontSize: '0.65rem',
                color: 'var(--text-muted)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="auth-input"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{
              padding: '0.6rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.78rem',
              fontWeight: 700,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              border: 'none',
              marginTop: '0.15rem',
            }}
          >
            {loading ? 'Processing...' : isSignUp ? 'Create Account' : 'Log In'}
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.05rem 0' }}>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
          <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>or</span>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
        </div>

        <button type="button" onClick={handleGoogleLogin} disabled={loading} className="google-btn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.77c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          <span>Continue with Google</span>
        </button>
      </div>

      {/* Lowkey Demo Sandbox Button */}
      <button
        type="button"
        onClick={() => {
          loadDemoData();
          setIsLocalMode(true);
        }}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-muted)',
          fontSize: '0.72rem',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          marginTop: '1.25rem',
          padding: '0.35rem 0.75rem',
          borderRadius: 'var(--radius-full)',
          transition: 'all 0.2s ease',
          opacity: 0.85,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.opacity = '1';
          e.currentTarget.style.color = 'var(--primary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.opacity = '0.85';
          e.currentTarget.style.color = 'var(--text-muted)';
        }}
      >
        <span>
          Want to test drive first? <strong>Explore Demo Sandbox</strong>
        </span>
        <ChevronRight size={12} />
      </button>

      {/* Custom Global overlays */}
      <CustomDialog />
      <DatePickerSheet />
    </div>
  );
};

export interface LinkingScreenProps {
  profile: any;
  connectPartnerWithCode: (code: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  importLocalData: () => Promise<void>;
  startSoloMode: () => Promise<boolean>;
}

export const LinkingScreen: React.FC<LinkingScreenProps> = ({
  profile,
  connectPartnerWithCode,
  signOut,
  importLocalData,
  startSoloMode,
}) => {
  const { showAlert, showConfirm } = useApp();
  const [partnerCode, setPartnerCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [linking, setLinking] = useState(false);
  const [onboardingSubScreen, setOnboardingSubScreen] = useState<'gate' | 'connect'>('gate');
  const [loading, setLoading] = useState(false);
  const [hasImported, setHasImported] = useState(false);
  const [hasLocalData, setHasLocalData] = useState(() => {
    return !!(
      localStorage.getItem('us_finance_expenses') ||
      localStorage.getItem('us_finance_buckets') ||
      localStorage.getItem('us_finance_goals')
    );
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(profile.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerCode.trim()) return;
    setLinking(true);
    const success = await connectPartnerWithCode(partnerCode.trim().toUpperCase());
    setLinking(false);
    if (success) {
      await showAlert('Accounts Connected', 'Accounts connected successfully!');
    }
  };

  const handleStartSolo = async () => {
    setLoading(true);
    const success = await startSoloMode();
    setLoading(false);
    if (success) {
      await showAlert('Solo Mode Activated', 'Welcome to Honeyly! You are using the app in solo cloud mode.');
    }
  };

  const handleImport = async () => {
    const confirm = await showConfirm(
      'Import Local Data',
      'This will copy your local spaces and transactions into Supabase. Proceed?',
      'Import',
      'Cancel'
    );
    if (confirm) {
      await importLocalData();
      setHasImported(true);
      setHasLocalData(false);
      await showAlert('Import Successful', 'Local data imported successfully!');
    }
  };

  if (onboardingSubScreen === 'gate') {
    return (
      <div
        className="mobile-shell"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1.5rem 1.5rem 2.5rem 1.5rem',
          backgroundColor: 'var(--bg-app)',
          minHeight: '100dvh',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HoneylyLogo size={28} />
            <span
              style={{
                fontFamily: 'var(--font-title)',
                fontSize: '1.25rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                letterSpacing: '-0.03em',
              }}
            >
              Honeyly
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              await signOut();
              setLoading(false);
            }}
            disabled={loading}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '0.78rem',
              fontFamily: 'var(--font-sans)',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              outline: 'none',
              transition: 'color 0.15s ease',
            }}
            className="hover-bright"
          >
            <LogOut size={14} />
            <span>Log out</span>
          </button>
        </div>

        {/* Illustration */}
        <div
          style={{
            width: '100%',
            height: '220px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '1rem 0',
          }}
        >
          <svg width="280" viewBox="0 0 280 200" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ maxHeight: '200px', width: '100%' }}>
            <defs>
              <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            <circle cx="140" cy="100" r="50" fill="url(#goldGrad)" opacity="0.15" filter="url(#glow)" />
            <path d="M 30,120 C 70,160 100,160 130,140" stroke="var(--border-color)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
            <path d="M 250,120 C 210,160 180,160 150,140" stroke="var(--border-color)" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />

            <path d="M 60,50 L 63,57 L 70,60 L 63,63 L 60,70 L 57,63 L 50,60 L 57,57 Z" fill="#fbbf24" opacity="0.8" />
            <path d="M 220,60 L 222,65 L 227,67 L 222,69 L 220,74 L 218,69 L 213,67 L 218,65 Z" fill="#fbbf24" opacity="0.8" />
            <path d="M 95,120 L 97,123 L 100,124 L 97,125 L 95,128 L 93,125 L 90,124 L 93,123 Z" fill="#f59e0b" opacity="0.9" />
            <path d="M 185,90 L 187,93 L 190,94 L 187,95 L 185,98 L 183,95 L 180,94 L 183,93 Z" fill="#f59e0b" opacity="0.9" />

            <path d="M 75,120 C 75,98 90,95 105,95 C 112,98 112,118 108,140 L 78,140 Z" fill="#334155" />
            <circle cx="94" cy="78" r="9" fill="#fdb374" />
            <path d="M 86,75 Q 94,66 102,74 Q 98,77 94,75 Z" fill="#0f172a" />
            <path d="M 98,105 C 112,108 122,105 130,102" stroke="#fdb374" strokeWidth="4.5" strokeLinecap="round" fill="none" />
            <path d="M 78,140 L 108,140 L 105,175 L 85,175 Z" fill="#475569" />

            <path d="M 175,120 C 175,98 190,95 205,95 C 212,98 212,118 208,140 L 178,140 Z" fill="#f59e0b" />
            <circle cx="186" cy="78" r="9" fill="#ffedd5" />
            <circle cx="186" cy="74" r="12" fill="#78350f" />
            <circle cx="194" cy="80" r="8" fill="#78350f" />
            <path d="M 182,105 C 168,108 158,105 150,102" stroke="#ffedd5" strokeWidth="4.5" strokeLinecap="round" fill="none" />
            <path d="M 178,140 L 208,140 L 202,175 L 182,175 Z" fill="#1e3a8a" />

            <circle cx="140" cy="100" r="26" fill="url(#goldGrad)" stroke="#92400e" strokeWidth="3" filter="drop-shadow(0px 4px 10px rgba(245, 158, 11, 0.3))" />
            <circle cx="140" cy="100" r="22" fill="none" stroke="#fef08a" strokeWidth="1" strokeDasharray="3 1.5" />
            <path d="M 140,88 L 150,94 L 150,106 L 140,112 L 130,106 L 130,94 Z" fill="none" stroke="#fef08a" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="140" cy="100" r="3" fill="#fef08a" />
          </svg>
        </div>

        {/* Text Content */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0 0.5rem' }}>
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-title)',
              fontSize: '1.85rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              lineHeight: 1.2,
            }}
          >
            Honeyly is better together
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: '0.82rem',
              color: 'var(--text-muted)',
              lineHeight: 1.5,
              fontFamily: 'var(--font-sans)',
            }}
          >
            Share budgets, split bills, and sync savings with your partner in real-time. Or start solo and invite them later.
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%', marginTop: '1.5rem' }}>
          <button
            type="button"
            onClick={() => setOnboardingSubScreen('connect')}
            disabled={loading}
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: 'var(--radius-full)',
              background: 'var(--accent)',
              border: 'none',
              color: '#ffffff',
              fontSize: '0.88rem',
              fontWeight: 700,
              fontFamily: 'var(--font-sans)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: 'none',
              cursor: 'pointer',
            }}
          >
            <Link size={15} />
            <span>Connect Partner</span>
          </button>

          <button
            type="button"
            onClick={handleStartSolo}
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: 'var(--radius-full)',
              background: 'none',
              border: '1.5px solid var(--border-color)',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              fontWeight: 700,
              fontFamily: 'var(--font-sans)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'none',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {loading ? 'Initializing...' : 'Use Solo for Now'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mobile-shell"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        padding: '1.5rem 1.5rem 2.5rem 1.5rem',
        backgroundColor: 'var(--bg-app)',
        minHeight: '100dvh',
      }}
    >
      {/* Header with Back button */}
      <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <button
          type="button"
          onClick={() => setOnboardingSubScreen('gate')}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.25rem',
            borderRadius: '50%',
            outline: 'none',
          }}
        >
          <ArrowLeft size={20} />
        </button>
        <span
          style={{
            fontSize: '0.75rem',
            fontFamily: 'var(--font-sans)',
            fontWeight: 700,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          Link Partner
        </span>
        <div style={{ width: '20px' }}></div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '2rem',
          textAlign: 'center',
        }}
      >
        <h1 style={{ margin: 0, fontFamily: 'var(--font-title)', fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Connect Partners
        </h1>
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>Link your account with your partner to start sharing</p>
      </div>

      <div className="fold-inner-card" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.25rem', boxShadow: 'var(--shadow-sm)' }}>
        {/* Invite Code Block */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Your Invite Code
          </span>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg-well)',
              border: 'var(--border-weight, 1px) solid var(--border-color)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.65rem 1rem',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.05em' }}>{profile.invite_code}</span>
            <button
              type="button"
              onClick={handleCopy}
              style={{
                background: 'none',
                border: 'none',
                color: copied ? 'var(--primary)' : 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: '0.7rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontWeight: 700,
              }}
            >
              {copied ? 'COPIED!' : 'COPY'}
            </button>
          </div>
          <p style={{ margin: 0, fontSize: '0.62rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
            Share this code with your partner. Once they enter it on their device, your household ledger will connect automatically.
          </p>
        </div>

        <div style={{ height: '1px', backgroundColor: 'var(--border-color)' }}></div>

        {/* Enter Partner's Code Block */}
        <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Enter Partner's Code
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={partnerCode}
              onChange={(e) => setPartnerCode(e.target.value)}
              placeholder="e.g. US-XXXXXX"
              style={{
                flex: 1,
                background: 'var(--bg-well)',
                border: 'var(--border-weight, 1px) solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.5rem 0.85rem',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                fontFamily: 'var(--font-mono)',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={linking}
              className="btn btn-primary"
              style={{
                padding: '0 1rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: 'none',
              }}
            >
              {linking ? 'Linking...' : 'Connect'}
            </button>
          </div>
        </form>

        {/* Import Local Data wizard */}
        {hasLocalData && !hasImported && (
          <>
            <div style={{ height: '1px', backgroundColor: 'var(--border-color)' }}></div>
            <div
              style={{
                backgroundColor: 'var(--accent-light)',
                border: 'var(--border-weight, 1px) dashed var(--accent)',
                borderRadius: 'var(--radius-sm)',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>Import Offline Data? 🍯</span>
              <p style={{ margin: 0, fontSize: '0.65rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                We found existing spaces, budgets, and transactions saved locally on this browser. Click below to import them into your new Supabase cloud account.
              </p>
              <button
                type="button"
                onClick={handleImport}
                style={{
                  marginTop: '0.25rem',
                  alignSelf: 'flex-start',
                  background: 'var(--accent)',
                  border: 'none',
                  color: 'white',
                  padding: '0.35rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Import Local Data
              </button>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={signOut}
        style={{
          marginTop: '2rem',
          background: 'none',
          border: 'none',
          color: 'var(--text-muted)',
          fontSize: '0.7rem',
          fontWeight: 700,
          cursor: 'pointer',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        Sign Out / Cancel
      </button>

      <CustomDialog />
      <DatePickerSheet />
    </div>
  );
};
