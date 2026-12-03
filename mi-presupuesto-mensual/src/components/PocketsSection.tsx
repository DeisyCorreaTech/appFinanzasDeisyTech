import {
  AlertCircle,
  Check,
  PiggyBank,
  Plus,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { FormEvent, useState } from 'react';
import {
  BudgetPocket,
  POCKET_TYPES,
  PocketType,
  formatCOP,
  formatNumberCOP,
} from '../data/budgetData';

interface PocketsSectionProps {
  pockets: BudgetPocket[];
  onCreatePocket: (payload: {
    name: string;
    type: PocketType;
    currentAmount: number;
    targetAmount: number;
  }) => void;
  onContributePocket: (pocketId: string, amount: number) => void;
}

const POCKET_TYPE_META: Record<
  PocketType,
  {
    icon: ComponentType<{ className?: string }>;
    badgeClass: string;
    iconClass: string;
    barClass: string;
  }
> = {
  Presupuesto: {
    icon: Wallet,
    badgeClass: 'bg-sky-500/15 border-sky-400/25',
    iconClass: 'text-sky-400',
    barClass: 'from-sky-500 to-sky-400',
  },
  Ahorro: {
    icon: PiggyBank,
    badgeClass: 'bg-emerald-500/15 border-emerald-400/25',
    iconClass: 'text-[#22E584]',
    barClass: 'from-emerald-600 to-[#22E584]',
  },
  Inversión: {
    icon: TrendingUp,
    badgeClass: 'bg-amber-500/15 border-amber-400/25',
    iconClass: 'text-amber-400',
    barClass: 'from-amber-500 to-amber-400',
  },
};

export function PocketsSection({
  pockets,
  onCreatePocket,
  onContributePocket,
}: PocketsSectionProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<PocketType>('Ahorro');
  const [rawInitial, setRawInitial] = useState('');
  const [rawTarget, setRawTarget] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [contributingId, setContributingId] = useState<string | null>(null);
  const [rawContribution, setRawContribution] = useState('');

  const totalPocketsAmount = pockets.reduce(
    (sum, item) => sum + item.currentAmount,
    0
  );

  const openCreateModal = () => {
    setName('');
    setType('Ahorro');
    setRawInitial('');
    setRawTarget('');
    setFormError(null);
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const initialVal = Number(rawInitial.replace(/\D/g, '')) || 0;
    const targetVal = Number(rawTarget.replace(/\D/g, '')) || 0;

    if (trimmedName.length < 2) {
      setFormError('Ingresa un nombre válido para el bolsillo.');
      return;
    }
    if (targetVal <= 0) {
      setFormError('Define una meta mayor a $0 COP.');
      return;
    }

    onCreatePocket({
      name: trimmedName,
      type,
      currentAmount: initialVal,
      targetAmount: targetVal,
    });
    setIsCreateOpen(false);
  };

  const handleContributionSubmit = (event: FormEvent, pocketId: string) => {
    event.preventDefault();
    const amount = Number(rawContribution.replace(/\D/g, '')) || 0;
    if (amount > 0) {
      onContributePocket(pocketId, amount);
    }
    setContributingId(null);
    setRawContribution('');
  };

  const draftInitial = Number(rawInitial.replace(/\D/g, '')) || 0;
  const draftTarget = Number(rawTarget.replace(/\D/g, '')) || 0;
  const draftContribution = Number(rawContribution.replace(/\D/g, '')) || 0;

  return (
    <>
      <section
        aria-labelledby="bolsillos-heading"
        className="rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.08),rgba(11,17,15,0.96)_65%)] p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <PiggyBank className="w-5 h-5 text-[#22E584] shrink-0" aria-hidden="true" />
              <h2
                id="bolsillos-heading"
                className="text-lg font-semibold tracking-tight text-white"
              >
                Bolsillos
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Gestiona presupuestos específicos, ahorros e inversiones · Total acumulado:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-200">
                {formatCOP(totalPocketsAmount)}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#141D19] hover:bg-[#1B2822] border border-emerald-500/30 text-xs sm:text-sm font-medium text-[#22E584] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Crear bolsillo</span>
          </button>
        </div>

        {/* Pockets Grid or Empty State */}
        {pockets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#0E1512]/70 px-5 py-6 text-center">
            <p className="text-sm font-medium text-slate-200">
              Aún no tienes bolsillos creados
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Usa "Crear bolsillo" para organizar metas de ahorro, presupuestos específicos o inversiones.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pockets.map((pocket) => {
            const meta = POCKET_TYPE_META[pocket.type];
            const Icon = meta.icon;
            const ratio =
              pocket.targetAmount > 0
                ? Math.min(pocket.currentAmount / pocket.targetAmount, 1)
                : 0;
            const percentLabel = Math.round(ratio * 100);
            const isContributing = contributingId === pocket.id;

            return (
              <div
                key={pocket.id}
                className="rounded-xl border border-white/[0.07] bg-[#101714]/95 p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                      aria-hidden="true"
                    >
                      <Icon className={`w-4.5 h-4.5 ${meta.iconClass}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {pocket.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {pocket.type} · {percentLabel}% de la meta
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2 text-xs mb-2">
                    <span className="font-mono tabular-nums text-base font-semibold text-white">
                      {formatNumberCOP(pocket.currentAmount)}
                      <span className="ml-1 text-xs font-normal text-slate-400">
                        COP
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      Meta: {formatNumberCOP(pocket.targetAmount)}
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-[#1C2320] overflow-hidden">
                    <div
                      style={{ width: `${(ratio * 100).toFixed(1)}%` }}
                      className={`h-full rounded-full bg-gradient-to-r ${meta.barClass} transition-all duration-300`}
                    />
                  </div>
                </div>

                {isContributing ? (
                  <form
                    onSubmit={(e) => handleContributionSubmit(e, pocket.id)}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      placeholder="Monto COP"
                      aria-label={`Monto a abonar a ${pocket.name}`}
                      value={
                        draftContribution > 0
                          ? formatNumberCOP(draftContribution).replace('$', '')
                          : ''
                      }
                      onChange={(e) =>
                        setRawContribution(
                          e.target.value.replace(/\D/g, '').slice(0, 9)
                        )
                      }
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0A100E] border border-emerald-500/40 font-mono tabular-nums text-xs text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Confirmar abono"
                      className="p-1.5 rounded-lg bg-[#22E584] text-slate-950 hover:bg-[#34F599] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContributingId(null);
                        setRawContribution('');
                      }}
                      aria-label="Cancelar abono"
                      className="p-1.5 rounded-lg bg-white/[0.06] text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setContributingId(pocket.id);
                      setRawContribution('');
                    }}
                    className="w-full py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    + Abonar al bolsillo
                  </button>
                )}
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* Create Pocket Modal */}
      {isCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crear-bolsillo-heading"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={() => setIsCreateOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/12 bg-[#0B120F] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h3
                id="crear-bolsillo-heading"
                className="font-display text-lg font-semibold text-white"
              >
                Crear nuevo bolsillo
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Cerrar ventana"
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="bolsillo-nombre"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Nombre del bolsillo
                </label>
                <input
                  id="bolsillo-nombre"
                  type="text"
                  autoFocus
                  maxLength={40}
                  placeholder="Ej. Viaje de vacaciones, CDT, Mercado..."
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-300 mb-1.5">
                  Propósito
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {POCKET_TYPES.map((pocketType) => {
                    const isSelected = type === pocketType;
                    return (
                      <button
                        key={pocketType}
                        type="button"
                        onClick={() => setType(pocketType)}
                        aria-pressed={isSelected}
                        className={`py-2 px-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-white text-slate-950 border-white font-semibold'
                            : 'bg-[#111815] text-slate-300 border-white/10 hover:text-white'
                        }`}
                      >
                        {pocketType}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="bolsillo-inicial"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Saldo inicial (COP)
                  </label>
                  <input
                    id="bolsillo-inicial"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={
                      draftInitial > 0
                        ? formatNumberCOP(draftInitial).replace('$', '')
                        : ''
                    }
                    onChange={(e) =>
                      setRawInitial(
                        e.target.value.replace(/\D/g, '').slice(0, 9)
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-white/12 font-mono tabular-nums text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bolsillo-meta"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Meta objetivo (COP)
                  </label>
                  <input
                    id="bolsillo-meta"
                    type="text"
                    inputMode="numeric"
                    placeholder="500.000"
                    value={
                      draftTarget > 0
                        ? formatNumberCOP(draftTarget).replace('$', '')
                        : ''
                    }
                    onChange={(e) => {
                      setRawTarget(
                        e.target.value.replace(/\D/g, '').slice(0, 9)
                      );
                      if (formError) setFormError(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-white/12 font-mono tabular-nums text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584]"
                  />
                </div>
              </div>

              {formError && (
                <p className="flex items-center gap-1.5 text-xs text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-full bg-[#141C18] border border-white/10 text-xs font-medium text-slate-200 hover:bg-[#1A241F] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#22E584] hover:bg-[#34F599] text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Guardar bolsillo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
