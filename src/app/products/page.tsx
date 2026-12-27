import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { productsCheckoutEnabled } from "@/lib/digital-products";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { formatPrice, getSiteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Digital production products" };

async function buyProduct(form: FormData) {
  "use server";
  if (!productsCheckoutEnabled()) redirect("/products?error=1");
  const parsed = z.object({ slug: z.string().max(80), email: z.string().trim().email().max(254) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/products?error=1");
  const product = await prisma.digitalProduct.findFirst({ where: { slug: parsed.data.slug, published: true } });
  if (!product) redirect("/products?error=1");

  const order = await prisma.digitalProductOrder.create({ data: {
    productSlug: product.slug, title: product.name, fileKey: product.fileKey, email: parsed.data.email, total: product.price,
  } });
  const site = getSiteUrl();
  const session = await stripe.checkout.sessions.create({
    mode: "payment", customer_email: order.email,
    metadata: { digitalProductOrderId: order.id },
    line_items: [{ quantity: 1, price_data: { currency: "gbp", unit_amount: Number(product.price.mul(100)), product_data: { name: product.name } } }],
    success_url: site + "/products/success?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: site + "/products",
  });
  await prisma.digitalProductOrder.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
  redirect(session.url ?? "/products?error=1");
}

export default async function ProductsPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await searchParamsPromise;
  const enabled = productsCheckoutEnabled();
  const products = enabled ? await prisma.digitalProduct.findMany({ where: { published: true }, orderBy: { name: "asc" } }) : [];
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Digital production products</h1>
      {searchParams.error && <p role="alert">Checkout couldn’t start. Check your email address and try again.</p>}
      {!products.length && <Link href="/contact?service=Digital+production+products" className="text-blue underline">Enquire about digital production products</Link>}
      {products.map((product) => (
        <section key={product.slug} className="space-y-3 rounded-xs border border-line bg-panel p-4">
          <h2 className="font-display text-xl font-bold">{product.name}</h2>
          <p className="whitespace-pre-wrap text-lo">{product.description}</p>
          <p>{formatPrice(Number(product.price))}</p>
          <form action={buyProduct} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="slug" value={product.slug} />
            <label className="text-sm">Receipt email<input name="email" type="email" autoComplete="email" required maxLength={254} className="block rounded-xs border border-line bg-void p-2" /></label>
            <button className="rounded-xs bg-blue px-3 py-2 font-bold">Buy {product.name}</button>
          </form>
        </section>
      ))}
    </div>
  );
}
