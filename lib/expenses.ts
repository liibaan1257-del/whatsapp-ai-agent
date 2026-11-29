/** Expense categories (match the check constraint on public.expenses). */
export const EXPENSE_CATEGORIES = ["stock", "rent", "salary", "utilities", "transport", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
