import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Icon, buttonClass, cx } from "@pegah/ui";
import { HeroPhoto } from "@/components/shop/hero-photo";
import { OfferCard } from "@/components/shop/offer-card";
import { OfferSections, anchorSections } from "@/components/shop/offer-sections";
import { PageShell } from "@/components/shop/page-shell";
import { SectionNav } from "@/components/shop/section-nav";
import { ShareButton } from "@/components/shop/share-button";
import type { Locale } from "@/i18n/locales";
import { getCustomer, serverApi } from "@/lib/api-server";
import { calendarDate, money } from "@/lib/format";
import { isLowRes } from "@/lib/media";
import {
  offerFacts,
  parseOffer,
  refundTiers,
  wholeSentences,
  type LegacyFact,
  type LegacyFactKey,
} from "@/lib/offer-details";
import { cleanText } from "@/lib/text";
import { photoFor } from "@/lib/trip";
import { OfferOrderForm } from "./offer-order-form";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

async function load(slug: string) {
  const api = await serverApi();
  return (await api.GET("/api/v1/offers/{slug}", { params: { path: { slug } } })).data ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = await load((await params).slug);
  const bn = (await getLocale()) === "bn";
  if (!o) return {};
  const title = cleanText(bn ? o.titleBn : o.titleEn);
  const description = wholeSentences(bn ? o.summaryBn : o.summaryEn);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      ...(o.hero ? { images: [{ url: o.hero.url, alt: o.hero.alt }] } : {}),
    },
  };
}

type IconName = Parameters<typeof Icon>[0]["name"];
type Tile = { icon: IconName; label: string; value: string };

/** Minor units → "12000.00" for structured data, without floating point. */
function decimal(amountMinor: number): string {
  return `${Math.trunc(amountMinor / 100)}.${String(Math.abs(amountMinor % 100)).padStart(2, "0")}`;
}

const asCount = (value: string) => (/^\d{1,4}$/.test(value.trim()) ? Number(value) : null);

export default async function OfferPage({ params }: Props) {
  const { slug } = await params;
  const o = await load(slug);
  if (!o) notFound();
  const t = await getTranslations("offers");
  const locale = (await getLocale()) as Locale;
  const bn = locale === "bn";
  const api = await serverApi();
  const [session, site, list] = await Promise.all([
    getCustomer(),
    api.GET("/api/v1/site"),
    api.GET("/api/v1/offers"),
  ]);
  const general = site.data?.general;

  const title = cleanText(bn ? o.titleBn : o.titleEn);
  const summary = wholeSentences(bn ? o.summaryBn : o.summaryEn);
  const parsed = parseOffer(bn ? o.detailsBn : o.detailsEn);
  const sections = await anchorSections(parsed.sections);
  const tiers = refundTiers(parsed.sections);
  const facts = offerFacts(o.titleEn, o.summaryEn, parsed.sections);
  const legacy = new Map<LegacyFactKey, string>(
    parsed.facts.map((f: LegacyFact) => [f.key, f.value]),
  );

  // A duration in hours ("10 Hours") is a day trip: day/night counts beside it contradict it.
  const hoursTrip = /\bhours?\b/i.test(legacy.get("duration") ?? "");
  const legacyDays = hoursTrip ? null : asCount(legacy.get("days") ?? "");
  const legacyNights = hoursTrip ? null : asCount(legacy.get("nights") ?? "");
  const maxCap = asCount(legacy.get("maxCapacity") ?? "");
  const minAdults = asCount(legacy.get("minAdults") ?? "");
  const bookBefore = asCount(legacy.get("bookBefore") ?? "");
  const city = legacy.get("city");
  const duration = facts.days
    ? t("facts.days", { count: facts.days })
    : (legacy.get("duration") ?? (legacyDays ? t("facts.days", { count: legacyDays }) : null));

  const tiles: Tile[] = [
    ...(city ? [{ icon: "pin" as const, label: t("facts.city"), value: city }] : []),
    ...(duration ? [{ icon: "clock" as const, label: t("facts.duration"), value: duration }] : []),
    ...(legacyNights && !facts.nights.length
      ? [
          {
            icon: "bed" as const,
            label: t("facts.stay"),
            value: t("facts.nights", { count: legacyNights }),
          },
        ]
      : []),
    ...facts.nights.map((n) => ({
      icon: "building" as const,
      label: n.city,
      value: t("facts.nights", { count: n.count }),
    })),
    ...(legacy.get("capacity")
      ? [{ icon: "users" as const, label: t("facts.group"), value: legacy.get("capacity")! }]
      : maxCap
        ? [
            {
              icon: "users" as const,
              label: t("facts.group"),
              value: t("facts.upTo", { count: maxCap }),
            },
          ]
        : []),
    ...(minAdults
      ? [
          {
            icon: "user" as const,
            label: t("facts.minimum"),
            value: t("facts.adults", { count: minAdults }),
          },
        ]
      : []),
    ...(bookBefore
      ? [
          {
            icon: "calendar" as const,
            label: t("facts.bookAhead"),
            value: t("facts.daysBefore", { count: bookBefore }),
          },
        ]
      : []),
    ...(legacy.get("timing")
      ? [{ icon: "clock" as const, label: t("facts.timing"), value: legacy.get("timing")! }]
      : []),
    ...(facts.visa
      ? [{ icon: "doc" as const, label: t("facts.visa"), value: t("facts.included") }]
      : []),
    ...(facts.flights
      ? [{ icon: "plane" as const, label: t("facts.flights"), value: t("facts.included") }]
      : []),
    ...(facts.meals
      ? [{ icon: "cup" as const, label: t("facts.meals"), value: t("facts.included") }]
      : []),
    ...(facts.transport
      ? [{ icon: "car" as const, label: t("facts.transport"), value: t("facts.included") }]
      : legacy.get("vehicle")
        ? [{ icon: "car" as const, label: t("facts.transport"), value: legacy.get("vehicle")! }]
        : []),
    ...(facts.insurance
      ? [{ icon: "shield" as const, label: t("facts.insurance"), value: t("facts.included") }]
      : []),
    ...(legacy.get("cancellation")
      ? [
          {
            icon: "refund" as const,
            label: t("facts.cancellation"),
            value: legacy.get("cancellation")!,
          },
        ]
      : []),
  ];

  const saving =
    o.originalPrice && o.originalPrice.amountMinor > o.price.amountMinor
      ? Math.round(
          ((o.originalPrice.amountMinor - o.price.amountMinor) * 100) / o.originalPrice.amountMinor,
        )
      : null;
  const itinerary = sections.find((s) => s.kind === "itinerary");
  const navItems = [
    ...sections.map((s) => ({ id: s.id, label: s.heading })),
    { id: "book", label: t("nav.book") },
  ];
  const related = (list.data?.items ?? [])
    .filter((x) => x.slug !== o.slug && x.available)
    .slice(0, 3);

  const ask = encodeURIComponent(t("askMessage", { offer: title }));
  const whatsapp = general?.whatsapp.replace(/[^\d]/g, "");
  const lowRes = isLowRes(o.hero);

  // Structured data for search engines; values come from the API, never the free text.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: title,
    description: summary,
    ...(o.hero ? { image: o.hero.url } : {}),
    offers: {
      "@type": "Offer",
      price: decimal(o.price.amountMinor),
      priceCurrency: o.price.currency,
      availability: o.available ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      ...(o.validUntil ? { priceValidUntil: o.validUntil.slice(0, 10) } : {}),
    },
  };

  return (
    <PageShell>
      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped cannot close the script element.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="grid gap-6 md:gap-8">
        <nav aria-label={t("breadcrumb")} className="text-[0.84rem] text-ink-2">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="font-semibold no-underline hover:text-ink">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden>
              <Icon name="arrowRight" className="size-3.5 text-ink-3" />
            </li>
            <li>
              <Link href="/offers" className="font-semibold no-underline hover:text-ink">
                {t("back")}
              </Link>
            </li>
            <li aria-hidden>
              <Icon name="arrowRight" className="size-3.5 text-ink-3" />
            </li>
            <li aria-current="page" className="line-clamp-1 text-ink-3">
              {title}
            </li>
          </ol>
        </nav>

        {/* Banner: photo-led, with the price and the main actions in reach. */}
        <section className="relative overflow-hidden rounded-card bg-night text-on-night">
          <HeroPhoto media={o.hero} fallback={photoFor(o.slug)} />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_12_28/0.15)_0%,transparent_30%,rgb(10_12_28/0.92)_100%)] md:bg-[linear-gradient(90deg,rgb(10_12_28/0.9)_0%,rgb(10_12_28/0.6)_45%,transparent_80%)]" />
          <div
            className={cx(
              "relative flex min-h-[420px] flex-col justify-end gap-6 p-5 sm:p-7 md:min-h-[500px] md:p-10",
              lowRes && "md:max-w-[56%]",
            )}
          >
            <div>
              <p className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[0.72rem] font-bold uppercase tracking-[0.14em] text-on-primary">
                  <Icon name="tag" className="size-3.5" /> {t("badge")}
                </span>
                {city && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[0.76rem] font-semibold backdrop-blur">
                    <Icon name="pin" className="size-3.5" />
                    {city}
                  </span>
                )}
                {duration && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[0.76rem] font-semibold backdrop-blur">
                    <Icon name="clock" className="size-3.5" />
                    {duration}
                  </span>
                )}
                {saving && (
                  <span className="inline-flex items-center rounded-full bg-good-soft px-3 py-1 text-[0.76rem] font-bold text-good">
                    {t("save", { percent: saving })}
                  </span>
                )}
              </p>
              <h1 className="mt-4 max-w-[20ch] font-display text-[clamp(2.1rem,5vw,3.8rem)] font-medium leading-[1.02]">
                {title}
              </h1>
              {summary && summary !== title && (
                <p className="mt-3 line-clamp-4 max-w-[60ch] text-[1rem] leading-relaxed text-on-night-2 md:text-[1.06rem]">
                  {summary}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-end justify-between gap-5 border-t border-white/15 pt-5">
              <p>
                <span className="block text-[0.8rem] text-on-night-2">{t("from")}</span>
                <span className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
                  <span className="tabular font-display text-[2.3rem] font-medium leading-none">
                    {money(o.price)}
                  </span>
                  {o.originalPrice && (
                    <span className="tabular text-[1rem] text-on-night-2 line-through">
                      {money(o.originalPrice)}
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-[0.8rem] text-on-night-2">{t("perPerson")}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <a href="#book" className={buttonClass("primary", "md", "no-underline")}>
                  {o.available ? t("bookNow") : t("soldOut")}
                </a>
                {itinerary && (
                  <a
                    href={`#${itinerary.id}`}
                    className="inline-flex min-h-11 items-center rounded-control border border-white/30 px-4 text-[0.92rem] font-semibold text-on-night no-underline hover:bg-white/10"
                  >
                    {t("seeItinerary")}
                  </a>
                )}
                <ShareButton
                  title={title}
                  label={t("share")}
                  copiedLabel={t("copied")}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-white/30 px-4 text-[0.92rem] font-semibold text-on-night hover:bg-white/10"
                />
              </div>
            </div>
          </div>
        </section>

        {tiles.length > 0 && (
          <section aria-labelledby="offer-facts-h">
            <h2 id="offer-facts-h" className="sr-only">
              {t("facts.title")}
            </h2>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {tiles.map((f) => (
                <li
                  key={`${f.label}-${f.value}`}
                  className={cx(
                    "panel flex items-start gap-3 p-4",
                    f.value.length > 36 && "col-span-2",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-ink">
                    <Icon name={f.icon} className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.7rem] font-bold uppercase tracking-[0.1em] text-ink-3">
                      {f.label}
                    </span>
                    <span className="mt-0.5 block text-[0.92rem] font-semibold leading-snug text-ink first-letter:uppercase">
                      {f.value}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {sections.length > 1 && <SectionNav label={t("nav.label")} items={navItems} />}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-5">
            {sections.length > 0 ? (
              <OfferSections sections={sections} tiers={tiers} />
            ) : (
              <p className="panel p-6 text-ink-2">{t("noDetails")}</p>
            )}
          </div>

          <aside
            id="book"
            className="grid scroll-mt-[150px] content-start gap-4 lg:sticky lg:top-[140px]"
          >
            <section className="panel overflow-hidden" aria-labelledby="offer-buy">
              <div className="border-b border-rule bg-paper-2/60 p-5 md:p-6">
                <h2
                  id="offer-buy"
                  className="text-[0.78rem] font-bold uppercase tracking-[0.12em] text-ink-3"
                >
                  {t("buyTitle")}
                </h2>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    {o.originalPrice && (
                      <p className="tabular text-[0.86rem] text-ink-3 line-through">
                        {t("was", { price: money(o.originalPrice) })}
                      </p>
                    )}
                    <p className="tabular font-display text-[2.1rem] font-medium leading-none">
                      {money(o.price)}
                    </p>
                    <p className="mt-1 text-[0.78rem] text-ink-3">{t("perPerson")}</p>
                  </div>
                  <div className="grid justify-items-end gap-1.5">
                    {saving && (
                      <p className="rounded-full bg-good-soft px-3 py-1 text-[0.78rem] font-bold text-good">
                        {t("save", { percent: saving })}
                      </p>
                    )}
                    {o.validUntil && (
                      <p className="rounded-full bg-warn-soft px-3 py-1 text-right text-[0.78rem] font-semibold text-warn">
                        {t("until", { date: calendarDate(o.validUntil.slice(0, 10), locale) })}
                      </p>
                    )}
                  </div>
                </div>
                {o.remaining !== null && o.remaining <= 10 && o.available && (
                  <p className="mt-3 flex items-center gap-1.5 text-[0.8rem] font-semibold text-warn">
                    <Icon name="alert" className="size-4" />
                    {t("left", { count: o.remaining })}
                  </p>
                )}
              </div>
              <div className="p-5 md:p-6">
                {!o.available ? (
                  <p className="rounded-[12px] bg-paper-2 px-4 py-3 font-semibold text-ink-2">
                    {t("unavailable")}
                  </p>
                ) : session ? (
                  <OfferOrderForm
                    offerId={o.id}
                    unitPrice={o.price}
                    maxQuantity={Math.min(20, o.remaining ?? 20)}
                    csrfToken={session.csrfToken}
                    buyer={{
                      name: session.user.fullName,
                      email: session.user.email,
                      phone: session.user.phone ?? "",
                    }}
                  />
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(`/offers/${o.slug}`)}`}
                    className={buttonClass("primary", "md", "h-12 w-full no-underline")}
                  >
                    {t("signInFirst")}
                  </Link>
                )}
                <ol className="mt-5 grid gap-2.5 border-t border-rule pt-5 text-[0.84rem] text-ink-2">
                  {(["order", "confirm", "pay"] as const).map((step, i) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-[0.76rem] font-bold text-primary-ink">
                        {i + 1}
                      </span>
                      <span className="pt-0.5">{t(`steps.${step}`)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            {general && (whatsapp || general.supportPhone) && (
              <section className="panel p-5 md:p-6" aria-labelledby="offer-help">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-ink">
                    <Icon name="chat" className="size-5" />
                  </span>
                  <div>
                    <h2 id="offer-help" className="font-semibold">
                      {t("questions")}
                    </h2>
                    <p className="mt-1 text-[0.86rem] text-ink-2">{t("questionsHint")}</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {whatsapp && (
                    <a
                      href={`https://wa.me/${whatsapp}?text=${ask}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClass("primary", "sm", "no-underline")}
                    >
                      {t("askOnWhatsApp")}
                    </a>
                  )}
                  {general.supportPhone && (
                    <a
                      href={`tel:${general.supportPhone.replace(/[^\d+]/g, "")}`}
                      className={buttonClass("outline", "sm", "no-underline")}
                    >
                      {t("callUs", { phone: general.supportPhone })}
                    </a>
                  )}
                </div>
              </section>
            )}
          </aside>
        </div>

        {related.length > 0 && (
          <section
            aria-labelledby="related-h"
            className="mt-4 grid gap-5 border-t border-rule pt-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="related-h" className="font-display text-[1.8rem] font-medium leading-tight">
                {t("more")}
              </h2>
              <Link
                href="/offers"
                className="inline-flex items-center gap-1 text-[0.9rem] font-semibold text-primary-ink no-underline hover:underline"
              >
                {t("seeAll")}
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </div>
            <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {related.map((r) => (
                <li key={r.id}>
                  <OfferCard offer={r} headingLevel={3} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Phones: price and the booking button stay within reach. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-card/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
          <p className="min-w-0">
            <span className="block text-[0.72rem] text-ink-3">
              {t("from")} · {t("perPerson")}
            </span>
            <span className="tabular font-display text-[1.3rem] font-medium leading-none">
              {money(o.price)}
            </span>
          </p>
          <a href="#book" className={buttonClass("primary", "md", "shrink-0 no-underline")}>
            {o.available ? t("bookShort") : t("soldOut")}
          </a>
        </div>
      </div>
      <div aria-hidden className="h-10 lg:hidden" />
    </PageShell>
  );
}
