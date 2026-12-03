import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  FileText,
  Pencil,
  TrendingUp,
  X,
} from 'lucide-react';
import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { formatCOP, formatNumberCOP } from '../data/budgetData';

interface MonthlySummaryProps {
  baseBudget: number;
  totalIncome: number;
  effectiveBudget: number;
  totalSpent: number;
  availableBalance: number;
  expenseCount: number;
  incomeCount: number;
  onUpdateBudget: (newBudget: number) => void;
  quickActions?: ReactNode;
}

export function MonthlySummary({
  baseBudget,
  totalIncome,
  effectiveBudget,
  totalSpent,
  availableBalance,
  expenseCount,
  incomeCount,
  onUpdateBudget,
  quickActions,
}: MonthlySummaryProps) {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(baseBudget));
  const [budgetError, setBudgetError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditingBudget) {
      setBudgetInput(String(baseBudget));
      setBudgetError(null);
    }
  }, [baseBudget, isEditingBudget]);

  const rawSpentRatio = effectiveBudget > 0 ? totalSpent / effectiveBudget : 0;
  const clampedSpentRatio = Math.min(Math.max(rawSpentRatio, 0), 1);
  const availableRatio = Math.max(1 - rawSpentRatio, 0);

  const spentPercent = (rawSpentRatio * 100).toFixed(1).replace('.', ',');
  const availablePercent = (availableRatio * 100).toFixed(1).replace('.', ',');
  const spentWidth = `${(clampedSpentRatio * 100).toFixed(2)}%`;

  const isNegativeBalance = availableBalance < 0;

  const handleOpenEdit = () => {
    setBudgetInput(String(baseBudget));
    setBudgetError(null);
    setIsEditingBudget(true);
  };

  const handleCancelEdit = () => {
    setBudgetInput(String(baseBudget));
    setBudgetError(null);
    setIsEditingBudget(false);
  };

  const handleSaveBudget = (event: FormEvent) => {
    event.preventDefault();
    const numericValue = Number(budgetInput.replace(/\D/g, '')) || 0;
    if (numericValue <= 0) {
      setBudgetError('Ingresa un presupuesto mayor a $0 COP.');
      return;
    }
    if (numericValue > 100_000_000) {
      setBudgetError('El presupuesto no puede superar $100.000.000 COP.');
      return;
    }
    onUpdateBudget(numericValue);
    setIsEditingBudget(false);
    setBudgetError(null);
  };

  const numericDraft = Number(budgetInput.replace(/\D/g, '')) || 0;

  return (
    <div>
      {/* 3 KPI Cards */}
      <section
        aria-label="Indicadores financieros principales"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {/* Presupuesto mensual (Editable inline + ingresos sumados) */}
        <div className="rounded-2xl border border-white/[0.08] bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.09),rgba(11,17,15,0.94)_65%)] p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <FileText className="w-4 h-4 text-[#22E584] shrink-0" aria-hidden="true" />
              <span>Presupuesto mensual</span>
            </div>

            {!isEditingBudget && (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
              >
                <Pencil className="w-3 h-3 text-[#22E584]" aria-hidden="true" />
                <span>Editar</span>
              </button>
            )}
          </div>

          {isEditingBudget ? (
            <form onSubmit={handleSaveBudget} className="mt-3 space-y-2.5">
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-base font-semibold text-slate-400"
                >
                  $
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  aria-label="Nuevo presupuesto base mensual en COP"
                  value={
                    numericDraft > 0
                      ? formatNumberCOP(numericDraft).replace('$', '')
                      : ''
                  }
                  onChange={(e) => {
                    setBudgetInput(e.target.value.replace(/\D/g, '').slice(0, 9));
                    if (budgetError) setBudgetError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') handleCancelEdit();
                  }}
                  className="w-full pl-7 pr-12 py-2 rounded-xl bg-[#0B110F] border border-[#22E584]/60 font-mono tabular-nums text-lg font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#22E584]/30"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-400"
                >
                  COP
                </span>
              </div>

              {budgetError && (
                <p className="flex items-center gap-1.5 text-xs text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{budgetError}</span>
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22E584] hover:bg-[#34F599] text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancelar</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="mt-3 font-mono tabular-nums text-3xl sm:text-[2rem] leading-none font-semibold tracking-tight text-white">
                {formatNumberCOP(effectiveBudget)}
                <span className="ml-2 text-base sm:text-lg font-normal text-slate-300">
                  COP
                </span>
              </p>
              <p className="mt-3 text-xs text-slate-400">
                {totalIncome > 0
                  ? `Base ${formatCOP(baseBudget)} + ${formatCOP(totalIncome)} (${incomeCount} ${incomeCount === 1 ? 'ingreso' : 'ingresos'})`
                  : 'Límite asignado · Haz clic en Editar para ajustarlo'}
              </p>
            </>
          )}
        </div>

        {/* Total gastado */}
        <div className="rounded-2xl border border-white/[0.08] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.07),rgba(11,17,15,0.94)_70%)] p-6">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <TrendingUp className="w-4 h-4 text-[#22E584] shrink-0" aria-hidden="true" />
            <span>Total gastado</span>
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl sm:text-[2rem] leading-none font-semibold tracking-tight text-white">
            {formatNumberCOP(totalSpent)}
            <span className="ml-2 text-base sm:text-lg font-normal text-slate-300">
              COP
            </span>
          </p>
          <p className="mt-3 text-xs text-slate-400">
            {expenseCount} gastos diarios registrados ·{' '}
            <span
              className={`font-mono tabular-nums font-medium ${
                isNegativeBalance ? 'text-rose-400' : 'text-slate-200'
              }`}
            >
              {spentPercent}%
            </span>{' '}
            del presupuesto
          </p>
        </div>

        {/* Disponible para gastar / Estado de cuenta */}
        <div
          className={`rounded-2xl border p-6 transition-colors ${
            isNegativeBalance
              ? 'border-rose-500/40 bg-[radial-gradient(ellipse_at_top_right,rgba(244,63,94,0.16),rgba(17,11,13,0.96)_70%)]'
              : 'border-emerald-500/25 bg-[radial-gradient(ellipse_at_top_right,rgba(34,229,132,0.16),rgba(11,18,15,0.95)_70%)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div
              className={`flex items-center gap-2 text-sm font-medium ${
                isNegativeBalance ? 'text-rose-400' : 'text-[#22E584]'
              }`}
            >
              {isNegativeBalance ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#22E584] shrink-0" aria-hidden="true" />
              )}
              <span>Disponible para gastar</span>
            </div>

            <span
              className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                isNegativeBalance ? 'text-rose-400' : 'text-[#22E584]'
              }`}
            >
              {isNegativeBalance ? 'Balance negativo' : 'Balance positivo'}
            </span>
          </div>

          <p
            className={`mt-3 font-mono tabular-nums text-3xl sm:text-[2rem] leading-none font-semibold tracking-tight ${
              isNegativeBalance ? 'text-rose-400' : 'text-[#22E584]'
            }`}
          >
            {formatNumberCOP(availableBalance)}
            <span
              className={`ml-2 text-base sm:text-lg font-normal ${
                isNegativeBalance ? 'text-rose-400/85' : 'text-[#22E584]/85'
              }`}
            >
              COP
            </span>
          </p>

          <p className="mt-3 text-xs text-slate-300">
            {isNegativeBalance
              ? `Presupuesto excedido en ${formatCOP(Math.abs(availableBalance))}`
              : `${availablePercent}% disponible para finalizar el mes`}
          </p>
        </div>
      </section>

      {quickActions}

      {/* Indicador visual de progreso y estado de cuenta */}
      <section
        aria-label="Progreso del presupuesto mensual"
        className={`mt-6 rounded-2xl border bg-[#0B110F]/95 px-5 py-4 ${
          isNegativeBalance ? 'border-rose-500/30' : 'border-white/[0.08]'
        }`}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-sm shrink-0 ${
                isNegativeBalance ? 'bg-rose-500' : 'bg-[#22E584]'
              }`}
              aria-hidden="true"
            />
            <span className="text-slate-300">
              Gastado:{' '}
              <strong
                className={`font-mono tabular-nums font-semibold ${
                  isNegativeBalance ? 'text-rose-400' : 'text-white'
                }`}
              >
                {spentPercent}%
              </strong>
            </span>
            <span className="font-mono tabular-nums text-slate-300 text-xs sm:text-sm ml-1">
              {formatCOP(totalSpent)}
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-sm sm:justify-end">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-sm shrink-0 ${
                isNegativeBalance ? 'bg-rose-500/70' : 'bg-emerald-400/45'
              }`}
              aria-hidden="true"
            />
            <span className="text-slate-300">
              Estado:{' '}
              <strong
                className={`font-semibold ${
                  isNegativeBalance ? 'text-rose-400' : 'text-[#22E584]'
                }`}
              >
                {isNegativeBalance ? 'Balance negativo' : 'Balance positivo'}
              </strong>
            </span>
            <span
              className={`font-mono tabular-nums font-medium text-xs sm:text-sm ml-1 ${
                isNegativeBalance ? 'text-rose-400' : 'text-[#22E584]'
              }`}
            >
              {formatCOP(availableBalance)}
            </span>
          </div>
        </div>

        <div
          role="progressbar"
          aria-label="Porcentaje del presupuesto gastado frente al disponible"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(Math.round(rawSpentRatio * 100), 100)}
          className="mt-3 h-3 w-full rounded-full bg-[#1C2320] overflow-hidden"
        >
          <div
            style={{ width: spentWidth }}
            className={`h-full rounded-full transition-all duration-300 ${
              isNegativeBalance
                ? 'bg-gradient-to-r from-rose-600 via-rose-500 to-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                : 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#22E584] shadow-[0_0_16px_rgba(34,229,132,0.45)]'
            }`}
          />
        </div>
      </section>
    </div>
  );
}
