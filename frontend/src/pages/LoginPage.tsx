import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';

interface Props {
  onLogin: (email: string, password: string) => Promise<any>;
}

const TICKER = [
  'AI EQUIPMENT MANIFEST',
  'EVERY ITEM ACCOUNTED FOR',
  'GRIP ▪ ELECTRIC ▪ CAMERA',
  'INDUSTRIAL INVENTORY 2.0',
];

export default function LoginPage({ onLogin }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onLogin(email, password);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* tape stripe */}
      <div className="h-[3px] bg-grip-500" />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-5xl grid md:grid-cols-2 gap-12 md:gap-8 items-center">
          {/* Cinematic left: the slate */}
          <div className="text-center md:text-left">
            <p className="label-mono fade-up">
              <span className="text-grip-500">REC ●</span> FILM & TV PRODUCTION
            </p>
            <h1 className="display text-[19vw] md:text-[7.5rem] leading-[0.9] mt-4 fade-up d1">
              GRIP
              <br />
              SCAN<span className="text-grip-500">.</span>
            </h1>
            <p className="mt-6 text-gray-400 max-w-sm mx-auto md:mx-0 fade-up d2">
              Point a camera at the truck. Every fixture, stand, clamp and cable —
              counted and identified in seconds.
            </p>
            <div className="mt-8 hidden md:flex items-center gap-6 fade-up d3">
              {['01 SHOOT', '02 COUNT', '03 WRAP'].map((s) => (
                <span key={s} className="label-mono">
                  <span className="text-grip-500">{s.slice(0, 2)}</span>
                  {s.slice(2)}
                </span>
              ))}
            </div>
          </div>

          {/* Form right */}
          <form onSubmit={handleSubmit} className="card md:p-8 space-y-5 fade-up d2">
            <div className="flex items-center justify-between">
              <h2 className="display text-2xl">Sign In</h2>
              <span className="tape">CREW ACCESS</span>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-sm text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="label-mono block mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="you@production.com"
                required
                autoComplete="email"
              />
            </div>

            <div>
              <label className="label-mono block mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pr-10"
                  placeholder="Enter password"
                  required
                  minLength={8}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 group"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && (
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              )}
            </button>

            <p className="text-center text-sm text-gray-500">
              New to GripScan?{' '}
              <Link to="/register" className="text-grip-400 hover:text-grip-300 underline underline-offset-4">
                Create account
              </Link>
            </p>
          </form>
        </div>
      </div>

      {/* bottom ticker */}
      <div className="hairline py-3 marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="inline-flex items-center gap-8">
              {TICKER.map((t) => (
                <span
                  key={`${copy}-${t}`}
                  className="font-mono text-[10px] uppercase tracking-[0.3em] text-gray-600 inline-flex items-center gap-8"
                >
                  {t} <span className="text-grip-600">▪</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
