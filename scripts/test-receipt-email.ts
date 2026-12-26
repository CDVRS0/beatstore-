import { Resend } from "resend";
import { createLicencePdf, createSplitSheetPdf } from "../src/lib/licence-pdf";
import { fullAgreement, TERMS_VERSION } from "../src/lib/licensing";

async function main() {
  if (!/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY || "")) throw new Error("Test-only script requires a Stripe test key");
  if (process.env.VERCEL_GIT_COMMIT_REF !== "codex/licensing-v1-agreements") throw new Error("Only the isolated licensing preview branch may run this test");
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) throw new Error("Email configuration is missing");
  const now = new Date();
  const orderNumber = `EMAIL-TEST-${process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || now.getTime()}`;
  const record = { orderNumber, customerName: "TEST RECIPIENT - NOT A PURCHASE", beatTitle: "SANDBOX TEST FIXTURE - NO MUSIC SUPPLIED", licenseName: "MP3 Lease", purchaseDate: now, termsVersion: TERMS_VERSION, agreement: fullAgreement("MP3 Lease"), consentText: null, consentAt: null };
  const resend = new Resend(process.env.RESEND_API_KEY);
  const result = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: "itscdvrs@gmail.com",
    replyTo: "itscdvrs@gmail.com",
    subject: `CDVLABS receipt delivery test ${orderNumber} - no purchase`,
    text: `This is an authorised test of CDVLABS email delivery and PDF attachments. No payment was taken, no music was supplied and the attached documents do not grant a licence. Test reference: ${orderNumber}. The sample licence includes the test recipient, beat title, tier, order reference, date, terms version and producer contact details. The sample split sheet is attached for inspection. This email does not establish that checkout, database order creation or Stripe webhook delivery passed.`,
    attachments: [
      { filename: "TEST-ONLY-sample-licence.pdf", content: await createLicencePdf(record) },
      { filename: "TEST-ONLY-sample-split-sheet.pdf", content: await createSplitSheetPdf(record) },
    ],
  }, { idempotencyKey: orderNumber });
  if (result.error) {
    console.log("RECEIPT_EMAIL_TEST " + JSON.stringify({ accepted: false, errorName: result.error.name, testReference: orderNumber }));
    process.exitCode = 1;
  } else {
    console.log("RECEIPT_EMAIL_TEST " + JSON.stringify({ accepted: true, emailId: result.data?.id, recipient: "itscdvrs@gmail.com", attachments: 2, testReference: orderNumber, paymentTaken: false }));
  }
}
main().catch(() => { console.error("Receipt email test failed; credential values were not logged."); process.exitCode = 1; });
