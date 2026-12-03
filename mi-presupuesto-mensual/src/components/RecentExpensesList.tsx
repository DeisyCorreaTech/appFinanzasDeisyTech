import { ArrowRight, ClipboardList } from 'lucide-react';
import {
  MovementRecord,
  formatNumberCOP,
  sortMovementsChronologicalDesc,
} from '../data/budgetData';
import { CATEGORY_META } from '../data/categoryMeta';

interface RecentExpensesListProps {
  movements: MovementRecord[];
  selectedDay: number | null;
  onSelectMovement: (movement: MovementRecord) => void;
  onOpenAllMovements: () => void;
}

export function RecentExpensesList({
  movements,
  selectedDay,
  onSelectMovement,
  onOpenAllMovements,
}: RecentExpensesListProps) {
  const recentFive = sortMovementsChronologicalDesc(movements).slice(0, 5);
  const recentExpensesTotal = recentFive
    .filter((m) => m.kind === 'expense')
    .reduce((sum, item) => sum + item.amount, 0);

  return (
    <section
      aria-labelledby="ultimos-movimientos-heading"
      className="rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.12),rgba(11,17,15,0.96)_62%)] p-6 flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[#22E584] shrink-0" aria-hidden="true" />
              <h2
                id="ultimos-movimientos-heading"
                className="text-lg font-semibold tracking-tight text-white"
              >
                Últimos movimientos
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Los 5 movimientos más recientes registrados
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAllMovements}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#22E584] hover:text-[#6EE7B7] transition-colors cursor-pointer whitespace-nowrap shrink-0 mt-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
          >
            <span>Ver todo</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <ul className="space-y-2.5 mt-5">
          {recentFive.map((movement) => {
            if (movement.kind === 'income') {
              return (
                <li key={movement.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMovement(movement)}
                    className="w-full text-left px-3.5 py-3 rounded-xl border bg-emerald-500/[0.07] border-emerald-500/25 hover:bg-emerald-500/[0.12] hover:border-emerald-400/40 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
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

                    <span className="font-mono tabular-nums text-sm font-semibold text-[#22E584] whitespace-nowrap shrink-0">
                      +{formatNumberCOP(movement.amount)}
                      <span className="ml-1 text-xs font-normal text-[#22E584]/80">
                        COP
                      </span>
                    </span>
                  </button>
                </li>
              );
            }

            const meta = CATEGORY_META[movement.category];
            const Icon = meta.icon;
            const isSelected = selectedDay === movement.day;

            return (
              <li key={movement.id}>
                <button
                  type="button"
                  onClick={() => onSelectMovement(movement)}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584] ${
                    isSelected
                      ? 'bg-[#16221C] border-emerald-500/35'
                      : 'bg-[#111815]/90 border-white/[0.06] hover:bg-[#151E1A] hover:border-white/15'
                  }`}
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
                        {movement.category}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        <time dateTime={movement.isoDate}>
                          {movement.fullDateLabel}
                        </time>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">
                          ·
                        </span>
                        <span>{movement.description}</span>
                      </p>
                    </div>
                  </div>

                  <span className="font-mono tabular-nums text-sm font-semibold text-white whitespace-nowrap shrink-0">
                    {formatNumberCOP(movement.amount)}
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      COP
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
        <span className="text-slate-400">Gastos en últimos 5 movimientos</span>
        <span className="font-mono tabular-nums text-sm font-semibold text-white">
          {formatNumberCOP(recentExpensesTotal)}
          <span className="ml-1 text-xs font-normal text-slate-400">COP</span>
        </span>
      </div>
    </section>
  );
}
