"use client";

import { useState } from "react";
import { Icon, cx } from "@pegah/ui";

/** Opens the phone's share sheet; elsewhere copies the page link. */
export function ShareButton({
  title,
  label,
  copiedLabel,
  className,
}: {
  title: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href.split("#")[0]!;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // The visitor closed the share sheet or the clipboard is blocked: nothing to do.
    }
  }

  return (
    <button type="button" onClick={share} className={cx(className)}>
      <Icon
        name={copied ? "check" : "arrowRight"}
        className={copied ? "size-4" : "size-4 -rotate-45"}
      />
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
