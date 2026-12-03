import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Landmark,
  Tag,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  INCOME_CATEGORIES,
  IncomeCategory,
  PAYMENT_METHODS,
  PaymentMethod,
  formatCOP,
  formatNumberCOP,
  getTodayIsoDate,
} from '../data/budgetData';

interface RegisterIncomeViewProps {
  monthLabel: string;
  currentAvailableBalance: number;
  onCancel: () => void;
  onSaveIncome: (payload: {
    amount: number;
    description: string;
    category: IncomeCategory;
    isoDate: string;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => void;
}

interface IncomeFormErrors {
  amount?: string;
  description?: string;
  category?: string;
  isoDate?: string;
  paymentMethod?: string;
}

export function RegisterIncomeView({
  monthLabel,
  currentAvailableBalance,
  onCancel,
  onSaveIncome,
}: RegisterIncomeViewProps) {
  const [rawAmount, setRawAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IncomeCategory>('Salario');
  const [isoDate, setIsoDate] = useState<string>(getTodayIsoDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cuenta bancaria');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<IncomeFormErrors>({});
  const [isSavedSuccess, setIsSavedSuccess] = useState(false);

  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const numericAmount = Number(rawAmount.replace(/\D/g, '')) || 0;
  const projectedBalance = currentAvailableBalance + numericAmount;

  const handleAmountChange = (value: string) => {
    if (value.includes('-')) {
      setErrors((prev) => ({
        ...prev,
        amount: 'No se permiten valores negativos.',
      }));
      return;
    }
    const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
    setRawAmount(digitsOnly);
    if (errors.amount) {
      setErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSavedSuccess) return;

    const nextErrors: IncomeFormErrors = {};

    if (!rawAmount || numericAmount <= 0) {
      nextErrors.amount =
        'Ingresa un valor válido mayor a $0 COP (no se permiten valores en cero o negativos).';
    } else if (numericAmount > 500_000_000) {
      nextErrors.amount = 'El valor del ingreso es demasiado alto.';
    }

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      nextErrors.description = 'La descripción del ingreso es obligatoria.';
    } else if (trimmedDesc.length < 2) {
      nextErrors.description = 'Escribe una descripción de al menos 2 caracteres.';
    }

    if (!INCOME_CATEGORIES.includes(category)) {
      nextErrors.category = 'Selecciona una categoría válida.';
    }

    if (!isoDate) {
      nextErrors.isoDate = 'Selecciona la fecha del ingreso.';
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      nextErrors.paymentMethod = 'Selecciona un medio de pago válido.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      amount: numericAmount,
      description: trimmedDesc,
      category,
      isoDate,
      paymentMethod,
      notes: notes.trim() ? notes.trim() : undefined,
    };

    setIsSavedSuccess(true);
    redirectTimerRef.current = window.setTimeout(() => {
      onSaveIncome(payload);
    }, 650);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-2xl mx-auto space-y-5"
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSavedSuccess}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E1512] hover:bg-[#151F1B] border border-white/12 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver</span>
          </button>

          <div>
            <p className="text-xs font-medium text-[#8E79FF]">
              Mi Presupuesto Mensual · {monthLabel}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              Registrar Nuevo Ingreso
            </h1>
          </div>
        </div>
      </header>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-white/[0.10] bg-[radial-gradient(ellipse_at_top_left,rgba(91,61,245,0.16),rgba(11,17,15,0.97)_62%)] shadow-[0_20px_60px_rgba(0,0,0,0.45)] p-6 sm:p-8 space-y-5"
      >
        {isSavedSuccess && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3.5 flex items-center gap-3 text-sm font-medium text-emerald-200"
          >
            <CheckCircle2 className="w-5 h-5 text-[#22E584] shrink-0" aria-hidden="true" />
            <span>✅ Ingreso registrado correctamente. Actualizando Dashboard...</span>
          </motion.div>
        )}

        {/* 1. Valor del ingreso (obligatorio) */}
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="ingreso-valor"
              className="block text-sm font-medium text-slate-200"
            >
              Valor del ingreso <span className="text-[#8E79FF]">*</span>
            </label>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              Saldo actual: {formatCOP(currentAvailableBalance)}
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
              id="ingreso-valor"
              type="text"
              inputMode="numeric"
              autoFocus
              placeholder="850.000"
              disabled={isSavedSuccess}
              value={
                numericAmount > 0
                  ? formatNumberCOP(numericAmount).replace('$', '')
                  : ''
              }
              onChange={(e) => handleAmountChange(e.target.value)}
              aria-invalid={Boolean(errors.amount)}
              className={`w-full pl-10 pr-16 py-3.5 rounded-xl bg-[#11161C] border font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
                errors.amount
                  ? 'border-rose-500/70 focus:ring-rose-500/30'
                  : 'border-white/12 focus:border-[#5B3DF5] focus:ring-[#5B3DF5]/35'
              }`}
            />
            <span
              aria-hidden="true"
              className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-slate-400"
            >
              COP
            </span>
          </div>

          {errors.amount && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.amount}</span>
            </p>
          )}
        </div>

        {/* 2. Descripción */}
        <div>
          <label
            htmlFor="ingreso-descripcion"
            className="block text-sm font-medium text-slate-200"
          >
            Descripción <span className="text-[#8E79FF]">*</span>
          </label>
          <input
            id="ingreso-descripcion"
            type="text"
            maxLength={80}
            disabled={isSavedSuccess}
            placeholder="Ej. Salario, Freelance, Venta de computador, Bonificación..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) {
                setErrors((prev) => ({ ...prev, description: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.description)}
            className={`mt-2 w-full px-4 py-2.5 rounded-xl bg-[#11161C] border text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors ${
              errors.description
                ? 'border-rose-500/70 focus:ring-rose-500/30'
                : 'border-white/12 focus:border-[#5B3DF5] focus:ring-[#5B3DF5]/35'
            }`}
          />
          {errors.description && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.description}</span>
            </p>
          )}
        </div>

        {/* 3. Categoría, 4. Fecha del ingreso, 5. Medio de pago */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="ingreso-categoria"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-200"
            >
              <Tag className="w-3.5 h-3.5 text-[#8E79FF]" aria-hidden="true" />
              <span>Categoría</span>
            </label>
            <select
              id="ingreso-categoria"
              disabled={isSavedSuccess}
              value={category}
              onChange={(e) => setCategory(e.target.value as IncomeCategory)}
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#11161C] border border-white/12 text-sm text-white focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35"
            >
              {INCOME_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#0F131A]">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ingreso-fecha"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-200"
            >
              <Calendar className="w-3.5 h-3.5 text-[#8E79FF]" aria-hidden="true" />
              <span>Fecha del ingreso</span>
            </label>
            <input
              id="ingreso-fecha"
              type="date"
              disabled={isSavedSuccess}
              value={isoDate}
              onChange={(e) => {
                setIsoDate(e.target.value);
                if (errors.isoDate) {
                  setErrors((prev) => ({ ...prev, isoDate: undefined }));
                }
              }}
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#11161C] border border-white/12 text-sm text-white focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35 [color-scheme:dark]"
            />
            {errors.isoDate && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.isoDate}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="ingreso-medio"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-200"
            >
              <Landmark className="w-3.5 h-3.5 text-[#8E79FF]" aria-hidden="true" />
              <span>Medio de pago</span>
            </label>
            <select
              id="ingreso-medio"
              disabled={isSavedSuccess}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#11161C] border border-white/12 text-sm text-white focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35"
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method} className="bg-[#0F131A]">
                  {method}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 6. Observaciones (opcional) */}
        <div>
          <label
            htmlFor="ingreso-observaciones"
            className="block text-sm font-medium text-slate-200"
          >
            Observaciones{' '}
            <span className="text-xs font-normal text-slate-400">(opcional)</span>
          </label>
          <textarea
            id="ingreso-observaciones"
            rows={3}
            maxLength={240}
            disabled={isSavedSuccess}
            placeholder="Notas adicionales sobre este ingreso..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-2 w-full px-4 py-2.5 rounded-xl bg-[#11161C] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35 resize-none"
          />
        </div>

        {/* Projected Balance Preview */}
        {numericAmount > 0 && (
          <div className="rounded-xl bg-[#11161C] border border-[#5B3DF5]/30 px-4 py-3 flex items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="text-slate-300">
              Nuevo saldo disponible tras este ingreso:
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#22E584]">
              {formatCOP(projectedBalance)}
            </span>
          </div>
        )}

        {/* Buttons */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSavedSuccess}
            className="px-5 py-2.5 rounded-full bg-slate-700/60 hover:bg-slate-600/75 text-slate-200 text-sm font-medium transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={isSavedSuccess}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] active:scale-[0.98] text-white text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_24px_rgba(91,61,245,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-70"
          >
            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{isSavedSuccess ? 'Guardado...' : 'Guardar ingreso'}</span>
          </button>
        </div>
      </form>
    </motion.div>
  );
}
