import assert from "node:assert/strict";
import test from "node:test";
import { readCampaignPresentation, renderCampaignEmail } from "../src/lib/campaign-email";

const options = {
  subject: "New beat", body: "Listen to the new release.\nChoose your licence.",
  buttonLabel: "Listen / Buy beat", destinationUrl: "https://store.example/beats/new-beat",
  unsubscribeUrl: "https://store.example/newsletter/unsubscribe/test",
  logoSrc: "cid:cdvrs-logo", artworkSrc: "cid:beat-artwork", artworkAlt: "Cover",
};
test("branded email preserves actionable links and inline images", () => {
  const html=renderCampaignEmail(options);
  assert.ok(html.includes('src="cid:cdvrs-logo"'));
  assert.ok(html.includes('src="cid:beat-artwork"'));
  assert.ok(html.includes('href="https://store.example/beats/new-beat"'));
  assert.ok(html.includes('href="https://store.example/newsletter/unsubscribe/test"'));
  assert.ok(html.includes('max-width:600px'));
  assert.ok(html.includes("release.<br>Choose"));
});
test("message, subject, button and image text cannot inject HTML", () => {
  const html=renderCampaignEmail({...options, subject:'<script>alert(1)</script>',body:'<img src=x onerror=alert(1)>',
    buttonLabel:'<b>Buy</b>',artworkAlt:'" onload="alert(1)'});
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(!html.includes("<b>Buy</b>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes('alt="&quot; onload=&quot;alert(1)"'));
});
test("active-content and protocol-relative URLs are rejected", () => {
  for (const destinationUrl of ["javascript:alert(1)","data:text/html,hello","//untrusted.example","https://user:password@store.example"]) {
    assert.throws(()=>renderCampaignEmail({...options,destinationUrl}));
  }
});
test("approved presentation limits the call to action to store routes", () => {
  const base=readCampaignPresentation(null);
  for (const destinationPath of ["https://untrusted.example","//untrusted.example","/admin","/api/downloads/private"]) {
    assert.throws(()=>readCampaignPresentation({...base,destinationPath}));
  }
  assert.equal(readCampaignPresentation({...base,destinationPath:"/beats/new-beat"}).destinationPath,"/beats/new-beat");
});
test("text-only legacy drafts can be reviewed without a cover", () => {
  const presentation=readCampaignPresentation(null);
  const html=renderCampaignEmail({...options,artworkSrc:undefined});
  assert.equal(presentation.destinationPath,"/shop");
  assert.ok(!html.includes('src="cid:beat-artwork"'));
  assert.ok(html.includes("Unsubscribe"));
});
