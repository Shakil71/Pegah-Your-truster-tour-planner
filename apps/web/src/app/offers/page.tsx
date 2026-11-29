import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdBanner } from "@/components/ad-banner";
import { OfferCard } from "@/components/shop/offer-card";
import { PageShell } from "@/components/shop/page-shell";
import { serverApi } from "@/lib/api-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("offers");
  return { title: t("title"), description: t("intro") };
}
export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const t = await getTranslations("offers");
  const api = await serverApi();
  const offers = (await api.GET("/api/v1/offers")).data?.items ?? [];

  return (
    <PageShell>
      <div className="grid gap-8">
        <div>
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.16em] text-primary-ink">
            {t("eyebrow")}
          </p>
          <h1 className="mt-1.5 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-medium leading-tight [&_em]:text-primary-ink">
            {t.rich("heading", { em: (c) => <em>{c}</em> })}
          </h1>
          <p className="mt-2 max-w-[62ch] text-ink-2">{t("intro")}</p>
        </div>
        <AdBanner placement="OFFERS_TOP" />
        {offers.length === 0 ? (
          <p className="panel px-6 py-14 text-center text-ink-2">{t("none")}</p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {offers.map((o) => (
              <li key={o.id}>
                <OfferCard offer={o} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  );
}
