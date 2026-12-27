"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { readCampaignPresentation, renderCampaignEmail } from "@/lib/campaign-email";

type BeatOption = { id: string; title: string; slug: string; hasArtwork: boolean };
type Draft = { subject: string; body: string; version: string; approved: boolean; presentation: unknown };
function SaveButtons({ exists, approved, dirty }: { exists: boolean; approved: boolean; dirty: boolean }) {
  const { pending } = useFormStatus();
  return <div className="flex flex-wrap gap-2">
    <button disabled={pending} className="rounded-xs border border-line px-3 py-2 disabled:opacity-50" name="operation" value="save">Save draft</button>
    {exists && !approved && <button disabled={pending || dirty} className="rounded-xs bg-blue px-3 py-2 disabled:opacity-50" name="operation" value="approve">Approve saved draft</button>}
    {dirty && <p role="status" className="w-full text-sm text-lo">Save your edits to review and approve this version.</p>}
  </div>;
}

export default function CampaignEditor({ slug, label, draft, beats, siteUrl, saveAction, children }: {
  slug: string; label: string; draft?: Draft; beats: BeatOption[]; siteUrl: string; children?: ReactNode; saveAction: (form: FormData) => Promise<void>;
}) {
  const saved = readCampaignPresentation(draft?.presentation);
  const [subject, setSubject] = useState(draft?.subject ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [beatId, setBeatId] = useState(saved.beatId ?? "");
  const [useArtwork, setUseArtwork] = useState(Boolean(saved.artworkKey));
  const [buttonLabel, setButtonLabel] = useState(saved.buttonLabel);
  const selected = beats.find(beat => beat.id === beatId);
  const branded = slug !== "basket";
  const dirty = subject !== (draft?.subject ?? "") || body !== (draft?.body ?? "") ||
    (branded && (beatId !== (saved.beatId ?? "") || useArtwork !== Boolean(saved.artworkKey) || buttonLabel !== saved.buttonLabel));
  const field = "mt-1 block w-full rounded-xs border border-line bg-void p-2";
  const savedPreview = Boolean(draft && !dirty);
  const destinationPath = savedPreview ? saved.destinationPath : selected ? "/beats/" + encodeURIComponent(selected.slug) : "/shop";
  const showArtwork = savedPreview ? Boolean(saved.artworkKey) : Boolean(useArtwork && selected?.hasArtwork);
  const artworkSrc = showArtwork ? (savedPreview && draft ? siteUrl + "/api/admin/campaign-artwork?campaign=" + slug + "&version=" + encodeURIComponent(draft.version) : siteUrl + "/api/admin/campaign-artwork?beatId=" + encodeURIComponent(selected!.id)) : undefined;
  const preview = branded ? renderCampaignEmail({
    subject: subject || "Your email subject", body: body || "Your message will appear here.",
    buttonLabel: buttonLabel.trim() || "Listen / Buy beat",
    destinationUrl: siteUrl + destinationPath,
    unsubscribeUrl: "#unsubscribe-preview", logoSrc: siteUrl + "/brand/cdvrs-logo.png",
    artworkSrc,
    artworkAlt: savedPreview ? saved.beatTitle ?? undefined : selected?.title,
  }) : "";
  return <section className="space-y-2"><form action={saveAction} className="space-y-4 rounded-xs border border-line bg-panel p-4">
    <h2 className="font-bold">{label}</h2>
    <p className="text-sm text-lo">{draft?.approved && !dirty ? "Approved" : draft ? "Draft awaiting review" : "No draft yet"}</p>
    <input name="slug" type="hidden" value={slug} />
    <input name="version" type="hidden" value={draft?.version ?? ""} />
    <label className="block text-sm">Subject<input name="subject" className={field} maxLength={150} value={subject} onChange={event => setSubject(event.target.value)} required /></label>
    <label className="block text-sm">Message<textarea name="body" className={field} rows={4} maxLength={10000} value={body} onChange={event => setBody(event.target.value)} required /></label>
    {branded && <>
      <label className="block text-sm">Beat artwork<select name="beatId" className={field} value={beatId} onChange={event => {
        const beat = beats.find(item => item.id === event.target.value);
        setBeatId(event.target.value); setUseArtwork(Boolean(beat?.hasArtwork));
        setButtonLabel(beat ? "Listen / Buy beat" : "Listen / Buy beats");
      }}>
        <option value="">No featured beat — link to the shop</option>
        {saved.beatId && !beats.some(beat => beat.id === saved.beatId) && <option value={saved.beatId}>Previously selected beat — choose an available beat before saving</option>}
        {beats.map(beat => <option key={beat.id} value={beat.id}>{beat.title}{beat.hasArtwork ? "" : " (no cover uploaded)"}</option>)}
      </select></label>
      <p className="text-xs text-lo">Choose a published beat to use its cover and store link. Upload or replace covers in Beats. Covers must be PNG, JPEG, WebP or GIF, up to 2 MB.</p>
      <label className="flex gap-2 text-sm"><input name="useArtwork" type="checkbox" checked={useArtwork} disabled={!selected?.hasArtwork} onChange={event => setUseArtwork(event.target.checked)} />Include selected beat artwork</label>
      <label className="block text-sm">Button text<input className={field} name="buttonLabel" maxLength={60} value={buttonLabel} onChange={event => setButtonLabel(event.target.value)} required /></label>
      <p className="break-all text-xs text-lo">Button destination: {siteUrl}{destinationPath}</p>
      <div className="space-y-2">
        <h3 className="text-sm font-bold">Email preview{dirty ? " — unsaved edits" : ""}</h3>
        {draft && !dirty && <a className="inline-block text-sm text-blue underline" href={"/api/admin/campaign-preview?campaign=" + slug} target="_blank" rel="noopener noreferrer">Open saved email preview</a>}
        <p className="text-xs text-lo">Includes your CDVRS logo. Images are embedded in sent emails; no store sign-in is needed to view them.</p>
        <iframe title={label + " email preview"} sandbox="allow-same-origin" srcDoc={preview} className="h-[850px] w-full rounded-lg border border-line bg-[#080a0f]" />
      </div>
    </>}
    <SaveButtons exists={Boolean(draft)} approved={Boolean(draft?.approved)} dirty={dirty} />
  </form>{!dirty && draft?.approved ? children : null}</section>;
}
