import { useSyncExternalStore } from "react";
import {
  subscribe,
  getSnapshot,
  processQueue,
  tryCreate,
  tryUpdate,
  tryDelete,
} from "@/lib/expenseSyncQueue";

export function useExpenseSync() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...snap,
    retry: processQueue,
    createExpense: tryCreate,
    updateExpense: tryUpdate,
    deleteExpense: tryDelete,
  };
}