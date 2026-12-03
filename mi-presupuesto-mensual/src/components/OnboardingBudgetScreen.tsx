import { AlertCircle, Check, LogOut, Sparkles, User, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useState } from 'react';
import { formatCOP, formatNumberCOP } from '../data/budgetData';

interface OnboardingBudgetScreenProps {
  initialName: string;
  email: string | null;
  monthLabel: string;
  onComplete: (payload: { displayName: string; monthlyBudget: number }) => Promise<void>;
  onSignOut: () => void;
}

const BUDGET_PRESETS = [1_500_000, 2_500_000, 3_200_000, 4_500_000];

export function OnboardingBudgetScreen({
  initialName,
  email,
  monthLabel,
  onComplete,
  onSignOut,
}: OnboardingBudgetScreenProps) {
  const [displayName, setDisplayName] = useState(initialName);
  const [rawBudget, setRawBudget] = useState('3200000');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericBudget = Number(rawBudget.replace(/\D/g, '')) || 0;

  const handleBudgetChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
    setRawBudget(digitsOnly);
    if (error) setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = displayName.trim();
    if (trimmedName.length < 2) {
      setError('Escribe tu nombre (mínimo 2 caracteres).');
      return;
    }
    if (!numericBudget || numericBudget <= 0) {
      setError('Ingresa un presupuesto mensual mayor a $0 COP.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onComplete({
        displayName: trimmedName.slice(0, 60),
        monthlyBudget: numericBudget,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos guardar tu presupuesto inicial. Intenta de nuevo.'
      );
      setIsSaving(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050807] text-slate-100 flex items-center justify-center px-4 py-10 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 -left-24 w-[640px] h-[420px] rounded-full bg-emerald-600/14 blur-[130px]" />
        <div className="absolute top-1/3 -right-32 w-[560px] h-[460px] rounded-full bg-[#5B3DF5]/12 blur-[150px]" />
      </div>

      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-lg"
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#22E584]/15 border border-[#22E584]/35 flex items-center justify-center">
              <Wallet className="w-4.5 h-4.5 text-[#22E584]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#22E584]">
                Mi Presupuesto Mensual
              </p>
              {email && (
                <p className="text-xs text-slate-400 truncate max-w-[220px]">
                  {email}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0E1512] hover:bg-[#16211C] border border-white/12 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cambiar cuenta</span>
          </button>
        </div>

        <section className="rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_top_left,rgba(34,229,132,0.10),rgba(11,18,15,0.97)_62%)] p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.65)] space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22E584] mb-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Primera configuración · Tu cuenta empieza desde cero</span>
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              ¿Cuál es tu presupuesto mensual?
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              Define cuánto planeas destinar para tus gastos de{' '}
              <span className="text-slate-200">{monthLabel}</span>. Podrás ajustarlo en cualquier momento desde el dashboard.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="onboarding-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                ¿Cómo quieres que te llamemos?
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="onboarding-name"
                  type="text"
                  maxLength={60}
                  disabled={isSaving}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Tu nombre"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#111815] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584] focus:ring-2 focus:ring-[#22E584]/25"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="onboarding-budget"
                className="block text-sm font-medium text-slate-200 mb-2"
              >
                Presupuesto mensual (COP)
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-2xl font-semibold text-slate-400"
                >
                  $
                </span>
                <input
                  id="onboarding-budget"
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  disabled={isSaving}
                  placeholder="0"
                  value={
                    numericBudget > 0
                      ? formatNumberCOP(numericBudget).replace('$', '')
                      : ''
                  }
                  onChange={(e) => handleBudgetChange(e.target.value)}
                  className="w-full pl-10 pr-16 py-3.5 rounded-xl bg-[#111815] border border-white/12 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:border-[#22E584] focus:ring-2 focus:ring-[#22E584]/25"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-slate-400"
                >
                  COP
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1">Sugeridos:</span>
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      setRawBudget(String(preset));
                      setError(null);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap border ${
                      numericBudget === preset
                        ? 'bg-[#22E584]/20 border-[#22E584]/60 text-[#22E584] font-semibold'
                        : 'bg-[#141C18] border-white/10 text-slate-300 hover:text-white hover:border-white/20'
                    }`}
                  >
                    {formatNumberCOP(preset)}
                  </button>
                ))}
              </div>
            </div>

            {numericBudget > 0 && (
              <div className="rounded-xl bg-[#101815] border border-white/[0.07] px-4 py-3 flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-400">Disponible inicial para gastar:</span>
                <span className="font-mono tabular-nums font-semibold text-[#22E584]">
                  {formatCOP(numericBudget)}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-full bg-[#22E584] hover:bg-[#34F599] disabled:opacity-55 text-slate-950 text-sm font-semibold transition-colors cursor-pointer shadow-[0_0_24px_rgba(34,229,132,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>
                {isSaving ? 'Guardando configuración...' : 'Comenzar con este presupuesto'}
              </span>
            </button>
          </form>
        </section>
      </motion.main>
    </div>
  );
}
