import { create } from 'zustand';
import { Category, ExpenseWithCategory } from '../types';
import {
  fetchCategories,
  fetchTodayExpenses,
  fetchTodayTotal,
  fetchAllExpenses,
  fetchAllTotal,
  fetchMonthTotal,
  insertExpense,
  deleteExpenseById,
  syncRemoteExpensesToLocal,
  getLocalMonthString,
} from '../database/db';
import { apiAddExpense, apiDeleteExpense, apiFetchExpenses } from '../services/api';
import { sendExpenseNativeNotification } from '../services/notifications';
import { useSettingsStore } from './useSettingsStore';

interface ExpenseState {
  currentUserId: number | null;
  categories: Category[];
  todayExpenses: ExpenseWithCategory[];
  todayTotal: number;
  monthTotal: number;
  allExpenses: ExpenseWithCategory[];
  allTotal: number;
  isLoading: boolean;
  isQuickExpenseOpen: boolean;
  isAllExpensesOpen: boolean;
  selectedCategory: Category | null;
  openQuickExpense: (category?: Category) => void;
  closeQuickExpense: () => void;
  openAllExpenses: () => void;
  closeAllExpenses: () => void;
  setSelectedCategory: (category: Category | null) => void;
  loadInitialData: (userId?: number) => Promise<void>;
  clearExpenses: () => void;
  refreshToday: (userId?: number) => Promise<void>;
  refreshAllExpenses: (userId?: number, forceSync?: boolean) => Promise<void>;
  createExpense: (amount: number, categoryId: number, description?: string) => Promise<void>;
  removeExpense: (id: number) => Promise<void>;
}

let inFlightRemoteSync: Promise<void> | null = null;
let lastSyncUserId: number | null = null;
let lastSyncTimestamp = 0;
const SYNC_DEDUPE_MS = 2000;

function computeSafeMonthTotal(sqlMonthTotal: number, expenses: ExpenseWithCategory[]): number {
  if (!expenses || expenses.length === 0) return sqlMonthTotal || 0;
  const currentMonthPrefix = getLocalMonthString();
  const fromList = expenses
    .filter((e) => (e.created_at || '').replace('T', ' ').startsWith(currentMonthPrefix))
    .reduce((sum, e) => sum + e.amount, 0);
  return Math.max(sqlMonthTotal || 0, fromList);
}

async function syncFromRemoteAndReload(
  userId: number,
  forceSync: boolean,
  onReloadLocal: () => Promise<void>
): Promise<void> {
  if (
    !forceSync &&
    lastSyncUserId === userId &&
    Date.now() - lastSyncTimestamp < SYNC_DEDUPE_MS
  ) {
    return;
  }

  if (inFlightRemoteSync && lastSyncUserId === userId && !forceSync) {
    return inFlightRemoteSync;
  }

  lastSyncUserId = userId;
  inFlightRemoteSync = (async () => {
    try {
      const remoteRes = await apiFetchExpenses(userId, forceSync);
      lastSyncTimestamp = Date.now();
      if (remoteRes.success && remoteRes.expenses && remoteRes.expenses.length > 0) {
        await syncRemoteExpensesToLocal(remoteRes.expenses);
        await onReloadLocal();
      }
    } catch {
      // Mantém dados locais do SQLite se o servidor não responder
    } finally {
      inFlightRemoteSync = null;
    }
  })();

  return inFlightRemoteSync;
}

export const useExpenseStore = create<ExpenseState>((set, get) => ({
  currentUserId: null,
  categories: [],
  todayExpenses: [],
  todayTotal: 0,
  monthTotal: 0,
  allExpenses: [],
  allTotal: 0,
  isLoading: true,
  isQuickExpenseOpen: false,
  isAllExpensesOpen: false,
  selectedCategory: null,

  openQuickExpense: (category?: Category) => {
    const outrosCat = get().categories.find((c) => c.name.toLowerCase() === 'outros');
    const fallbackCategory = category || outrosCat || get().categories[0] || null;
    set({
      isQuickExpenseOpen: true,
      selectedCategory: fallbackCategory,
    });
  },

  closeQuickExpense: () => {
    set({
      isQuickExpenseOpen: false,
    });
  },

  openAllExpenses: () => {
    set({ isAllExpensesOpen: true });
    void get().refreshAllExpenses(undefined, false);
  },

  closeAllExpenses: () => {
    set({ isAllExpensesOpen: false });
  },

  setSelectedCategory: (category: Category | null) => {
    set({ selectedCategory: category });
  },

  clearExpenses: () => {
    lastSyncUserId = null;
    lastSyncTimestamp = 0;
    inFlightRemoteSync = null;
    set({
      currentUserId: null,
      todayExpenses: [],
      todayTotal: 0,
      monthTotal: 0,
      allExpenses: [],
      allTotal: 0,
      isLoading: false,
    });
  },

  loadInitialData: async (userId?: number) => {
    const hadLoadedUser = get().currentUserId === userId && get().categories.length > 0;
    if (!hadLoadedUser) {
      set({ isLoading: true });
    }

    try {
      const categories = await fetchCategories();
      const targetUserId = userId !== undefined ? userId : get().currentUserId;

      if (!targetUserId) {
        set({
          currentUserId: null,
          categories,
          todayExpenses: [],
          todayTotal: 0,
          monthTotal: 0,
          allExpenses: [],
          allTotal: 0,
          isLoading: false,
        });
        return;
      }

      set({ currentUserId: targetUserId });

      const reloadAllFromSqlite = async () => {
        const [todayExpenses, todayTotal, allExpenses, allTotal, monthTotal] = await Promise.all([
          fetchTodayExpenses(targetUserId),
          fetchTodayTotal(targetUserId),
          fetchAllExpenses(targetUserId),
          fetchAllTotal(targetUserId),
          fetchMonthTotal(targetUserId),
        ]);
        set({
          categories,
          todayExpenses,
          todayTotal,
          monthTotal: computeSafeMonthTotal(monthTotal, allExpenses),
          allExpenses,
          allTotal,
          isLoading: false,
        });
      };

      // Carrega dados locais imediatamente (0ms de espera de rede)
      await reloadAllFromSqlite();

      // Sincroniza despesas remotas do MySQL em segundo plano sem travar a tela inicial
      void syncFromRemoteAndReload(targetUserId, false, reloadAllFromSqlite);
    } catch {
      set({ isLoading: false });
    }
  },

  refreshToday: async (userId?: number) => {
    const targetUserId = userId || get().currentUserId || undefined;
    if (!targetUserId) return;
    const [todayExpenses, todayTotal, monthTotal] = await Promise.all([
      fetchTodayExpenses(targetUserId),
      fetchTodayTotal(targetUserId),
      fetchMonthTotal(targetUserId),
    ]);
    const safeMonth = computeSafeMonthTotal(monthTotal, get().allExpenses);
    set({ todayExpenses, todayTotal, monthTotal: safeMonth });
  },

  refreshAllExpenses: async (userId?: number, forceSync: boolean = false) => {
    const targetUserId = userId || get().currentUserId || undefined;
    if (!targetUserId) return;

    const reloadLocal = async () => {
      const [todayExpenses, todayTotal, allExpenses, allTotal, monthTotal] = await Promise.all([
        fetchTodayExpenses(targetUserId),
        fetchTodayTotal(targetUserId),
        fetchAllExpenses(targetUserId),
        fetchAllTotal(targetUserId),
        fetchMonthTotal(targetUserId),
      ]);
      const safeMonth = computeSafeMonthTotal(monthTotal, allExpenses);
      set({ todayExpenses, todayTotal, allExpenses, allTotal, monthTotal: safeMonth });
    };

    await reloadLocal();
    await syncFromRemoteAndReload(targetUserId, forceSync, reloadLocal);
  },

  createExpense: async (amount: number, categoryId: number, description?: string) => {
    const targetUserId = get().currentUserId || undefined;
    let savedRemotely = false;

    // Trunca e abrevia a descrição com "..." se exceder 24 caracteres
    const rawDesc = description ? description.trim() : '';
    const finalDesc = rawDesc.length > 24
      ? `${rawDesc.substring(0, 21).trim()}...`
      : (rawDesc || undefined);

    try {
      const remoteRes = await apiAddExpense(amount, categoryId, finalDesc, targetUserId);
      if (remoteRes.success && remoteRes.expense) {
        await syncRemoteExpensesToLocal([remoteRes.expense]);
        savedRemotely = true;
      }
    } catch {}

    if (!savedRemotely) {
      await insertExpense(amount, categoryId, finalDesc, targetUserId);
    }

    if (!targetUserId) return;

    const [todayExpenses, todayTotal, allExpenses, allTotal, monthTotal] = await Promise.all([
      fetchTodayExpenses(targetUserId),
      fetchTodayTotal(targetUserId),
      fetchAllExpenses(targetUserId),
      fetchAllTotal(targetUserId),
      fetchMonthTotal(targetUserId),
    ]);
    const safeMonth = computeSafeMonthTotal(monthTotal, allExpenses);
    set({ todayExpenses, todayTotal, allExpenses, allTotal, monthTotal: safeMonth });

    // Dispara notificação nativa do iPhone / Android com o gasto registrado
    const category = get().categories.find((c) => c.id === categoryId);
    const categoryName = category?.name || 'Despesa';
    const currency = useSettingsStore.getState().currency;
    void sendExpenseNativeNotification(amount, categoryName, currency, finalDesc);
  },

  removeExpense: async (id: number) => {
    const targetUserId = get().currentUserId || undefined;
    await deleteExpenseById(id, targetUserId);

    if (targetUserId) {
      const [todayExpenses, todayTotal, allExpenses, allTotal, monthTotal] = await Promise.all([
        fetchTodayExpenses(targetUserId),
        fetchTodayTotal(targetUserId),
        fetchAllExpenses(targetUserId),
        fetchAllTotal(targetUserId),
        fetchMonthTotal(targetUserId),
      ]);
      const safeMonth = computeSafeMonthTotal(monthTotal, allExpenses);
      set({ todayExpenses, todayTotal, allExpenses, allTotal, monthTotal: safeMonth });
    }

    void apiDeleteExpense(id, targetUserId).catch(() => {});
  },
}));
