'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { loginWithCredentials } from '@/app/actions/auth-actions';
import {
  Shield,
  ArrowRight,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Zap,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

export function LoginClient() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [quickFilled, setQuickFilled] = useState(false);

  const handleQuickFillSuperAdmin = () => {
    setEmail('sudheer.kangala@procucev.com');
    setPassword('Procucev@123');
    setErrorMessage(null);
    setQuickFilled(true);
    setTimeout(() => setQuickFilled(false), 2500);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const formData = new FormData();
    formData.append('email', email);
    formData.append('password', password);

    startTransition(async () => {
      const result = await loginWithCredentials(null, formData);
      if (result?.error) {
        setErrorMessage(result.error);
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#070a12] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0d162a] via-[#070a12] to-[#04060a] flex flex-col justify-center items-center p-4 text-zinc-100 font-sans selection:bg-[#FF4D00] selection:text-white">
      <div className="max-w-md w-full space-y-4">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="bg-white rounded-xl p-3.5 shadow-2xl inline-flex items-center justify-center border border-zinc-200/40 mx-auto transition-transform hover:scale-[1.02]">
            <Image
              src="/procucev-logo.png"
              alt="PROCUCEV - Redefining Procurement"
              width={240}
              height={52}
              className="h-9 w-auto object-contain"
              priority
            />
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <span className="text-xl font-black tracking-wider text-white">REACH</span>
            <span className="text-[10px] font-bold text-[#FF4D00] bg-[#FF4D00]/15 px-2.5 py-0.5 rounded-full border border-[#FF4D00]/30 font-mono tracking-wider">
              ENTERPRISE PLATFORM
            </span>
          </div>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
            Industrial Procurement Telecalling & Multi-Channel Communications Engine
          </p>
        </div>

        {/* Primary Enterprise Login Card */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/80 p-6 shadow-2xl space-y-5 backdrop-blur-xl relative overflow-hidden">
          {/* Subtle top ambient glow */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#003882] via-[#00D2FF] to-[#FF4D00]" />

          <div className="flex items-center justify-between pb-1">
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">Enterprise Sign In</h2>
              <p className="text-xs text-zinc-400">Enter your corporate credentials to continue</p>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-zinc-400 font-mono bg-zinc-800/60 px-2 py-1 rounded-md border border-zinc-700/50">
              <Shield className="w-3 h-3 text-emerald-400" />
              <span>PBKDF2-512</span>
            </div>
          </div>

          {/* Quick Fill Helper for Super Admin */}
          <button
            type="button"
            onClick={handleQuickFillSuperAdmin}
            className={`w-full py-2 px-3 rounded-lg border text-xs font-medium flex items-center justify-between transition-all cursor-pointer ${
              quickFilled
                ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                : 'bg-gradient-to-r from-blue-950/40 to-purple-950/40 border-blue-800/40 hover:border-blue-700 text-blue-200 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              {quickFilled ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />
              )}
              <span className="truncate">
                {quickFilled ? 'Super Admin Credentials Filled!' : 'Quick Fill: Super Admin (Sudheer Kangala)'}
              </span>
            </span>
            <span className="text-[10px] font-mono opacity-80 shrink-0 ml-2 bg-black/40 px-1.5 py-0.5 rounded border border-white/10">
              Procucev@123
            </span>
          </button>

          {/* Error Message Banner */}
          {errorMessage && (
            <div className="rounded-lg bg-red-950/60 border border-red-800/60 p-3 text-xs text-red-300 flex items-start gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="leading-snug">{errorMessage}</div>
            </div>
          )}

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                <span>Corporate Email</span>
                <span className="text-[10px] text-zinc-500 font-mono">Work email</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sudheer.kangala@procucev.com"
                  className="w-full h-10 pl-9 pr-3 text-xs bg-zinc-950/70 border border-zinc-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#00D2FF] focus:border-[#00D2FF] text-zinc-100 placeholder:text-zinc-600 transition-colors"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                <span>Password</span>
                <span className="text-[10px] text-zinc-500 font-mono">Encrypted</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-10 pl-9 pr-10 text-xs bg-zinc-950/70 border border-zinc-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#00D2FF] focus:border-[#00D2FF] text-zinc-100 placeholder:text-zinc-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Security Options */}
            <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-zinc-700 bg-zinc-900 text-[#003882] focus:ring-0 focus:ring-offset-0"
                />
                <span>Remember this terminal</span>
              </label>
              <span className="text-zinc-500">7-day active session</span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full h-10 rounded-lg bg-gradient-to-r from-[#003882] to-[#0052be] hover:from-[#004299] hover:to-[#005fd9] text-white text-xs font-semibold shadow-lg shadow-blue-900/30 transition-all flex items-center justify-center gap-2 group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-blue-400/20"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Procucev Reach</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Security and Scale Footer */}
        <div className="text-center space-y-1 text-[11px] text-zinc-500 pt-1">
          <p>Scale Target: 900,000 to 3,000,000 Verified B2B Contacts</p>
          <p className="font-mono text-[10px] text-zinc-600">
            India Telecom DLT Registered · Neon PostgreSQL · PBKDF2-SHA512
          </p>
        </div>
      </div>
    </div>
  );
}
