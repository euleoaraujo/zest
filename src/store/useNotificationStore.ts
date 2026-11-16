import { create } from 'zustand';
import { useAuthStore } from './useAuthStore';
import { useSettingsStore } from './useSettingsStore';

export type NotificationView =
  | 'list'
  | 'salary_registration'
  | 'goal_suggestion'
  | 'custom_goal';

export interface ObligationItem {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  tag?: string;
  type: 'salary' | 'suggestion' | 'custom_goal';
  isPending: boolean;
  completedText?: string;
}

interface NotificationState {
  isModalOpen: boolean;
  currentView: NotificationView;
  isPeriodModalVisible: boolean;
  pendingGoalAmount: number;
  pendingGoalSource: 'suggestion' | 'custom';
  suggestedGoal: number;
  suggestionStatus: 'none' | 'pending' | 'accepted' | 'declined';
  customGoalPending: boolean;

  openNotifications: () => void;
  closeNotifications: () => void;
  setCurrentView: (view: NotificationView) => void;
  openPeriodModal: (amount: number, source: 'suggestion' | 'custom') => void;
  closePeriodModal: () => void;

  submitSalary: (profession: string, salary: number) => Promise<boolean>;
  acceptSuggestion: () => Promise<void>;
  declineSuggestion: () => void;
  submitCustomGoal: (amount: number) => Promise<void>;
  confirmPeriodGoal: (period: 'month' | 'today') => Promise<void>;

  getBadgeCount: () => number;
  getObligations: () => ObligationItem[];
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  isModalOpen: false,
  currentView: 'list',
  isPeriodModalVisible: false,
  pendingGoalAmount: 0,
  pendingGoalSource: 'suggestion',
  suggestedGoal: 0,
  suggestionStatus: 'none',
  customGoalPending: false,

  openNotifications: () => {
    set({ isModalOpen: true, currentView: 'list' });
  },

  closeNotifications: () => {
    set({ isModalOpen: false });
  },

  setCurrentView: (view: NotificationView) => {
    set({ currentView: view });
  },

  openPeriodModal: (amount: number, source: 'suggestion' | 'custom') => {
    set({
      pendingGoalAmount: amount,
      pendingGoalSource: source,
      isPeriodModalVisible: true,
    });
  },

  closePeriodModal: () => {
    set({ isPeriodModalVisible: false });
  },

  submitSalary: async (profession: string, salary: number) => {
    const { updateSalary } = useAuthStore.getState();
    const res = await updateSalary(profession, salary);
    if (!res.success) return false;

    // Calcula a base saudável de gastos diários (40% do salário distribuído em 30 dias)
    const dailyBase = Math.max(10, Math.round((salary * 0.4) / 30));

    set({
      suggestedGoal: dailyBase,
      suggestionStatus: 'pending',
      currentView: 'goal_suggestion',
    });

    return true;
  },

  acceptSuggestion: async () => {
    const { suggestedGoal } = get();
    const { user } = useAuthStore.getState();
    const { setDailyGoal } = useSettingsStore.getState();

    await setDailyGoal(suggestedGoal, user?.id, 'month');

    if (user) {
      useAuthStore.setState({
        user: {
          ...user,
          daily_goal: suggestedGoal,
          daily_goal_type: 'month',
        },
      });
    }

    set({
      suggestionStatus: 'accepted',
      customGoalPending: false,
      isPeriodModalVisible: false,
      currentView: 'list',
    });
  },

  declineSuggestion: () => {
    // Ao recusar, não define gasto diário nenhum e gera notificação para meta personalizada
    set({
      suggestionStatus: 'declined',
      customGoalPending: true,
      currentView: 'list',
    });
  },

  submitCustomGoal: async (amount: number) => {
    const { user } = useAuthStore.getState();
    const { setDailyGoal } = useSettingsStore.getState();

    await setDailyGoal(amount, user?.id, 'month');

    if (user) {
      useAuthStore.setState({
        user: {
          ...user,
          daily_goal: amount,
          daily_goal_type: 'month',
        },
      });
    }

    set({
      customGoalPending: false,
      isPeriodModalVisible: false,
      currentView: 'list',
    });
  },

  confirmPeriodGoal: async (period: 'month' | 'today') => {
    const { pendingGoalAmount, pendingGoalSource } = get();
    const { user } = useAuthStore.getState();
    const { setDailyGoal } = useSettingsStore.getState();

    const todayStr = new Date().toISOString().split('T')[0];
    await setDailyGoal(pendingGoalAmount, user?.id, period, todayStr);

    if (user) {
      useAuthStore.setState({
        user: {
          ...user,
          daily_goal: pendingGoalAmount,
          daily_goal_type: period,
          daily_goal_date: todayStr,
        },
      });
    }

    if (pendingGoalSource === 'suggestion') {
      set({
        suggestionStatus: 'accepted',
        customGoalPending: false,
        isPeriodModalVisible: false,
        currentView: 'list',
      });
    } else {
      set({
        customGoalPending: false,
        isPeriodModalVisible: false,
        currentView: 'list',
      });
    }
  },

  getBadgeCount: () => {
    const user = useAuthStore.getState().user;
    const dailyGoal = useSettingsStore.getState().dailyGoal;
    const { suggestionStatus, customGoalPending } = get();

    let count = 0;

    // 1. Obrigação: Cadastro de Salário (se ainda não cadastrado)
    const isSalaryMissing = !user?.salary || user.salary <= 0;
    if (isSalaryMissing) {
      count += 1;
      return count;
    }

    // 2. Notificação: Sugestão de Gasto Diário pendente
    if (suggestionStatus === 'pending' && (!dailyGoal || dailyGoal <= 0)) {
      count += 1;
      return count;
    }

    // 3. Notificação: Definir Gasto Diário Personalizado
    if (customGoalPending && (!dailyGoal || dailyGoal <= 0)) {
      count += 1;
      return count;
    }

    return count;
  },

  getObligations: () => {
    const user = useAuthStore.getState().user;
    const dailyGoal = useSettingsStore.getState().dailyGoal;
    const { suggestionStatus, customGoalPending, suggestedGoal } = get();

    const items: ObligationItem[] = [];

    const isSalaryMissing = !user?.salary || user.salary <= 0;

    if (isSalaryMissing) {
      items.push({
        id: 'salary_registration',
        title: 'Cadastro de salário',
        subtitle: 'Informe profissão e remuneração para calcular sua base de gastos',
        badge: '1',
        type: 'salary',
        isPending: true,
      });
    } else {
      items.push({
        id: 'salary_registration_done',
        title: 'Cadastro de salário',
        subtitle: `${user.profession || 'Profissão informada'} • Salário cadastrado`,
        tag: 'Concluído',
        type: 'salary',
        isPending: false,
        completedText: 'Concluído',
      });
    }

    if (!isSalaryMissing && suggestionStatus === 'pending' && (!dailyGoal || dailyGoal <= 0)) {
      items.push({
        id: 'goal_suggestion',
        title: 'Sugestão de gasto diário',
        subtitle: `Base calculada em R$ ${suggestedGoal},00/dia. Deseja aceitar?`,
        badge: '1',
        tag: 'Nova sugestão',
        type: 'suggestion',
        isPending: true,
      });
    }

    if (customGoalPending && (!dailyGoal || dailyGoal <= 0)) {
      items.push({
        id: 'custom_goal',
        title: 'Definir gasto diário personalizado',
        subtitle: 'Defina o seu próprio limite de gastos diários',
        badge: '1',
        tag: 'Ação necessária',
        type: 'custom_goal',
        isPending: true,
      });
    }

    if (dailyGoal > 0) {
      const { dailyGoalType } = useSettingsStore.getState();
      items.push({
        id: 'daily_goal_active',
        title: 'Meta de gasto diário',
        subtitle: `Definida para ${dailyGoalType === 'today' ? 'somente hoje' : 'o mês todo'}`,
        tag: 'Ativa',
        type: 'custom_goal',
        isPending: false,
        completedText: 'Ativa',
      });
    }

    return items;
  },
}));
