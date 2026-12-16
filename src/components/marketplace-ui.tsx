import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { asset } from "@/lib/shop";
import { cn } from "@/lib/utils";

/** Shared Apple-style chrome and form helpers for the Marketplace and Design Studio pages. */
export function PageChrome({
  title,
  onHome,
  links,
  action,
}: {
  title: string;
  onHome: () => void;
  links?: { label: string; onClick: () => void; active?: boolean }[];
  action?: ReactNode;
}) {
  return (
    <header className="apple-chrome sticky top-0 z-40">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <button type="button" onClick={onHome} className="flex min-w-0 items-center gap-2.5 text-left">
          <img
            src={asset("brand/acharya-dhunro-pasal-logo.png")}
            alt=""
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-full object-cover"
          />
          <span className="truncate text-[0.95rem] font-semibold tracking-[-0.01em]">{title}</span>
        </button>
        {links && (
          <nav className="hidden items-center gap-1 rounded-full bg-surface-muted p-1 sm:flex" aria-label="Sections">
            {links.map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={link.onClick}
                aria-current={link.active ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-1.5 text-[0.8125rem] font-medium transition-colors duration-150",
                  link.active ? "bg-surface text-fg shadow-[var(--shadow-border)]" : "text-muted hover:text-fg",
                )}
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={onHome}>
            <ArrowLeft />
            <span className="hidden sm:inline">Home</span>
          </Button>
          {action}
        </div>
      </div>
    </header>
  );
}

export function SectionHeading({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-xl">
        <h2 className="apple-heading text-[2rem] font-medium text-fg sm:text-[2.5rem]">{title}</h2>
        {sub && <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-[0.8125rem] text-muted">
        {label}
      </Label>
      {children}
    </div>
  );
}

export const selectClass =
  "h-11 w-full rounded-xl bg-surface-muted px-3 text-sm text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const textareaClass =
  "min-h-24 w-full rounded-xl bg-surface-muted px-3 py-2.5 text-sm text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring";
