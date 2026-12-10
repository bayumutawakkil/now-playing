'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Tv2,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Check,
  X,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';

const MIN_PASSWORD_LENGTH = 8;

function getPasswordStrength(pass) {
  if (!pass) {
    return { score: 0, label: 'Kosong', color: 'bg-slate-700', textClass: 'text-slate-500', width: 'w-0' };
  }
  let score = 0;
  if (pass.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (/[a-zA-Z]/.test(pass) && /[0-9]/.test(pass)) score += 1;
  if (/[^a-z0-9]/.test(pass) || pass.length >= 12) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Lemah', color: 'bg-rose-500', textClass: 'text-rose-400', width: 'w-1/3' };
  }
  if (score === 2) {
    return { score: 2, label: 'Sedang', color: 'bg-amber-500', textClass: 'text-amber-400', width: 'w-2/3' };
  }
  return { score: 3, label: 'Kuat', color: 'bg-emerald-500', textClass: 'text-emerald-400', width: 'w-full' };
}

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const codeParam = searchParams.get('code');
  const tokenHashParam = searchParams.get('token_hash');
  const typeParam = searchParams.get('type');

  const [sessionState, setSessionState] = useState('checking'); // 'checking' | 'ready' | 'invalid'
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
        setSessionState('ready');
      }
    });

    const verifyRecoverySession = async () => {
      try {
        if (tokenHashParam && typeParam === 'recovery') {
          const { error: otpError } = await supabase.auth.verifyOtp({
            type: 'recovery',
            token_hash: tokenHashParam,
          });
          if (!otpError && isMounted) {
            setSessionState('ready');
            return;
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          if (isMounted) setSessionState('ready');
          return;
        }

        if (codeParam) {
          const { error: codeError } = await supabase.auth.exchangeCodeForSession(codeParam);
          if (!codeError && isMounted) {
            setSessionState('ready');
            return;
          }
        }

        if (isMounted) {
          setSessionState('invalid');
        }
      } catch {
        if (isMounted) {
          setSessionState('invalid');
        }
      }
    };

    verifyRecoverySession();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [codeParam, supabase, tokenHashParam, typeParam]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
  };

  const strength = getPasswordStrength(password);
  const isPasswordMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Password baru minimal harus terdiri dari ${MIN_PASSWORD_LENGTH} karakter.`);
      triggerShake();
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi password tidak cocok dengan password baru.');
      triggerShake();
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(error.message);
        triggerShake();
        setIsSubmitting(false);
        return;
      }

      setSuccessMessage('Password berhasil diperbarui! Mengarahkan ke halaman login...');
      await supabase.auth.signOut();
      setTimeout(() => {
        router.push('/login?reset=success');
      }, 1200);
    } catch (err) {
      setErrorMessage(err?.message || 'Gagal memperbarui password.');
      triggerShake();
      setIsSubmitting(false);
    }
  };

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
        <div className="absolute top-1/4 right-1/4 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-[120px] animate-pulse-slow" />
        <div className="absolute bottom-1/4 left-1/4 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-[100px] animate-pulse-slow" />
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
          {sessionState === 'checking' ? (
            <div className="py-12 flex flex-col items-center justify-center gap-4">
              <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
              <p className="text-xs sm:text-sm text-slate-400">Memverifikasi sesi pemulihan...</p>
            </div>
          ) : sessionState === 'invalid' ? (
            <div data-testid="reset-password-invalid" className="text-center space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white mb-2">
                  Tautan Tidak Valid atau Kedaluwarsa
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Sesi pemulihan password tidak ditemukan atau tautan reset sudah tidak berlaku.
                  Silakan minta tautan pemulihan baru.
                </p>
              </div>
              <Link
                href="/forgot-password"
                className="w-full inline-flex items-center justify-center py-3 px-4 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 transition-all shadow-lg shadow-indigo-500/25"
              >
                Minta Tautan Pemulihan Baru
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto mb-4">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                  Atur Password Baru
                </h1>
                <p className="text-xs sm:text-sm text-slate-400">
                  Buat password baru yang kuat untuk mengamankan akun NowPlaying Anda.
                </p>
              </div>

              {successMessage && (
                <div
                  data-testid="reset-password-success"
                  className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs text-center font-medium animate-fade-in"
                >
                  {successMessage}
                </div>
              )}

              {errorMessage && (
                <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs text-center font-medium animate-fade-in">
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs font-semibold text-slate-300 uppercase tracking-wide"
                    >
                      Password Baru
                    </label>
                    {password && (
                      <span className={`text-[10px] font-semibold ${strength.textClass}`}>
                        Kekuatan: {strength.label}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={MIN_PASSWORD_LENGTH}
                      disabled={isSubmitting}
                      placeholder="Minimal 8 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-900/60 border border-white/10 rounded-xl py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {password && (
                    <div className="w-full h-1 bg-slate-800 rounded-full mt-1.5 overflow-hidden">
                      <div
                        className={`h-full ${strength.color} ${strength.width} transition-all duration-300`}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label
                      htmlFor="confirmPassword"
                      className="block text-xs font-semibold text-slate-300 uppercase tracking-wide"
                    >
                      Konfirmasi Password Baru
                    </label>
                    {confirmPassword && (
                      <span
                        className={`text-[10px] font-semibold flex items-center gap-1 ${
                          isPasswordMatch ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isPasswordMatch ? (
                          <>
                            <Check className="w-3 h-3" /> Cocok
                          </>
                        ) : (
                          <>
                            <X className="w-3 h-3" /> Tidak cocok
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      disabled={isSubmitting}
                      placeholder="Ulangi password baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`w-full bg-slate-900/60 border rounded-xl py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-2 transition-all duration-200 disabled:opacity-50 ${
                        confirmPassword.length > 0
                          ? isPasswordMatch
                            ? 'border-emerald-500/50 focus:border-emerald-500 focus:ring-emerald-500/10'
                            : 'border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/10'
                          : 'border-white/10 focus:border-indigo-500 focus:ring-indigo-500/20'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={
                        showConfirmPassword
                          ? 'Sembunyikan konfirmasi password'
                          : 'Tampilkan konfirmasi password'
                      }
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(successMessage)}
                  className={`w-full relative inline-flex items-center justify-center py-3 px-4 rounded-xl font-semibold text-white bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 transition-all duration-300 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                    isShaking ? 'animate-shake' : ''
                  }`}
                >
                  {isSubmitting ? 'Menyimpan Password...' : 'Simpan Password Baru'}
                </button>
              </form>
            </>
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
