import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { positiveInteger } from "@/lib/catalogue";
import { prisma } from "@/lib/prisma";
import { services } from "@/lib/services";

export const dynamic = "force-dynamic";

async function saveTurnaround(form: FormData) {
  "use server";
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string })?.role !== "admin") redirect("/admin/login");
  const service = services.find(({ id }) => id === form.get("serviceId"));
  if (!service) redirect("/admin/services?result=invalid");

  const min = form.get("minDays");
  const max = form.get("maxDays");
  let minDays: number | null = null;
  let maxDays: number | null = null;
  if (min !== "" || max !== "") {
    const lower = positiveInteger(typeof min === "string" ? min : undefined);
    const upper = positiveInteger(typeof max === "string" ? max : undefined);
    if (!lower || !upper || lower > upper || upper > 365) redirect("/admin/services?result=invalid");
    minDays = lower;
    maxDays = upper;
  }

  await prisma.serviceTurnaround.upsert({
    where: { serviceId: service.id },
    update: { minDays, maxDays },
    create: { serviceId: service.id, minDays, maxDays },
  });
  redirect("/admin/services?result=saved");
}

export default async function ServicesAdmin({ searchParams: searchParamsPromise }: { searchParams: Promise<{ result?: string }> }) {
  const searchParams = await searchParamsPromise;
  const estimates = await prisma.serviceTurnaround.findMany();
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Service turnaround</h1>
      <p className="text-sm text-lo">Save both fields to publish an estimate in business days. Use the same number for a single estimate, or clear both fields to confirm timing by enquiry.</p>
      {searchParams.result === "saved" && <p role="status">Turnaround settings saved.</p>}
      {searchParams.result === "invalid" && <p role="alert">Enter a minimum and maximum from 1 to 365 business days in ascending order, or clear both.</p>}
      {services.map((service) => {
        const estimate = estimates.find(({ serviceId }) => serviceId === service.id);
        return (
          <form key={service.id} action={saveTurnaround} className="rounded-xs border border-line bg-panel p-4">
            <input type="hidden" name="serviceId" value={service.id} />
            <fieldset className="flex flex-wrap items-end gap-3">
              <legend className="mb-2 font-bold">{service.name}</legend>
              <label className="text-sm">
                Minimum business days
                <input className="block w-36 rounded-xs border border-line bg-void p-2" name="minDays" type="number" min={1} max={365} defaultValue={estimate?.minDays ?? ""} />
              </label>
              <label className="text-sm">
                Maximum business days
                <input className="block w-36 rounded-xs border border-line bg-void p-2" name="maxDays" type="number" min={1} max={365} defaultValue={estimate?.maxDays ?? ""} />
              </label>
              <button className="rounded-xs bg-blue px-3 py-2 text-sm font-bold">Save estimate</button>
            </fieldset>
          </form>
        );
      })}
    </div>
  );
}
