'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Tv2, Mail, ArrowLeft, CheckCircle2, KeyRound, Send } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const initialEmail = searchParams.get('email') || '';
  const expiredError =
    searchParams.get('error') === 'recovery-expired'
      ? 'Tautan pemulihan sebelumnya tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.'
      : '';

  const [email, setEmail] = useState(initialEmail);
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSent, setIsSent] = useState(false);

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleEmailChange = (val) => {
    setEmail(val);
    if (emailTouched) {
      setEmailError(!EMAIL_REGEX.test(val.trim()));
    }
  };

  const handleEmailBlur = () => {
    setEmailTouched(true);
    setEmailError(!EMAIL_REGEX.test(email.trim()));
  };

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim();
    const isValid = EMAIL_REGEX.test(trimmedEmail);
    if (!isValid) {
      setEmailTouched(true);
      setEmailError(true);
      triggerShake();
      return;
    }

    setIsSubmitting(true);
    try {
      const redirectUrl = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: redirectUrl,
      });

      if (error) {
        setErrorMessage(error.message);
        triggerShake();
      } else {
        setIsSent(true);
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Gagal mengirim permintaan pemulihan password.');
      triggerShake();
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedError = errorMessage || (!isSent ? expiredError : '');

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="min-h-screen bg-slate-950 text-white flex flex-col justify-between relative overflow-hidden selection:bg-indigo-500/30 selection:text-white select-none"
    >
      {/* Background ambient glow */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute w-[600px] h-[600px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none transition-opacity duration-300"
          style={{
            left: `${mousePos.x}px`,
            top: `${mousePos.y}px`,
            transform: 'translate(-50%, -50%)',
            opacity: isHovered ? 1 : 0,
          }}
        />
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-[120px] animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-[100px] animate-pulse-slow" />
      </div>

      {/* Header */}
      <header className="relative z-10 px-6 py-4 flex items-center justify-between">
        <Link
          href="/login"
          className="group inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-white/5 transition-all duration-200 cursor-pointer decoration-none"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Kembali ke Login
        </Link>
        <Link href="/" className="flex items-center gap-2 cursor-pointer decoration-none">
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400">
            <Tv2 className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            NowPlaying
          </span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-slate-900/40 border border-white/10 backdrop-blur-xl rounded-2xl p-8 shadow-2xl shadow-indigo-500/5 hover:border-indigo-500/20 transition-all duration-300 animate-fade-in">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto mb-4">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
              Lupa Password?
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Masukkan email akun Anda dan kami akan mengirimkan tautan untuk mengatur ulang password.
            </p>
          </div>

          {displayedError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs text-center font-medium animate-fade-in">
              {displayedError}
            </div>
          )}

          {isSent ? (
            <div className="space-y-5 animate-fade-in">
              <div
                data-testid="forgot-password-success"
                className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs sm:text-sm leading-relaxed flex flex-col items-center text-center gap-2"
              >
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                <p className="font-semibold text-white">Tautan Pemulihan Telah Dikirim</p>
                <p className="text-xs text-slate-300">
                  Jika email <span className="font-semibold text-indigo-300">{email.trim()}</span>{' '}
                  terdaftar, silakan periksa kotak masuk atau folder Spam Anda untuk melanjutkan reset password.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsSent(false);
                  setErrorMessage('');
                }}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-300 border border-white/10 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                Kirim Ulang dengan Email Lain
              </button>

              <div className="text-center">
                <Link
                  href="/login"
                  className="text-xs sm:text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                >
                  Kembali ke Halaman Masuk
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-slate-300 uppercase tracking-wide"
                  >
                    Email Terdaftar
                  </label>
                  {emailTouched && emailError && (
                    <span className="text-[10px] text-rose-400 font-medium">
                      Format email tidak valid
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Mail
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors duration-200 ${
                      emailTouched
                        ? emailError
                          ? 'text-rose-500'
                          : 'text-emerald-500'
                        : 'text-slate-500'
                    }`}
                  />
                  <input
                    id="email"
                    type="email"
                    required
                    disabled={isSubmitting}
                    placeholder="name@domain.com"
                    value={email}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    onBlur={handleEmailBlur}
                    className={`w-full bg-slate-900/60 border rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-2 transition-all duration-200 disabled:opacity-50 ${
                      emailTouched
                        ? emailError
                          ? 'border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/10'
                          : 'border-emerald-500/50 focus:border-emerald-500 focus:ring-emerald-500/10'
                        : 'border-white/10 focus:border-indigo-500 focus:ring-indigo-500/20'
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full relative inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 transition-all duration-300 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                  isShaking ? 'animate-shake' : ''
                }`}
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Mengirim Tautan...' : 'Kirim Tautan Reset Password'}</span>
              </button>

              <div className="pt-2 text-center text-xs sm:text-sm text-slate-500">
                Ingat password Anda?{' '}
                <Link
                  href="/login"
                  className="font-medium text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer decoration-none"
                >
                  Masuk Sekarang
                </Link>
              </div>
            </form>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-6 text-center text-xs text-slate-600 border-t border-white/5 bg-slate-950/50">
        © 2026 NowPlaying. Dilindungi undang-undang.
      </footer>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
