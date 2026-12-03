import { BarChart3, ClipboardList, Plus } from 'lucide-react';

interface EmptyDashboardPanelsProps {
  onRegisterExpense: () => void;
}

export function EmptyDashboardPanels({
  onRegisterExpense,
}: EmptyDashboardPanelsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Dashboard vacío (Left 7 cols) */}
      <section
        aria-labelledby="dashboard-vacio-heading"
        className="lg:col-span-7 rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.08),rgba(11,17,15,0.96)_62%)] p-8 sm:p-10 flex flex-col items-center justify-center text-center min-h-[340px]"
      >
        <div
          className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center mb-5"
          aria-hidden="true"
        >
          <BarChart3 className="w-6 h-6 text-[#22E584]" />
        </div>

        <h2
          id="dashboard-vacio-heading"
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white max-w-md"
        >
          Aún no hay gastos este mes
        </h2>

        <p className="text-sm text-slate-400 mt-2 max-w-md leading-relaxed">
          Registra el primero y empieza a ver en qué se va la plata
        </p>

        <button
          type="button"
          onClick={onRegisterExpense}
          className="mt-6 h-11 inline-flex items-center justify-center gap-2 px-6 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] text-white text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shadow-[0_4px_20px_rgba(91,61,245,0.36)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Plus className="w-4 h-4 stroke-[2.5] shrink-0" aria-hidden="true" />
          <span>Registrar tu primer gasto</span>
        </button>
      </section>

      {/* Movimientos vacío + Detalle vacío (Right 5 cols) */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        {/* Movimientos vacío */}
        <section
          aria-labelledby="movimientos-vacio-heading"
          className="flex-1 rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.09),rgba(11,17,15,0.96)_65%)] p-6 flex flex-col items-center justify-center text-center"
        >
          <div
            className="w-11 h-11 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center mb-4"
            aria-hidden="true"
          >
            <ClipboardList className="w-5 h-5 text-[#22E584]" />
          </div>

          <h2
            id="movimientos-vacio-heading"
            className="font-display text-lg font-semibold tracking-tight text-white"
          >
            Tus gastos van a vivir aquí
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-xs leading-relaxed">
            Cada vez que pagues algo, lo registras y aparece en esta lista
          </p>

          <button
            type="button"
            onClick={onRegisterExpense}
            className="mt-5 h-10 inline-flex items-center justify-center gap-2 px-5 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] text-white text-xs sm:text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shadow-[0_4px_18px_rgba(91,61,245,0.34)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Plus className="w-4 h-4 stroke-[2.5] shrink-0" aria-hidden="true" />
            <span>Registrar gasto</span>
          </button>
        </section>

        {/* Detalle vacío (sin botón) */}
        <section
          aria-label="Detalle vacío"
          className="rounded-2xl border border-white/[0.08] bg-[#0B110F]/90 px-6 py-5 text-center"
        >
          <p className="text-xs font-medium tracking-wide text-slate-500 mb-1">
            Detalle
          </p>
          <p className="text-sm text-slate-400">
            Selecciona un gasto en Movimientos para ver el detalle
          </p>
        </section>
      </div>
    </div>
  );
}
