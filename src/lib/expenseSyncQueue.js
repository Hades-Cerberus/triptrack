import { base44 } from "@/api/base44Client";
import { logExpenseEdit } from "@/lib/expenseHistory";

const QUEUE_KEY = "tripspend:expenseQueue";
const PENDING_KEY = "tripspend:pendingCreates";

let queue = read(QUEUE_KEY, []);
let pendingCreates = read(PENDING_KEY, []);
let processing = false;
const listeners = new Set();
let snapshot = buildSnapshot();

function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem(k) || "null") ?? d;
  } catch {
    return d;
  }
}
function write(k, v) {
  localStorage.setItem(k, JSON.stringify(v));
}
function buildSnapshot() {
  return { queue, pendingCreates, processing, isOnline: navigator.onLine };
}
function emit() {
  snapshot = buildSnapshot();
  listeners.forEach((l) => l());
}
function persist() {
  write(QUEUE_KEY, queue);
  write(PENDING_KEY, pendingCreates);
}

export function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function getSnapshot() {
  return snapshot;
}

export function isNetworkError(e) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const m = String(e?.message || e || "").toLowerCase();
  return m.includes("network") || m.includes("failed to fetch") || m.includes("load failed");
}

export async function tryCreate(data) {
  if (navigator.onLine) {
    try {
      const rec = await base44.entities.Expense.create(data);
      await logExpenseEdit("create", null, rec);
      return { status: "synced", record: rec };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  const tempId = "tmp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  pendingCreates = [...pendingCreates, { _pendingId: tempId, data }];
  queue = [...queue, { op: "create", tempId, data }];
  persist();
  emit();
  return { status: "pending", tempId };
}

export async function tryUpdate(id, data, prev) {
  if (navigator.onLine) {
    try {
      const rec = await base44.entities.Expense.update(id, data);
      await logExpenseEdit("update", prev, rec);
      return { status: "synced", record: rec };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  queue = [...queue, { op: "update", id, data, prev }];
  persist();
  emit();
  return { status: "pending" };
}

export async function tryDelete(id, prev) {
  if (navigator.onLine) {
    try {
      await base44.entities.Expense.delete(id);
      await logExpenseEdit("delete", prev, null);
      return { status: "synced" };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  queue = [...queue, { op: "delete", id, prev }];
  persist();
  emit();
  return { status: "pending" };
}

export async function processQueue() {
  if (processing || queue.length === 0) return { processed: 0, conflicts: [] };
  processing = true;
  emit();
  const remaining = [];
  const conflicts = [];
  let processed = 0;
  for (const item of queue) {
    try {
      if (item.op === "create") {
        const rec = await base44.entities.Expense.create(item.data);
        await logExpenseEdit("create", null, rec);
        pendingCreates = pendingCreates.filter((p) => p._pendingId !== item.tempId);
      } else if (item.op === "update") {
        const rec = await base44.entities.Expense.update(item.id, item.data);
        await logExpenseEdit("update", item.prev, rec);
      } else if (item.op === "delete") {
        await base44.entities.Expense.delete(item.id);
        await logExpenseEdit("delete", item.prev, null);
      }
      processed++;
    } catch (e) {
      if (isNetworkError(e)) {
        remaining.push(item);
        break;
      } else {
        conflicts.push({ ...item, error: e.message });
      }
    }
  }
  queue = remaining;
  persist();
  processing = false;
  emit();
  return { processed, conflicts };
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => processQueue());
  window.addEventListener("offline", () => emit());
  // Flush any pending ops from a previous session once online.
  if (navigator.onLine && queue.length > 0) {
    setTimeout(() => processQueue(), 1500);
  }
}