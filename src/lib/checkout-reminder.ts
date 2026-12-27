type CheckoutAttempt = {
  url: string;
  expiresAt: number;
  cart: string;
  email: string;
  shown: boolean;
};

const key = "cdvlabs-checkout-attempt";

export function readCheckoutAttempt(): CheckoutAttempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (value && typeof value.url === "string" && typeof value.expiresAt === "number" &&
        typeof value.cart === "string" && typeof value.email === "string" &&
        new URL(value.url).origin === "https://checkout.stripe.com") return value;
  } catch {
    // The cart still works if session storage is disabled.
  }
  return null;
}

export function saveCheckoutAttempt(value: CheckoutAttempt) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export function clearCheckoutAttempt() {
  try { sessionStorage.removeItem(key); } catch {}
}
