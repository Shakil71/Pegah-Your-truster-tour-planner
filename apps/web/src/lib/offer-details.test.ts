import { describe, expect, it } from "vitest";
import {
  firstTime,
  offerFacts,
  offerSections,
  parseOffer,
  refundTiers,
  usablePhone,
  wholeSentences,
} from "./offer-details";

const UMRAH = [
  "📒 Our Ramadan Economy Umrah Package includes all the best facilities~",
  "~Visa with all charges~",
  "~Health insurance",
  "~Return air tickets (Transit flights like Qatar Airways)",
  "~Two times of food per day",
  "~Transportation from Makkah - Madinah by Bus",
  "Hotel Details~",
  "Makkah Hotel- Rehab Al Bustan at Mecca Hijra Road or Similar",
  "Madina Hotel- Rama Al Madinah, Dar al maarij or similar",
  "Visa requirements~",
  "~Passport with six-month validity",
  "## Policy",
  "Payment Policy:",
  "Phase-1: 80% of the total package amount at the time of booking.",
  "Cancellation policy:",
  "The package is non-refundable and non-changeable.",
  "## Contact",
  "Dhaka Office",
  "Address: 153/1, Shahali Bag, Mirpur-1, Dhaka",
  "Mobile: +8801774483530",
].join("\n\n");

describe("offerSections", () => {
  const sections = offerSections(UMRAH);

  it("finds each section and its kind", () => {
    expect(sections.map((s) => [s.kind, s.title])).toEqual([
      ["included", "Our Ramadan Economy Umrah Package includes all the best facilities"],
      ["hotels", "Hotel Details"],
      ["requirements", "Visa requirements"],
      ["policy", "Policy"],
      ["contact", "Contact"],
    ]);
  });

  it("reads ~points, dash rows, sub-headings and office groups", () => {
    expect(sections[0]!.items[0]).toEqual({ type: "point", text: "Visa with all charges" });
    expect(sections[1]!.items[0]).toEqual({
      type: "row",
      label: "Makkah Hotel",
      value: "Rehab Al Bustan at Mecca Hijra Road or Similar",
    });
    expect(sections[3]!.items).toEqual([
      { type: "sub", text: "Payment Policy" },
      {
        type: "row",
        label: "Phase-1",
        value: "80% of the total package amount at the time of booking.",
      },
      { type: "sub", text: "Cancellation policy" },
      { type: "point", text: "The package is non-refundable and non-changeable" },
    ]);
    expect(sections[4]!.items[0]).toEqual({ type: "sub", text: "Dhaka Office" });
    expect(sections[4]!.items[2]).toEqual({
      type: "row",
      label: "Mobile",
      value: "+8801774483530",
    });
  });

  it("merges offices written as headings and strips emoji bullets", () => {
    const s = offerSections(
      [
        "## Inclusions and exclusions",
        "❇️ Return Air ticket with transit airlines",
        "## Dhaka Office",
        "Phone: 01774483530",
        "Address:Shahalibag, Mirpur-1, Dhaka",
        "## Faridpur Office",
        "Phone: 01722880128",
      ].join("\n"),
    );
    expect(s.map((x) => x.kind)).toEqual(["included", "contact"]);
    expect(s[0]!.items).toEqual([
      { type: "point", text: "Return Air ticket with transit airlines" },
    ]);
    expect(s[1]!.items).toEqual([
      { type: "sub", text: "Dhaka Office" },
      { type: "row", label: "Phone", value: "01774483530" },
      { type: "row", label: "Address", value: "Shahalibag, Mirpur-1, Dhaka" },
      { type: "sub", text: "Faridpur Office" },
      { type: "row", label: "Phone", value: "01722880128" },
    ]);
  });

  it("returns nothing for empty text and one untitled section for plain text", () => {
    expect(offerSections("")).toEqual([]);
    expect(offerSections("A relaxed weekend by the sea.")).toEqual([
      {
        title: null,
        kind: "other",
        items: [{ type: "point", text: "A relaxed weekend by the sea" }],
      },
    ]);
  });
});

describe("offerFacts", () => {
  it("reads duration and nights from the title and summary, inclusions from the included section", () => {
    const facts = offerFacts(
      "Ramadan Economy Umrah Package- 14 Days",
      "7 Nights in Makkah and 7 Nights in Madinah.",
      offerSections(UMRAH),
    );
    expect(facts).toEqual({
      days: 14,
      nights: [
        { city: "Makkah", count: 7 },
        { city: "Madinah", count: 7 },
      ],
      visa: true,
      flights: true,
      meals: true,
      transport: true,
      insurance: true,
    });
  });

  it("claims nothing the text does not say", () => {
    expect(offerFacts("Winter weekend", "Two nights by the sea.", [])).toEqual({
      days: null,
      nights: [],
      visa: false,
      flights: false,
      meals: false,
      transport: false,
      insurance: false,
    });
  });
});

describe("wholeSentences", () => {
  it("drops a sentence clipped with an ellipsis", () => {
    expect(wholeSentences("Seven nights in Makkah. Staff will help. Sightseeing and…")).toBe(
      "Seven nights in Makkah. Staff will help.",
    );
    expect(wholeSentences("Complete text.")).toBe("Complete text.");
  });
});

/** Shape of the tour-style imports (corporate tour), trimmed. */
const TOUR = [
  "Start Date",
  "22-12-200",
  "08-06-2022",
  "City",
  "Cox's bazar",
  "Regular Price",
  "250",
  "Duration",
  "10 Hours",
  "Max Capacity",
  "0",
  "Booking Before",
  "7",
  "Image",
  "Map Location",
  "Vichle Info",
  "Journy start by air and end will be ac bus",
  "Overview",
  "Explore all the tourist spots in and around Ramu.",
  "• Check point one",
  "Itinerary",
  "Day 1::",
  "## Start from Pick-up Location",
  "Start the journey at 9:00 AM from Laboni.",
  "## Rangkut Temple",
  "Statues of the Gautama Buddha.",
  "Policy",
  "Cancellation",
  "- The full amount of the tour fee will be refunded if the booking is canceled 48 hours prior to the start.",
  "- 50% of the tour fee will be refunded if the booking is canceled 24 hours prior to the start.",
  "- No refund will be provided if the booking is canceled less than 24 hours prior to the start.",
  "Inclusion",
  "• Must carry drinking water.",
  "• Carry a set of fresh clothing.",
  "Additional Information",
  "- Instant booking - No wheelchair accessibility. - This is a private tour.",
  "## Inclusions and exclusions",
  "ANY",
  "## Policy",
  "NAY",
  "## Contact",
  "## Dhaka Office",
  "Phone : 316+54164165",
  "Email: dhaka@example.com",
].join("\n\n");

describe("parseOffer (tour-style imports)", () => {
  const { facts, sections } = parseOffer(TOUR);

  it("reads the label/value block, leaving out prices, dates and empty fields", () => {
    expect(facts).toEqual([
      { key: "city", value: "Cox's bazar" },
      { key: "duration", value: "10 Hours" },
      { key: "maxCapacity", value: "0" },
      { key: "bookBefore", value: "7" },
      { key: "vehicle", value: "Journy start by air and end will be ac bus" },
    ]);
  });

  it("finds bare headings, drops placeholders and empty sections", () => {
    expect(sections.map((s) => [s.kind, s.title])).toEqual([
      ["overview", "Overview"],
      ["itinerary", "Itinerary"],
      ["policy", "Policy"],
      ["notes", "Inclusion"],
      ["notes", "Additional Information"],
      ["contact", "Contact"],
    ]);
    expect(sections[0]!.items).toEqual([
      { type: "point", text: "Explore all the tourist spots in and around Ramu" },
    ]);
  });

  it("turns itinerary headings into stops under their day", () => {
    expect(sections[1]!.items).toEqual([
      { type: "sub", text: "Day 1" },
      {
        type: "stop",
        title: "Start from Pick-up Location",
        text: ["Start the journey at 9:00 AM from Laboni."],
      },
      { type: "stop", title: "Rangkut Temple", text: ["Statues of the Gautama Buddha."] },
    ]);
  });

  it("splits inline bullets and drops a phone number nobody can dial", () => {
    expect(sections[4]!.items.map((i) => (i.type === "point" ? i.text : ""))).toEqual([
      "Instant booking",
      "No wheelchair accessibility",
      "This is a private tour",
    ]);
    expect(sections[5]!.items).toEqual([
      { type: "sub", text: "Dhaka Office" },
      { type: "row", label: "Email", value: "dhaka@example.com" },
    ]);
  });

  it("reads the refund ladder, highest notice first", () => {
    expect(refundTiers(sections)).toEqual([
      { hours: 48, percent: 100, under: false },
      { hours: 24, percent: 50, under: false },
      { hours: 24, percent: 0, under: true },
    ]);
    expect(refundTiers(offerSections(UMRAH))).toEqual([]);
  });

  it("leaves Umrah-style text without a fact block", () => {
    expect(parseOffer(UMRAH).facts).toEqual([]);
  });
});

describe("helpers", () => {
  it("accepts only dialable phone numbers", () => {
    expect(usablePhone("+8801774483530")).toBe(true);
    expect(usablePhone("01774 483530")).toBe(true);
    expect(usablePhone("316+54164165")).toBe(false);
    expect(usablePhone("12345")).toBe(false);
  });

  it("finds the first clock time", () => {
    expect(firstTime("Start at 9:00 AM from Laboni or at 8:00 AM")).toBe("9:00 AM");
    expect(firstTime("Drop off by 12 pm.")).toBe("12 PM");
    expect(firstTime("No time here")).toBeNull();
  });
});
