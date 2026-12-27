import text from "@/content/licensing-v1.json";

export const TERMS_VERSION = "1.0";
export const PRODUCER = "Cameron Dankwa, trading as CDVLABS";
export const CONTACT_EMAIL = "itscdvrs@gmail.com";
export const SERVICE_ADDRESS = "c/o No Pressure Entertainment Ltd, The Type Building, Grind And Ghost, Floor 1, 11 Chimney Walk, Stratford, London, England, E15 2TP";
export const IMMEDIATE_ACCESS_CONSENT = "I want immediate access to the download and understand I lose my 14-day cancellation right once it starts.";
export const STANDARD_TERMS = text["standard-terms"].replace("[privacy notice link]", "/privacy");

export const LICENSE_TIERS = [
  { slug: "mp3", name: "MP3 Lease", defaultPrice: 29.99, fileFormats: ["MP3"], streamLimit: 100000, distributionLimit: 2000, musicVideos: true, performanceRights: true, commercialUse: true, isExclusive: false, description: "Commercial releases with untagged MP3, full music videos, live shows and paid broadcast campaigns." },
  { slug: "wav", name: "WAV Lease", defaultPrice: 44.99, fileFormats: ["MP3", "WAV"], streamLimit: 500000, distributionLimit: 5000, musicVideos: true, performanceRights: true, commercialUse: true, isExclusive: false, description: "MP3 and WAV, including full music videos, live shows and paid broadcast campaigns." },
  { slug: "premium", name: "Premium Lease", defaultPrice: 59.99, fileFormats: ["MP3", "WAV", "STEMS"], streamLimit: 2000000, distributionLimit: 10000, musicVideos: true, performanceRights: true, commercialUse: true, isExclusive: false, description: "Stems, full music videos, live shows and paid broadcast campaigns." },
  { slug: "unlimited", name: "Unlimited Lease", defaultPrice: 99.99, fileFormats: ["MP3", "WAV", "STEMS"], streamLimit: null, distributionLimit: null, musicVideos: true, performanceRights: true, commercialUse: true, isExclusive: false, description: "No stream or copy caps. Non-exclusive, with stems and paid broadcast campaigns." },
  { slug: "exclusive", name: "Exclusive Rights", defaultPrice: 0, fileFormats: ["MP3", "WAV", "STEMS"], streamLimit: null, distributionLimit: null, musicVideos: true, performanceRights: true, commercialUse: true, isExclusive: true, description: "By enquiry. A signed exclusive licence; copyright stays with the Producer." },
].map((tier, sortOrder) => ({ ...tier, sortOrder, agreementText: text[tier.slug as keyof typeof text] }));

export function findTier(name: string) { return LICENSE_TIERS.find((tier) => tier.name === name); }
export function fullAgreement(name: string) {
  const tier = findTier(name);
  if (!tier) throw new Error("Unsupported licence tier");
  return `${STANDARD_TERMS}\n\n${tier.agreementText}`;
}
export function licenseTemplateData(tier: typeof LICENSE_TIERS[number]) {
  const { slug, ...data } = tier;
  return { ...data, agreementText: fullAgreement(tier.name) };
}
