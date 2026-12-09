import React, { useState, useEffect, useRef } from 'react'
import { Mail, Lock, Eye, EyeOff, User, ArrowLeft, ShieldCheck, KeyRound, Zap } from 'lucide-react'
import { useApp } from '../App'
import '../auth.css'
import AuthVisual from './AuthVisual'

export default function AuthScreen() {
  const { setScreen, setUser, addToast } = useApp()
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [step, setStep] = useState('form') // 'form' | 'otp'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // OTP state
  const [targetEmail, setTargetEmail] = useState('')
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [countdown, setCountdown] = useState(60)
  const [resending, setResending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const otpInputsRef = useRef([])

  const signup = mode === 'signup'

  // Read error parameter from URL (e.g. from Google OAuth cancel/failure)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const err = params.get('error')
      if (err) {
        setError(decodeURIComponent(err))
        const url = new URL(window.location.href)
        url.searchParams.delete('error')
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''))
      }
    } catch {}
  }, [])

  // Auto-focus first OTP input when transitioning to OTP step
  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => {
        otpInputsRef.current[0]?.focus()
      }, 100)
    }
  }, [step])

  // Countdown timer for OTP resend
  useEffect(() => {
    if (step !== 'otp' || countdown <= 0) return
    const timer = setInterval(() => {
      setCountdown(c => (c > 0 ? c - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [step, countdown])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (signup && !name.trim()) { setError('Name is required.'); return }
    if (!email.trim()) { setError('Email is required.'); return }
    if (!password || password.length < 6) { setError('Password must be at least 6 characters.'); return }

    setLoading(true)
    try {
      const res = await fetch(signup ? '/api/register' : '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Backend server error. Make sure node server.js is running on port 5000.')
        return
      }

      // Check if user requires OTP verification
      if (data.needs_verification) {
        setTargetEmail(data.email || email.trim())
        setOtp(['', '', '', '', '', ''])
        setCountdown(60)
        setStep('otp')
        return
      }

      setUser(data.user)
      if (data.user?.token) {
        localStorage.setItem('finai_token', data.user.token)
      }
      addToast(`Welcome back, ${data.user.name}!`, 'success')
      setScreen('app')
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const handleOtpChange = (val, idx) => {
    const clean = val.replace(/\D/g, '')
    const char = clean.slice(-1)
    const nextOtp = [...otp]
    nextOtp[idx] = char
    setOtp(nextOtp)

    if (char && idx < 5) {
      otpInputsRef.current[idx + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (e, idx) => {
    if (e.key === 'Backspace') {
      if (!otp[idx] && idx > 0) {
        otpInputsRef.current[idx - 1]?.focus()
      }
    }
  }

  const handleOtpPaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    const nextOtp = [...otp]
    for (let i = 0; i < 6; i++) {
      nextOtp[i] = pasted[i] || ''
    }
    setOtp(nextOtp)
    const targetIdx = Math.min(pasted.length, 5)
    otpInputsRef.current[targetIdx]?.focus()
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    const code = otp.join('')
    if (code.length < 6) {
      setError('Please enter all 6 digits of your verification code.')
      return
    }

    setVerifying(true)
    try {
      const res = await fetch('/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, otp: code }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Invalid verification code.')
        return
      }

      setUser(data.user)
      if (data.user?.token) {
        localStorage.setItem('finai_token', data.user.token)
      }
      addToast(`Welcome, ${data.user.name}!`, 'success')
      setScreen('app')
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    } finally {
      setVerifying(false)
    }
  }

  const handleResendOtp = async () => {
    if (countdown > 0 || resending) return
    setError('')
    setResending(true)
    try {
      const res = await fetch('/api/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Could not resend code.')
        return
      }
      addToast(`A new code was sent to ${targetEmail}`, 'success')
      setCountdown(60)
      setOtp(['', '', '', '', '', ''])
      otpInputsRef.current[0]?.focus()
    } catch {
      setError('Failed to resend verification code.')
    } finally {
      setResending(false)
    }
  }

  const handleDemoLogin = async () => {
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/demo-login', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Demo login failed. Check backend and MongoDB Atlas connection.')
        return
      }
      setUser(data.user)
      if (data.user?.token) {
        localStorage.setItem('finai_token', data.user.token)
      }
      addToast(`Welcome back, ${data.user.name}!`, 'success')
      setScreen('app')
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const handleGuest = async () => {
    try { await fetch('/api/logout', { method: 'POST' }) } catch {}
    localStorage.removeItem('finai_token')
    setUser(null)
    setScreen('app')
  }

  const switchMode = () => {
    setMode(signup ? 'login' : 'signup')
    setError('')
    setStep('form')
  }

  return (
    <div className="au-page">
      {/* ---------- Visual panel ---------- */}
      <AuthVisual />

      {/* ---------- Right: card section ---------- */}
      <section className="au-side">
        <div className="au-card">
          <button type="button" className="au-goback" onClick={() => step === 'otp' ? setStep('form') : setScreen('landing')}>
            <ArrowLeft size={15} /> {step === 'otp' ? 'Back' : 'Back'}
          </button>

          <div className="au-card-head">
            <div className="au-logo">
              {step === 'otp' ? (
                <KeyRound size={22} />
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 17l5-5 4 4 7-8" /><path d="M15 8h5v5" />
                </svg>
              )}
            </div>
            <span className="au-kicker"><ShieldCheck size={13} /> Secure access</span>
          </div>

          {step === 'otp' ? (
            /* ---------- OTP Verification Step ---------- */
            <>
              <div className="au-title-block">
                <h1>Verify your email</h1>
                <p className="au-sub">We sent a 6-digit code to <strong>{targetEmail}</strong></p>
              </div>

              {error && <div className="au-error" role="alert">{error}</div>}

              <form className="au-form au-otp-form" onSubmit={handleVerifyOtp} noValidate>
                <div className="au-otp-grid" onPaste={handleOtpPaste}>
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={el => (otpInputsRef.current[idx] = el)}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digit}
                      onChange={e => handleOtpChange(e.target.value, idx)}
                      onKeyDown={e => handleOtpKeyDown(e, idx)}
                      className="au-otp-box"
                      autoComplete="one-time-code"
                      aria-label={`Digit ${idx + 1}`}
                    />
                  ))}
                </div>

                <button type="submit" className="au-submit" disabled={verifying || otp.join('').length < 6}>
                  {verifying ? 'Verifying code...' : 'Verify Email'}
                </button>

                <div className="au-otp-actions">
                  <button
                    type="button"
                    className="au-resend-btn"
                    onClick={handleResendOtp}
                    disabled={countdown > 0 || resending}
                  >
                    {countdown > 0 ? `Resend code in ${countdown}s` : resending ? 'Sending code...' : 'Resend code'}
                  </button>
                  <button
                    type="button"
                    className="au-change-email"
                    onClick={() => { setStep('form'); setError('') }}
                  >
                    Change email
                  </button>
                </div>
              </form>
            </>
          ) : (
            /* ---------- Standard Login / Sign-up Step ---------- */
            <>
              <div className="au-mode-tabs" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={!signup}
                  className={`au-mode-tab ${!signup ? 'active' : ''}`}
                  onClick={() => { setMode('login'); setError('') }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={signup}
                  className={`au-mode-tab ${signup ? 'active' : ''}`}
                  onClick={() => { setMode('signup'); setError('') }}
                >
                  Sign Up (New Account)
                </button>
              </div>

              <div className="au-title-block">
                <h1>{signup ? 'Create account' : 'Welcome back'}</h1>
                <p className="au-sub">{signup ? 'Start managing your personal finances with a secure workspace.' : 'Sign in to continue to your finance dashboard.'}</p>
              </div>

              {error && <div className="au-error" role="alert">{error}</div>}

              {/* Continue with Google button */}
              <button
                type="button"
                className="au-google"
                onClick={() => { window.location.href = '/api/auth/google' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="au-or"><span>or with email</span></div>

              <form className="au-form" onSubmit={handleSubmit} noValidate>
                {signup && (
                  <label className="au-field">
                    <span>Name</span>
                    <div className="au-input">
                      <User size={16} />
                      <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
                    </div>
                  </label>
                )}
                <label className="au-field">
                  <span>{signup ? 'Email' : 'Email or Name'}</span>
                  <div className="au-input">
                    <Mail size={16} />
                    <input
                      type={signup ? 'email' : 'text'}
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder={signup ? 'you@example.com' : 'dhruv@finai.com or Dhruv Saldi'}
                      autoComplete="email"
                    />
                  </div>
                </label>
                <label className="au-field">
                  <span>Password</span>
                  <div className="au-input">
                    <Lock size={16} />
                    <input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={signup ? 'new-password' : 'current-password'} />
                    <button type="button" className="au-eye" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                      {show ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <button type="submit" className="au-submit" disabled={loading}>
                  {loading ? 'Please wait...' : signup ? 'Create Account' : 'Sign In'}
                </button>
              </form>

              <div className="au-or"><span>Quick access</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="au-guest"
                  onClick={handleDemoLogin}
                  disabled={loading}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 600, fontSize: 13, padding: '12px 10px' }}
                >
                  <Zap size={14} /> Instant Demo
                </button>
                <button
                  type="button"
                  className="au-guest"
                  onClick={handleGuest}
                  style={{ fontSize: 13, padding: '12px 10px' }}
                >
                  Guest Mode
                </button>
              </div>

              <p className="au-switch">
                {signup ? 'Already have an account?' : "Don't have an account?"}{' '}
                <a href="#" onClick={e => { e.preventDefault(); switchMode() }}>{signup ? 'Sign in' : 'Sign up'}</a>
              </p>
            </>
          )}
        </div>

        <div className="au-strip">
          <div className="au-strip-icon"><ShieldCheck size={20} /></div>
          <div>
            <strong>Private by design</strong>
            <span>Your data is saved only in your own account</span>
          </div>
          <button className="au-back" onClick={() => setScreen('landing')}><ArrowLeft size={14} /> Home</button>
        </div>
      </section>
    </div>
  )
}
