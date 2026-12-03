import { ArrowLeft, Check, AlertCircle } from 'lucide-react';
import { FormEvent, useState } from 'react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MonthlyBudgetDataset,
  formatCOP,
  formatNumberCOP,
} from '../data/budgetData';
import { CATEGORY_META } from '../data/categoryMeta';

interface RegisterExpenseViewProps {
  dataset: MonthlyBudgetDataset;
  currentAvailableBalance: number;
  onCancel: () => void;
  onSaveExpense: (payload: {
    amount: number;
    category: ExpenseCategory;
    description: string;
    day: number;
  }) => void;
}

const QUICK_AMOUNTS = [15_000, 30_000, 50_000, 100_000];

interface FormErrors {
  amount?: string;
  category?: string;
  description?: string;
  day?: string;
}

export function RegisterExpenseView({
  dataset,
  currentAvailableBalance,
  onCancel,
  onSaveExpense,
}: RegisterExpenseViewProps) {
  const [rawAmount, setRawAmount] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('Alimentación');
  const [description, setDescription] = useState<string>('');
  const now = new Date();
  const isCurrentMonth =
    dataset.year === now.getFullYear() &&
    dataset.monthNumber === now.getMonth() + 1;
  const [day, setDay] = useState<number>(
    isCurrentMonth ? now.getDate() : dataset.daysInMonth
  );
  const [errors, setErrors] = useState<FormErrors>({});

  const numericAmount = Number(rawAmount.replace(/\D/g, '')) || 0;
  const projectedBalance = currentAvailableBalance - numericAmount;

  const handleAmountChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 9);
    setRawAmount(digitsOnly);
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const handleQuickAmount = (amount: number) => {
    setRawAmount(String(amount));
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const nextErrors: FormErrors = {};

    if (!numericAmount || numericAmount <= 0) {
      nextErrors.amount = 'Ingresa un monto válido mayor a $0 COP.';
    } else if (numericAmount > 50_000_000) {
      nextErrors.amount = 'El monto no puede superar $50.000.000 COP.';
    }

    if (!EXPENSE_CATEGORIES.includes(category)) {
      nextErrors.category = 'Selecciona una categoría válida.';
    }

    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 3) {
      nextErrors.description =
        'Escribe una descripción breve (mínimo 3 caracteres).';
    } else if (trimmedDesc.length > 80) {
      nextErrors.description =
        'La descripción no puede superar los 80 caracteres.';
    }

    if (!Number.isInteger(day) || day < 1 || day > dataset.daysInMonth) {
      nextErrors.day = `Selecciona un día válido entre 1 y ${dataset.daysInMonth}.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSaveExpense({
      amount: numericAmount,
      category,
      description: trimmedDesc,
      day,
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E1512] hover:bg-[#151F1B] border border-white/12 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <div>
            <p className="text-xs font-medium text-[#22E584]/90">
              Registro rápido · {dataset.monthLabel}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              Registrar nuevo gasto
            </h1>
          </div>
        </div>
      </header>

      {/* Fast <30s Registration Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_top_left,rgba(34,229,132,0.10),rgba(11,17,15,0.96)_62%)] p-6 sm:p-8 space-y-6"
      >
        {/* 1. Monto */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="gasto-monto"
              className="block text-sm font-medium text-slate-200"
            >
              ¿Cuánto pagaste? (COP)
            </label>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              Disponible actual: {formatCOP(currentAvailableBalance)}
            </span>
          </div>

          <div className="mt-2 relative">
            <span
              aria-hidden="true"
              className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-2xl font-semibold text-slate-400"
            >
              $
            </span>
            <input
              id="gasto-monto"
              type="text"
              inputMode="numeric"
              autoFocus
              placeholder="0"
              value={numericAmount > 0 ? formatNumberCOP(numericAmount).replace('$', '') : ''}
              onChange={(e) => handleAmountChange(e.target.value)}
              aria-invalid={Boolean(errors.amount)}
              className={`w-full pl-10 pr-16 py-3.5 rounded-xl bg-[#111815] border font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
                errors.amount
                  ? 'border-rose-500/70 focus:ring-rose-500/30'
                  : 'border-white/12 focus:border-[#22E584] focus:ring-[#22E584]/25'
              }`}
            />
            <span
              aria-hidden="true"
              className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-slate-400"
            >
              COP
            </span>
          </div>

          {/* Quick Amount Presets for <30s entry */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 mr-1">Montos rápidos:</span>
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleQuickAmount(preset)}
                className={`px-3 py-1 rounded-full text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  numericAmount === preset
                    ? 'bg-[#22E584]/20 border-[#22E584]/60 text-[#22E584] font-semibold'
                    : 'bg-[#141C18] border-white/10 text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                {formatNumberCOP(preset)}
              </button>
            ))}
          </div>

          {errors.amount && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.amount}</span>
            </p>
          )}
        </div>

        {/* 2. Categoría */}
        <div>
          <span className="block text-sm font-medium text-slate-200 mb-2.5">
            Categoría del gasto
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EXPENSE_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const Icon = meta.icon;
              const isSelected = category === cat;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    if (errors.category) {
                      setErrors((prev) => ({ ...prev, category: undefined }));
                    }
                  }}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584] ${
                    isSelected
                      ? meta.activeRingClass
                      : 'bg-[#111815]/90 border-white/[0.07] hover:bg-[#161F1B] hover:border-white/15'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${meta.containerClass}`}
                    aria-hidden="true"
                  >
                    <Icon className={`w-4 h-4 ${meta.iconClass}`} />
                  </div>
                  <span className="text-sm font-medium text-white truncate">
                    {cat}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.category && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.category}</span>
            </p>
          )}
        </div>

        {/* 3. Descripción & 4. Fecha */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="gasto-descripcion"
              className="block text-sm font-medium text-slate-200"
            >
              Descripción corta
            </label>
            <input
              id="gasto-descripcion"
              type="text"
              maxLength={80}
              placeholder="Ej. Almuerzo corriente, taxi, café..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.description)}
              className={`mt-2 w-full px-4 py-2.5 rounded-xl bg-[#111815] border text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors ${
                errors.description
                  ? 'border-rose-500/70 focus:ring-rose-500/30'
                  : 'border-white/12 focus:border-[#22E584] focus:ring-[#22E584]/25'
              }`}
            />
            {errors.description && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.description}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="gasto-dia"
              className="block text-sm font-medium text-slate-200"
            >
              Día ({dataset.shortMonth})
            </label>
            <select
              id="gasto-dia"
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-white/12 text-sm text-white focus:outline-none focus:border-[#22E584] focus:ring-2 focus:ring-[#22E584]/25"
            >
              {Array.from({ length: dataset.daysInMonth }, (_, i) => dataset.daysInMonth - i).map(
                (dayNum) => (
                  <option key={dayNum} value={dayNum} className="bg-[#0F1714]">
                    {dayNum} {dataset.shortMonth} {dataset.year}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        {/* Live Projected Balance Preview */}
        {numericAmount > 0 && (
          <div className="rounded-xl bg-[#101815] border border-white/[0.07] px-4 py-3 flex items-center justify-between text-xs sm:text-sm">
            <span className="text-slate-400">Saldo disponible después de guardar:</span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                projectedBalance >= 0 ? 'text-[#22E584]' : 'text-rose-400'
              }`}
            >
              {formatCOP(projectedBalance)}
            </span>
          </div>
        )}

        {/* Form Actions */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full bg-[#141C18] hover:bg-[#1A241F] border border-white/12 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#22E584] hover:bg-[#34F599] text-slate-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_24px_rgba(34,229,132,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Guardar gasto</span>
          </button>
        </div>
      </form>
    </div>
  );
}
