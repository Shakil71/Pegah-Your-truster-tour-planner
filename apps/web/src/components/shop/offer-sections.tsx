import { getTranslations } from "next-intl/server";
import { Icon, cx } from "@pegah/ui";
import { CheckList, FactSheet, TourSection } from "@/components/shop/tour-sections";
import {
  firstTime,
  type OfferItem,
  type OfferSection,
  type RefundTier,
  type SectionKind,
} from "@/lib/offer-details";

type IconName = Parameters<typeof Icon>[0]["name"];

const ICON: Record<SectionKind, IconName> = {
  overview: "view",
  itinerary: "route",
  included: "check",
  hotels: "building",
  requirements: "doc",
  policy: "shield",
  notes: "alert",
  contact: "chat",
  other: "tag",
};

/** A section with its in-page link target and display heading. */
export type AnchoredSection = OfferSection & { id: string; heading: string };

/**
 * Gives each section an id and heading, and merges repeated kinds ("Policy"
 * written twice, two "good to know" lists) so the page and its in-page links
 * show each topic once.
 */
export async function anchorSections(sections: OfferSection[]): Promise<AnchoredSection[]> {
  const t = await getTranslations("offers");
  const merged: OfferSection[] = [];
  for (const s of sections) {
    const same = s.kind !== "other" && merged.find((m) => m.kind === s.kind);
    if (same) same.items = [...same.items, ...s.items];
    else merged.push({ ...s, items: [...s.items] });
  }
  const used = new Map<string, number>();
  return merged.map((s) => {
    const slug =
      s.kind === "other"
        ? (s.title ?? "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "about"
        : s.kind;
    const n = (used.get(slug) ?? 0) + 1;
    used.set(slug, n);
    return {
      ...s,
      id: n === 1 ? slug : `${slug}-${n}`,
      heading: s.kind === "other" ? (s.title ?? t("sections.about")) : t(`sections.${s.kind}`),
    };
  });
}

/** Consecutive items of the same kind, so points become one list and rows one table. */
function runs(items: OfferItem[]) {
  const out: Array<{ type: OfferItem["type"]; items: OfferItem[] }> = [];
  for (const item of items) {
    const last = out[out.length - 1];
    if (last && last.type === item.type && item.type !== "sub" && item.type !== "stop") {
      last.items.push(item);
    } else {
      out.push({ type: item.type, items: [item] });
    }
  }
  return out;
}

const textOf = (items: OfferItem[]) => items.flatMap((i) => (i.type === "point" ? [i.text] : []));
const rowsOf = (items: OfferItem[]) =>
  items.flatMap((i) => (i.type === "row" ? [{ label: i.label, value: i.value }] : []));

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="-mb-1 text-[0.76rem] font-bold uppercase tracking-[0.12em] text-ink-3">
      {children}
    </h3>
  );
}

/** Long points read as paragraphs; short ones as a checked list. */
function Prose({ points, tone }: { points: string[]; tone: "good" | "primary" }) {
  const long = points.length > 0 && points.every((p) => p.length > 110);
  if (long) {
    return (
      <div className="grid gap-3 text-[0.97rem] leading-relaxed text-ink-2">
        {points.map((p, i) => (
          <p key={i} className="first-letter:uppercase">
            {/[.!?…]$/.test(p) ? p : `${p}.`}
          </p>
        ))}
      </div>
    );
  }
  return <CheckList items={points} tone={tone} columns={points.length > 4} />;
}

function Generic({ items, tone }: { items: OfferItem[]; tone: "good" | "primary" }) {
  return (
    <>
      {runs(items).map((run, k) =>
        run.type === "sub" ? (
          <SubHeading key={k}>{(run.items[0] as { text: string }).text}</SubHeading>
        ) : run.type === "row" ? (
          <FactSheet key={k} rows={rowsOf(run.items)} />
        ) : run.type === "point" ? (
          <Prose key={k} points={textOf(run.items)} tone={tone} />
        ) : null,
      )}
    </>
  );
}

/** Hotels: one tile per city ("Makkah Hotel" → Rehab Al Bustan …). */
function HotelTiles({ items }: { items: OfferItem[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item, i) =>
        item.type === "row" ? (
          <div key={i} className="rounded-[12px] border border-rule bg-paper-2/60 p-4">
            <p className="flex items-center gap-1.5 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-primary-ink">
              <Icon name="bed" className="size-4" />
              {item.label}
            </p>
            <p className="mt-1.5 text-[0.95rem] font-medium text-ink">{item.value}</p>
          </div>
        ) : item.type === "point" ? (
          <p key={i} className="text-[0.93rem] text-ink-2 sm:col-span-2">
            {item.text}
          </p>
        ) : null,
      )}
    </div>
  );
}

/** Itinerary: days as labels, stops as a numbered timeline with the first clock time pulled out. */
async function Stops({ items }: { items: OfferItem[] }) {
  const t = await getTranslations("offers");
  const days: Array<{
    label: string | null;
    intro: string[];
    stops: Array<Extract<OfferItem, { type: "stop" }>>;
  }> = [];
  for (const item of items) {
    if (item.type === "sub" || days.length === 0) {
      days.push({ label: item.type === "sub" ? item.text : null, intro: [], stops: [] });
    }
    const day = days[days.length - 1]!;
    if (item.type === "stop") day.stops.push(item);
    else if (item.type === "point") day.intro.push(item.text);
    else if (item.type === "row") day.intro.push(`${item.label}: ${item.value}`);
  }
  let n = 0;
  return (
    <div className="grid gap-7">
      {days
        .filter((d) => d.stops.length > 0 || d.intro.length > 0)
        .map((d, k) => (
          <div key={k} className="grid gap-4">
            {d.label && (
              <p className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-night px-3 py-1 text-[0.74rem] font-bold uppercase tracking-[0.12em] text-on-night">
                  <Icon name="calendar" className="size-3.5" />
                  {d.label}
                </span>
                <span className="text-[0.8rem] text-ink-3">
                  {t("itinerary.stops", { count: d.stops.length })}
                </span>
              </p>
            )}
            {d.intro.map((p, i) => (
              <p key={i} className="text-[0.95rem] leading-relaxed text-ink-2">
                {p}
              </p>
            ))}
            {d.stops.length > 0 && (
              <ol className="grid">
                {d.stops.map((s, i) => {
                  n += 1;
                  const time = firstTime(s.text.join(" "));
                  const last = i === d.stops.length - 1;
                  return (
                    <li
                      key={i}
                      className="relative grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 pb-6 last:pb-0"
                    >
                      {!last && (
                        <span
                          aria-hidden
                          className="absolute bottom-0 left-[19px] top-10 w-0 border-l-2 border-dashed border-thread"
                        />
                      )}
                      <span
                        className={cx(
                          "tabular grid size-10 place-items-center rounded-full text-[0.9rem] font-bold",
                          i === 0 || last
                            ? "bg-primary text-on-primary"
                            : "border-2 border-primary bg-card text-primary-ink",
                        )}
                      >
                        {i === 0 ? (
                          <Icon name="pin" className="size-4.5" />
                        ) : last ? (
                          <Icon name="check" className="size-4.5" />
                        ) : (
                          n
                        )}
                      </span>
                      <div className="min-w-0 pt-1.5">
                        <h3 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[1.02rem] font-semibold leading-snug text-ink">
                          {s.title}
                          {time && (
                            <span className="tabular inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-[0.74rem] font-bold text-ink">
                              <Icon name="clock" className="size-3" />
                              {time}
                            </span>
                          )}
                        </h3>
                        {s.text.map((p, k2) => (
                          <p key={k2} className="mt-1.5 text-[0.93rem] leading-relaxed text-ink-2">
                            {p}
                          </p>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        ))}
    </div>
  );
}

/** "Cancel 48 hours or more before → full refund" as a row of steps, most notice first. */
async function RefundLadder({ tiers }: { tiers: RefundTier[] }) {
  const t = await getTranslations("offers");
  const span = (h: number) =>
    h >= 72 && h % 24 === 0 ? t("tiers.days", { count: h / 24 }) : t("tiers.hours", { count: h });
  return (
    <figure className="overflow-hidden rounded-[14px] border border-rule">
      <figcaption className="flex items-center gap-2 border-b border-rule bg-paper-2/60 px-4 py-3 text-[0.84rem] font-semibold text-ink">
        <Icon name="refund" className="size-4 text-primary-ink" />
        {t("tiers.title")}
      </figcaption>
      <ol
        className={cx(
          "grid divide-y divide-rule sm:divide-x sm:divide-y-0",
          tiers.length === 2 && "sm:grid-cols-2",
          tiers.length === 3 && "sm:grid-cols-3",
          tiers.length >= 4 && "sm:grid-cols-2 lg:grid-cols-4",
        )}
      >
        {tiers.map((tier, i) => {
          const upper = tiers
            .slice(0, i)
            .filter((x) => !x.under && x.hours > tier.hours)
            .at(-1);
          const when = tier.under
            ? t("tiers.under", { time: span(tier.hours) })
            : upper
              ? t("tiers.between", { from: span(tier.hours), to: span(upper.hours) })
              : t("tiers.orMore", { time: span(tier.hours) });
          return (
            <li key={i} className="grid content-start gap-2 p-4">
              <span
                className={cx(
                  "tabular w-fit rounded-full px-2.5 py-0.5 text-[0.8rem] font-bold",
                  tier.percent === 100 && "bg-good-soft text-good",
                  tier.percent > 0 && tier.percent < 100 && "bg-warn-soft text-warn",
                  tier.percent === 0 && "bg-paper-2 text-ink-2",
                )}
              >
                {tier.percent === 100
                  ? t("tiers.full")
                  : tier.percent === 0
                    ? t("tiers.none")
                    : t("tiers.part", { percent: tier.percent })}
              </span>
              <span className="text-[0.88rem] leading-snug text-ink-2">{when}</span>
              <span aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-2">
                <span
                  className={cx(
                    "block h-full rounded-full",
                    tier.percent === 100 ? "bg-good" : "bg-warn",
                  )}
                  style={{ width: `${tier.percent}%` }}
                />
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/** Good-to-know points as small cards with a fitting icon. */
function Notes({ items }: { items: OfferItem[] }) {
  const iconFor = (text: string): IconName =>
    /wheelchair|access/i.test(text)
      ? "user"
      : /private|group|only your/i.test(text)
        ? "users"
        : /weather|road|route/i.test(text)
          ? "route"
          : /instant|book/i.test(text)
            ? "calendar"
            : /water|drink|food/i.test(text)
              ? "cup"
              : /cloth|carry|bring|bag/i.test(text)
                ? "bag"
                : /litter|respect|rule/i.test(text)
                  ? "heart"
                  : "check";
  return (
    <>
      {runs(items).map((run, k) =>
        run.type === "sub" ? (
          <SubHeading key={k}>{(run.items[0] as { text: string }).text}</SubHeading>
        ) : run.type === "point" ? (
          <ul key={k} className="grid gap-2.5 sm:grid-cols-2">
            {textOf(run.items).map((p, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-[12px] border border-rule bg-paper-2/40 p-3.5 text-[0.9rem] leading-snug text-ink-2"
              >
                <Icon name={iconFor(p)} className="mt-0.5 size-4.5 shrink-0 text-primary-ink" />
                <span className="min-w-0">{p}</span>
              </li>
            ))}
          </ul>
        ) : run.type === "row" ? (
          <FactSheet key={k} rows={rowsOf(run.items)} />
        ) : null,
      )}
    </>
  );
}

/** Contact: one card per office, phone and email as links. */
function Offices({ items }: { items: OfferItem[] }) {
  const offices: Array<{ name: string | null; rows: Array<{ label: string; value: string }> }> = [];
  for (const item of items) {
    if (item.type === "sub" || offices.length === 0) {
      offices.push({ name: item.type === "sub" ? item.text : null, rows: [] });
    }
    if (item.type === "row") offices[offices.length - 1]!.rows.push(item);
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {offices
        .filter((o) => o.rows.length > 0)
        .map((o, i) => (
          <div key={i} className="rounded-[12px] border border-rule p-4">
            {o.name && (
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <Icon name="building" className="size-4 text-primary-ink" />
                {o.name}
              </p>
            )}
            <dl className="mt-2 grid gap-1.5 text-[0.86rem]">
              {o.rows.map((r, k) => {
                const phone = /mobile|phone|tel|whatsapp/i.test(r.label);
                const email = /e-?mail/i.test(r.label);
                return (
                  <div key={k} className="flex items-start gap-2">
                    <Icon
                      name={phone ? "chat" : email ? "doc" : "pin"}
                      className="mt-0.5 size-4 shrink-0 text-ink-3"
                    />
                    <dt className="sr-only">{r.label}</dt>
                    <dd className="min-w-0 break-words text-ink-2">
                      {phone ? (
                        <a href={`tel:${r.value.replace(/[^\d+]/g, "")}`}>{r.value}</a>
                      ) : email ? (
                        <a href={`mailto:${r.value}`}>{r.value}</a>
                      ) : (
                        r.value
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
    </div>
  );
}

/** Offer details laid out as titled cards, each kind in the layout that suits it. */
export function OfferSections({
  sections,
  tiers,
}: {
  sections: AnchoredSection[];
  tiers: RefundTier[];
}) {
  return (
    <div className="grid gap-5">
      {sections.map((s) => (
        <TourSection key={s.id} id={s.id} icon={ICON[s.kind]} title={s.heading}>
          {s.kind === "contact" ? (
            <Offices items={s.items} />
          ) : s.kind === "hotels" ? (
            <HotelTiles items={s.items} />
          ) : s.kind === "itinerary" ? (
            <Stops items={s.items} />
          ) : s.kind === "notes" ? (
            <Notes items={s.items} />
          ) : s.kind === "policy" ? (
            <>
              {tiers.length > 0 && <RefundLadder tiers={tiers} />}
              <Generic items={s.items} tone="primary" />
            </>
          ) : (
            <Generic items={s.items} tone={s.kind === "included" ? "good" : "primary"} />
          )}
        </TourSection>
      ))}
    </div>
  );
}
