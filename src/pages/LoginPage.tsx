import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { useAuthStore } from '../stores/authStore'
import { LogoMark } from '../components/ui/Logo'
import ThemeToggle from '../components/ui/ThemeToggle'

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const login = useAuthStore((s) => s.login)
  const register = useAuthStore((s) => s.register)
  const navigate = useNavigate()
  const isLogin = mode === 'login'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isLogin) await login(email, password)
      else await register(email, name, password)
      navigate('/')
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login')
    setError('')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper pt-safe">
      <div className="flex items-center justify-between px-3 py-3 sm:px-6">
        <Link to="/" className="btn-ghost !px-3"><ArrowLeft className="h-4 w-4" /> Books</Link>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <LogoMark className="mx-auto mb-5 h-14 w-14" />
            <h1 className="text-3xl font-semibold">{isLogin ? 'Welcome back' : 'Join Reading Together'}</h1>
            <p className="mt-2 text-muted">
              {isLogin ? 'Sign in to pick up where you left off.' : 'Make an account to highlight, chat and save your place.'}
            </p>
          </div>

          <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
            {!isLogin && (
              <div>
                <label htmlFor="name" className="label">Name</label>
                <input id="name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required className="field" />
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="field" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input
                id="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="field"
              />
              {!isLogin && <p className="mt-1.5 text-xs text-muted">At least 6 characters.</p>}
            </div>

            {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {isLogin ? 'New here?' : 'Already have an account?'}{' '}
            <button type="button" onClick={switchMode} className="font-medium text-accent underline-offset-2 hover:underline">
              {isLogin ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
