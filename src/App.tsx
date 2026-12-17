import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { AboutPage } from "./components/about-page";
import { AuthPage } from "./components/auth-page";
import { CommunityPage } from "./components/community-page";
import { DesignStudioPage } from "./components/design-studio-page";
import { DownloadPage } from "./components/download-page";
import { GamePage, type OrderClaimPayload } from "./components/game-page";
import { MarketplacePage } from "./components/marketplace-page";
import { OrderPage } from "./components/order-page";
import { PasalAssistant } from "./components/pasal-assistant";
import { ProductsPage } from "./components/products-page";
import { RiderPortalPage } from "./components/rider-portal-page";
import { ShopPage } from "./components/shop-page";
import { VendorPortalPage } from "./components/vendor-portal-page";
import { ARCADE_UPDATE_EVENT, readArcadeState } from "./lib/arcade";
import type { CommercialProduct } from "./lib/marketplace";
import { SHOP, type PackId } from "./lib/shop";
import {
  APP_LINK_AUTH_CALLBACK_URL,
  isNativeAndroidApp,
  supabase,
} from "./lib/supabase";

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
  const [ownerAccess, setOwnerAccess] = useState(false);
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
  const [showRider, setShowRider] = useState(() => window.location.hash === "#rider");
  const [showMarketplace, setShowMarketplace] = useState(
    () => window.location.hash === "#marketplace" || window.location.hash === "#shops",
  );
  const [showDesignStudio, setShowDesignStudio] = useState(
    () => window.location.hash === "#studio" || window.location.hash === "#designers",
  );
  const [showSellerPortal, setShowSellerPortal] = useState(
    () => window.location.hash === "#sellers" || window.location.hash === "#vendor",
  );
  const [selectedPack, setSelectedPack] = useState<PackId>("snack");
  const [claimedOrder, setClaimedOrder] = useState<OrderClaimPayload | null>(null);
  const [commercialOrder, setCommercialOrder] = useState<CommercialProduct | null>(null);
  const [arcadePoints, setArcadePoints] = useState(() => readArcadeState().points);
  const [notice, setNotice] = useState("");
  const [webCallbackCode, setWebCallbackCode] = useState<string | null>(null);
  const prevUserIdRef = useRef<string | null>(null);
  const showAuthRef = useRef(showAuth);
  showAuthRef.current = showAuth;

  // 1) Web fallback when /auth-callback?code=... opens in a browser tab instead of being intercepted by Android Verified App Links
  useEffect(() => {
    if (isNativeAndroidApp()) return;
    const isCallbackPath = window.location.pathname.replace(/\/+$/, "").endsWith("/auth-callback");
    if (!isCallbackPath) return;

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const errDesc = params.get("error_description") ?? params.get("error");

    if (errDesc) {
      setNotice(`Google sign-in was cancelled or failed: ${errDesc}`);
      window.history.replaceState(null, "", import.meta.env.BASE_URL || "/");
      return;
    }

    if (code) {
      setWebCallbackCode(code);
      // Clean sensitive query params from browser history immediately
      window.history.replaceState(null, "", import.meta.env.BASE_URL || "/");
    }
  }, []);

  // 2) Native Android APK listener: receive ONLY one-time PKCE authorization code via Verified App Link (never raw tokens!)
  useEffect(() => {
    if (!supabase || !isNativeAndroidApp()) return;
    const client = supabase;

    async function applyNativeAuthPayload(rawPayload: string) {
      if (!rawPayload) return;
      let code = "";
      let errorMsg = "";

      try {
        const parsed = JSON.parse(rawPayload) as {
          code?: string;
          error?: string;
          errorDescription?: string;
        };
        code = typeof parsed.code === "string" ? parsed.code.trim() : "";
        errorMsg =
          typeof parsed.errorDescription === "string" && parsed.errorDescription
            ? parsed.errorDescription
            : typeof parsed.error === "string"
              ? parsed.error
              : "";
      } catch {
        // Fallback if plain query string was passed
        const params = new URLSearchParams(
          rawPayload.includes("?") ? rawPayload.slice(rawPayload.indexOf("?") + 1) : rawPayload,
        );
        code = params.get("code")?.trim() ?? "";
        errorMsg = params.get("error_description") ?? params.get("error") ?? "";
      }

      if (errorMsg) {
        setNotice(`Google sign-in was cancelled or could not complete: ${errorMsg}`);
        return;
      }
      if (!code) return;

      try {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          setNotice(`Could not finish Google sign-in: ${error.message}`);
        } else {
          setNotice("");
          setShowAuth(false);
        }
      } catch (err: unknown) {
        setNotice(err instanceof Error ? err.message : "Could not finish Google sign-in.");
      }
    }

    const w = window as unknown as {
      __onNativeAuthCallback?: (payload: string) => void;
      AndroidApp?: { consumePendingAuthCode?: () => string };
    };
    w.__onNativeAuthCallback = (payload: string) => {
      void applyNativeAuthPayload(payload);
    };

    const pendingPayload = w.AndroidApp?.consumePendingAuthCode?.();
    if (pendingPayload) {
      void applyNativeAuthPayload(pendingPayload);
    }

    return () => {
      delete w.__onNativeAuthCallback;
    };
  }, []);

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
      const nextUserId = session?.user?.id ?? null;
      const prevUserId = prevUserIdRef.current;
      const userChanged = nextUserId !== prevUserId;
      prevUserIdRef.current = nextUserId;
      setUser(session?.user ?? null);

      if (event === "PASSWORD_RECOVERY") {
        setRecoveringPassword(true);
        setShowAuth(true);
      } else if (event === "SIGNED_OUT") {
        setInventoryAccess(false);
        setOwnerAccess(false);
        setRecoveringPassword(false);
        setShowCommunity(false);
        setShowInventory(false);
        if (window.location.hash === "#community" || window.location.hash === "#inventory") {
          window.history.replaceState(null, "", "#top");
        }
      } else if (event === "SIGNED_IN" && session) {
        if (userChanged) {
          setInventoryAccess(null);
          setOwnerAccess(false);
        }
        setRecoveringPassword(false);
        // Only redirect to home/inventory when actively completing sign-in from AuthPage
        // (never hijack active pages or reset staff state on tab-switch session refresh)
        if (showAuthRef.current || window.location.hash === "#account" || window.location.hash === "#login") {
          setShowAuth(false);
          setShowGames(false);
          setShowOrder(false);
          setShowDownload(false);
          setShowMarketplace(false);
          setShowDesignStudio(false);
          setShowSellerPortal(false);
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
          prevUserIdRef.current = data.session?.user?.id ?? null;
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
      setOwnerAccess(false);
      return;
    }

    let active = true;
    setInventoryAccess(null);
    setOwnerAccess(false);
    void (async () => {
      try {
        const [staffResult, ownerResult] = await Promise.all([
          supabase.rpc("is_inventory_staff"),
          supabase.rpc("is_inventory_owner"),
        ]);
        if (!active) return;
        if (staffResult.error) {
          setInventoryAccess(false);
          setOwnerAccess(false);
          setNotice("Staff access could not be verified. Please try again later.");
          return;
        }
        setInventoryAccess(Boolean(staffResult.data));
        setOwnerAccess(Boolean(!ownerResult.error && ownerResult.data));
      } catch {
        if (!active) return;
        setInventoryAccess(false);
        setOwnerAccess(false);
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
      setShowRider(window.location.hash === "#rider");
      setShowMarketplace(
        window.location.hash === "#marketplace" || window.location.hash === "#shops",
      );
      setShowDesignStudio(
        window.location.hash === "#studio" || window.location.hash === "#designers",
      );
      setShowSellerPortal(
        window.location.hash === "#sellers" || window.location.hash === "#vendor",
      );
      setShowCommunity(window.location.hash === "#community");
      setShowAuth(window.location.hash === "#account" || window.location.hash === "#login");
    }

    window.addEventListener("popstate", syncPageFromUrl);
    return () => window.removeEventListener("popstate", syncPageFromUrl);
  }, []);

  function navigateTo(
    page: "shop" | "community" | "products" | "marketplace" | "studio" | "sellers" | "about" | "inventory" | "games" | "order" | "download" | "rider" | "account",
  ) {
    const hash =
      page === "games"
        ? "#games"
        : page === "order"
          ? "#order"
          : page === "download"
            ? "#download"
            : page === "marketplace"
              ? "#marketplace"
              : page === "studio"
                ? "#studio"
                : page === "sellers"
                  ? "#sellers"
                  : page === "rider"
                  ? "#rider"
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
    setShowMarketplace(page === "marketplace");
    setShowDesignStudio(page === "studio");
    setShowSellerPortal(page === "sellers");
    setShowAbout(page === "about");
    setShowOrder(page === "order");
    setShowDownload(page === "download");
    setShowGames(page === "games");
    setShowRider(page === "rider");
    setShowAuth(page === "account");
    window.scrollTo(0, 0);
  }

  function openOrder(pack?: PackId) {
    setCommercialOrder(null);
    if (pack) {
      setSelectedPack(pack);
      setClaimedOrder(null);
    }
    navigateTo("order");
  }

  function openCommercialOrder(product: CommercialProduct) {
    setClaimedOrder(null);
    setCommercialOrder(product);
    navigateTo("order");
  }

  async function cancelPasswordRecovery(returnToLogin = false) {
    setRecoveringPassword(false);
    if (supabase && user) {
      await supabase.auth.signOut().catch(() => {});
    }
    navigateTo(returnToLogin ? "account" : "shop");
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

  if (webCallbackCode) {
    const verifiedAppLink = `${APP_LINK_AUTH_CALLBACK_URL}?code=${encodeURIComponent(webCallbackCode)}`;
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center text-fg">
        <div className="max-w-sm rounded-3xl bg-surface p-7 shadow-[var(--shadow-border)]">
          <p className="text-xs font-semibold tracking-[0.16em] text-emerald-700 uppercase">
            Google Sign-in Complete
          </p>
          <h1 className="mt-2 font-display text-2xl font-medium">
            Returning to {SHOP.name}…
          </h1>
          <p className="mt-2 text-sm text-muted">
            Tap below to return to the installed Android app and finish signing in securely.
          </p>
          <a
            href={verifiedAppLink}
            className="download-apk-btn mt-5 w-full justify-center py-3 text-sm"
          >
            Open Acharya Dhunro Pasal App
          </a>
          <button
            type="button"
            onClick={() => setWebCallbackCode(null)}
            className="mt-3 text-xs font-medium text-muted underline underline-offset-4 hover:text-fg"
          >
            Continue on website instead
          </button>
        </div>
      </main>
    );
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
        user={user}
        onSignIn={() => navigateTo("account")}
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

  const assistantOverlay = (
    <PasalAssistant
      onNavigate={(target) => {
        if (target === "order") openOrder();
        else navigateTo(target);
      }}
    />
  );

  if (showDownload) {
    return (
      <>
        <DownloadPage
          onHome={() => navigateTo("shop")}
          onOrder={() => openOrder()}
          onGames={() => navigateTo("games")}
        />
        {assistantOverlay}
      </>
    );
  }

  if (showRider) {
    return (
      <>
        <RiderPortalPage
          user={user}
          onHome={() => navigateTo("shop")}
          onSignOut={user ? signOut : undefined}
        />
        {assistantOverlay}
      </>
    );
  }

  if (showMarketplace) {
    return (
      <>
        <MarketplacePage
          onHome={() => navigateTo("shop")}
          onDesignStudio={() => navigateTo("studio")}
          onOrderDhungro={() => openOrder()}
          onOrderCommercialProduct={openCommercialOrder}
          onSellerPortal={() => navigateTo("sellers")}
        />
        {assistantOverlay}
      </>
    );
  }

  if (showSellerPortal) {
    return (
      <>
        <VendorPortalPage
          onHome={() => navigateTo("shop")}
          onMarketplace={() => navigateTo("marketplace")}
        />
        {assistantOverlay}
      </>
    );
  }

  if (showDesignStudio) {
    return (
      <DesignStudioPage
        onHome={() => navigateTo("shop")}
        onMarketplace={() => navigateTo("marketplace")}
      />
    );
  }

  if (showOrder) {
    return (
      <>
        <OrderPage
          initialPack={selectedPack}
          claimedOrder={claimedOrder}
          onClearClaimedOrder={() => setClaimedOrder(null)}
          commercialProduct={commercialOrder}
          onClearCommercialProduct={() => setCommercialOrder(null)}
          onHome={() => navigateTo("shop")}
          onProducts={() => navigateTo("products")}
          onMarketplace={() => navigateTo("marketplace")}
          onGames={() => navigateTo("games")}
        />
        {assistantOverlay}
      </>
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
            isOwner={ownerAccess}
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
        <>
          <ProductsPage
            onHome={() => navigateTo("shop")}
            onOrder={(pack) => openOrder(pack)}
            onMarketplace={() => navigateTo("marketplace")}
            onDesignStudio={() => navigateTo("studio")}
          />
          {assistantOverlay}
        </>
      );
    }

    if (showAbout) {
      return (
        <>
          <AboutPage
            onHome={() => navigateTo("shop")}
            onProducts={() => navigateTo("products")}
            onMarketplace={() => navigateTo("marketplace")}
            onDesignStudio={() => navigateTo("studio")}
            onCommunity={() => navigateTo("community")}
          />
          {assistantOverlay}
        </>
      );
    }

    return (
      <>
        <ShopPage
          arcadePoints={arcadePoints}
          onOrder={openOrder}
          onDownload={() => navigateTo("download")}
          onGames={() => navigateTo("games")}
          onRider={() => navigateTo("rider")}
          onProducts={() => navigateTo("products")}
          onMarketplace={() => navigateTo("marketplace")}
          onDesignStudio={() => navigateTo("studio")}
          onSellerPortal={() => navigateTo("sellers")}
          onAbout={() => navigateTo("about")}
          onCommunity={() => navigateTo("community")}
          onSignOut={signOut}
          onInventory={inventoryAccess ? () => navigateTo("inventory") : undefined}
          accountNotice={notice}
        />
        {assistantOverlay}
      </>
    );
  }

  // Signed-out visitors only see AuthPage if they explicitly opened Account/Sign-in, Staff Inventory, or Password Recovery
  if (showAuth || showInventory || recoveringPassword) {
    return (
      <AuthPage
        onContinue={() => {
          if (recoveringPassword) {
            void cancelPasswordRecovery(false);
          } else {
            navigateTo("shop");
          }
        }}
        onCancelRecovery={() => void cancelPasswordRecovery(true)}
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
      <>
        <ProductsPage
          onHome={() => navigateTo("shop")}
          onOrder={(pack) => openOrder(pack)}
          onMarketplace={() => navigateTo("marketplace")}
          onDesignStudio={() => navigateTo("studio")}
        />
        {assistantOverlay}
      </>
    );
  }

  if (showAbout) {
    return (
      <>
        <AboutPage
          onHome={() => navigateTo("shop")}
          onProducts={() => navigateTo("products")}
          onMarketplace={() => navigateTo("marketplace")}
          onDesignStudio={() => navigateTo("studio")}
          onCommunity={user ? () => navigateTo("community") : undefined}
          onAccount={user ? undefined : () => navigateTo("account")}
        />
        {assistantOverlay}
      </>
    );
  }

  return (
    <>
      <ShopPage
        arcadePoints={arcadePoints}
        onOrder={openOrder}
        onDownload={() => navigateTo("download")}
        onGames={() => navigateTo("games")}
        onRider={() => navigateTo("rider")}
        onProducts={() => navigateTo("products")}
        onMarketplace={() => navigateTo("marketplace")}
        onDesignStudio={() => navigateTo("studio")}
        onAbout={() => navigateTo("about")}
        onCommunity={user ? () => navigateTo("community") : undefined}
        onAccount={user ? undefined : () => navigateTo("account")}
        onSignOut={user ? signOut : undefined}
        onStaffLogin={!user ? () => navigateTo("inventory") : undefined}
        accountNotice={notice}
      />
      {assistantOverlay}
    </>
  );
}
