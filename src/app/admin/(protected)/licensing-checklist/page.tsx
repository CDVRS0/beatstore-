export default function LicensingChecklistPage() {
  return <div className="max-w-3xl space-y-6 text-sm text-lo">
    <h1 className="font-display text-2xl font-bold text-hi">Licensing rollout & owner checklist</h1>
    <p><a href="/api/admin/licensing-summary" className="text-blue">Download the supplied summary and checklist (PDF)</a> · <a href="/licensing" className="text-blue">Standard terms & tier agreements</a></p>
    <p>The summary is kept here for the store owner. Customer-facing terms are on the licensing page. These checks require the owner’s confirmation; the website does not certify they are complete.</p>
    <ul className="list-disc space-y-3 pl-5">
      <li>Before rollout: back up the database, apply the additive Prisma schema changes and run <code>npm run licensing:update</code>. This archives existing order terms and file entitlements before updating future offers. Review existing per-beat price overrides, which the update replaces with the checklist prices.</li>
      <li>Have Shrey review liability, cancellation consent, indemnity and publishing wording.</li>
      <li>Confirm Cameron Dankwa is the contracting party and that the No Pressure service address is correct.</li>
      <li>Confirm PRS and MCPS membership, register each beat composition and fill your society / IPI details on split sheets.</li>
      <li>Check each beat for samples before publication; disclose restrictions in the beat description. Ensure your Content ID setup does not claim licensed songs.</li>
      <li>Confirm VAT and overseas digital-sales treatment with your accountant. Displayed prices include VAT where applicable; this rollout does not configure tax registrations.</li>
      <li>Review the privacy notice, retention periods, actual processors and international safeguards against your business practices.</li>
      <li>Configure Resend and Stripe, including the asynchronous payment success webhook, and run a test purchase to verify receipts, attachments, consent records and file delivery.</li>
      <li>For exclusive rights: agree the fee and any variations in writing, disclose earlier licences, obtain both signatures and payment, then mark the beat Exclusive Sold in the dashboard. Keep the signed contract and schedule the 9-month reminder and 12-month release deadline.</li>
      <li>Retain dated agreements and signed split sheets. Follow up on unsigned split sheets before release and handle cap upgrades through itscdvrs@gmail.com.</li>
    </ul>
  </div>;
}
