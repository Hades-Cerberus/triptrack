// UPI deep-link construction for settlement. Pure client-side URL building.

export function buildUpiLink({ vpa, name, amount, note }) {
  if (!vpa) return null;
  const params = new URLSearchParams();
  params.set("pa", vpa);
  if (name) params.set("pn", name);
  if (amount != null && !isNaN(Number(amount))) {
    params.set("am", Number(amount).toFixed(2));
    params.set("cu", "INR");
  }
  if (note) params.set("tn", String(note).slice(0, 50));
  return `upi://pay?${params.toString()}`;
}

export function openUpi(link) {
  if (!link) return false;
  try {
    window.location.href = link;
    return true;
  } catch {
    return false;
  }
}

// Validate a UPI VPA loosely: name@bank pattern.
export function isValidVpa(vpa) {
  if (!vpa) return false;
  return /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9.\-_]{2,}$/.test(vpa.trim());
}