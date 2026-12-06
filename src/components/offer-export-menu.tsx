"use client";

import * as Popover from "@radix-ui/react-popover";
import { Check, Copy, Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";
import type { Dictionary } from "@/i18n";

export function OfferExportMenu({
  projectId,
  offerId,
  compact = false,
  t,
}: {
  projectId: string;
  offerId: string;
  compact?: boolean;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const xlsxHref = `/api/projects/${projectId}/offers/${offerId}/export.xlsx`;
  const txtHref = `/api/projects/${projectId}/offers/${offerId}/export.txt`;

  const handleCopyTxt = async () => {
    try {
      const res = await fetch(txtHref, { cache: "no-store" });
      if (!res.ok) return;
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1100);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        {compact ? (
          <button
            type="button"
            aria-label={t.costs.exportButton}
            title={t.costs.exportButton}
            className="pressable h-8 w-8 rounded-full btn-secondary-glass inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="offer-export-trigger"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.costs.exportButton}</span>
          </Button>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="popover-content liquid-glass z-50 w-56 rounded-2xl p-1.5 shadow-xl text-xs focus:outline-none"
        >
          <a
            href={xlsxHref}
            download
            data-testid="export-xlsx-link"
            onClick={() => setOpen(false)}
            className="pressable w-full px-3 py-2.5 rounded-xl font-medium flex items-center gap-2.5 hover:bg-[var(--surface-subtle)] text-[var(--foreground)]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[var(--ok)] shrink-0" />
            <span>{t.costs.exportExcel}</span>
          </a>

          <a
            href={txtHref}
            download
            data-testid="export-txt-link"
            onClick={() => setOpen(false)}
            className="pressable w-full px-3 py-2.5 rounded-xl font-medium flex items-center gap-2.5 hover:bg-[var(--surface-subtle)] text-[var(--foreground)]"
          >
            <FileText className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span>{t.costs.exportTxt}</span>
          </a>

          <div className="my-1 h-px bg-[var(--separator)]" />

          <button
            type="button"
            data-testid="export-copy-txt"
            onClick={handleCopyTxt}
            className="pressable w-full px-3 py-2.5 rounded-xl font-medium flex items-center gap-2.5 hover:bg-[var(--surface-subtle)] text-left cursor-pointer text-[var(--foreground)]"
          >
            {copied ? (
              <Check className="h-4 w-4 text-[var(--ok)] shrink-0" />
            ) : (
              <Copy className="h-4 w-4 text-[var(--muted)] shrink-0" />
            )}
            <span className={copied ? "text-[var(--ok)] font-semibold" : ""}>
              {copied ? t.costs.exportCopied : t.costs.exportCopyTxt}
            </span>
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
