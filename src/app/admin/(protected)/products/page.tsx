import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { digitalProductKey } from "@/lib/digital-products";
import { prisma } from "@/lib/prisma";
import { checkPrivateProductFile } from "@/lib/r2";

export const dynamic = "force-dynamic";
const path = "/admin/products";

async function saveProduct(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");

  const parsed = z.object({
    slug: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(2000),
    price: z.string().regex(/^\d{1,6}(\.\d{1,2})?$/).refine((value) => Number(value) >= 0.5),
    fileKey: z.string().max(512).regex(digitalProductKey),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(path + "?result=invalid");
  const { slug, ...fields } = parsed.data;
  const published = form.get("published") === "on";
  if (published && !(await checkPrivateProductFile(fields.fileKey))) redirect(path + "?result=storage");

  if (form.get("existing") === "on") {
    await prisma.digitalProduct.update({ where: { slug }, data: { ...fields, published } });
  } else {
    const inserted = await prisma.digitalProduct.createMany({ data: { slug, ...fields, published }, skipDuplicates: true });
    if (!inserted.count) redirect(path + "?result=duplicate");
  }
  redirect(path + "?result=saved");
}

export default async function ProductsAdmin({ searchParams: searchParamsPromise }: { searchParams: Promise<{ result?: string }> }) {
  const searchParams = await searchParamsPromise;
  const products = await prisma.digitalProduct.findMany({ orderBy: { name: "asc" } });
  const input = "mt-1 block w-full rounded-xs border border-line bg-void p-2";
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Digital products</h1>
      <p className="text-sm text-lo">Use a file already stored under products/ in the private R2 bucket. Save as a draft until the offer is ready.</p>
      {searchParams.result === "saved" && <p role="status">Product saved.</p>}
      {searchParams.result === "invalid" && <p role="alert">Check the name, slug, description, price and private file key.</p>}
      {searchParams.result === "storage" && <p role="alert">Check that the file exists in the configured private R2 bucket before publishing.</p>}
      {searchParams.result === "duplicate" && <p role="alert">That product slug is already in use.</p>}
      {[null, ...products].map((product) => (
        <form key={product?.slug ?? "new"} action={saveProduct} className="space-y-3 rounded-xs border border-line bg-panel p-4">
          <h2 className="font-bold">{product?.name ?? "Add a product"}</h2>
          {product && <input name="existing" type="hidden" value="on" />}
          <label className="block">Slug<input name="slug" required readOnly={Boolean(product)} className={input} defaultValue={product?.slug} maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
          <label className="block">Name<input name="name" required className={input} defaultValue={product?.name} maxLength={100} /></label>
          <label className="block">Description<textarea name="description" required className={input} defaultValue={product?.description} maxLength={2000} /></label>
          <label className="block">Price (£)<input name="price" required min="0.50" max="999999.99" step="0.01" type="number" className={input} defaultValue={product?.price.toFixed(2)} /></label>
          <label className="block">Private R2 file key<input name="fileKey" required className={input} defaultValue={product?.fileKey} maxLength={512} /></label>
          <label className="flex gap-2"><input type="checkbox" name="published" defaultChecked={product?.published} />Publish product</label>
          <button className="rounded-xs bg-blue px-3 py-2 font-bold">Save product</button>
        </form>
      ))}
    </div>
  );
}
