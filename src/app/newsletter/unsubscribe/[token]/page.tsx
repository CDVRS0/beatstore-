import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

async function unsubscribe(token: string) {
  "use server";
  if (!/^[0-9a-f-]{36}$/.test(token)) notFound();
  await prisma.newsletterSubscriber.updateMany({
    where: { unsubscribeToken: token, unsubscribedAt: null },
    data: { unsubscribedAt: new Date() },
  });
  redirect(`/newsletter/unsubscribe/${token}`);
}

export default async function Unsubscribe({ params: paramsPromise }: { params: Promise<{ token: string }> }) {
  const params = await paramsPromise;
  if (!/^[0-9a-f-]{36}$/.test(params.token)) notFound();
  const subscriber = await prisma.newsletterSubscriber.findUnique({
    where: { unsubscribeToken: params.token }, select: { unsubscribedAt: true },
  });
  if (!subscriber) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Newsletter preferences</h1>
      {subscriber.unsubscribedAt ? (
        <p role="status">Your email address is unsubscribed.</p>
      ) : (
        <form action={unsubscribe.bind(null, params.token)} className="space-y-3">
          <p>Stop receiving CDVLABS beat announcements and offers.</p>
          <button className="rounded-xs bg-blue px-4 py-2 font-bold">Unsubscribe</button>
        </form>
      )}
    </div>
  );
}
