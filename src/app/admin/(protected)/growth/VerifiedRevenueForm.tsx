import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revenueCategories } from "@/lib/revenue-categories";

const entry = z.object({
  reference: z.string().trim().min(1).max(100).transform((value) => value.toUpperCase()),
  category: z.enum(["engineering", "production", "products"]),
  received: z.string().date(),
  amount: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/).refine((value) => Number(value) > 0),
  verified: z.literal("on"),
});

async function recordRevenue(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const parsed = entry.safeParse(Object.fromEntries(form));
  if (!parsed.success || parsed.data.received > new Date().toISOString().slice(0, 10)) {
    redirect("/admin/growth?revenue=invalid");
  }
  const { reference, category, received, amount } = parsed.data;
  try {
    await prisma.verifiedRevenue.create({ data: { reference, category, received: new Date(received), amount } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect("/admin/growth?revenue=duplicate");
    }
    throw error;
  }
  redirect("/admin/growth?revenue=saved");
}

const input = "mt-1 block w-full rounded-xs border border-line bg-panel p-2";

export default function VerifiedRevenueForm({ result }: { result?: string }) {
  return (
    <form action={recordRevenue} className="space-y-3 rounded-xs border border-line p-4">
      <h2 className="font-bold">Record a verified payment</h2>
      <p className="text-sm text-lo">Use the same reference as your payment records. Each reference can be entered once.</p>
      {result === "saved" && <p role="status">Payment recorded.</p>}
      {result === "duplicate" && <p role="alert">That payment reference is already recorded.</p>}
      {result === "invalid" && <p role="alert">Check the payment details, amount, date and verification box.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Payment reference<input name="reference" required maxLength={100} className={input} /></label>
        <label>Revenue category<select name="category" className={input}>
          {Object.entries(revenueCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Date received<input name="received" type="date" required className={input} /></label>
        <label>Gross amount (£)<input name="amount" type="number" min="0.01" max="99999999.99" step="0.01" required className={input} /></label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" required name="verified" />
        I verified receipt and this payment is outside the store’s beat and digital-product orders.
      </label>
      <button className="rounded-xs bg-blue px-4 py-2 font-bold">Record payment</button>
    </form>
  );
}
