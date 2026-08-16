// Lightweight one-time tutorial state backed by localStorage.
// A custom event lets any screen (e.g. Profile settings) request a replay.

export const TUTORIAL_FLAG = "tripspend_tutorial_done";
export const TUTORIAL_REPLAY_EVENT = "tripspend:replay-tutorial";

export function isTutorialDone() {
  try {
    return localStorage.getItem(TUTORIAL_FLAG) === "1";
  } catch {
    return false;
  }
}

export function markTutorialDone() {
  try {
    localStorage.setItem(TUTORIAL_FLAG, "1");
  } catch {
    /* ignore */
  }
}

export function clearTutorialDone() {
  try {
    localStorage.removeItem(TUTORIAL_FLAG);
  } catch {
    /* ignore */
  }
}

export function requestTutorialReplay() {
  clearTutorialDone();
  window.dispatchEvent(new CustomEvent(TUTORIAL_REPLAY_EVENT));
}