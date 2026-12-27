"use client";

import { clearCheckoutAttempt } from "@/lib/checkout-reminder";
import { useEffect } from "react";
import { useCartStore } from "@/context/CartContext";

export default function ClearCartOnLoad() {
  const clear = useCartStore((s) => s.clear);
  useEffect(() => {
    clear();
    clearCheckoutAttempt();
  }, [clear]);
  return null;
}
