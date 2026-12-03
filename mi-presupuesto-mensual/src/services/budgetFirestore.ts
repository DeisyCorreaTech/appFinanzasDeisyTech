import {
  Unsubscribe,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BudgetPocket,
  ExpenseCategory,
  ExpenseRecord,
  IncomeCategory,
  IncomeRecord,
  PaymentMethod,
  PocketType,
  formatIsoDateSpanish,
  getWeekdayForIsoDate,
} from '../data/budgetData';
import { OperationType, db, handleFirestoreError } from '../firebase';

export interface UserProfileDoc {
  ownerId: string;
  displayName: string;
  defaultMonthlyBudget: number;
  onboardingCompleted: boolean;
}

export interface MonthBudgetMap {
  [monthId: string]: number;
}

export interface StoredExpenseItem extends ExpenseRecord {
  monthId: string;
}

export interface StoredIncomeItem extends IncomeRecord {
  monthId: string;
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfileDoc | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const data = snapshot.data();
      onData({
        ownerId: String(data.ownerId ?? uid),
        displayName: String(data.displayName ?? 'Usuario'),
        defaultMonthlyBudget: Number(data.defaultMonthlyBudget ?? 0),
        onboardingCompleted: Boolean(data.onboardingCompleted),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToMonthBudgets(
  uid: string,
  onData: (budgets: MonthBudgetMap) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/monthBudgets`;
  const q = query(collection(db, 'users', uid, 'monthBudgets'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const result: MonthBudgetMap = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const mId = String(data.monthId ?? docSnap.id);
        result[mId] = Number(data.monthlyBudget ?? 0);
      });
      onData(result);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToExpenses(
  uid: string,
  onData: (expenses: StoredExpenseItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/expenses`;
  const q = query(collection(db, 'users', uid, 'expenses'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: StoredExpenseItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const isoDate = String(data.isoDate ?? '2026-12-01');
        const day = Number(data.day ?? 1);
        const dateInfo = formatIsoDateSpanish(isoDate);
        list.push({
          id: docSnap.id,
          kind: 'expense',
          monthId: String(data.monthId ?? isoDate.slice(0, 7)),
          day,
          dateLabel: dateInfo.dateLabel,
          fullDateLabel: dateInfo.fullDateLabel,
          isoDate,
          weekday: getWeekdayForIsoDate(isoDate),
          amount: Number(data.amount ?? 0),
          category: data.category as ExpenseCategory,
          description: String(data.description ?? ''),
          createdAtOrder: Number(data.createdAtOrder ?? 0),
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToIncomes(
  uid: string,
  onData: (incomes: StoredIncomeItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/incomes`;
  const q = query(collection(db, 'users', uid, 'incomes'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: StoredIncomeItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const isoDate = String(data.isoDate ?? '2026-12-01');
        const dateInfo = formatIsoDateSpanish(isoDate);
        list.push({
          id: docSnap.id,
          kind: 'income',
          monthId: String(data.monthId ?? isoDate.slice(0, 7)),
          isoDate,
          dateLabel: dateInfo.dateLabel,
          fullDateLabel: dateInfo.fullDateLabel,
          weekday: dateInfo.weekday,
          amount: Number(data.amount ?? 0),
          category: data.category as IncomeCategory,
          description: String(data.description ?? ''),
          paymentMethod: data.paymentMethod as PaymentMethod,
          notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
          createdAtOrder: Number(data.createdAtOrder ?? 0),
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToPockets(
  uid: string,
  onData: (pockets: BudgetPocket[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/pockets`;
  const q = query(collection(db, 'users', uid, 'pockets'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: BudgetPocket[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        list.push({
          id: docSnap.id,
          name: String(data.name ?? ''),
          type: data.type as PocketType,
          currentAmount: Number(data.currentAmount ?? 0),
          targetAmount: Number(data.targetAmount ?? 1),
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createInitialUserProfileAndBudget(
  uid: string,
  displayName: string,
  monthlyBudget: number,
  initialMonthId: string
): Promise<void> {
  const cleanName = displayName.trim().slice(0, 60) || 'Usuario';
  const cleanBudget = Math.max(0, Math.min(1_000_000_000, Math.round(monthlyBudget)));

  const userPath = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ownerId: uid,
      displayName: cleanName,
      defaultMonthlyBudget: cleanBudget,
      onboardingCompleted: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  const budgetPath = `users/${uid}/monthBudgets/${initialMonthId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'monthBudgets', initialMonthId), {
      ownerId: uid,
      monthId: initialMonthId,
      monthlyBudget: cleanBudget,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, budgetPath);
  }
}

export async function updateUserDisplayName(
  uid: string,
  displayName: string
): Promise<void> {
  const cleanName = displayName.trim().slice(0, 60) || 'Usuario';
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertUserMonthBudget(
  uid: string,
  monthId: string,
  monthlyBudget: number,
  alreadyExists: boolean
): Promise<void> {
  const cleanBudget = Math.max(0, Math.min(1_000_000_000, Math.round(monthlyBudget)));
  const path = `users/${uid}/monthBudgets/${monthId}`;
  try {
    if (alreadyExists) {
      await updateDoc(doc(db, 'users', uid, 'monthBudgets', monthId), {
        monthlyBudget: cleanBudget,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'monthBudgets', monthId), {
        ownerId: uid,
        monthId,
        monthlyBudget: cleanBudget,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      alreadyExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function saveUserExpense(
  uid: string,
  expenseId: string,
  payload: {
    monthId: string;
    day: number;
    isoDate: string;
    amount: number;
    category: ExpenseCategory;
    description: string;
    createdAtOrder: number;
  }
): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'expenses', expenseId), {
      ownerId: uid,
      monthId: payload.monthId,
      day: Math.min(31, Math.max(1, Math.round(payload.day))),
      isoDate: payload.isoDate,
      amount: Math.max(1, Math.min(500_000_000, Math.round(payload.amount))),
      category: payload.category,
      description: payload.description.trim().slice(0, 100) || 'Gasto',
      createdAtOrder: payload.createdAtOrder,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveUserIncome(
  uid: string,
  incomeId: string,
  payload: {
    monthId: string;
    isoDate: string;
    amount: number;
    category: IncomeCategory;
    description: string;
    paymentMethod: PaymentMethod;
    notes?: string;
    createdAtOrder: number;
  }
): Promise<void> {
  const path = `users/${uid}/incomes/${incomeId}`;
  const docBody: Record<string, unknown> = {
    ownerId: uid,
    monthId: payload.monthId,
    isoDate: payload.isoDate,
    amount: Math.max(1, Math.min(1_000_000_000, Math.round(payload.amount))),
    category: payload.category,
    description: payload.description.trim().slice(0, 100) || 'Ingreso',
    paymentMethod: payload.paymentMethod,
    createdAtOrder: payload.createdAtOrder,
    createdAt: serverTimestamp(),
  };

  if (payload.notes && payload.notes.trim()) {
    docBody.notes = payload.notes.trim().slice(0, 300);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'incomes', incomeId), docBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveUserPocket(
  uid: string,
  pocketId: string,
  payload: {
    name: string;
    type: PocketType;
    currentAmount: number;
    targetAmount: number;
  }
): Promise<void> {
  const path = `users/${uid}/pockets/${pocketId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'pockets', pocketId), {
      ownerId: uid,
      name: payload.name.trim().slice(0, 60) || 'Bolsillo',
      type: payload.type,
      currentAmount: Math.max(0, Math.min(1_000_000_000, Math.round(payload.currentAmount))),
      targetAmount: Math.max(1, Math.min(1_000_000_000, Math.round(payload.targetAmount))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserPocketAmount(
  uid: string,
  pocketId: string,
  newCurrentAmount: number
): Promise<void> {
  const path = `users/${uid}/pockets/${pocketId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'pockets', pocketId), {
      currentAmount: Math.max(0, Math.min(1_000_000_000, Math.round(newCurrentAmount))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
