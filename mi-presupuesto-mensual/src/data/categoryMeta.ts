import {
  Bus,
  Clapperboard,
  Lightbulb,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { ExpenseCategory } from './budgetData';

export const CATEGORY_META: Record<
  ExpenseCategory,
  {
    icon: ComponentType<{ className?: string }>;
    containerClass: string;
    iconClass: string;
    activeRingClass: string;
  }
> = {
  Alimentación: {
    icon: Utensils,
    containerClass: 'bg-amber-500/15 border-amber-400/25',
    iconClass: 'text-amber-400',
    activeRingClass: 'border-amber-400/60 bg-amber-500/15',
  },
  Transporte: {
    icon: Bus,
    containerClass: 'bg-sky-500/15 border-sky-400/25',
    iconClass: 'text-sky-400',
    activeRingClass: 'border-sky-400/60 bg-sky-500/15',
  },
  'Servicios públicos': {
    icon: Lightbulb,
    containerClass: 'bg-emerald-500/15 border-emerald-400/25',
    iconClass: 'text-[#22E584]',
    activeRingClass: 'border-emerald-400/60 bg-emerald-500/15',
  },
  'Ropa y compras personales': {
    icon: ShoppingBag,
    containerClass: 'bg-rose-500/15 border-rose-400/25',
    iconClass: 'text-rose-400',
    activeRingClass: 'border-rose-400/60 bg-rose-500/15',
  },
  'Entretenimiento y ocio': {
    icon: Clapperboard,
    containerClass: 'bg-violet-500/15 border-violet-400/25',
    iconClass: 'text-violet-400',
    activeRingClass: 'border-violet-400/60 bg-violet-500/15',
  },
};
