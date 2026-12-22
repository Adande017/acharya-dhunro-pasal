import { ArrowLeft, ArrowUpRight, Flame, MapPin, Palette, Store, Users, Wheat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { asset, SHOP, telHref } from "@/lib/shop";

const DETAILS = [
  {
    category: "Our pasal",
    title: "Made in Bharatpur-15, Mangalpur for teatime.",
    description:
      "Acharya Dhungro Pasal puffs fresh Corn Puff Pipes on pre-order for families, gatherings, and neighborhood shops around Bharatpur-15, Mangalpur.",
    icon: Store,
  },
  {
    category: "Ingredients",
    title: "Traditional, non-hybrid maize.",
    description:
      "We puff local traditional maize into light golden pipes with an even crunch.",
    icon: Wheat,
  },
  {
    category: "Small batches",
    title: "Puffed fresh every run.",
    description:
      "Keeping batches small helps the pipes stay crisp. Pick a bag for home, a larger pack for a gathering, or sacks for your kirana.",
    icon: Flame,
  },
  {
    category: "Community",
    title: "Local regulars and friends.",
    description:
      "Sign in to set up a profile, share updates with other members, and message friends.",
    icon: Users,
  },
  {
    category: "Partner Shops",
    title: "Other local shops selling inside Dhungro Pasal.",
    description:
      "We opened our digital shelves to verified Kathmandu shops — from commercial spice cases and Ilam tea to retail kraft packaging.",
    icon: Store,
  },
  {
    category: "Designer Team",
    title: "Pasal Design Studio for commercial brands.",
    description:
      "Our in-house packaging designers, storefront UI specialists, and product photographers help partner shops launch shelf-ready goods.",
    icon: Palette,
  },
  {
    category: "Ordering",
    title: "Call first, pay after confirmation.",
    description:
      "Send an order online or call us. We confirm pickup or delivery first, then share payment details.",
    icon: MapPin,
  },
] as const;

export function AboutPage({
  onHome,
  onProducts,
  onMarketplace,
  onDesignStudio,
  onCommunity,
  onAccount,
}: {
  onHome: () => void;
  onProducts: () => void;
  onMarketplace?: () => void;
  onDesignStudio?: () => void;
  onCommunity?: () => void;
  onAccount?: () => void;
}) {
  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <header className="apple-chrome sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <button
            type="button"
            onClick={onHome}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <img
              src={asset("brand/acharya-dhunro-pasal-logo.png")}
              alt=""
              width={36}
              height={36}
              className="media size-8 shrink-0 rounded-full object-cover sm:size-9"
            />
            <span className="truncate font-display text-[1.02rem] font-medium tracking-[-0.02em] sm:text-lg">
              {SHOP.name}
            </span>
          </button>
          <div className="flex items-center gap-2">
            {onAccount && (
              <Button type="button" variant="ghost" size="sm" onClick={onAccount}>
                Account
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={onHome}>
              <ArrowLeft />
              Home
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-col gap-6 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
                About the pasal
              </p>
              <h1 className="apple-heading mt-2 text-3xl font-medium sm:text-4xl">
                About {SHOP.name}.
              </h1>
              <p className="mt-3 max-w-xl text-muted">
                How we make our Dhungro, what goes into each batch, and how ordering works.
              </p>
            </div>
            <Button type="button" onClick={onProducts}>
              Browse products
              <ArrowUpRight />
            </Button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {DETAILS.map((detail) => {
              const Icon = detail.icon;
              return (
                <article key={detail.category} className="apple-card p-6 sm:p-7">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-bg text-primary shadow-[var(--shadow-border)]">
                    <Icon className="size-5" />
                  </div>
                  <p className="mt-6 text-[0.7rem] font-semibold tracking-[0.14em] text-subtle uppercase">
                    {detail.category}
                  </p>
                  <h2 className="apple-heading mt-2 text-xl font-medium sm:text-2xl">
                    {detail.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{detail.description}</p>
                </article>
              );
            })}
          </div>

          <div className="apple-card mt-6 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] text-muted uppercase">
                Questions or ready to order?
              </p>
              <p className="mt-2 font-display text-xl font-medium tracking-tight">
                We’d love to hear from you.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {onMarketplace && (
                <Button type="button" variant="outline" onClick={onMarketplace}>
                  <Store />
                  Partner Shops
                </Button>
              )}
              {onDesignStudio && (
                <Button type="button" variant="outline" onClick={onDesignStudio}>
                  <Palette />
                  Designer Team
                </Button>
              )}
              {onCommunity && (
                <Button type="button" variant="outline" onClick={onCommunity}>
                  <Users />
                  Community
                </Button>
              )}
              <Button asChild>
                <a href={telHref}>
                  Call {SHOP.phoneDisplay}
                  <ArrowUpRight />
                </a>
              </Button>
              {onAccount && (
                <Button type="button" variant="outline" onClick={onAccount}>
                  Join the community
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
