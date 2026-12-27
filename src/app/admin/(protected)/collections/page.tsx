import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const fields = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(1000),
});
const input = "w-full rounded-xs border border-line bg-panel px-3 py-2 text-hi";

async function saveCollection(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");

  const parsed = fields.safeParse({ name: form.get("name"), description: form.get("description") });
  if (!parsed.success) redirect("/admin/collections?error=fields");
  const id = form.get("id");
  const beatIds = [...new Set(form.getAll("beatId").filter((id): id is string => typeof id === "string"))];
  const beats = beatIds.map((beatId) => ({ beatId }));
  if (typeof id === "string" && id) {
    await prisma.collection.update({ where: { id }, data: { ...parsed.data, beats: { deleteMany: {}, create: beats } } });
  } else {
    const base = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "collection";
    await prisma.collection.create({ data: { ...parsed.data, slug: `${base}-${crypto.randomUUID().slice(0, 8)}`, beats: { create: beats } } });
  }
  revalidatePath("/");
  revalidatePath("/collections/[slug]", "page");
  redirect("/admin/collections?saved=1");
}

export default async function CollectionsAdmin({ searchParams: searchParamsPromise }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const searchParams = await searchParamsPromise;
  const [collections, beats] = await Promise.all([
    prisma.collection.findMany({ orderBy: { name: "asc" }, include: { beats: true } }),
    prisma.beat.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true, status: true } }),
  ]);
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Collections</h1>
      {searchParams.saved && <p role="status" className="text-sm text-lo">Collection saved.</p>}
      {searchParams.error && <p role="alert" className="text-sm text-lo">Enter a name and a description within the field limits.</p>}
      {[null, ...collections].map((collection) => (
        <form key={collection?.id ?? "new"} action={saveCollection} className="space-y-3 rounded-xs border border-line p-4">
          <h2 className="font-bold">{collection?.name ?? "Create a collection"}</h2>
          {collection && <input name="id" type="hidden" value={collection.id} />}
          <label className="block">Name<input className={input} name="name" required maxLength={100} defaultValue={collection?.name} /></label>
          <label className="block">Description<textarea className={input} name="description" required maxLength={1000} defaultValue={collection?.description} /></label>
          <fieldset className="max-h-64 space-y-2 overflow-y-auto p-2">
            <legend>Beats</legend>
            {beats.map((beat) => (
              <label key={beat.id} className="block text-sm">
                <input type="checkbox" name="beatId" value={beat.id} className="mr-2"
                  defaultChecked={collection?.beats.some(({ beatId }) => beatId === beat.id)} />
                {beat.title}{beat.status === "DRAFT" && " (draft)"}
              </label>
            ))}
          </fieldset>
          <button className="rounded-xs bg-blue px-4 py-2 font-bold">Save collection</button>
        </form>
      ))}
    </div>
  );
}
