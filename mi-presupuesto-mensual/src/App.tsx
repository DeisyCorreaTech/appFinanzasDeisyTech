/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User as FirebaseUser, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  List,
  LogOut,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AssistantDrawer,
  AssistantRegisterExpenseArgs,
} from './components/AssistantDrawer';
import { AuthScreen } from './components/AuthScreen';
import { DailyExpensesChart } from './components/DailyExpensesChart';
import { EmptyDashboardPanels } from './components/EmptyDashboardPanels';
import { ExpenseDetailView } from './components/ExpenseDetailView';
import { MonthlySummary } from './components/MonthlySummary';
import { MovementsModal } from './components/MovementsModal';
import { OnboardingBudgetScreen } from './components/OnboardingBudgetScreen';
import { PocketsSection } from './components/PocketsSection';
import { RecentExpensesList } from './components/RecentExpensesList';
import { RegisterExpenseView } from './components/RegisterExpenseView';
import { RegisterIncomeView } from './components/RegisterIncomeView';
import {
  BudgetPocket,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  IncomeCategory,
  MonthlyBudgetDataset,
  MovementRecord,
  PaymentMethod,
  PocketType,
  buildDailyChartSeries,
  buildEmptyDatasetForMonth,
  formatCOP,
  getCurrentMonthId,
} from './data/budgetData';
import { auth } from './firebase';
import {
  MonthBudgetMap,
  StoredExpenseItem,
  StoredIncomeItem,
  UserProfileDoc,
  createInitialUserProfileAndBudget,
  saveUserExpense,
  saveUserIncome,
  saveUserPocket,
  subscribeToExpenses,
  subscribeToIncomes,
  subscribeToMonthBudgets,
  subscribeToPockets,
  subscribeToUserProfile,
  updateUserDisplayName,
  updateUserPocketAmount,
  upsertUserMonthBudget,
} from './services/budgetFirestore';

type ScreenView = 'dashboard' | 'detail' | 'register-expense' | 'register-income';

function getRecentDefaultMonthIds(anchorMonthId: string): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(anchorMonthId);
  const baseYear = match ? Number(match[1]) : 2026;
  const baseMonth = match ? Number(match[2]) : 12;
  const ids: string[] = [];
  for (let offset = 0; offset < 3; offset++) {
    const d = new Date(baseYear, baseMonth - 1 - offset, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    ids.push(`${y}-${m}`);
  }
  return ids;
}

function deriveInitialName(user: FirebaseUser): string {
  if (user.displayName && user.displayName.trim()) {
    return user.displayName.trim().split(/\s+/)[0];
  }
  if (user.email && user.email.includes('@')) {
    const prefix = user.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    if (prefix) {
      return prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
  }
  return 'Usuario';
}

function generateFirestoreId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${randomPart}`;
}

export default function App() {
  const currentMonthId = useMemo(() => getCurrentMonthId(), []);

  // Auth & Profile State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  // Per-account persisted data from Firestore
  const [monthBudgets, setMonthBudgets] = useState<MonthBudgetMap>({});
  const [expenses, setExpenses] = useState<StoredExpenseItem[]>([]);
  const [incomes, setIncomes] = useState<StoredIncomeItem[]>([]);
  const [pockets, setPockets] = useState<BudgetPocket[]>([]);

  // UI Navigation State
  const [selectedMonthId, setSelectedMonthId] = useState<string>(currentMonthId);
  const [screen, setScreen] = useState<ScreenView>('dashboard');
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [reopenHistoryOnReturn, setReopenHistoryOnReturn] = useState(false);
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null);
  const [monthMenuOpen, setMonthMenuOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(
    new Date().getDate()
  );

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Propagate fatal Firestore permission errors to ErrorBoundary
  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      // Reset account-scoped UI & data immediately on auth change
      setProfileLoaded(false);
      setUserProfile(null);
      setMonthBudgets({});
      setExpenses([]);
      setIncomes([]);
      setPockets([]);
      setSelectedMonthId(getCurrentMonthId());
      setSelectedDay(new Date().getDate());
      setScreen('dashboard');
      setIsHistoryModalOpen(false);
      setIsAssistantOpen(false);
      setSelectedMovementId(null);
      setSavedNotice(null);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to current user's private profile
  useEffect(() => {
    if (!currentUser) return;
    const unsubscribe = subscribeToUserProfile(
      currentUser.uid,
      (profile) => {
        setUserProfile(profile);
        setProfileLoaded(true);
      },
      (error) => setFirestoreError(error)
    );
    return () => unsubscribe();
  }, [currentUser]);

  // Subscribe to current user's budgets, expenses, incomes, and pockets once onboarded
  useEffect(() => {
    if (!currentUser || !userProfile?.onboardingCompleted) return;

    const uid = currentUser.uid;
    const unsubBudgets = subscribeToMonthBudgets(
      uid,
      setMonthBudgets,
      (error) => setFirestoreError(error)
    );
    const unsubExpenses = subscribeToExpenses(
      uid,
      setExpenses,
      (error) => setFirestoreError(error)
    );
    const unsubIncomes = subscribeToIncomes(
      uid,
      setIncomes,
      (error) => setFirestoreError(error)
    );
    const unsubPockets = subscribeToPockets(
      uid,
      setPockets,
      (error) => setFirestoreError(error)
    );

    return () => {
      unsubBudgets();
      unsubExpenses();
      unsubIncomes();
      unsubPockets();
    };
  }, [currentUser, userProfile?.onboardingCompleted]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMonthMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Build datasets exclusively from the authenticated user's Firestore data (starting from zero)
  const datasets = useMemo<MonthlyBudgetDataset[]>(() => {
    const defaultBudget = userProfile?.defaultMonthlyBudget ?? 0;
    const monthIdSet = new Set<string>(getRecentDefaultMonthIds(currentMonthId));

    Object.keys(monthBudgets).forEach((mId) => monthIdSet.add(mId));
    expenses.forEach((exp) => monthIdSet.add(exp.monthId));
    incomes.forEach((inc) => monthIdSet.add(inc.monthId));

    const sortedMonthIds = Array.from(monthIdSet).sort((a, b) =>
      b.localeCompare(a)
    );

    return sortedMonthIds.map((monthId) => {
      const budget =
        monthId in monthBudgets ? monthBudgets[monthId] : defaultBudget;
      const baseDataset = buildEmptyDatasetForMonth(monthId, budget);
      baseDataset.expenses = expenses.filter((e) => e.monthId === monthId);
      baseDataset.incomes = incomes.filter((i) => i.monthId === monthId);
      return baseDataset;
    });
  }, [currentMonthId, expenses, incomes, monthBudgets, userProfile?.defaultMonthlyBudget]);

  const activeDataset = useMemo(
    () => datasets.find((m) => m.id === selectedMonthId) ?? datasets[0],
    [datasets, selectedMonthId]
  );

  const {
    totalSpent,
    totalIncome,
    effectiveBudget,
    availableBalance,
    dailySeries,
    allMovements,
  } = useMemo(() => {
    const spent = activeDataset.expenses.reduce(
      (sum, expense) => sum + expense.amount,
      0
    );
    const income = activeDataset.incomes.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    const effective = activeDataset.monthlyBudget + income;

    return {
      totalSpent: spent,
      totalIncome: income,
      effectiveBudget: effective,
      availableBalance: effective - spent,
      dailySeries: buildDailyChartSeries(activeDataset),
      allMovements: [
        ...activeDataset.expenses,
        ...activeDataset.incomes,
      ] as MovementRecord[],
    };
  }, [activeDataset]);

  const selectedMovement = useMemo(
    () =>
      allMovements.find((item) => item.id === selectedMovementId) ??
      allMovements[allMovements.length - 1],
    [allMovements, selectedMovementId]
  );

  const userName = userProfile?.displayName ?? (currentUser ? deriveInitialName(currentUser) : 'Usuario');

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCompleteOnboarding = async (payload: {
    displayName: string;
    monthlyBudget: number;
  }) => {
    if (!currentUser) return;
    await createInitialUserProfileAndBudget(
      currentUser.uid,
      payload.displayName,
      payload.monthlyBudget,
      currentMonthId
    );
  };

  const handleSelectMonth = (dataset: MonthlyBudgetDataset) => {
    setSelectedMonthId(dataset.id);
    setSelectedDay(dataset.defaultSelectedDay);
    setMonthMenuOpen(false);
    setSavedNotice(null);
  };

  const handleUpdateMonthlyBudget = async (newBudget: number) => {
    if (!currentUser) return;
    const alreadyExists = activeDataset.id in monthBudgets;
    await upsertUserMonthBudget(
      currentUser.uid,
      activeDataset.id,
      newBudget,
      alreadyExists
    );
    setSavedNotice(
      `Presupuesto base actualizado a ${formatCOP(newBudget)}`
    );
  };

  const handleChangeUserName = async (newName: string) => {
    if (!currentUser) return;
    await updateUserDisplayName(currentUser.uid, newName);
  };

  const handleOpenDetail = (movement: MovementRecord, fromModal: boolean) => {
    setSelectedMovementId(movement.id);
    setReopenHistoryOnReturn(fromModal);
    setIsHistoryModalOpen(false);
    setScreen('detail');
  };

  const handleReturnFromDetail = () => {
    setScreen('dashboard');
    if (reopenHistoryOnReturn) {
      setIsHistoryModalOpen(true);
      setReopenHistoryOnReturn(false);
    }
  };

  const handleSaveExpense = async (payload: {
    amount: number;
    category: ExpenseCategory;
    description: string;
    day: number;
  }) => {
    if (!currentUser) return;
    const nextOrder =
      expenses.reduce((max, item) => Math.max(max, item.createdAtOrder), 0) + 1;

    const paddedMonth = String(activeDataset.monthNumber).padStart(2, '0');
    const paddedDay = String(payload.day).padStart(2, '0');
    const isoDate = `${activeDataset.year}-${paddedMonth}-${paddedDay}`;
    const expenseId = generateFirestoreId('exp');

    await saveUserExpense(currentUser.uid, expenseId, {
      monthId: activeDataset.id,
      day: payload.day,
      isoDate,
      amount: payload.amount,
      category: payload.category,
      description: payload.description,
      createdAtOrder: nextOrder,
    });

    setSelectedDay(payload.day);
    setSavedNotice(
      `Gasto guardado: ${formatCOP(payload.amount)} en ${payload.category}`
    );
    setIsHistoryModalOpen(false);
    setScreen('dashboard');
  };

  const handleRegisterExpenseFromAssistant = async (
    payload: AssistantRegisterExpenseArgs
  ) => {
    if (!currentUser) return;
    const cleanAmount = Math.round(Number(payload.amount));
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return;

    const validCategory: ExpenseCategory = EXPENSE_CATEGORIES.includes(
      payload.category
    )
      ? payload.category
      : 'Alimentación';

    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(payload.date.trim());
    const targetYear = isoMatch ? Number(isoMatch[1]) : activeDataset.year;
    const targetMonthNum = isoMatch
      ? Math.min(12, Math.max(1, Number(isoMatch[2])))
      : activeDataset.monthNumber;
    const daysInTargetMonth = new Date(targetYear, targetMonthNum, 0).getDate();
    const rawDay = isoMatch
      ? Number(isoMatch[3])
      : activeDataset.defaultSelectedDay;
    const safeDay = Math.min(Math.max(1, rawDay || 1), daysInTargetMonth);

    const targetMonthId = `${targetYear}-${String(targetMonthNum).padStart(2, '0')}`;
    const normalizedIso = `${targetMonthId}-${String(safeDay).padStart(2, '0')}`;

    const nextOrder =
      expenses.reduce((max, item) => Math.max(max, item.createdAtOrder), 0) + 1;
    const expenseId = generateFirestoreId('exp');

    await saveUserExpense(currentUser.uid, expenseId, {
      monthId: targetMonthId,
      day: safeDay,
      isoDate: normalizedIso,
      amount: cleanAmount,
      category: validCategory,
      description: payload.description.trim() || 'Gasto registrado',
      createdAtOrder: nextOrder,
    });

    if (targetMonthId !== activeDataset.id) {
      setSelectedMonthId(targetMonthId);
    }
    setSelectedDay(safeDay);
    setSavedNotice(
      `¡Listo, ${userName}! Gasto guardado: ${formatCOP(cleanAmount)} en ${validCategory}`
    );
    setScreen('dashboard');
  };

  const handleSaveIncome = async (payload: {
    amount: number;
    description: string;
    category: IncomeCategory;
    isoDate: string;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => {
    if (!currentUser) return;
    const nextOrder =
      incomes.reduce((max, item) => Math.max(max, item.createdAtOrder), 0) + 1;

    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(payload.isoDate.trim());
    const targetMonthId = isoMatch
      ? `${isoMatch[1]}-${isoMatch[2]}`
      : activeDataset.id;
    const incomeId = generateFirestoreId('inc');

    await saveUserIncome(currentUser.uid, incomeId, {
      monthId: targetMonthId,
      isoDate: payload.isoDate,
      amount: payload.amount,
      category: payload.category,
      description: payload.description,
      paymentMethod: payload.paymentMethod,
      notes: payload.notes,
      createdAtOrder: nextOrder,
    });

    if (targetMonthId !== activeDataset.id) {
      setSelectedMonthId(targetMonthId);
    }
    setSavedNotice(
      `✅ Ingreso registrado correctamente (+${formatCOP(payload.amount)}).`
    );
    setIsHistoryModalOpen(false);
    setScreen('dashboard');
  };

  const handleCreatePocket = async (payload: {
    name: string;
    type: PocketType;
    currentAmount: number;
    targetAmount: number;
  }) => {
    if (!currentUser) return;
    const pocketId = generateFirestoreId('pkt');
    await saveUserPocket(currentUser.uid, pocketId, payload);
    setSavedNotice(`Bolsillo "${payload.name}" (${payload.type}) creado`);
  };

  const handleContributePocket = async (pocketId: string, amount: number) => {
    if (!currentUser) return;
    const target = pockets.find((p) => p.id === pocketId);
    if (!target) return;
    await updateUserPocketAmount(
      currentUser.uid,
      pocketId,
      target.currentAmount + amount
    );
  };

  // Loading state while verifying session or loading user profile
  if (!authReady || (currentUser && !profileLoaded)) {
    return (
      <div className="min-h-screen bg-[#050807] text-slate-200 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-9 h-9 rounded-full border-2 border-[#22E584]/30 border-t-[#22E584] animate-spin" />
          <p className="text-sm text-slate-400">
            Cargando tu presupuesto personal...
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated view
  if (!currentUser) {
    return <AuthScreen />;
  }

  // First-time user onboarding asking for monthly budget
  if (!userProfile || !userProfile.onboardingCompleted) {
    const onboardingMonth = buildEmptyDatasetForMonth(currentMonthId, 0);
    return (
      <OnboardingBudgetScreen
        initialName={deriveInitialName(currentUser)}
        email={currentUser.email}
        monthLabel={onboardingMonth.monthLabel}
        onComplete={handleCompleteOnboarding}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-[#050807] text-slate-100 overflow-x-hidden flex flex-col">
      {/* Subtle Ambient Background Waves */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 -left-24 w-[680px] h-[440px] rounded-full bg-emerald-600/12 blur-[130px]" />
        <div className="absolute top-1/4 -right-32 w-[620px] h-[520px] rounded-full bg-[#5B3DF5]/10 blur-[150px]" />
        <div className="absolute -bottom-44 left-1/4 w-[700px] h-[360px] rounded-full bg-teal-600/10 blur-[140px]" />
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        <AnimatePresence mode="wait">
          {screen === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {/* Top Dashboard Header */}
              <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between pb-1">
                <div>
                  <p className="text-xs font-medium tracking-wide text-[#22E584]/90 mb-1">
                    Mi Presupuesto Mensual · {userName}
                  </p>
                  <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-white">
                    Resumen financiero del mes
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    Balance general de {activeDataset.monthLowercase} en pesos colombianos (COP)
                  </p>
                </div>

                {/* Contextual Header Controls */}
                <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end">
                  <div ref={dropdownRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setMonthMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={monthMenuOpen}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0E1512] hover:bg-[#141F1A] border border-white/12 text-xs sm:text-sm font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                    >
                      <Calendar className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
                      <span>{activeDataset.monthLabel}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
                          monthMenuOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {monthMenuOpen && (
                      <ul
                        role="listbox"
                        aria-label="Seleccionar mes"
                        className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-48 rounded-xl bg-[#0F1714] border border-white/12 py-1.5 shadow-2xl z-30"
                      >
                        {datasets.map((dataset) => {
                          const isActive = dataset.id === activeDataset.id;
                          return (
                            <li key={dataset.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                onClick={() => handleSelectMonth(dataset)}
                                className={`w-full text-left px-4 py-2 text-sm transition-colors cursor-pointer ${
                                  isActive
                                    ? 'text-[#22E584] bg-emerald-500/10 font-medium'
                                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                                }`}
                              >
                                {dataset.monthLabel}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsHistoryModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0E1512] hover:bg-[#141F1A] border border-white/12 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                  >
                    <List className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
                    <span>Movimientos ({allMovements.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAssistantOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#5B3DF5]/18 hover:bg-[#5B3DF5]/30 border border-[#5B3DF5]/45 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                  >
                    <Sparkles className="w-4 h-4 text-[#A796FF] shrink-0" aria-hidden="true" />
                    <span>Asistente IA</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    title={currentUser.email ?? 'Cerrar sesión'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0E1512] hover:bg-[#1A241F] border border-white/12 text-xs sm:text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                  >
                    <LogOut className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>Salir</span>
                  </button>
                </div>
              </header>

              {/* Save Confirmation Banner */}
              {savedNotice && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="status"
                  className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-[#22E584] shrink-0" aria-hidden="true" />
                    <span>{savedNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSavedNotice(null)}
                    aria-label="Cerrar confirmación"
                    className="p-1 text-emerald-300/80 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </motion.div>
              )}

              {/* Financial Summary, Centered Quick Actions & Progress */}
              <MonthlySummary
                baseBudget={activeDataset.monthlyBudget}
                totalIncome={totalIncome}
                effectiveBudget={effectiveBudget}
                totalSpent={totalSpent}
                availableBalance={availableBalance}
                expenseCount={activeDataset.expenses.length}
                incomeCount={activeDataset.incomes.length}
                onUpdateBudget={(b) => void handleUpdateMonthlyBudget(b)}
                quickActions={
                  <section
                    aria-labelledby="acciones-rapidas-heading"
                    className="mt-7 flex justify-center"
                  >
                    <div className="w-full sm:w-auto rounded-2xl border border-white/[0.08] bg-[#0B110F]/90 px-5 py-4 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
                      <h2
                        id="acciones-rapidas-heading"
                        className="text-xs font-medium tracking-wide text-slate-400 text-center mb-3"
                      >
                        Acciones rápidas
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSavedNotice(null);
                            setScreen('register-income');
                          }}
                          className="w-full sm:w-[216px] h-11 inline-flex items-center justify-center gap-2 px-5 rounded-full bg-[#22E584] hover:bg-[#34F599] text-slate-950 text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shadow-[0_4px_20px_rgba(34,229,132,0.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5] shrink-0" aria-hidden="true" />
                          <span>Registrar ingreso</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSavedNotice(null);
                            setScreen('register-expense');
                          }}
                          className="w-full sm:w-[216px] h-11 inline-flex items-center justify-center gap-2 px-5 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] text-white text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shadow-[0_4px_20px_rgba(91,61,245,0.36)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5] shrink-0" aria-hidden="true" />
                          <span>Registrar gasto</span>
                        </button>
                      </div>
                    </div>
                  </section>
                }
              />

              {/* Daily Expenses Chart & Recent Movements vs Empty Dashboard State */}
              {activeDataset.expenses.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <div className="lg:col-span-7">
                    <DailyExpensesChart
                      dailySeries={dailySeries}
                      monthlyBudget={effectiveBudget}
                      shortMonth={activeDataset.shortMonth}
                      monthLabel={activeDataset.monthLabel}
                      selectedDay={selectedDay}
                      onSelectDay={setSelectedDay}
                    />
                  </div>

                  <div className="lg:col-span-5">
                    <RecentExpensesList
                      movements={allMovements}
                      selectedDay={selectedDay}
                      onSelectMovement={(movement) => handleOpenDetail(movement, false)}
                      onOpenAllMovements={() => setIsHistoryModalOpen(true)}
                    />
                  </div>
                </div>
              ) : (
                <EmptyDashboardPanels
                  onRegisterExpense={() => {
                    setSavedNotice(null);
                    setScreen('register-expense');
                  }}
                />
              )}

              {/* Pockets Section */}
              <PocketsSection
                pockets={pockets}
                onCreatePocket={(payload) => void handleCreatePocket(payload)}
                onContributePocket={(pocketId, amount) =>
                  void handleContributePocket(pocketId, amount)
                }
              />
            </motion.div>
          )}

          {screen === 'detail' && selectedMovement && (
            <motion.div
              key="detail"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <ExpenseDetailView
                movement={selectedMovement}
                monthLabel={activeDataset.monthLabel}
                monthlyBudget={effectiveBudget}
                onBack={handleReturnFromDetail}
              />
            </motion.div>
          )}

          {screen === 'register-expense' && (
            <motion.div
              key="register-expense"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <RegisterExpenseView
                dataset={activeDataset}
                currentAvailableBalance={availableBalance}
                onCancel={() => setScreen('dashboard')}
                onSaveExpense={(payload) => void handleSaveExpense(payload)}
              />
            </motion.div>
          )}

          {screen === 'register-income' && (
            <RegisterIncomeView
              key="register-income"
              monthLabel={activeDataset.monthLabel}
              currentAvailableBalance={availableBalance}
              onCancel={() => setScreen('dashboard')}
              onSaveIncome={(payload) => void handleSaveIncome(payload)}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Historial Modal triggered from "Ver todo" */}
      <MovementsModal
        isOpen={isHistoryModalOpen}
        monthLabel={activeDataset.monthLabel}
        movements={allMovements}
        expenseCount={activeDataset.expenses.length}
        onClose={() => setIsHistoryModalOpen(false)}
        onSelectMovement={(movement) => handleOpenDetail(movement, true)}
        onOpenRegisterExpense={() => {
          setIsHistoryModalOpen(false);
          setSavedNotice(null);
          setScreen('register-expense');
        }}
        onOpenRegisterIncome={() => {
          setIsHistoryModalOpen(false);
          setSavedNotice(null);
          setScreen('register-income');
        }}
      />

      {/* AI Financial Assistant Slide-Over Drawer (keyed per user uid for account isolation) */}
      <AssistantDrawer
        key={currentUser.uid}
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        budgetContext={{
          userName,
          monthLabel: activeDataset.monthLabel,
          monthId: activeDataset.id,
          year: activeDataset.year,
          monthNumber: activeDataset.monthNumber,
          daysInMonth: activeDataset.daysInMonth,
          baseBudget: activeDataset.monthlyBudget,
          totalIncome,
          effectiveBudget,
          totalSpent,
          availableBalance,
          expenseCount: activeDataset.expenses.length,
        }}
        onChangeUserName={(newName) => void handleChangeUserName(newName)}
        onRegisterExpense={(payload) =>
          void handleRegisterExpenseFromAssistant(payload)
        }
      />
    </div>
  );
}
