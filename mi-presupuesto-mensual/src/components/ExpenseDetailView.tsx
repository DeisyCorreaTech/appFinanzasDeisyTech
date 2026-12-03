import {
  ArrowLeft,
  Calendar,
  FileText,
  Hash,
  Landmark,
  Pencil,
  PieChart,
  Tag,
} from 'lucide-react';
import {
  MovementRecord,
  formatCOP,
  formatNumberCOP,
} from '../data/budgetData';
import { CATEGORY_META } from '../data/categoryMeta';

interface ExpenseDetailViewProps {
  movement?: MovementRecord | null;
  monthLabel: string;
  monthlyBudget: number;
  onBack: () => void;
}

export function ExpenseDetailView({
  movement,
  monthLabel,
  monthlyBudget,
  onBack,
}: ExpenseDetailViewProps) {
  if (!movement) {
    return (
      <div className="max-w-2xl mx-auto">
        <section
          aria-label="Detalle vacío"
          className="rounded-2xl border border-white/[0.09] bg-[#0B120F]/95 px-6 py-16 text-center"
        >
          <p className="text-sm text-slate-400">
            Selecciona un gasto en Movimientos para ver el detalle
          </p>
        </section>
      </div>
    );
  }

  const isIncome = movement.kind === 'income';
  const budgetSharePercent =
    monthlyBudget > 0
      ? ((movement.amount / monthlyBudget) * 100).toFixed(2).replace('.', ',')
      : '0,00';

  const expenseMeta = !isIncome ? CATEGORY_META[movement.category] : null;
  const ExpenseIcon = expenseMeta ? expenseMeta.icon : null;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Top Action Bar */}
      <header className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0E1512] hover:bg-[#151F1B] border border-white/12 text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>

        {/* Botón Editar explícitamente sin funcionalidad según requerimiento */}
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="Edición no habilitada en esta vista"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111815] border border-white/10 text-sm font-medium text-slate-400 opacity-75 cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
          <span>Editar</span>
        </button>
      </header>

      {/* Main Detail Card */}
      <section
        aria-labelledby="detalle-gasto-heading"
        className="rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_top_right,rgba(34,229,132,0.12),rgba(11,17,15,0.96)_65%)] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div className="flex items-center gap-4 min-w-0">
            {isIncome ? (
              <div
                className="w-13 h-13 rounded-2xl border bg-emerald-500/15 border-emerald-400/35 flex items-center justify-center shrink-0 text-2xl"
                aria-hidden="true"
              >
                💰
              </div>
            ) : (
              expenseMeta &&
              ExpenseIcon && (
                <div
                  className={`w-13 h-13 rounded-2xl border flex items-center justify-center shrink-0 ${expenseMeta.containerClass}`}
                  aria-hidden="true"
                >
                  <ExpenseIcon className={`w-6 h-6 ${expenseMeta.iconClass}`} />
                </div>
              )
            )}

            <div className="min-w-0">
              <p className="text-xs font-medium text-[#22E584]">
                {isIncome ? 'Detalle del ingreso' : 'Detalle del gasto'}
              </p>
              <h1
                id="detalle-gasto-heading"
                className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5"
              >
                {movement.description}
              </h1>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <p className="text-xs text-slate-400">
              {isIncome ? 'Valor recibido' : 'Monto registrado'}
            </p>
            <p className="font-mono tabular-nums text-3xl sm:text-[2.1rem] font-semibold tracking-tight text-[#22E584] mt-0.5">
              {isIncome ? '+' : ''}
              {formatNumberCOP(movement.amount)}
              <span className="ml-1.5 text-base font-normal text-[#22E584]/80">
                COP
              </span>
            </p>
          </div>
        </div>

        {/* Complete Movement Fields */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs text-slate-400">
              <Tag className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
              <span>Categoría</span>
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-white">
              {movement.category}
            </dd>
          </div>

          <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
              <span>{isIncome ? 'Fecha del ingreso' : 'Fecha del gasto'}</span>
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-white">
              <time dateTime={movement.isoDate}>
                {movement.weekday}, {movement.fullDateLabel}
              </time>
            </dd>
          </div>

          <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs text-slate-400">
              <FileText className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
              <span>Descripción completa</span>
            </dt>
            <dd className="mt-1.5 text-sm font-medium text-slate-200">
              {movement.description}
            </dd>
          </div>

          {isIncome ? (
            <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4">
              <dt className="flex items-center gap-2 text-xs text-slate-400">
                <Landmark className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
                <span>Medio de pago</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-white">
                {movement.paymentMethod}
              </dd>
            </div>
          ) : (
            <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4">
              <dt className="flex items-center gap-2 text-xs text-slate-400">
                <PieChart className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
                <span>Impacto en el presupuesto</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-white font-mono tabular-nums">
                {budgetSharePercent}%{' '}
                <span className="font-sans font-normal text-xs text-slate-400">
                  de {formatCOP(monthlyBudget)}
                </span>
              </dd>
            </div>
          )}

          {isIncome && movement.notes && (
            <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4 sm:col-span-2">
              <dt className="text-xs text-slate-400">Observaciones</dt>
              <dd className="mt-1.5 text-sm text-slate-200 whitespace-pre-line">
                {movement.notes}
              </dd>
            </div>
          )}

          <div className="rounded-xl bg-[#111815]/90 border border-white/[0.06] p-4 sm:col-span-2 flex items-center justify-between">
            <dt className="flex items-center gap-2 text-xs text-slate-400">
              <Hash className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
              <span>Referencia y periodo</span>
            </dt>
            <dd className="text-xs sm:text-sm font-mono tabular-nums text-slate-300">
              {movement.id.toUpperCase()} · {monthLabel}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
