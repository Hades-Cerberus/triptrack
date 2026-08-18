import { base44 } from "@/api/base44Client";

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
      const res = await base44.functions.invoke("createExpense", data);
      if (res.status >= 400) throw new Error(res.data?.error || "Failed to create expense");
      return { status: "synced", record: res.data.record };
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

export async function tryUpdate(id, data) {
  if (navigator.onLine) {
    try {
      const res = await base44.functions.invoke("updateExpense", { expense_id: id, payload: data });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed to update expense");
      return { status: "synced", record: res.data.record };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  queue = [...queue, { op: "update", id, data }];
  persist();
  emit();
  return { status: "pending" };
}

export async function tryDelete(id) {
  if (navigator.onLine) {
    try {
      const res = await base44.functions.invoke("deleteExpense", { expense_id: id });
      if (res.status >= 400) throw new Error(res.data?.error || "Failed to delete expense");
      return { status: "synced" };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  queue = [...queue, { op: "delete", id }];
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
        const res = await base44.functions.invoke("createExpense", item.data);
        if (res.status >= 400) throw new Error(res.data?.error || "Failed");
        pendingCreates = pendingCreates.filter((p) => p._pendingId !== item.tempId);
      } else if (item.op === "update") {
        const res = await base44.functions.invoke("updateExpense", { expense_id: item.id, payload: item.data });
        if (res.status >= 400) throw new Error(res.data?.error || "Failed");
      } else if (item.op === "delete") {
        const res = await base44.functions.invoke("deleteExpense", { expense_id: item.id });
        if (res.status >= 400) throw new Error(res.data?.error || "Failed");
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