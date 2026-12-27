import type { Metadata } from "next";

export const metadata: Metadata = { title: "FAQ" };

const FAQS = [
  { q: "How long does a lease last?", a: "Every lease continues indefinitely. It may end for a serious breach under the Standard terms." },
  { q: "Can I sell and perform my song on an MP3 Lease?", a: "Yes. Commercial releases and live shows are allowed on every tier. MP3 includes 100,000 audio streams and 2,000 copies. Full music videos and paid radio or television broadcast campaigns for your song are included on every tier." },
  { q: "How is publishing shared?", a: "For leases, CDVLABS receives 25% of the writer share and 25% of the publisher share. You retain the other 75% of each and all recording income. Exclusive licences use 50/50 publishing unless agreed otherwise before signing. A split sheet must be signed before release. The share does not automatically rise with success." },
  { q: "What about refunds or complaints?", a: "Email itscdvrs@gmail.com with your order number. When you request immediate access, the 14-day cancellation right ends when downloading starts. Downloads are non-refundable after delivery except where the law requires otherwise, including rights for faulty digital content." },
  { q: "Can I use a free tagged preview?", a: "Tagged previews are available for listening. They do not grant permission to release, distribute or monetise a song." },
  {
    q: "What's the difference between the license types?",
    a: "Each license controls file quality (MP3 vs WAV vs trackout stems) and how far you can take the song — streaming caps, sales caps, while full music videos, live shows and paid broadcast campaigns for your song are included on every tier. Full details are shown on each beat's license page before you buy, and the exact terms you accept are on the license agreement page during checkout.",
  },
  {
    q: "Do I get the files instantly?",
    a: "Yes. As soon as payment is confirmed you'll be redirected to a download page and emailed a receipt with your download links. Links stay active for 7 days — if they expire, contact us for a re-send.",
  },
  {
    q: "Is the license non-exclusive or exclusive?",
    a: "MP3, WAV, Premium, and Unlimited leases are non-exclusive — the beat can still be purchased by other artists. Exclusive Rights is available by enquiry only. Both parties must sign and the agreed fee must be paid before exclusivity starts. Copyright remains with the Producer; earlier licences remain valid.",
  },
  {
    q: "Do I need to credit the producer?",
    a: "Yes, on all license types unless a separate credit buyout is agreed directly. Use \"prod. CDVRS\" in your title, description or official metadata.",
  },
  {
    q: "Can I upgrade my license later?",
    a: "Yes — get in touch via the contact page with your order number and the beat, and the fee already paid is credited towards the upgrade. At a cap, the song may stay online for up to 30 days while the upgrade is arranged.",
  },
  {
    q: "What if my download link expires?",
    a: "Reach out through the contact page with your order number or the email you purchased with and a new link will be issued.",
  },
];

export default function FAQPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-8">
      <h1 className="font-display text-3xl font-bold text-hi">FAQ</h1>
      <div className="mt-8 divide-y divide-line rounded-xs border border-line bg-panel">
        {FAQS.map((item) => (
          <details key={item.q} className="group p-5">
            <summary className="cursor-pointer list-none font-bold text-hi marker:content-none">
              <span className="flex items-center justify-between">
                {item.q}
                <span className="text-lo transition group-open:rotate-45">+</span>
              </span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-lo">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
