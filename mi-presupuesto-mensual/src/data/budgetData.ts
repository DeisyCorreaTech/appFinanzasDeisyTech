export type ExpenseCategory =
  | 'Alimentación'
  | 'Transporte'
  | 'Servicios públicos'
  | 'Ropa y compras personales'
  | 'Entretenimiento y ocio';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Alimentación',
  'Transporte',
  'Servicios públicos',
  'Ropa y compras personales',
  'Entretenimiento y ocio',
];

export type IncomeCategory =
  | 'Salario'
  | 'Trabajo independiente'
  | 'Negocio'
  | 'Inversiones'
  | 'Regalo'
  | 'Bonificación'
  | 'Reembolso'
  | 'Otro';

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Salario',
  'Trabajo independiente',
  'Negocio',
  'Inversiones',
  'Regalo',
  'Bonificación',
  'Reembolso',
  'Otro',
];

export type PaymentMethod =
  | 'Efectivo'
  | 'Cuenta bancaria'
  | 'Nequi'
  | 'Daviplata'
  | 'Tarjeta'
  | 'Otro';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Cuenta bancaria',
  'Nequi',
  'Daviplata',
  'Tarjeta',
  'Otro',
];

export type PocketType = 'Presupuesto' | 'Ahorro' | 'Inversión';

export const POCKET_TYPES: PocketType[] = ['Presupuesto', 'Ahorro', 'Inversión'];

export interface BudgetPocket {
  id: string;
  name: string;
  type: PocketType;
  currentAmount: number;
  targetAmount: number;
}

export const INITIAL_POCKETS: BudgetPocket[] = [
  {
    id: 'pkt-1',
    name: 'Fondo de emergencia',
    type: 'Ahorro',
    currentAmount: 1_850_000,
    targetAmount: 3_000_000,
  },
  {
    id: 'pkt-2',
    name: 'Mercado y hogar',
    type: 'Presupuesto',
    currentAmount: 420_000,
    targetAmount: 650_000,
  },
  {
    id: 'pkt-3',
    name: 'Portafolio de renta fija',
    type: 'Inversión',
    currentAmount: 1_200_000,
    targetAmount: 2_500_000,
  },
];

export interface ExpenseRecord {
  id: string;
  kind: 'expense';
  day: number;
  dateLabel: string;
  fullDateLabel: string;
  isoDate: string;
  weekday: string;
  amount: number;
  category: ExpenseCategory;
  description: string;
  createdAtOrder: number;
}

export interface IncomeRecord {
  id: string;
  kind: 'income';
  isoDate: string;
  dateLabel: string;
  fullDateLabel: string;
  weekday: string;
  amount: number;
  category: IncomeCategory;
  description: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  createdAtOrder: number;
}

export type MovementRecord = ExpenseRecord | IncomeRecord;

export interface MonthlyBudgetDataset {
  id: string; // YYYY-MM format (e.g. '2026-12')
  monthLabel: string;
  monthLowercase: string;
  shortMonth: string;
  year: number;
  monthNumber: number;
  daysInMonth: number;
  monthlyBudget: number;
  defaultSelectedDay: number;
  expenses: ExpenseRecord[];
  incomes: IncomeRecord[];
}

export interface DailyChartPoint {
  day: number;
  dateLabel: string;
  fullDateLabel: string;
  weekday: string;
  amount: number;
  count: number;
  primaryCategory: ExpenseCategory | null;
  primaryDescription: string;
}

const FULL_MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];
const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function getWeekdayForIsoDate(isoDate: string): string {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || 2026;
  const monthIdx = (Number(mStr) || 1) - 1;
  const day = Number(dStr) || 1;
  const dateObj = new Date(year, monthIdx, day);
  return WEEKDAYS_ES[dateObj.getDay()] ?? 'Lun';
}

export function getWeekdayForDay(monthId: string, day: number): string {
  const isoMatch = /^(\d{4})-(\d{2})$/.exec(monthId);
  if (isoMatch) {
    const paddedDay = String(day).padStart(2, '0');
    return getWeekdayForIsoDate(`${isoMatch[1]}-${isoMatch[2]}-${paddedDay}`);
  }
  const legacyMap: Record<string, string> = {
    'dic-2026': '2026-12',
    'nov-2026': '2026-11',
    'oct-2026': '2026-10',
  };
  const ym = legacyMap[monthId] ?? '2026-12';
  const paddedDay = String(day).padStart(2, '0');
  return getWeekdayForIsoDate(`${ym}-${paddedDay}`);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthId(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function buildEmptyDatasetForMonth(
  monthId: string,
  monthlyBudget: number
): MonthlyBudgetDataset {
  const match = /^(\d{4})-(\d{2})$/.exec(monthId);
  const year = match ? Number(match[1]) : 2026;
  const monthNumber = match ? Math.min(12, Math.max(1, Number(match[2]))) : 12;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const fullMonth = FULL_MONTHS_ES[monthNumber - 1] ?? 'Diciembre';
  const shortMonth = SHORT_MONTHS_ES[monthNumber - 1] ?? 'dic';
  const now = new Date();
  const isCurrentMonth =
    year === now.getFullYear() && monthNumber === now.getMonth() + 1;

  return {
    id: `${year}-${String(monthNumber).padStart(2, '0')}`,
    monthLabel: `${fullMonth} ${year}`,
    monthLowercase: `${fullMonth.toLowerCase()} ${year}`,
    shortMonth,
    year,
    monthNumber,
    daysInMonth,
    monthlyBudget,
    defaultSelectedDay: isCurrentMonth ? now.getDate() : daysInMonth,
    expenses: [],
    incomes: [],
  };
}

export function formatIsoDateSpanish(isoDate: string): {
  dateLabel: string;
  fullDateLabel: string;
  weekday: string;
  isToday: boolean;
} {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || 2026;
  const monthIdx = (Number(mStr) || 1) - 1;
  const day = Number(dStr) || 1;
  const dateObj = new Date(year, monthIdx, day);
  const shortMonth = SHORT_MONTHS_ES[monthIdx] ?? 'nov';
  const weekday = WEEKDAYS_ES[dateObj.getDay()] ?? 'Lun';
  const isToday = isoDate === getTodayIsoDate();

  return {
    dateLabel: isToday ? 'Hoy' : `${day} ${shortMonth}`,
    fullDateLabel: `${day} ${shortMonth} ${year}`,
    weekday,
    isToday,
  };
}

export const MONTHLY_DATASETS: MonthlyBudgetDataset[] = [
  {
    id: 'dic-2026',
    monthLabel: 'Diciembre 2026',
    monthLowercase: 'diciembre 2026',
    shortMonth: 'dic',
    year: 2026,
    monthNumber: 12,
    daysInMonth: 31,
    monthlyBudget: 3_200_000,
    defaultSelectedDay: 2,
    incomes: [],
    expenses: [],
  },
  {
    id: 'nov-2026',
    monthLabel: 'Noviembre 2026',
    monthLowercase: 'noviembre 2026',
    shortMonth: 'nov',
    year: 2026,
    monthNumber: 11,
    daysInMonth: 30,
    monthlyBudget: 3_200_000,
    defaultSelectedDay: 29,
    incomes: [],
    expenses: [
      { id: 'nov-01', kind: 'expense', day: 1, dateLabel: '1 nov', fullDateLabel: '1 nov 2026', isoDate: '2026-11-01', weekday: 'Dom', amount: 68_000, category: 'Alimentación', description: 'Desayuno y frutas de plaza', createdAtOrder: 1 },
      { id: 'nov-02', kind: 'expense', day: 2, dateLabel: '2 nov', fullDateLabel: '2 nov 2026', isoDate: '2026-11-02', weekday: 'Lun', amount: 18_500, category: 'Transporte', description: 'Pasajes de transporte urbano', createdAtOrder: 2 },
      { id: 'nov-03', kind: 'expense', day: 3, dateLabel: '3 nov', fullDateLabel: '3 nov 2026', isoDate: '2026-11-03', weekday: 'Mar', amount: 42_000, category: 'Alimentación', description: 'Almuerzo y café de la tarde', createdAtOrder: 3 },
      { id: 'nov-04', kind: 'expense', day: 4, dateLabel: '4 nov', fullDateLabel: '4 nov 2026', isoDate: '2026-11-04', weekday: 'Mié', amount: 156_000, category: 'Servicios públicos', description: 'Factura de energía eléctrica', createdAtOrder: 4 },
      { id: 'nov-05', kind: 'expense', day: 5, dateLabel: '5 nov', fullDateLabel: '5 nov 2026', isoDate: '2026-11-05', weekday: 'Jue', amount: 29_500, category: 'Alimentación', description: 'Almuerzo ejecutivo del día', createdAtOrder: 5 },
      { id: 'nov-06', kind: 'expense', day: 6, dateLabel: '6 nov', fullDateLabel: '6 nov 2026', isoDate: '2026-11-06', weekday: 'Vie', amount: 95_000, category: 'Entretenimiento y ocio', description: 'Salida nocturna con amigos', createdAtOrder: 6 },
      { id: 'nov-07', kind: 'expense', day: 7, dateLabel: '7 nov', fullDateLabel: '7 nov 2026', isoDate: '2026-11-07', weekday: 'Sáb', amount: 145_000, category: 'Alimentación', description: 'Mercado semanal del hogar', createdAtOrder: 7 },
      { id: 'nov-08', kind: 'expense', day: 8, dateLabel: '8 nov', fullDateLabel: '8 nov 2026', isoDate: '2026-11-08', weekday: 'Dom', amount: 34_000, category: 'Transporte', description: 'Trayecto en taxi dominical', createdAtOrder: 8 },
      { id: 'nov-09', kind: 'expense', day: 9, dateLabel: '9 nov', fullDateLabel: '9 nov 2026', isoDate: '2026-11-09', weekday: 'Lun', amount: 14_000, category: 'Transporte', description: 'Recarga de tarjeta de transporte', createdAtOrder: 9 },
      { id: 'nov-10', kind: 'expense', day: 10, dateLabel: '10 nov', fullDateLabel: '10 nov 2026', isoDate: '2026-11-10', weekday: 'Mar', amount: 112_000, category: 'Servicios públicos', description: 'Servicio mensual de internet hogar', createdAtOrder: 10 },
      { id: 'nov-11', kind: 'expense', day: 11, dateLabel: '11 nov', fullDateLabel: '11 nov 2026', isoDate: '2026-11-11', weekday: 'Mié', amount: 38_500, category: 'Alimentación', description: 'Almuerzo y panadería artesanal', createdAtOrder: 11 },
      { id: 'nov-12', kind: 'expense', day: 12, dateLabel: '12 nov', fullDateLabel: '12 nov 2026', isoDate: '2026-11-12', weekday: 'Jue', amount: 22_000, category: 'Transporte', description: 'Movilidad en plataforma urbana', createdAtOrder: 12 },
      { id: 'nov-13', kind: 'expense', day: 13, dateLabel: '13 nov', fullDateLabel: '13 nov 2026', isoDate: '2026-11-13', weekday: 'Vie', amount: 84_000, category: 'Entretenimiento y ocio', description: 'Cena y música en vivo', createdAtOrder: 13 },
      { id: 'nov-14', kind: 'expense', day: 14, dateLabel: '14 nov', fullDateLabel: '14 nov 2026', isoDate: '2026-11-14', weekday: 'Sáb', amount: 168_000, category: 'Ropa y compras personales', description: 'Pantalón casual y medias', createdAtOrder: 14 },
      { id: 'nov-15', kind: 'expense', day: 15, dateLabel: '15 nov', fullDateLabel: '15 nov 2026', isoDate: '2026-11-15', weekday: 'Dom', amount: 52_000, category: 'Alimentación', description: 'Almuerzo familiar de domingo', createdAtOrder: 15 },
      { id: 'nov-16', kind: 'expense', day: 16, dateLabel: '16 nov', fullDateLabel: '16 nov 2026', isoDate: '2026-11-16', weekday: 'Lun', amount: 19_500, category: 'Transporte', description: 'Transporte hacia oficina', createdAtOrder: 16 },
      { id: 'nov-17', kind: 'expense', day: 17, dateLabel: '17 nov', fullDateLabel: '17 nov 2026', isoDate: '2026-11-17', weekday: 'Mar', amount: 88_000, category: 'Servicios públicos', description: 'Factura mensual de gas natural', createdAtOrder: 17 },
      { id: 'nov-18', kind: 'expense', day: 18, dateLabel: '18 nov', fullDateLabel: '18 nov 2026', isoDate: '2026-11-18', weekday: 'Mié', amount: 31_000, category: 'Alimentación', description: 'Menú del día y jugo natural', createdAtOrder: 18 },
      { id: 'nov-19', kind: 'expense', day: 19, dateLabel: '19 nov', fullDateLabel: '19 nov 2026', isoDate: '2026-11-19', weekday: 'Jue', amount: 26_500, category: 'Transporte', description: 'Desplazamiento por diligencias', createdAtOrder: 19 },
      { id: 'nov-20', kind: 'expense', day: 20, dateLabel: '20 nov', fullDateLabel: '20 nov 2026', isoDate: '2026-11-20', weekday: 'Vie', amount: 135_000, category: 'Alimentación', description: 'Mercado quincenal de despensa', createdAtOrder: 20 },
      { id: 'nov-21', kind: 'expense', day: 21, dateLabel: '21 nov', fullDateLabel: '21 nov 2026', isoDate: '2026-11-21', weekday: 'Sáb', amount: 125_000, category: 'Ropa y compras personales', description: 'Artículos de cuidado personal', createdAtOrder: 21 },
      { id: 'nov-22', kind: 'expense', day: 22, dateLabel: '22 nov', fullDateLabel: '22 nov 2026', isoDate: '2026-11-22', weekday: 'Dom', amount: 74_000, category: 'Entretenimiento y ocio', description: 'Tarde de bolos y bebidas', createdAtOrder: 22 },
      { id: 'nov-23', kind: 'expense', day: 23, dateLabel: '23 nov', fullDateLabel: '23 nov 2026', isoDate: '2026-11-23', weekday: 'Lun', amount: 16_500, category: 'Transporte', description: 'Pasajes de bus y metro', createdAtOrder: 23 },
      { id: 'nov-24', kind: 'expense', day: 24, dateLabel: '24 nov', fullDateLabel: '24 nov 2026', isoDate: '2026-11-24', weekday: 'Mar', amount: 142_000, category: 'Alimentación', description: 'Compra de víveres y proteínas', createdAtOrder: 24 },
      { id: 'nov-25', kind: 'expense', day: 25, dateLabel: '25 nov', fullDateLabel: '25 nov 2026', isoDate: '2026-11-25', weekday: 'Mié', amount: 46_000, category: 'Alimentación', description: 'Almuerzo y café de especialidad', createdAtOrder: 25 },
      { id: 'nov-26', kind: 'expense', day: 26, dateLabel: '26 nov', fullDateLabel: '26 nov 2026', isoDate: '2026-11-26', weekday: 'Jue', amount: 94_500, category: 'Servicios públicos', description: 'Factura mensual de acueducto', createdAtOrder: 26 },
      { id: 'nov-27', kind: 'expense', day: 27, dateLabel: '27 nov', fullDateLabel: '27 nov 2026', isoDate: '2026-11-27', weekday: 'Vie', amount: 119_000, category: 'Ropa y compras personales', description: 'Camisa básica de algodón', createdAtOrder: 27 },
      { id: 'nov-28', kind: 'expense', day: 28, dateLabel: '28 nov', fullDateLabel: '28 nov 2026', isoDate: '2026-11-28', weekday: 'Sáb', amount: 76_000, category: 'Entretenimiento y ocio', description: 'Boletas de cine y crispetas', createdAtOrder: 28 },
      { id: 'nov-29', kind: 'expense', day: 29, dateLabel: '29 nov', fullDateLabel: '29 nov 2026', isoDate: '2026-11-29', weekday: 'Dom', amount: 24_000, category: 'Transporte', description: 'Trayecto urbano de regreso', createdAtOrder: 29 },
      { id: 'nov-30', kind: 'expense', day: 30, dateLabel: '30 nov', fullDateLabel: '30 nov 2026', isoDate: '2026-11-30', weekday: 'Lun', amount: 48_500, category: 'Alimentación', description: 'Almuerzo corriente y mercado local', createdAtOrder: 30 },
    ],
  },
  {
    id: 'oct-2026',
    monthLabel: 'Octubre 2026',
    monthLowercase: 'octubre 2026',
    shortMonth: 'oct',
    year: 2026,
    monthNumber: 10,
    daysInMonth: 31,
    monthlyBudget: 3_000_000,
    defaultSelectedDay: 30,
    incomes: [],
    expenses: [
      { id: 'oct-01', kind: 'expense', day: 1, dateLabel: '1 oct', fullDateLabel: '1 oct 2026', isoDate: '2026-10-01', weekday: 'Jue', amount: 52_000, category: 'Alimentación', description: 'Mercado inicial de frutas y verduras', createdAtOrder: 1 },
      { id: 'oct-02', kind: 'expense', day: 2, dateLabel: '2 oct', fullDateLabel: '2 oct 2026', isoDate: '2026-10-02', weekday: 'Vie', amount: 85_000, category: 'Entretenimiento y ocio', description: 'Concierto acústico local', createdAtOrder: 2 },
      { id: 'oct-03', kind: 'expense', day: 3, dateLabel: '3 oct', fullDateLabel: '3 oct 2026', isoDate: '2026-10-03', weekday: 'Sáb', amount: 138_000, category: 'Alimentación', description: 'Mercado semanal del hogar', createdAtOrder: 3 },
      { id: 'oct-04', kind: 'expense', day: 4, dateLabel: '4 oct', fullDateLabel: '4 oct 2026', isoDate: '2026-10-04', weekday: 'Dom', amount: 28_000, category: 'Transporte', description: 'Trayectos de fin de semana', createdAtOrder: 4 },
      { id: 'oct-05', kind: 'expense', day: 5, dateLabel: '5 oct', fullDateLabel: '5 oct 2026', isoDate: '2026-10-05', weekday: 'Lun', amount: 148_000, category: 'Servicios públicos', description: 'Factura mensual de energía eléctrica', createdAtOrder: 5 },
      { id: 'oct-06', kind: 'expense', day: 6, dateLabel: '6 oct', fullDateLabel: '6 oct 2026', isoDate: '2026-10-06', weekday: 'Mar', amount: 16_000, category: 'Transporte', description: 'Pasajes de transporte público', createdAtOrder: 6 },
      { id: 'oct-07', kind: 'expense', day: 7, dateLabel: '7 oct', fullDateLabel: '7 oct 2026', isoDate: '2026-10-07', weekday: 'Mié', amount: 36_000, category: 'Alimentación', description: 'Almuerzo ejecutivo y café', createdAtOrder: 7 },
      { id: 'oct-08', kind: 'expense', day: 8, dateLabel: '8 oct', fullDateLabel: '8 oct 2026', isoDate: '2026-10-08', weekday: 'Jue', amount: 21_500, category: 'Transporte', description: 'Recarga tarjeta de movilidad', createdAtOrder: 8 },
      { id: 'oct-09', kind: 'expense', day: 9, dateLabel: '9 oct', fullDateLabel: '9 oct 2026', isoDate: '2026-10-09', weekday: 'Vie', amount: 92_000, category: 'Entretenimiento y ocio', description: 'Cena con amigos en la ciudad', createdAtOrder: 9 },
      { id: 'oct-10', kind: 'expense', day: 10, dateLabel: '10 oct', fullDateLabel: '10 oct 2026', isoDate: '2026-10-10', weekday: 'Sáb', amount: 112_000, category: 'Servicios públicos', description: 'Internet hogar mensual', createdAtOrder: 10 },
      { id: 'oct-11', kind: 'expense', day: 11, dateLabel: '11 oct', fullDateLabel: '11 oct 2026', isoDate: '2026-10-11', weekday: 'Dom', amount: 44_000, category: 'Alimentación', description: 'Almuerzo dominical', createdAtOrder: 11 },
      { id: 'oct-12', kind: 'expense', day: 12, dateLabel: '12 oct', fullDateLabel: '12 oct 2026', isoDate: '2026-10-12', weekday: 'Lun', amount: 15_000, category: 'Transporte', description: 'Trayecto matutino', createdAtOrder: 12 },
      { id: 'oct-13', kind: 'expense', day: 13, dateLabel: '13 oct', fullDateLabel: '13 oct 2026', isoDate: '2026-10-13', weekday: 'Mar', amount: 34_500, category: 'Alimentación', description: 'Almuerzo y panadería', createdAtOrder: 13 },
      { id: 'oct-14', kind: 'expense', day: 14, dateLabel: '14 oct', fullDateLabel: '14 oct 2026', isoDate: '2026-10-14', weekday: 'Mié', amount: 152_000, category: 'Ropa y compras personales', description: 'Tenis deportivos en descuento', createdAtOrder: 14 },
      { id: 'oct-15', kind: 'expense', day: 15, dateLabel: '15 oct', fullDateLabel: '15 oct 2026', isoDate: '2026-10-15', weekday: 'Jue', amount: 24_000, category: 'Transporte', description: 'Desplazamientos laborales', createdAtOrder: 15 },
      { id: 'oct-16', kind: 'expense', day: 16, dateLabel: '16 oct', fullDateLabel: '16 oct 2026', isoDate: '2026-10-16', weekday: 'Vie', amount: 129_000, category: 'Alimentación', description: 'Mercado quincenal de despensa', createdAtOrder: 16 },
      { id: 'oct-17', kind: 'expense', day: 17, dateLabel: '17 oct', fullDateLabel: '17 oct 2026', isoDate: '2026-10-17', weekday: 'Sáb', amount: 68_000, category: 'Entretenimiento y ocio', description: 'Entrada a museo y café', createdAtOrder: 17 },
      { id: 'oct-18', kind: 'expense', day: 18, dateLabel: '18 oct', fullDateLabel: '18 oct 2026', isoDate: '2026-10-18', weekday: 'Dom', amount: 82_000, category: 'Servicios públicos', description: 'Factura mensual de gas natural', createdAtOrder: 18 },
      { id: 'oct-19', kind: 'expense', day: 19, dateLabel: '19 oct', fullDateLabel: '19 oct 2026', isoDate: '2026-10-19', weekday: 'Lun', amount: 18_000, category: 'Transporte', description: 'Pasajes urbanos', createdAtOrder: 19 },
      { id: 'oct-20', kind: 'expense', day: 20, dateLabel: '20 oct', fullDateLabel: '20 oct 2026', isoDate: '2026-10-20', weekday: 'Mar', amount: 39_000, category: 'Alimentación', description: 'Menú del día y fruta', createdAtOrder: 20 },
      { id: 'oct-21', kind: 'expense', day: 21, dateLabel: '21 oct', fullDateLabel: '21 oct 2026', isoDate: '2026-10-21', weekday: 'Mié', amount: 11_000, category: 'Transporte', description: 'Recarga rápida de transporte', createdAtOrder: 21 },
      { id: 'oct-22', kind: 'expense', day: 22, dateLabel: '22 oct', fullDateLabel: '22 oct 2026', isoDate: '2026-10-22', weekday: 'Jue', amount: 54_000, category: 'Alimentación', description: 'Compra de proteínas y granos', createdAtOrder: 22 },
      { id: 'oct-23', kind: 'expense', day: 23, dateLabel: '23 oct', fullDateLabel: '23 oct 2026', isoDate: '2026-10-23', weekday: 'Vie', amount: 98_000, category: 'Ropa y compras personales', description: 'Productos de cuidado personal', createdAtOrder: 23 },
      { id: 'oct-24', kind: 'expense', day: 24, dateLabel: '24 oct', fullDateLabel: '24 oct 2026', isoDate: '2026-10-24', weekday: 'Sáb', amount: 134_000, category: 'Alimentación', description: 'Mercado de fin de semana', createdAtOrder: 24 },
      { id: 'oct-25', kind: 'expense', day: 25, dateLabel: '25 oct', fullDateLabel: '25 oct 2026', isoDate: '2026-10-25', weekday: 'Dom', amount: 64_000, category: 'Entretenimiento y ocio', description: 'Teatro y bebidas', createdAtOrder: 25 },
      { id: 'oct-26', kind: 'expense', day: 26, dateLabel: '26 oct', fullDateLabel: '26 oct 2026', isoDate: '2026-10-26', weekday: 'Lun', amount: 91_000, category: 'Servicios públicos', description: 'Factura mensual de acueducto', createdAtOrder: 26 },
      { id: 'oct-27', kind: 'expense', day: 27, dateLabel: '27 oct', fullDateLabel: '27 oct 2026', isoDate: '2026-10-27', weekday: 'Mar', amount: 22_500, category: 'Transporte', description: 'Movilidad diaria', createdAtOrder: 27 },
      { id: 'oct-28', kind: 'expense', day: 28, dateLabel: '28 oct', fullDateLabel: '28 oct 2026', isoDate: '2026-10-28', weekday: 'Mié', amount: 43_000, category: 'Alimentación', description: 'Almuerzo y café', createdAtOrder: 28 },
      { id: 'oct-29', kind: 'expense', day: 29, dateLabel: '29 oct', fullDateLabel: '29 oct 2026', isoDate: '2026-10-29', weekday: 'Jue', amount: 72_000, category: 'Entretenimiento y ocio', description: 'Función nocturna de cine', createdAtOrder: 29 },
      { id: 'oct-30', kind: 'expense', day: 30, dateLabel: '30 oct', fullDateLabel: '30 oct 2026', isoDate: '2026-10-30', weekday: 'Vie', amount: 35_000, category: 'Alimentación', description: 'Almuerzo y víveres rápidos', createdAtOrder: 30 },
      { id: 'oct-31', kind: 'expense', day: 31, dateLabel: '31 oct', fullDateLabel: '31 oct 2026', isoDate: '2026-10-31', weekday: 'Sáb', amount: 118_500, category: 'Ropa y compras personales', description: 'Chaqueta ligera de entretiempo', createdAtOrder: 31 },
    ],
  },
];

export function sortMovementsChronologicalDesc(movements: MovementRecord[]): MovementRecord[] {
  return [...movements].sort((a, b) => {
    if (b.isoDate !== a.isoDate) return b.isoDate.localeCompare(a.isoDate);
    return b.createdAtOrder - a.createdAtOrder;
  });
}

export function buildDailyChartSeries(dataset: MonthlyBudgetDataset): DailyChartPoint[] {
  const byDay = new Map<number, ExpenseRecord[]>();

  for (const exp of dataset.expenses) {
    const list = byDay.get(exp.day) ?? [];
    list.push(exp);
    byDay.set(exp.day, list);
  }

  const points: DailyChartPoint[] = [];
  for (let day = 1; day <= dataset.daysInMonth; day++) {
    const dayExpenses = byDay.get(day) ?? [];
    const totalAmount = dayExpenses.reduce((sum, item) => sum + item.amount, 0);
    const latest = dayExpenses[dayExpenses.length - 1];
    points.push({
      day,
      dateLabel: `${day} ${dataset.shortMonth}`,
      fullDateLabel: `${day} ${dataset.shortMonth} ${dataset.year}`,
      weekday: getWeekdayForDay(dataset.id, day),
      amount: totalAmount,
      count: dayExpenses.length,
      primaryCategory: latest ? latest.category : null,
      primaryDescription:
        dayExpenses.length > 1
          ? `${dayExpenses.length} gastos registrados (${latest.category} y otros)`
          : latest
            ? `${latest.category} – ${latest.description}`
            : 'Sin gastos registrados',
    });
  }

  return points;
}

export function formatNumberCOP(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatCOP(amount: number): string {
  return `${formatNumberCOP(amount)} COP`;
}

export function formatCompactCOP(amount: number): string {
  if (amount === 0) return '$0';
  if (amount >= 1_000_000) {
    const millions = (amount / 1_000_000).toFixed(1).replace('.', ',');
    return `$${millions}M`;
  }
  const thousands = Math.round(amount / 1_000);
  return `$${thousands} mil`;
}
