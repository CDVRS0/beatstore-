import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "fs/promises";
import path from "path";
import { CONTACT_EMAIL, PRODUCER, SERVICE_ADDRESS } from "./licensing";

export type LicenceRecord = {
  orderNumber: string; customerName: string; beatTitle: string; licenseName: string;
  purchaseDate: Date; termsVersion: string; agreement: string; consentText: string | null;
  consentAt: Date | null;
  customerAddress?: string | null;
  newSongTitle?: string | null;
};

export function personaliseAgreement(record: LicenceRecord) {
  const values: Record<string, string> = {
    "[number]": record.orderNumber,
    "[legal name]": record.customerName,
    "[Legal name]": record.customerName,
    "[title]": record.beatTitle,
    "[purchase date]": record.purchaseDate.toISOString(),
    "[privacy notice link]": "https://beats.cdvrswrld.com/privacy",
  };
  // One pass keeps buyer-supplied dollar signs and bracketed text literal.
  return record.agreement.replace(/\[(?:number|legal name|Legal name|title|purchase date|privacy notice link)\]/g, (token) => values[token]);
}


async function textPdf(title: string, body: string, date: Date) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title); pdf.setAuthor("CDVLABS");
  pdf.setCreationDate(date); pdf.setModificationDate(date);
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(await readFile(path.join(process.cwd(), "public/fonts/DejaVuSans.ttf")), { subset: true });
  const bold = font;
  let page = pdf.addPage([595, 842]); let y = 790;
  const newPage = () => { page = pdf.addPage([595, 842]); y = 790; };
  for (const [index, paragraph] of `${title}\n\n${body}`.split("\n").entries()) {
    const size = index === 0 ? 17 : 10;
    const face = index === 0 ? bold : font;
    let line = "";
    const draw = () => { if (y < 60) newPage(); page.drawText(line, { x: 48, y, size, font: face, color: rgb(.12, .12, .12) }); y -= index === 0 ? 25 : 15; };
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (face.widthOfTextAtSize(candidate, size) > 499 && line) { draw(); line = word; } else line = candidate;
    }
    draw();
  }
  for (const [i, p] of pdf.getPages().entries()) p.drawText(`CDVLABS | ${i + 1} / ${pdf.getPageCount()}`, { x: 48, y: 30, font, size: 8 });
  return Buffer.from(await pdf.save());
}

export function createLicencePdf(record: LicenceRecord) {
  const details = `Order: ${record.orderNumber}\nArtist (legal name): ${record.customerName}\nArtist postal address: ${record.customerAddress || "Not recorded on historical order"}\nBeat: ${record.beatTitle}\nLicence: ${record.licenseName}\nPurchase / effective date: ${record.purchaseDate.toISOString()}\nTerms version: ${record.termsVersion}\nProducer: ${PRODUCER}\nContact: ${CONTACT_EMAIL}\nAddress for service: ${SERVICE_ADDRESS}\nStore privacy notice: https://beats.cdvrswrld.com/privacy\n\n${record.consentAt ? `Immediate access consent recorded: ${record.consentAt.toISOString()}\n${record.consentText}\nThe 14-day cancellation right ends when downloading starts.` : "Historical order: no new checkout consent is asserted by this document."}\n\n${personaliseAgreement(record)}\n\nArtist postal address: ${record.customerAddress || "Not recorded on historical order"}`;
  return textPdf("CDVLABS Licence Confirmation", details, record.purchaseDate);
}

export function createSplitSheetPdf(record: LicenceRecord) {
  const producerShare = record.licenseName === "Exclusive Rights" ? 50 : 25;
  return textPdf("CDVLABS Publishing Split Sheet", `Order: ${record.orderNumber}\nBeat: ${record.beatTitle}\nArtist: ${record.customerName}\nLicence: ${record.licenseName}\nPurchase / effective date: ${record.purchaseDate.toISOString()}\nTerms version: ${record.termsVersion}\n\nNew Song title: ${record.newSongTitle?.trim() || "__________________________________________"}\nRelease / ISRC: __________________________________________\n\nProducer: Cameron Dankwa (CDVRS), trading as CDVLABS\nWriter share: ${producerShare}% | Publisher share: ${producerShare}%\nProducer PRS / IPI / publisher details: __________________________\n\nArtist and any other writers combined\nWriter share: ${100 - producerShare}% | Publisher share: ${100 - producerShare}%\nOther writers' shares come from this allocation. The Producer divides its allocation with any co-producer.\n\nList every writer, legal name, role, society / IPI and agreed allocation:\n________________________________________________________\n________________________________________________________\n________________________________________________________\n________________________________________________________\n\nThese percentages apply separately to the writer and publisher shares of the New Song's composition. Recording income belongs to the Artist; 0% is payable to the Producer. Register only the agreed shares and list CDVRS as a writer.\n\nConfirm these shares with all affected writers and return a signed copy before release to ${CONTACT_EMAIL}. This sheet records the licence split and does not change it. Any different share requires a written agreement by all affected rights holders.\n\nProducer signature: ____________________ Date: ______________\nArtist signature: _______________________ Date: ______________\nOther writer signatures (attach additional sheets as needed):\n________________________________________________________\n________________________________________________________`, record.purchaseDate);
}
