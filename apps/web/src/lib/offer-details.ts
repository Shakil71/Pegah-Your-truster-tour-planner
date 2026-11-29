import { cleanText } from "./text";

/**
 * Offer details are free text written in the console (or imported from the
 * old website, ADR-0038), e.g.
 *
 *   📒 Our package includes all the best facilities~
 *   ~Visa with all charges~
 *   Hotel Details~
 *   Makkah Hotel- Rehab Al Bustan or similar
 *   ## Policy
 *   Payment Policy:
 *   Phase-1: 80% at the time of booking.
 *   ## Contact
 *   Dhaka Office
 *   Address: 153/1, Shahali Bag, Mirpur-1, Dhaka
 *
 * Tour-style imports start with label/value pairs on separate lines
 * ("City" / "Cox's bazar"), use bare headings ("Overview", "Itinerary") and
 * list itinerary stops as "## Stop name" headings.
 *
 * These helpers turn it into key facts and sections of points, label/value
 * rows, sub-headings and itinerary stops so the page can lay it out. Nothing
 * is invented: every value shown comes from the text. Template placeholders
 * ("ANY", "Check point one") and unusable values (a malformed phone number)
 * are left out rather than shown.
 */

export type SectionKind =
  | "overview"
  | "itinerary"
  | "included"
  | "hotels"
  | "requirements"
  | "policy"
  | "notes"
  | "contact"
  | "other";

export type OfferItem =
  | { type: "point"; text: string }
  | { type: "row"; label: string; value: string }
  | { type: "sub"; text: string }
  | { type: "stop"; title: string; text: string[] };

export type OfferSection = { title: string | null; kind: SectionKind; items: OfferItem[] };

/** Key facts the old website stored as label/value pairs at the top of the text. */
export type LegacyFactKey =
  | "city"
  | "duration"
  | "days"
  | "nights"
  | "capacity"
  | "maxCapacity"
  | "minAdults"
  | "bookBefore"
  | "timing"
  | "vehicle"
  | "cancellation";

export type LegacyFact = { key: LegacyFactKey; value: string };

export type ParsedOffer = { facts: LegacyFact[]; sections: OfferSection[] };

function kindOf(title: string): SectionKind {
  if (/contact|office/i.test(title)) return "contact";
  if (/polic|payment|cancel|refund/i.test(title)) return "policy";
  if (/visa|requirement|document/i.test(title)) return "requirements";
  if (/hotel|accommodation/i.test(title)) return "hotels";
  if (/includ|inclus|facilit|feature/i.test(title)) return "included";
  if (/itinerar|day.by.day|schedule/i.test(title)) return "itinerary";
  if (/overview|highlight/i.test(title)) return "overview";
  if (/additional info|good to know|know before|\bnotes?\b|\btips\b/i.test(title)) return "notes";
  return "other";
}

/** Strips leading emoji/symbols and the "~" / ":" markers the old site used. */
function tidyTitle(line: string): string {
  return line
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/[~:\s]+$/, "")
    .trim();
}

const ROW_COLON = /^([^:]{2,32}):\s+(.+)$/;
/** Contact rows are often written without a space ("Address:Shahalibag"). */
const ROW_CONTACT = /^(address|phone|mobile|tel|e-?mail|whatsapp)\s*:\s*(.+)$/i;
/** Emoji or symbol bullets the old site put before points ("❇️ Hotel", "☑️ Passport"). */
const LEAD_SYMBOLS = /^[^\p{L}\p{N}(“"'+]+/u;
const ROW_DASH = /^([\p{L} ]{3,32}?)\s*[-–]\s+(.+)$/u;

/** A line that is only a section name ("Overview", "Additional Information"). */
const BARE_SECTION =
  /^(overview|highlights?|itinerary|description|policy|policies|inclusions?|exclusions?|inclusions? and exclusions|what'?s included|additional information|good to know|notes|remarks|questions|terms|contact)$/i;
/** A line that is only a policy sub-heading ("Cancellation", "Refund"). */
const BARE_SUB = /^(cancellation|refund|payment)( policy)?$/i;

/** Template text left in by the old website's editor. */
const PLACEHOLDER =
  /^(any|nay|n\/?a|tbd|tba|null|undefined|xxx+|[-.]+|check\s*point\s*(one|two|three|four|five|\d+)|lorem ipsum\b.*)$/i;

/** Dates that sit unlabeled in the legacy fact block ("08-06-2022"). */
const BARE_DATE = /^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/;

/**
 * Old-website labels. `null` = recognised but deliberately not shown: the
 * offer's price and validity come from the console, never from this text,
 * and image/map fields carried no usable value.
 */
const LEGACY_LABELS: Array<[RegExp, LegacyFactKey | null]> = [
  [/^(start|end)\s*date$/i, null],
  [/^(regular|discount(ed)?|sale|offer)\s*price$/i, null],
  [/^(image|photo|map\s*location|location\s*map)$/i, null],
  [/^city$/i, "city"],
  [/^duration$/i, "duration"],
  [/^nights?$/i, "nights"],
  [/^days?$/i, "days"],
  [/^capacity$/i, "capacity"],
  [/^max(imum)?\s*capacity$/i, "maxCapacity"],
  [/^min(imum)?\s*adults?$/i, "minAdults"],
  [/^book(ing)?\s*before$/i, "bookBefore"],
  [/^timings?$/i, "timing"],
  [/^(vehicle|vichle|vehical)\s*info(rmation)?$/i, "vehicle"],
  [/^cancel\w*\s*policy$/i, "cancellation"],
];

/** The fact key for a legacy label line; `undefined` when the line is not a label. */
function legacyLabel(line: string): LegacyFactKey | null | undefined {
  const label = line.replace(/[:\s]+$/, "").trim();
  if (label.length > 30) return undefined;
  return LEGACY_LABELS.find(([re]) => re.test(label))?.[1];
}

/** Advice ("Carry fresh clothing") written under an "Inclusion" heading is not an inclusion. */
const ADVICE =
  /^(must|carry|bring|do not|don'?t|always|never|avoid|please|keep|wear|stay|respect|be\s|make sure)/i;

const isPlaceholder = (s: string) => PLACEHOLDER.test(s.trim());

/** "- Instant booking - No wheelchair access. - Private tour." → one line per point. */
function splitInlineBullets(line: string): string[] {
  if (!/^[-•]\s/.test(line)) return [line];
  const parts = line.split(/\s+-\s+(?=\p{Lu})/u);
  return parts.length >= 3 ? parts : [line];
}

/** A phone number a visitor can actually dial (10–15 digits, "+" only in front). */
export function usablePhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return /^\+?[\d\s().-]+$/.test(value.trim()) && digits.length >= 10 && digits.length <= 15;
}

export function usableEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Splits the details text into legacy key facts and laid-out sections. */
export function parseOffer(text: string | null | undefined): ParsedOffer {
  const lines = cleanText(text)
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .flatMap(splitInlineBullets)
    .map((l) => l.trim())
    .filter(Boolean);

  const facts: LegacyFact[] = [];
  const sections: OfferSection[] = [];
  let current: OfferSection = { title: null, kind: "other", items: [] };
  let stop: Extract<OfferItem, { type: "stop" }> | null = null;
  const start = (title: string) => {
    if (current.items.length > 0 || current.title) sections.push(current);
    const t = tidyTitle(title);
    current = { title: t, kind: kindOf(t), items: [] };
    stop = null;
  };

  // The legacy fact block only appears at the very top.
  let inFacts = true;
  let pending: { key: LegacyFactKey | null } | null = null;

  for (const line of lines) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (heading) {
      const title = tidyTitle(heading[1]!);
      inFacts = false;
      // Inside an itinerary, "## Rangkut Temple" is a stop, not a new section.
      if (current.kind === "itinerary" && kindOf(title) === "other" && !BARE_SECTION.test(title)) {
        stop = { type: "stop", title, text: [] };
        current.items.push(stop);
        continue;
      }
      start(title);
      continue;
    }

    if (inFacts) {
      const key = legacyLabel(line);
      if (key !== undefined) {
        pending = { key };
        continue;
      }
      if (pending) {
        const value = line.replace(LEAD_SYMBOLS, "").trim();
        if (pending.key && value && !isPlaceholder(value)) facts.push({ key: pending.key, value });
        pending = null;
        continue;
      }
      if (BARE_DATE.test(line)) continue;
      inFacts = false;
    }

    const bare = tidyTitle(line);
    if (line.length <= 40 && BARE_SECTION.test(bare)) {
      start(bare);
      continue;
    }
    if (line.length <= 40 && BARE_SUB.test(bare)) {
      current.items.push({ type: "sub", text: bare });
      stop = null;
      continue;
    }
    if (line.startsWith("~")) {
      const point = line
        .replace(/^~+\s*/, "")
        .replace(/\s*~+$/, "")
        .replace(LEAD_SYMBOLS, "")
        .trim();
      if (point && !isPlaceholder(point)) current.items.push({ type: "point", text: point });
      continue;
    }
    // "Hotel Details~" opens a section; "Payment Policy:" is a sub-heading.
    if (/~$/.test(line) && line.length <= 120) {
      start(line);
      continue;
    }
    if (/:$/.test(line) && line.length <= 60) {
      current.items.push({ type: "sub", text: tidyTitle(line) });
      stop = null;
      continue;
    }
    if (stop) {
      const text = line.replace(LEAD_SYMBOLS, "").trim();
      if (text && !isPlaceholder(text)) (stop as { text: string[] }).text.push(text);
      continue;
    }
    const row = ROW_CONTACT.exec(line) ?? ROW_COLON.exec(line) ?? ROW_DASH.exec(line);
    if (row) {
      const value = row[2]!.trim();
      if (!isPlaceholder(value)) {
        current.items.push({ type: "row", label: row[1]!.trim(), value });
      }
      continue;
    }
    const point = line.replace(LEAD_SYMBOLS, "").replace(/[.\s]+$/, "");
    if (point && !isPlaceholder(point)) current.items.push({ type: "point", text: point });
  }
  if (current.items.length > 0 || current.title) sections.push(current);

  // Offices written as their own headings ("## Dhaka Office", "## Faridpur
  // Office") become one contact section with a group per office.
  const merged: OfferSection[] = [];
  for (const s of sections) {
    const office = s.kind === "contact" && s.title && !/contact/i.test(s.title);
    const prev = merged[merged.length - 1];
    if (office) {
      const group: OfferItem[] = [{ type: "sub", text: s.title! }, ...s.items];
      if (prev?.kind === "contact") prev.items.push(...group);
      else merged.push({ title: "Contact", kind: "contact", items: group });
    } else {
      merged.push(s);
    }
  }

  for (const s of merged) {
    // A short line right before label/value rows names that group ("Dhaka Office").
    s.items = s.items.map((item, i) => {
      const next = s.items[i + 1];
      return item.type === "point" && item.text.length <= 40 && next?.type === "row"
        ? { type: "sub", text: item.text }
        : item;
    });
    // A phone or email a visitor cannot use is worse than none.
    if (s.kind === "contact") {
      s.items = s.items.filter(
        (item) =>
          item.type !== "row" ||
          (/mobile|phone|tel|whatsapp/i.test(item.label)
            ? usablePhone(item.value)
            : /e-?mail/i.test(item.label)
              ? usableEmail(item.value)
              : true),
      );
    }
    // Stops with no title text left and nothing under them say nothing.
    s.items = s.items.filter((item) => item.type !== "stop" || item.title || item.text.length);
    if (s.kind === "included") {
      const pts = s.items.filter((i): i is { type: "point"; text: string } => i.type === "point");
      const advice = pts.filter((p) => ADVICE.test(p.text)).length;
      if (pts.length > 0 && advice * 2 >= pts.length) s.kind = "notes";
    }
  }

  return {
    facts,
    // A section with only sub-headings left (all placeholders removed) is empty.
    sections: merged.filter((s) => s.items.some((i) => i.type !== "sub")),
  };
}

export function offerSections(text: string | null | undefined): OfferSection[] {
  return parseOffer(text).sections;
}

export type OfferFacts = {
  days: number | null;
  /** Nights per city, in the order the text mentions them. */
  nights: Array<{ city: string; count: number }>;
  visa: boolean;
  flights: boolean;
  meals: boolean;
  transport: boolean;
  insurance: boolean;
};

/**
 * Key facts read from the title, summary and the "included" points. A flag
 * is true only when an included point says so.
 */
export function offerFacts(title: string, summary: string, sections: OfferSection[]): OfferFacts {
  const text = `${cleanText(title)} ${cleanText(summary)}`;
  const days = /(\d{1,2})\s*days?\b/i.exec(text);
  const nights = [...text.matchAll(/(\d{1,2})\s*nights?\s+in\s+([A-Z][\p{L}]+)/giu)].map((m) => ({
    count: Number(m[1]),
    city: m[2]!,
  }));
  const included = sections
    .filter((s) => s.kind === "included")
    .flatMap((s) => s.items)
    .map((i) => (i.type === "point" ? i.text : i.type === "row" ? `${i.label} ${i.value}` : ""))
    .join(" \n ");
  return {
    days: days ? Number(days[1]) : null,
    nights: nights.filter((n, i) => nights.findIndex((m) => m.city === n.city) === i),
    visa: /\bvisa\b/i.test(included),
    flights: /air ?tickets?|flights?\b/i.test(included),
    meals: /\bfood\b|meals?\b|breakfast|lunch|dinner/i.test(included),
    transport: /transport|\bbus\b|transfer/i.test(included),
    insurance: /insurance/i.test(included),
  };
}

/** One step of a cancellation ladder: cancel `hours` before start (or less, when `under`) → `percent` back. */
export type RefundTier = { hours: number; percent: number; under: boolean };

/**
 * Reads a refund ladder from the policy points ("50% of the tour fee will be
 * refunded if the booking is canceled 24 hours prior…"). Returns tiers only
 * when at least two are stated, highest notice first; the original wording
 * is always shown as well.
 */
export function refundTiers(sections: OfferSection[]): RefundTier[] {
  const tiers: RefundTier[] = [];
  for (const s of sections) {
    if (s.kind !== "policy") continue;
    for (const item of s.items) {
      if (item.type !== "point") continue;
      const text = item.text;
      if (!/refund/i.test(text)) continue;
      const time = /(\d{1,3})\s*(hours?|hrs?|days?)\b/i.exec(text);
      if (!time) continue;
      const hours = Number(time[1]) * (/^d/i.test(time[2]!) ? 24 : 1);
      const pct = /(\d{1,3})\s*%/.exec(text);
      const percent = /\bno refund|non-?refundable|not (be )?refund/i.test(text)
        ? 0
        : pct
          ? Math.min(100, Number(pct[1]))
          : /\b(full|entire|whole)\b/i.test(text)
            ? 100
            : null;
      if (percent === null) continue;
      const under = /less than|within|under\s+\d/i.test(text);
      if (!tiers.some((x) => x.hours === hours && x.under === under)) {
        tiers.push({ hours, percent, under });
      }
    }
  }
  tiers.sort((a, b) => b.hours - a.hours || Number(a.under) - Number(b.under));
  return tiers.length >= 2 ? tiers : [];
}

/** A clock time in an itinerary stop ("Start the journey at 9:00 AM …"). */
export function firstTime(text: string): string | null {
  const m = /\b(\d{1,2}(?::\d{2})?\s?(?:AM|PM|am|pm))\b/.exec(text);
  return m ? m[1]!.toUpperCase().replace(/\s+/, " ") : null;
}

/** Imported summaries were clipped with "…"; keep only the complete sentences. */
export function wholeSentences(text: string): string {
  const clean = cleanText(text);
  if (!clean.endsWith("…")) return clean;
  const cut = clean.lastIndexOf(". ");
  return cut > 0 ? clean.slice(0, cut + 1) : clean;
}
