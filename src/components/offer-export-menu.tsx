"use client";

import * as Popover from "@radix-ui/react-popover";
import { Check, Copy, Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/sheet";
import { Button, Textarea } from "@/components/ui";
import type { Dictionary } from "@/i18n";

/**
 * Synchronously copies plain text during a direct user tap gesture.
 * Works on iOS Safari & iOS Home Screen PWAs over plain HTTP (non-HTTPS LAN IPs
 * like http://192.168.x.x where `navigator.clipboard` is undefined!), as well as
 * modern desktop/HTTPS browsers.
 */
function copyTextToClipboardSync(text: string, container: HTMLElement): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "0";
  ta.style.left = "0";
  ta.style.width = "2em";
  ta.style.height = "2em";
  ta.style.padding = "0";
  ta.style.border = "none";
  ta.style.outline = "none";
  ta.style.boxShadow = "none";
  ta.style.background = "transparent";
  ta.style.opacity = "0.01";
  ta.style.fontSize = "16px"; // Prevents iOS Safari auto-zoom

  container.appendChild(ta);
  ta.focus({ preventScroll: true });
  ta.select();
  ta.setSelectionRange(0, text.length);

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  container.removeChild(ta);

  if (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof navigator !== "undefined" &&
    navigator.clipboard?.writeText
  ) {
    void navigator.clipboard.writeText(text).catch(() => {});
    ok = true;
  }

  return ok;
}

export function OfferExportMenu({
  projectId,
  offerId,
  exportTxt,
  compact = false,
  t,
}: {
  projectId: string;
  offerId: string;
  /** Pre-rendered text breakdown so iOS Safari can copy synchronously inside the tap gesture without async fetch! */
  exportTxt: string;
  compact?: boolean;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fallbackPreviewOpen, setFallbackPreviewOpen] = useState(false);

  const xlsxHref = `/api/projects/${projectId}/offers/${offerId}/export.xlsx`;
  const txtHref = `/api/projects/${projectId}/offers/${offerId}/export.txt`;

  const handleCopyTxt = (e: React.MouseEvent<HTMLButtonElement>) => {
    const container = e.currentTarget.parentElement ?? document.body;
    const ok = copyTextToClipboardSync(exportTxt, container);
    if (ok) {
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1000);
    } else {
      setOpen(false);
      setFallbackPreviewOpen(true);
    }
  };

  return (
    <>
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

      {/* Fallback manual-copy sheet if a locked-down browser ever blocks programmatic copy */}
      <Sheet
        open={fallbackPreviewOpen}
        onOpenChange={setFallbackPreviewOpen}
        title={t.costs.exportCopyTxt}
      >
        <div className="space-y-3">
          <Textarea
            readOnly
            rows={12}
            value={exportTxt}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono text-xs"
          />
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setFallbackPreviewOpen(false)}
            >
              {t.common.close}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
