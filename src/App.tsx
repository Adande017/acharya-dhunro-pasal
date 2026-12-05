import { lazy, Suspense, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { AboutPage } from "./components/about-page";
import { AuthPage } from "./components/auth-page";
import { CommunityPage } from "./components/community-page";
import { DownloadPage } from "./components/download-page";
import { GamePage, type OrderClaimPayload } from "./components/game-page";
import { OrderPage } from "./components/order-page";
import { ProductsPage } from "./components/products-page";
import { ShopPage } from "./components/shop-page";
import { ARCADE_UPDATE_EVENT, readArcadeState } from "./lib/arcade";
import { SHOP, type PackId } from "./lib/shop";
import { supabase } from "./lib/supabase";

const InventoryPage = lazy(() =>
  import("./components/inventory-page").then((module) => ({
    default: module.InventoryPage,
  })),
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  // Always open on the Main Home Page first; Sign-in only opens when the user clicks Account/Staff Sign-in
  const [showAuth, setShowAuth] = useState(
    () => window.location.hash === "#account" || window.location.hash === "#login",
  );
  const [authReady, setAuthReady] = useState(false);
  const [inventoryAccess, setInventoryAccess] = useState<boolean | null>(null);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  // Community is a side destination — only open when explicitly navigated to (#community)
  const [showCommunity, setShowCommunity] = useState(
    () => window.location.hash === "#community",
  );
  const [showInventory, setShowInventory] = useState(
    () => window.location.hash === "#inventory",
  );
  const [showProducts, setShowProducts] = useState(
    () => window.location.hash === "#products",
  );
  const [showAbout, setShowAbout] = useState(
    () => window.location.hash === "#about",
  );
  const [showOrder, setShowOrder] = useState(() => window.location.hash === "#order");
  const [showDownload, setShowDownload] = useState(() => window.location.hash === "#download");
  const [showGames, setShowGames] = useState(() => window.location.hash === "#games");
  const [selectedPack, setSelectedPack] = useState<PackId>("snack");
  const [claimedOrder, setClaimedOrder] = useState<OrderClaimPayload | null>(null);
  const [arcadePoints, setArcadePoints] = useState(() => readArcadeState().points);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const syncPoints = () => setArcadePoints(readArcadeState().points);
    window.addEventListener(ARCADE_UPDATE_EVENT, syncPoints);
    window.addEventListener("storage", syncPoints);
    return () => {
      window.removeEventListener(ARCADE_UPDATE_EVENT, syncPoints);
      window.removeEventListener("storage", syncPoints);
    };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    const readyFallback = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 4000);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveringPassword(true);
        setShowAuth(true);
      } else if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setInventoryAccess(session ? null : false);
        setRecoveringPassword(false);
        if (session) {
          setShowAuth(false);
          setShowGames(false);
          setShowOrder(false);
          setShowDownload(false);
          if (window.location.hash === "#inventory") {
            setShowCommunity(false);
            setShowInventory(true);
            setShowProducts(false);
            setShowAbout(false);
          } else {
            // Land on the Main Home Page after sign-in (never hijack into Community)
            setShowCommunity(false);
            setShowInventory(false);
            setShowProducts(false);
            setShowAbout(false);
            if (window.location.hash && window.location.hash !== "#top") {
              window.history.replaceState(null, "", "#top");
            }
          }
        }
      }
      setAuthReady(true);
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setNotice("We couldn’t restore your sign-in. Please log in again.");
        } else {
          setUser(data.session?.user ?? null);
        }
        setAuthReady(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setNotice(
          error instanceof Error
            ? `We couldn’t restore your sign-in: ${error.message}`
            : "We couldn’t restore your sign-in. Please try again.",
        );
        setAuthReady(true);
      });

    return () => {
      active = false;
      window.clearTimeout(readyFallback);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || !supabase) {
      setInventoryAccess(false);
      return;
    }

    let active = true;
    setInventoryAccess(null);
    void (async () => {
      try {
        const { data, error } = await supabase.rpc("is_inventory_staff");
        if (!active) return;
        if (error) {
          setInventoryAccess(false);
          setNotice("Staff access could not be verified. Please try again later.");
          return;
        }
        setInventoryAccess(data);
      } catch {
        if (!active) return;
        setInventoryAccess(false);
        setNotice("Staff access could not be verified. Please try again later.");
      }
    })();

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    function syncPageFromUrl() {
      setShowProducts(window.location.hash === "#products");
      setShowAbout(window.location.hash === "#about");
      setShowInventory(window.location.hash === "#inventory");
      setShowOrder(window.location.hash === "#order");
      setShowDownload(window.location.hash === "#download");
      setShowGames(window.location.hash === "#games");
      setShowCommunity(window.location.hash === "#community");
      setShowAuth(window.location.hash === "#account" || window.location.hash === "#login");
    }

    window.addEventListener("popstate", syncPageFromUrl);
    return () => window.removeEventListener("popstate", syncPageFromUrl);
  }, []);

  function navigateTo(
    page: "shop" | "community" | "products" | "about" | "inventory" | "games" | "order" | "download" | "account",
  ) {
    const hash =
      page === "games"
        ? "#games"
        : page === "order"
          ? "#order"
          : page === "download"
            ? "#download"
            : page === "community"
              ? "#community"
              : page === "inventory"
                ? "#inventory"
                : page === "products"
                  ? "#products"
                  : page === "about"
                    ? "#about"
                    : page === "account"
                      ? "#account"
                      : "#top";
    if (window.location.hash !== hash) {
      window.history.pushState(null, "", hash);
    }
    setShowCommunity(page === "community");
    setShowInventory(page === "inventory");
    setShowProducts(page === "products");
    setShowAbout(page === "about");
    setShowOrder(page === "order");
    setShowDownload(page === "download");
    setShowGames(page === "games");
    setShowAuth(page === "account");
    window.scrollTo(0, 0);
  }

  function openOrder(pack?: PackId) {
    if (pack) setSelectedPack(pack);
    navigateTo("order");
  }

  async function signOut() {
    if (!supabase) {
      setNotice("Sign-in is not configured yet. You can continue browsing as a guest.");
      return;
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setNotice("We couldn’t sign you out. Please try again.");
        return;
      }
      setNotice("");
    } catch (error: unknown) {
      setNotice(
        error instanceof Error
          ? `We couldn’t sign you out: ${error.message}`
          : "We couldn’t sign you out. Please try again.",
      );
    }
  }

  if (!authReady) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-6 text-sm text-muted">
        Restoring your sign-in…
      </main>
    );
  }

  if (showGames) {
    return (
      <GamePage
        onHome={() => navigateTo("shop")}
        onShop={() => openOrder()}
        onClaimOrder={(payload) => {
          setSelectedPack(payload.packId);
          setClaimedOrder(payload);
          navigateTo("order");
        }}
      />
    );
  }

  if (showDownload) {
    return (
      <DownloadPage
        onHome={() => navigateTo("shop")}
        onOrder={() => openOrder()}
        onGames={() => navigateTo("games")}
      />
    );
  }

  if (showOrder) {
    return (
      <OrderPage
        initialPack={selectedPack}
        claimedOrder={claimedOrder}
        onClearClaimedOrder={() => setClaimedOrder(null)}
        onHome={() => navigateTo("shop")}
        onProducts={() => navigateTo("products")}
        onGames={() => navigateTo("games")}
      />
    );
  }

  if (user && !recoveringPassword) {
    if (showInventory && inventoryAccess === null) {
      return (
        <main className="grid min-h-dvh place-items-center bg-bg px-6 text-sm text-muted">
          Checking staff access…
        </main>
      );
    }

    if (showInventory && !inventoryAccess) {
      return (
        <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center text-fg">
          <div className="max-w-md">
            <h1 className="font-display text-3xl font-semibold">Staff access required</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              This account is not approved for inventory. Ask the shop owner to add your email, then sign in again.
            </p>
            <button
              type="button"
              onClick={() => navigateTo("shop")}
              className="mt-6 rounded-xl bg-accent px-5 py-3 text-sm font-medium text-accent-foreground"
            >
              Back to shop
            </button>
          </div>
        </main>
      );
    }

    if (showInventory && inventoryAccess) {
      return (
        <Suspense
          fallback={
            <main className="grid min-h-dvh place-items-center bg-bg px-6 text-sm text-muted">
              Opening inventory…
            </main>
          }
        >
          <InventoryPage
            onShop={() => navigateTo("shop")}
            onSignOut={signOut}
            isOwner={user.email?.toLowerCase() === SHOP.email.toLowerCase()}
          />
        </Suspense>
      );
    }

    if (showCommunity) {
      return (
        <CommunityPage
          user={user}
          onShop={() => navigateTo("shop")}
          onSignOut={signOut}
        />
      );
    }

    if (showProducts) {
      return (
        <ProductsPage
          onHome={() => navigateTo("shop")}
          onOrder={(pack) => openOrder(pack)}
        />
      );
    }

    if (showAbout) {
      return (
        <AboutPage
          onHome={() => navigateTo("shop")}
          onProducts={() => navigateTo("products")}
          onCommunity={() => navigateTo("community")}
        />
      );
    }

    return (
      <ShopPage
        arcadePoints={arcadePoints}
        onOrder={openOrder}
        onDownload={() => navigateTo("download")}
        onGames={() => navigateTo("games")}
        onProducts={() => navigateTo("products")}
        onAbout={() => navigateTo("about")}
        onCommunity={() => navigateTo("community")}
        onSignOut={signOut}
        onStaffLogin={() => navigateTo("inventory")}
        onInventory={inventoryAccess ? () => navigateTo("inventory") : undefined}
        accountNotice={notice}
      />
    );
  }

  // Signed-out visitors only see AuthPage if they explicitly opened Account/Sign-in, Staff Inventory, or Password Recovery
  if (showAuth || showInventory || recoveringPassword) {
    return (
      <AuthPage
        onContinue={() => navigateTo("shop")}
        onGames={() => navigateTo("games")}
        arcadePoints={arcadePoints}
        onStaffLogin={() => navigateTo("inventory")}
        onCustomerLogin={() => navigateTo("account")}
        staffLogin={showInventory}
        initialNotice={notice}
        recoveringPassword={recoveringPassword}
        onPasswordChanged={() => {
          setRecoveringPassword(false);
          setShowAuth(false);
          setNotice("");
          navigateTo("shop");
        }}
      />
    );
  }

  if (showProducts) {
    return (
      <ProductsPage
        onHome={() => navigateTo("shop")}
        onOrder={(pack) => openOrder(pack)}
      />
    );
  }

  if (showAbout) {
    return (
      <AboutPage
        onHome={() => navigateTo("shop")}
        onProducts={() => navigateTo("products")}
        onCommunity={user ? () => navigateTo("community") : undefined}
        onAccount={user ? undefined : () => navigateTo("account")}
      />
    );
  }

  return (
    <ShopPage
      arcadePoints={arcadePoints}
      onOrder={openOrder}
      onDownload={() => navigateTo("download")}
      onGames={() => navigateTo("games")}
      onProducts={() => navigateTo("products")}
      onAbout={() => navigateTo("about")}
      onCommunity={user ? () => navigateTo("community") : undefined}
      onAccount={user ? undefined : () => navigateTo("account")}
      onSignOut={user ? signOut : undefined}
      onStaffLogin={!user ? () => navigateTo("inventory") : undefined}
      accountNotice={notice}
    />
  );
}
