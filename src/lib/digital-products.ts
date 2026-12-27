export const digitalProductKey = /^products\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/;

export function productsCheckoutEnabled() {
  return process.env.DIGITAL_PRODUCT_CHECKOUT === "true" && Boolean(process.env.R2_PRIVATE_BUCKET_NAME)
    && process.env.R2_PRIVATE_BUCKET_NAME !== (process.env.R2_BUCKET_NAME || "cdvrs-beat-store")
    && Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}
