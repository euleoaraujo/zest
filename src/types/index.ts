export interface Category {
  id: number;
  name: string;
  icon: string;
  color: string;
  is_shortcut: number;
}

export interface Expense {
  id: number;
  user_id?: number;
  amount: number;
  category_id: number;
  description?: string | null;
  created_at: string;
}

export interface ExpenseWithCategory extends Expense {
  category_name: string;
  category_icon: string;
  category_color: string;
}

export interface CreateExpensePayload {
  amount: number;
  categoryId: number;
  description?: string;
  userId?: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  daily_goal?: number;
  profession?: string | null;
  salary?: number | null;
  daily_goal_type?: 'month' | 'today' | null;
  daily_goal_date?: string | null;
  created_at: string;
}
