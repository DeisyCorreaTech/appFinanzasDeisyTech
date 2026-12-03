import { ChevronRight, ClipboardList, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MovementRecord,
  formatCOP,
  formatNumberCOP,
  sortMovementsChronologicalDesc,
} from '../data/budgetData';
import { CATEGORY_META } from '../data/categoryMeta';

interface MovementsModalProps {
  isOpen: boolean;
  monthLabel: string;
  movements: MovementRecord[];
  expenseCount: number;
  onClose: () => void;
  onSelectMovement: (movement: MovementRecord) => void;
  onOpenRegisterExpense: () => void;
  onOpenRegisterIncome: () => void;
}

type TypeFilter = 'Todos' | 'Gastos' | 'Ingresos';

export function MovementsModal({
  isOpen,
  monthLabel,
  movements,
  expenseCount,
  onClose,
  onSelectMovement,
  onOpenRegisterExpense,
  onOpenRegisterIncome,
}: MovementsModalProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('Todos');
  const [selectedCategory, setSelectedCategory] = useState<
    ExpenseCategory | 'Todas'
  >('Todas');

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const chronologicalMovements = useMemo(() => {
    const sorted = sortMovementsChronologicalDesc(movements);
    return sorted.filter((item) => {
      if (typeFilter === 'Gastos' && item.kind !== 'expense') return false;
      if (typeFilter === 'Ingresos' && item.kind !== 'income') return false;
      if (
        selectedCategory !== 'Todas' &&
        (item.kind !== 'expense' || item.category !== selectedCategory)
      ) {
        return false;
      }
      return true;
    });
  }, [movements, typeFilter, selectedCategory]);

  const filteredExpensesSum = useMemo(
    () =>
      chronologicalMovements
        .filter((item) => item.kind === 'expense')
        .reduce((sum, item) => sum + item.amount, 0),
    [chronologicalMovements]
  );

  const filteredIncomesSum = useMemo(
    () =>
      chronologicalMovements
        .filter((item) => item.kind === 'income')
        .reduce((sum, item) => sum + item.amount, 0),
    [chronologicalMovements]
  );

  if (!isOpen) return null;

  const isCompletelyEmptyExpenses = expenseCount === 0 && chronologicalMovements.length === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="historial-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
      />

      {/* Modal Window */}
      <div className="relative z-10 w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-white/12 bg-[#0B120F] shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardList className="w-5 h-5 text-[#22E584] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="historial-modal-heading"
                className="font-display text-lg font-semibold text-white truncate"
              >
                Movimientos · {monthLabel}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {expenseCount === 0
                  ? 'Aún no hay gastos registrados en este mes'
                  : 'Ingresos y gastos ordenados cronológicamente'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {expenseCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={onOpenRegisterIncome}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#22E584] hover:bg-[#34F599] text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>Ingreso</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenRegisterExpense}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>Gasto</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar historial"
              className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Filters only shown when there are movements */}
        {movements.length > 0 && (
          <div className="px-5 sm:px-6 py-3.5 border-b border-white/[0.08] bg-[#0E1613] flex flex-col gap-3 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Filtrar por tipo de movimiento"
                className="inline-flex items-center p-1 bg-[#151E1A] border border-white/10 rounded-full"
              >
                {(['Todos', 'Gastos', 'Ingresos'] as TypeFilter[]).map((filter) => {
                  const isActive = typeFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => {
                        setTypeFilter(filter);
                        if (filter === 'Ingresos') setSelectedCategory('Todas');
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                {filteredIncomesSum > 0 && (
                  <span>
                    Ingresos:{' '}
                    <strong className="font-mono tabular-nums text-[#22E584]">
                      +{formatCOP(filteredIncomesSum)}
                    </strong>
                  </span>
                )}
                <span>
                  Gastos:{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {formatCOP(filteredExpensesSum)}
                  </strong>
                </span>
              </div>
            </div>

            {typeFilter !== 'Ingresos' && (
              <div
                role="group"
                aria-label="Filtrar gastos por categoría"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Todas')}
                  aria-pressed={selectedCategory === 'Todas'}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedCategory === 'Todas'
                      ? 'bg-white text-slate-950 font-semibold'
                      : 'bg-[#151E1A] text-slate-300 border border-white/10 hover:text-white'
                  }`}
                >
                  Todas las categorías
                </button>
                {EXPENSE_CATEGORIES.map((category) => {
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      aria-pressed={isActive}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white text-slate-950 font-semibold'
                          : 'bg-[#151E1A] text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          {isCompletelyEmptyExpenses ? (
            <div className="py-10 flex flex-col items-center text-center">
              <div
                className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center mb-4"
                aria-hidden="true"
              >
                <ClipboardList className="w-5 h-5 text-[#22E584]" />
              </div>

              <h3 className="font-display text-lg font-semibold text-white">
                Tus gastos van a vivir aquí
              </h3>
              <p className="text-sm text-slate-400 mt-1.5 max-w-sm">
                Cada vez que pagues algo, lo registras y aparece en esta lista
              </p>

              <button
                type="button"
                onClick={onOpenRegisterExpense}
                className="mt-5 h-10 inline-flex items-center justify-center gap-2 px-5 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] text-white text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shadow-[0_4px_18px_rgba(91,61,245,0.34)]"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>Registrar gasto</span>
              </button>

              <div className="mt-8 pt-5 border-t border-white/[0.08] w-full max-w-md">
                <p className="text-xs text-slate-400">
                  Selecciona un gasto en Movimientos para ver el detalle
                </p>
              </div>
            </div>
          ) : chronologicalMovements.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-300">
                No hay movimientos que coincidan con este filtro.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('Todos');
                  setSelectedCategory('Todas');
                }}
                className="mt-3 px-4 py-1.5 rounded-full bg-[#151F1A] border border-white/12 text-xs font-medium text-[#22E584] hover:bg-[#1B2A23] cursor-pointer"
              >
                Ver todos los movimientos
              </button>
            </div>
          ) : (
            <ul className="space-y-2">
              {chronologicalMovements.map((movement) => {
                if (movement.kind === 'income') {
                  return (
                    <li key={movement.id}>
                      <button
                        type="button"
                        onClick={() => onSelectMovement(movement)}
                        className="w-full text-left px-3.5 py-3 rounded-xl bg-emerald-500/[0.07] hover:bg-emerald-500/[0.12] border border-emerald-500/25 hover:border-emerald-400/40 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl border bg-emerald-500/15 border-emerald-400/35 flex items-center justify-center shrink-0 text-base"
                            aria-hidden="true"
                          >
                            💰
                          </div>

                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {movement.description}
                            </p>
                            <p className="text-xs text-emerald-300/80 mt-0.5 truncate">
                              <time dateTime={movement.isoDate}>{movement.dateLabel}</time>
                              <span aria-hidden="true" className="mx-1.5 text-emerald-500/50">
                                •
                              </span>
                              <span>Ingreso</span>
                              <span aria-hidden="true" className="mx-1.5 text-emerald-500/50">
                                ·
                              </span>
                              <span>{movement.category}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#22E584] whitespace-nowrap">
                            +{formatNumberCOP(movement.amount)}
                            <span className="ml-1 text-xs font-normal text-[#22E584]/80">
                              COP
                            </span>
                          </span>
                          <ChevronRight
                            className="w-4 h-4 text-emerald-400/70 shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    </li>
                  );
                }

                const meta = CATEGORY_META[movement.category];
                const Icon = meta.icon;

                return (
                  <li key={movement.id}>
                    <button
                      type="button"
                      onClick={() => onSelectMovement(movement)}
                      className="w-full text-left px-3.5 py-3 rounded-xl bg-[#111815]/90 hover:bg-[#17211C] border border-white/[0.06] hover:border-emerald-500/30 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.containerClass}`}
                          aria-hidden="true"
                        >
                          <Icon className={`w-4.5 h-4.5 ${meta.iconClass}`} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {movement.description}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5 truncate">
                            <span>{movement.category}</span>
                            <span aria-hidden="true" className="mx-1.5 text-slate-600">
                              ·
                            </span>
                            <time dateTime={movement.isoDate}>
                              {movement.weekday} {movement.fullDateLabel}
                            </time>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono tabular-nums text-sm font-semibold text-white whitespace-nowrap">
                          {formatNumberCOP(movement.amount)}
                          <span className="ml-1 text-xs font-normal text-slate-400">
                            COP
                          </span>
                        </span>
                        <ChevronRight
                          className="w-4 h-4 text-slate-500 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
