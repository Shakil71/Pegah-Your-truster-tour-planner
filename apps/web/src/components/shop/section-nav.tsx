"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@pegah/ui";

/**
 * In-page links that stay under the header while scrolling and mark the
 * section being read. Works as plain anchor links without JavaScript.
 */
export function SectionNav({
  label,
  items,
}: {
  label: string;
  items: Array<{ id: string; label: string }>;
}) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const targets = items
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        // The topmost section in the reading band wins.
        const first = items.find((i) => visible.has(i.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-150px 0px -55% 0px" },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  // Keep the active link visible in the horizontally scrolling bar (phones).
  useEffect(() => {
    const link = listRef.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    const bar = listRef.current?.parentElement;
    if (!link || !bar) return;
    const left = link.offsetLeft - bar.clientWidth / 2 + link.clientWidth / 2;
    bar.scrollTo({ left, behavior: "smooth" });
  }, [active]);

  return (
    <nav
      aria-label={label}
      className="sticky top-[72px] z-30 -mx-4 overflow-x-auto border-y border-rule bg-paper/95 px-4 backdrop-blur [scrollbar-width:none] md:mx-0 md:rounded-full md:border md:px-2"
    >
      <ul ref={listRef} className="flex w-max gap-1 py-1.5">
        {items.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              data-id={s.id}
              aria-current={active === s.id ? "location" : undefined}
              onClick={() => setActive(s.id)}
              className={cx(
                "block whitespace-nowrap rounded-full px-3.5 py-2 text-[0.86rem] font-semibold no-underline transition-colors",
                active === s.id
                  ? "bg-night text-on-night"
                  : "text-ink-2 hover:bg-paper-2 hover:text-ink",
              )}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
