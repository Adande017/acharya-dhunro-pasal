import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, PageChrome, SectionHeading, selectClass, textareaClass } from "@/components/marketplace-ui";
import { buildDesignBriefWhatsAppUrl, DESIGN_PACKAGES, DESIGNER_TEAM } from "@/lib/marketplace";
import { asset } from "@/lib/shop";
import { cn } from "@/lib/utils";

const ANY_DESIGNER = "Any designer";

export function DesignStudioPage({ onHome, onMarketplace }: { onHome: () => void; onMarketplace: () => void }) {
  const [open, setOpen] = useState(false);
  const [pkg, setPkg] = useState(DESIGN_PACKAGES.find((p) => p.popular)?.id ?? DESIGN_PACKAGES[0].id);
  const [designer, setDesigner] = useState(ANY_DESIGNER);
  const [sentUrl, setSentUrl] = useState<string | null>(null);

  function openBrief(opts?: { pkgId?: string; designerName?: string }) {
    if (opts?.pkgId) setPkg(opts.pkgId);
    if (opts?.designerName) setDesigner(opts.designerName);
    setSentUrl(null);
    setOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const chosen = DESIGN_PACKAGES.find((p) => p.id === pkg) ?? DESIGN_PACKAGES[0];
    setSentUrl(
      buildDesignBriefWhatsAppUrl({
        shopName: String(data.get("shop") ?? ""),
        contactName: String(data.get("name") ?? ""),
        phone: String(data.get("phone") ?? ""),
        packageName: `${chosen.name} (${chosen.price})`,
        preferredDesigner: designer,
        brief: String(data.get("brief") ?? ""),
      }),
    );
  }

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <PageChrome
        title="Design Studio"
        onHome={onHome}
        links={[
          { label: "Marketplace", onClick: onMarketplace },
          { label: "Design Studio", onClick: () => window.scrollTo(0, 0), active: true },
        ]}
        action={
          <Button type="button" size="sm" onClick={() => openBrief()}>
            Book
          </Button>
        }
      />

      <main>
        <section className="mx-auto max-w-4xl px-4 pt-16 text-center sm:px-6 sm:pt-24">
          <h1 className="apple-display font-medium text-fg">Packaging that sells on the shelf.</h1>
          <p className="mx-auto mt-5 max-w-xl text-[1.05rem] leading-relaxed text-muted sm:text-lg">
            Pouches, labels, product photos and shop pages for small food makers in Nepal. Tell us what
            you sell and we send a plan and price on WhatsApp.
          </p>
          <div className="mt-8 flex justify-center">
            <Button type="button" size="lg" onClick={() => openBrief()}>
              Start a design brief
            </Button>
          </div>
        </section>

        <div className="mx-auto mt-14 max-w-5xl px-4 sm:px-6">
          <div className="overflow-hidden rounded-[32px] bg-surface-muted shadow-[var(--shadow-border)]">
            <img
              src={asset("marketplace/design-studio.svg")}
              alt="Packaging sketch next to a phone showing a shop page"
              className="mx-auto aspect-[16/9] w-full object-cover"
            />
          </div>
        </div>

        <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
          <SectionHeading title="The team" sub="Four designers. Pick one, or let us choose for your project." />
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
            {DESIGNER_TEAM.map((m) => (
              <article key={m.id} className="flex gap-4 border-t border-border pt-6">
                <span
                  className={cn(
                    "grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-br text-[0.95rem] font-semibold text-white",
                    m.accentClass,
                  )}
                  aria-hidden="true"
                >
                  {m.initials}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[1.1rem] font-semibold">{m.name}</h3>
                  <p className="text-[0.875rem] text-muted">
                    {m.role}, {m.experience}
                  </p>
                  <p className="mt-3 text-[0.9rem] leading-relaxed text-muted">{m.bio}</p>
                  <button
                    type="button"
                    onClick={() => openBrief({ designerName: m.name })}
                    className="mt-3 text-sm font-medium text-primary-text underline-offset-4 hover:underline"
                  >
                    Book {m.name.split(" ")[0]}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <SectionHeading title="Packages" sub="Fixed prices. Printing costs are separate." />
          <div className="grid gap-5 lg:grid-cols-3">
            {DESIGN_PACKAGES.map((p) => (
              <article
                key={p.id}
                className={cn(
                  "flex flex-col rounded-[28px] p-7",
                  p.popular ? "apple-bento-dark" : "apple-bento-light",
                )}
              >
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className="mt-3 text-[2rem] font-semibold tracking-[-0.02em]">{p.price}</p>
                <p className={cn("text-[0.8125rem]", p.popular ? "text-[#faf5e6]/65" : "text-muted")}>
                  Ready in {p.turnaround}
                </p>
                <p className={cn("mt-4 text-[0.9rem] leading-relaxed", p.popular ? "text-[#faf5e6]/80" : "text-muted")}>
                  {p.summary}
                </p>
                <ul className="mt-5 grid flex-1 content-start gap-2.5 text-[0.875rem]">
                  {p.deliverables.map((d) => (
                    <li key={d} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      {d}
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  className="mt-7"
                  variant={p.popular ? "default" : "outline"}
                  onClick={() => openBrief({ pkgId: p.id })}
                >
                  Choose {p.name}
                </Button>
              </article>
            ))}
          </div>
        </section>
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[min(30rem,calc(100vw-2rem))]">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Design brief</DialogTitle>
            <DialogDescription>We reply on WhatsApp with a plan and price.</DialogDescription>
          </DialogHeader>
          {sentUrl ? (
            <div className="grid gap-4 text-center">
              <p className="text-sm text-muted">Your brief is ready. Send it on WhatsApp to finish.</p>
              <Button asChild>
                <a href={sentUrl} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-4">
              <Field id="brief-shop" label="Shop or brand">
                <Input id="brief-shop" name="shop" required maxLength={80} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="brief-name" label="Your name">
                  <Input id="brief-name" name="name" required maxLength={80} />
                </Field>
                <Field id="brief-phone" label="Phone">
                  <Input id="brief-phone" name="phone" type="tel" inputMode="tel" required maxLength={24} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="brief-pkg" label="Package">
                  <select id="brief-pkg" className={selectClass} value={pkg} onChange={(e) => setPkg(e.target.value)}>
                    {DESIGN_PACKAGES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="brief-designer" label="Designer">
                  <select id="brief-designer" className={selectClass} value={designer} onChange={(e) => setDesigner(e.target.value)}>
                    <option>{ANY_DESIGNER}</option>
                    {DESIGNER_TEAM.map((m) => (
                      <option key={m.id}>{m.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field id="brief-text" label="What do you need?">
                <textarea id="brief-text" name="brief" maxLength={220} className={textareaClass} />
              </Field>
              <Button type="submit">Continue</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
