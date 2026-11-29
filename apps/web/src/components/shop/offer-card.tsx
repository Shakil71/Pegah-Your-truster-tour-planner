import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Icon } from "@pegah/ui";
import type { Locale } from "@/i18n/locales";
import { calendarDate, money } from "@/lib/format";
import { photoFor } from "@/lib/trip";

type Money = { amountMinor: number; currency: "BDT" | "USD" };

export type OfferCardData = {
  id: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  price: Money;
  originalPrice: Money | null;
  hero: { url: string; alt: string } | null;
  validUntil: string | null;
  remaining: number | null;
  available: boolean;
};

/** An offer in a grid: photo, title, summary and price; the whole card is the link. */
export async function OfferCard({
  offer: o,
  headingLevel = 2,
}: {
  offer: OfferCardData;
  headingLevel?: 2 | 3;
}) {
  const t = await getTranslations("offers");
  const locale = (await getLocale()) as Locale;
  const bn = locale === "bn";
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div className="panel group relative flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10]">
        <Image
          src={o.hero?.url ?? photoFor(o.slug)}
          alt={o.hero?.alt ?? ""}
          fill
          sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {!o.available ? (
          <span className="absolute left-3 top-3 rounded-full bg-night/85 px-3 py-1 text-[0.76rem] font-semibold text-white">
            {t("soldOut")}
          </span>
        ) : o.remaining !== null && o.remaining <= 5 ? (
          <span className="absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-[0.76rem] font-semibold text-on-primary">
            {t("left", { count: o.remaining })}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Heading className="font-display text-[1.45rem] font-medium leading-tight">
          <Link
            href={`/offers/${o.slug}`}
            className="no-underline after:absolute after:inset-0 hover:underline"
          >
            {bn ? o.titleBn : o.titleEn}
          </Link>
        </Heading>
        <p className="mt-2 line-clamp-2 flex-1 text-[0.9rem] text-ink-2">
          {bn ? o.summaryBn : o.summaryEn}
        </p>
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-rule pt-4">
          <p className="text-[0.78rem] text-ink-3">
            {o.validUntil
              ? t("until", { date: calendarDate(o.validUntil.slice(0, 10), locale) })
              : t("perPerson")}
          </p>
          <p className="text-right">
            {o.originalPrice && (
              <span className="tabular block text-[0.8rem] text-ink-3 line-through">
                {t("was", { price: money(o.originalPrice) })}
              </span>
            )}
            <span className="tabular font-display text-[1.45rem] font-medium">
              {money(o.price)}
            </span>
          </p>
        </div>
        <span className="mt-3 inline-flex items-center gap-1 text-[0.86rem] font-semibold text-primary-ink">
          {t("view")} <Icon name="arrowRight" className="size-4" />
        </span>
      </div>
    </div>
  );
}
