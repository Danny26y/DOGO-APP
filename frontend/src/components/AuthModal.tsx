import { useState } from 'react'
import { KeyRound, Lock, Mail, Navigation, ShieldCheck, X } from 'lucide-react'
import { ApiError } from '../api/client'
import { authApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import { Banner } from './ui'

type AuthMode = 'login' | 'register' | 'otp'

export function AuthModal({
  initialMode = 'login',
  onClose,
}: {
  initialMode?: AuthMode
  onClose: () => void
}) {
  const { signInWithTokens } = useAuth()
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpRequested, setOtpRequested] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      const tokens = await authApi.login(email.trim(), password)
      await signInWithTokens(tokens)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && err.status === 403 && err.message.toLowerCase().includes('verify your email')) {
        setError('Your account requires email verification before signing in.')
        setMode('otp')
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in')
      }
    } finally {
      setBusy(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    if (password.length < 12) {
      setError('Password must be at least 12 characters long.')
      return
    }
    setBusy(true)
    try {
      const tokens = await authApi.register(email.trim(), password)
      await signInWithTokens(tokens)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account')
    } finally {
      setBusy(false)
    }
  }

  const handleRequestOtp = async () => {
    setError(null)
    setNotice(null)
    if (!email.trim()) {
      setError('Enter your email address first.')
      return
    }
    setBusy(true)
    try {
      await authApi.requestEmailOtp(email.trim())
      setOtpRequested(true)
      setNotice('If an active unverified account exists for this email, a 6-digit code was sent.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request verification code')
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      await authApi.verifyEmailOtp(email.trim(), otpCode.trim())
      setNotice('Email verified. You can now sign in with your password.')
      setMode('login')
      setOtpCode('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired verification code')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Account authentication">
      <div className="modal auth-modal">
        <button className="modal-close" onClick={onClose} aria-label="Close modal">
          <X size={18} />
        </button>

        <div className="brand-modal">
          <span className="brand-mark">
            <Navigation size={17} strokeWidth={3} />
          </span>
          <b>DOGO</b>
        </div>

        <div className="subtabs compact" role="tablist">
          <button
            type="button"
            className={mode === 'login' ? 'subtab active' : 'subtab'}
            onClick={() => {
              setMode('login')
              setError(null)
              setNotice(null)
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'subtab active' : 'subtab'}
            onClick={() => {
              setMode('register')
              setError(null)
              setNotice(null)
            }}
          >
            Create account
          </button>
          <button
            type="button"
            className={mode === 'otp' ? 'subtab active' : 'subtab'}
            onClick={() => {
              setMode('otp')
              setError(null)
              setNotice(null)
            }}
          >
            Email OTP
          </button>
        </div>

        {error && <Banner tone="error" message={error} />}
        {notice && <Banner tone="success" message={notice} />}

        {mode === 'login' && (
          <form onSubmit={handleLogin}>
            <p className="eyebrow">WELCOME BACK</p>
            <h2>Sign in to continue</h2>
            <label>
              Email address
              <div className="field">
                <Mail size={16} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </label>
            <label>
              Password
              <div className="field">
                <Lock size={16} />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                />
              </div>
            </label>
            <button type="submit" className="primary-button modal-submit" disabled={busy}>
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
            <p className="auth-footer">
              New to DOGO?{' '}
              <button type="button" onClick={() => setMode('register')}>
                Create an account
              </button>
            </p>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister}>
            <p className="eyebrow">GET STARTED</p>
            <h2>Create your DOGO account</h2>
            <label>
              Email address
              <div className="field">
                <Mail size={16} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </label>
            <label>
              Password (minimum 12 characters)
              <div className="field">
                <Lock size={16} />
                <input
                  type="password"
                  required
                  minLength={12}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 12 characters"
                />
              </div>
            </label>
            <button type="submit" className="primary-button modal-submit" disabled={busy}>
              {busy ? 'Creating account...' : 'Create account'}
            </button>
            <p className="auth-footer">
              Already registered?{' '}
              <button type="button" onClick={() => setMode('login')}>
                Sign in
              </button>
            </p>
          </form>
        )}

        {mode === 'otp' && (
          <form onSubmit={handleVerifyOtp}>
            <p className="eyebrow">EMAIL VERIFICATION</p>
            <h2>Verify with 6-digit OTP</h2>
            <label>
              Account email
              <div className="field">
                <Mail size={16} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </label>
            <div className="inline-actions" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="outline-button"
                onClick={handleRequestOtp}
                disabled={busy}
                style={{ width: '100%' }}
              >
                <ShieldCheck size={15} />
                {otpRequested ? 'Resend OTP code' : 'Send verification code'}
              </button>
            </div>
            <label>
              6-digit verification code
              <div className="field">
                <KeyRound size={16} />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                />
              </div>
            </label>
            <button type="submit" className="primary-button modal-submit" disabled={busy}>
              {busy ? 'Verifying...' : 'Verify email'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
