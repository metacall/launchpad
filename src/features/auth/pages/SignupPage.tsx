import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, X } from 'lucide-react';
import { Turnstile } from '@marsidev/react-turnstile';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { getRedirectPath } from '@/lib/utils';

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [alias, setAlias] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!terms) {
      setError('You must accept the Terms and Conditions.');
      return;
    }

    setLoading(true);
    try {
      await signup(email, password, alias, captchaToken);
      navigate(getRedirectPath(location.state), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white font-['Inter',sans-serif] min-h-screen flex flex-col items-center justify-center p-4 transition-colors duration-200">
      <div className="w-full max-w-md flex flex-col items-center mb-8">
        <div className="mb-8">
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="relative h-15 flex items-center justify-center">
              <img src="/metacall.svg" alt="MetaCall" className="h-full w-auto" />
            </div>
          </div>
        </div>

        <div className="flex space-x-6 text-sm font-medium">
          <Link
            to="/login"
            state={location.state}
            className="max-sm:inline-flex max-sm:items-center max-sm:justify-center max-sm:min-h-11 max-sm:min-w-11 text-gray-500 hover:text-blue-500 transition-colors"
          >
            Login
          </Link>
          <span className="text-blue-500 border-b-2 border-blue-500 pb-1 cursor-default">
            Signup
          </span>
        </div>
      </div>

      <div className="w-full max-w-md bg-white border border-gray-200 p-8 md:p-10 shadow-sm">
        <h2 className="text-2xl font-semibold text-gray-800 mb-8">Signup</h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email */}
          <div className="group">
            <label htmlFor="email" className="block text-sm font-medium text-gray-800 mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              placeholder="example@gmail.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full auth-input transition-colors duration-200"
            />
          </div>

          {/* Alias */}
          <div className="group">
            <label htmlFor="alias" className="block text-sm font-medium text-gray-800 mb-1">
              Alias
            </label>
            <input
              id="alias"
              type="text"
              placeholder="developer_alias"
              value={alias}
              onChange={e => setAlias(e.target.value)}
              required
              autoComplete="username"
              className="w-full auth-input transition-colors duration-200"
            />
          </div>

          {/* Password */}
          <div className="group">
            <label htmlFor="password" className="block text-sm font-medium text-gray-800 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                className="w-full auth-input pr-8 transition-colors duration-200"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-0 top-2.5 max-sm:-m-3.5 max-sm:p-3.5 text-gray-400 hover:text-gray-600 focus:outline-none transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="group">
            <label htmlFor="confirm" className="block text-sm font-medium text-gray-800 mb-1">
              Password confirmation
            </label>
            <div className="relative">
              <input
                id="confirm"
                type={showConfirm ? 'text' : 'password'}
                placeholder="••••••••"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
                autoComplete="new-password"
                className="w-full auth-input pr-8 transition-colors duration-200"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowConfirm(v => !v)}
                className="absolute right-0 top-2.5 max-sm:-m-3.5 max-sm:p-3.5 text-gray-400 hover:text-gray-600 focus:outline-none transition-colors"
                aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'}
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Terms */}
          <div className="flex items-start mt-6">
            <label
              htmlFor="terms"
              className="flex items-center h-5 max-sm:h-auto max-sm:-m-3.5 max-sm:p-3.5 cursor-pointer"
            >
              <input
                id="terms"
                type="checkbox"
                checked={terms}
                onChange={e => setTerms(e.target.checked)}
                className="focus:ring-0 focus:ring-offset-0 h-4 w-4 text-blue-500 border-gray-300 rounded-none bg-transparent cursor-pointer"
              />
            </label>
            <div className="ml-3 text-sm">
              <label htmlFor="terms" className="font-medium text-gray-800 cursor-pointer">
                I accept the{' '}
                <a
                  href="https://metacall.io/terms"
                  className="text-blue-500 hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  Terms and Conditions
                </a>{' '}
                and{' '}
                <a
                  href="https://metacall.io/privacy"
                  className="text-blue-500 hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  Privacy Policy and Cookies Usage
                </a>
                .
              </label>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-xs text-red-600 animate-in fade-in slide-in-from-top-2 duration-300">
              <button
                type="button"
                onClick={() => setError('')}
                className="max-sm:-m-3.5 max-sm:p-3.5 hover:text-red-800 transition-colors flex-shrink-0"
                aria-label="Clear error"
              >
                <X size={14} />
              </button>
              <span className="text-gray-400">|</span>
              <span>{error}</span>
            </div>
          )}

          {siteKey && (
            <div className="flex justify-center pt-4">
              <Turnstile siteKey={siteKey} onSuccess={token => setCaptchaToken(token)} />
            </div>
          )}

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto max-sm:min-h-11 text-gray-500 border border-gray-300 font-medium py-2.5 px-6 hover:bg-gray-500 hover:border-gray-500 hover:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 text-sm uppercase tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>

      <div className="w-full max-w-md mt-6 text-left">
        <a
          href="https://metacall.io/docs"
          target="_blank"
          rel="noreferrer"
          className="text-sm text-blue-500 hover:text-opacity-80 transition-colors flex items-center gap-1 max-sm:min-h-11 max-sm:min-w-11 w-fit"
        >
          Help
        </a>
      </div>
    </div>
  );
}
