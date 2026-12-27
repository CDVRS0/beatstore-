import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fullAgreement, LICENSE_TIERS, IMMEDIATE_ACCESS_CONSENT } from "../src/lib/licensing";
import { createLicencePdf, createSplitSheetPdf, personaliseAgreement } from "../src/lib/licence-pdf";
import { PDFDocument } from "pdf-lib";

function mock(module: string, exports: unknown) {
  const id = require.resolve(module);
  require.cache[id] = { id, filename: id, loaded: true, exports } as NodeModule;
}
process.env.STRIPE_WEBHOOK_SECRET = "unit-test-only";
let licenses: any[] = [];
let created: any = null;
let order: any = null;
let event: any;
let email: any = null;
let emailError = false;
const db: any = {
  license: { findMany: async () => licenses },
  orderItem: { updateMany: async () => ({}) },
  order: {
    create: async ({ data }: any) => { created = data; return { id: "order1", ...data }; },
    findUnique: async () => order,
    update: async ({ data }: any) => { order = { ...order, ...data }; return order; },
    updateMany: async ({where, data}: any) => { if (where.status && order.status !== where.status) return {count:0}; order={...order,...data}; return {count:1}; },
  },
};
db.$transaction = async (fn: any) => fn(db);
db.$queryRaw = async () => licenses.map(l => ({id:l.beatId, status:l.beat.status, exclusiveSold:l.beat.exclusiveSold}));
db.orderItem.findFirst = async () => null;
mock("../src/lib/request-limit", {limitRequest: async () => null});
mock("../src/lib/prisma", { prisma: db });
mock("../src/lib/auth", { authOptions: {} });
mock("next-auth", { getServerSession: async () => null });
mock("../src/lib/stripe", { stripe: { checkout: { sessions: { create: async () => ({ id: "cs1", url: "https://checkout.stripe.com/test" }) } }, webhooks: { constructEvent: () => event } } });
mock("../src/lib/email", { receiptSendingConfigured: () => true, sendOrderConfirmationEmail: async (params: any) => { email = params; return { data: emailError ? null : {id:"email1"}, error: emailError ? new Error("test delivery failure") : null }; } });
mock("../src/lib/r2", { publicUrl: (key: string) => `https://files.example/${key}`, getDownloadUrl: async () => "https://files.example/signed" });
const fileDownload = require("../src/app/api/downloads/[token]/file/route").GET;
const checkout = require("../src/app/api/checkout/route").POST;
const webhook = require("../src/app/api/webhooks/stripe/route").POST;
const tier = LICENSE_TIERS[0];
const validLicense = { ...tier, id: "license1", beatId: "beat1", price: tier.defaultPrice, agreementText: fullAgreement(tier.name), beat: { id: "beat1", title: "Test beat", status: "PUBLISHED", exclusiveSold: false } };
const payload = { email: "buyer@example.com", customerName: "Test Artist", customerAddress: "1 Test Street, London, E15 2TP", termsVersion: "1.0", termsAccepted: true, immediateAccess: true, adult: true, items: [{ beatId: "beat1", licenseId: "license1", expectedPrice: 29.99, newSongTitle: "  Behave  " }] };
function request(data: any) { return new Request("https://store.example/api/checkout", { method: "POST", body: JSON.stringify(data), headers:{"stripe-signature":"unit-test","origin":"https://store.example","content-type":"application/json"} }); }
async function main() {
  for (const tier of LICENSE_TIERS) {
    assert.equal(tier.musicVideos, true, `${tier.name} must include full music videos`);
    assert.equal(tier.performanceRights, true, `${tier.name} must include paid broadcast campaigns`);
  }
  licenses = [validLicense];
  for (const field of ["termsAccepted", "immediateAccess", "adult"]) {
    assert.equal((await checkout(request({ ...payload, [field]: false }))).status, 400);
    assert.equal(created, null);
  }
  assert.equal((await checkout(request({ ...payload, termsVersion: "0.9" }))).status, 400);
  for (const newSongTitle of ["x".repeat(201), "Title\nAnother line"]) {
    assert.equal((await checkout(request({ ...payload, items: [{ ...payload.items[0], newSongTitle }] }))).status, 400);
  }
  assert.equal((await checkout(request({ ...payload, items: [{ ...payload.items[0], beatId: "other" }] }))).status, 400);
  licenses = [{ ...validLicense, isExclusive: true }];
  assert.equal((await checkout(request(payload))).status, 400);
  licenses = [{ ...validLicense, beat: { ...validLicense.beat, status: "DRAFT" } }];
  assert.equal((await checkout(request(payload))).status, 400);
  licenses = [{ ...validLicense, agreementText: "Old terms" }];
  assert.equal((await checkout(request(payload))).status, 409);
  licenses = [{ ...validLicense, price: 30 }];
  assert.equal((await checkout(request(payload))).status, 409);
  licenses = [validLicense];
  assert.equal((await checkout(request(payload))).status, 200);
  assert.equal(created.total, 29.99);
  assert.equal(created.customerName, "Test Artist");
  assert.equal(created.termsVersion, "1.0");
  assert.equal(created.consentText, IMMEDIATE_ACCESS_CONSENT);
  assert.ok(created.immediateAccessAt instanceof Date);
  assert.equal(created.items.create[0].agreementSnapshot, fullAgreement("MP3 Lease"));
  assert.equal(created.items.create[0].newSongTitle, "Behave");
  assert.deepEqual(created.items.create[0].fileFormatsSnapshot, ["MP3"]);
  const snapshot = created.items.create[0].agreementSnapshot;
  licenses[0].agreementText = "Changed after checkout";
  assert.equal(snapshot, fullAgreement("MP3 Lease"));

  order = { id: "order1", currency:"gbp", ...created, stripeSessionId: "cs1", items: [{ ...created.items.create[0], downloadToken: "token", license: validLicense }], confirmationSentAt: null, paidAt: null };
  event = { type: "checkout.session.completed", created: 1800000000, data: { object: { id: "cs1", payment_status: "unpaid", payment_intent:"pi_test", currency:"gbp", amount_total:2999, amount_subtotal:2999, total_details:{amount_discount:0}, metadata: { orderId: "order1" } } } };
  assert.equal((await webhook(request({}))).status, 200); assert.equal(email, null); assert.equal(order.status, "PENDING");
  event.data.object.payment_status = "paid";
  assert.equal((await webhook(request({}))).status, 200);
  assert.equal(order.status, "PAID"); assert.ok(order.paidAt instanceof Date);
  const delivered = email as any;
  assert.equal(delivered.attachments.length, 2);
  assert.equal(delivered.consentText, IMMEDIATE_ACCESS_CONSENT);
  const sent = delivered; email = null;
  await webhook(request({})); assert.equal(email, null);
  order.confirmationSentAt = null; emailError = true;
  assert.equal((await webhook(request({}))).status, 503); assert.equal(order.confirmationSentAt, null);
  emailError = false;

  let downloadItem: any = { id: "item1", order: { status: "PAID", termsVersion: "1.0", immediateAccessAt: new Date() }, downloadExpiresAt: new Date(Date.now() + 60000), fileFormatsSnapshot: ["MP3"], license: { fileFormats: ["MP3", "WAV"] }, beat: { files: [{ id: "mp3", kind: "MP3", storageKey: "a", fileName: "a.mp3" }, { id: "wav", kind: "WAV", storageKey: "b", fileName: "b.wav" }] } };
  let downloadUpdate: any = null;
  db.orderItem.findUnique = async () => downloadItem;
  db.orderItem.update = async ({ data }: any) => { downloadUpdate = data; };
  const fileRequest = (id: string) => fileDownload(new Request(`https://store.example/api/downloads/token/file?file=${id}`), { params: { token: "token" } });
  assert.equal((await fileRequest("wav")).status, 404, "Live licence edits must not expand an old order's files");
  assert.equal((await fileRequest("mp3")).status, 307);
  assert.ok(downloadUpdate.downloadStartedAt instanceof Date);
  downloadItem.order.immediateAccessAt = null;
  assert.equal((await fileRequest("mp3")).status, 403);
  downloadItem.order.immediateAccessAt = new Date(); downloadItem.downloadExpiresAt = new Date(0);
  assert.equal((await fileRequest("mp3")).status, 410);
  downloadItem.order.status = "PENDING";
  assert.equal((await fileRequest("mp3")).status, 404);

  const record = { orderNumber: "TEST-0001", customerName: "Test Artist – Zoë", beatTitle: "Test Beat", licenseName: "MP3 Lease", purchaseDate: new Date("2026-12-26T12:00:00Z"), termsVersion: "1.0", agreement: fullAgreement("MP3 Lease"), consentText: IMMEDIATE_ACCESS_CONSENT, consentAt: new Date("2026-12-26T11:59:00Z") };
  for (const tier of LICENSE_TIERS) {
    const original = fullAgreement(tier.name);
    const personalised = personaliseAgreement({ ...record, licenseName: tier.name, agreement: original });
    assert.ok(personalised.includes(`Order ${record.orderNumber} · Artist: ${record.customerName} · Beat: ${record.beatTitle} · Date: ${record.purchaseDate.toISOString()}`));
    assert.ok(!/\[(?:number|legal name|Legal name|title|purchase date|privacy notice link)\]/.test(personalised));
    assert.equal(fullAgreement(tier.name), original, "Personalising a PDF must not change the stored standard terms");
  }
  assert.equal(personaliseAgreement({ ...record, customerName: "$& [title]", agreement: "[legal name] | [title]" }), "$& [title] | Test Beat");
  const licence = await createLicencePdf(record); const split = await createSplitSheetPdf({ ...record, newSongTitle: "Behave" });
  assert.deepEqual(await createLicencePdf(record), licence, "Retry attachments must be deterministic for email idempotency");
  assert.ok((await PDFDocument.load(licence)).getPageCount() >= 5);
  assert.ok((await PDFDocument.load(split)).getPageCount() >= 1);
  if (process.env.PDF_REVIEW_DIR) {
    await fs.mkdir(process.env.PDF_REVIEW_DIR, { recursive: true });
    await fs.writeFile(`${process.env.PDF_REVIEW_DIR}/licence.pdf`, licence);
    await fs.writeFile(`${process.env.PDF_REVIEW_DIR}/split-sheet.pdf`, split);
  }
  assert.equal(sent.attachments[0].content.subarray(0, 4).toString(), "%PDF");
  console.log("Passed checkout consent, version, availability, exclusive, price, snapshot, payment, receipt retry and PDF checks.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
