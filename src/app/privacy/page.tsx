import type { Metadata } from "next";
import { CONTACT_EMAIL, PRODUCER, SERVICE_ADDRESS } from "@/lib/licensing";

export const metadata: Metadata = { title: "Store privacy & cookies" };

export default function PrivacyPage() {
  const sections = [
    ["Who handles your data", `${PRODUCER} is the controller for this beatstore under UK GDPR and the Data Protection Act 2018. Contact ${CONTACT_EMAIL}. Address for service: ${SERVICE_ADDRESS}. This notice covers store activity alongside the main website privacy notice.`],
    ["Purchases and licences", "We collect your name, email, order details, payment status, licence and file entitlements, terms version, consent timestamps and download activity to process your purchase, deliver files and administer your licence. We keep the agreement accepted with the order. Our legal basis is performing our contract with you, meeting legal obligations and our legitimate interest in keeping evidence of licences and resolving disputes."],
    ["Payments and service providers", "Stripe processes payments and receives information needed to take payment and prevent fraud. We receive transaction references and payment status, rather than your full card number. Our hosting, database, file storage and transactional email providers process the data needed to operate the store. Where processing occurs outside the UK, we use applicable adequacy arrangements or approved contractual safeguards."],
    ["Split sheets and enquiries", "We use split sheets, writer details and signatures to confirm publishing ownership, register agreed shares and administer royalties. We use contact messages to answer your enquiry and resolve complaints, based on taking steps at your request before a contract, performing a contract or our legitimate interest in responding to you. Newsletter subscriptions use consent and can be withdrawn by contacting us."],
    ["How long we keep information", "Order, payment, licence and consent records are normally retained for six years after the relevant tax year, and longer where reasonably necessary for an active licence, royalty administration, a legal obligation or an unresolved dispute. Publishing agreements and split sheets are retained while the rights they evidence continue. Routine enquiries are normally deleted within two years of resolution unless needed for one of these purposes."],
    ["Your rights", `You can request access, correction, erasure, restriction or portability where applicable, and object to processing based on legitimate interests. You may withdraw consent without affecting earlier lawful processing. Some licence, tax and legal records must be retained. Contact ${CONTACT_EMAIL}. You can complain to the UK Information Commissioner's Office at ico.org.uk.`],
    ["Cookies and analytics", "Essential cookies and local storage support login, security, your cart and preferences. Optional Google Analytics loads only after you choose to allow analytics. You can decline or change your choice using the analytics controls below. Declining does not affect shopping. We do not enable advertising pixels through this notice."],
  ];
  return <div className="mx-auto max-w-3xl space-y-7 px-4 py-12 md:px-8">
    <h1 className="font-display text-3xl font-bold text-hi">Store privacy & cookies</h1>
    {sections.map(([title, body]) => <section key={title}><h2 className="text-lg font-bold text-hi">{title}</h2><p className="mt-2 text-sm leading-relaxed text-lo">{body}</p></section>)}
    <p className="text-sm text-blue"><a href="https://www.cdvrswrld.com/privacy">Main website privacy notice</a></p>
  </div>;
}
