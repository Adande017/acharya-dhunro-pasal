import { APP_DOWNLOAD, PACKS, sanitizeLine, SHOP } from "./shop";
import { getSupabaseAnonKey, getSupabaseFunctionsUrl } from "./supabase";

export type AssistantAction =
  | { kind: "navigate"; target: "order" | "products" | "download" | "games" | "about"; label: string }
  | { kind: "appointment"; label: string }
  | { kind: "whatsapp"; label: string; url: string }
  | { kind: "call"; label: string };

export type AssistantReply = {
  text: string;
  actions?: AssistantAction[];
  openAppointment?: boolean;
  source: "local" | "ai";
};

export type AvailabilityMap = Partial<Record<string, "unavailable" | "low_stock" | "in_stock">>;
export type AssistantCatalogItem = { product_id: string; name: string };

export const ASSISTANT_QUICK_PROMPTS = [
  { id: "packs", label: "Packs & Wholesale" },
  { id: "stock", label: "Check Live Stock" },
  { id: "order", label: "How to Order & Pay" },
  { id: "appointment", label: "Talk to a Person / Appointment" },
] as const;

export const AI_ASSISTANT_ENABLED =
  import.meta.env.VITE_ASSISTANT_AI_ENABLED?.trim().toLowerCase() === "true";

function isNepaliScript(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function isRomanNepali(text: string): boolean {
  return /\b(kati|kasari|paincha|pauncha|huncha|cha|chha|kaha|kata|dhungro|dhunro|pasal|namaste|bhau|daam|bhet|kura|garne|pathaune|dinuhos|chahiyo)\b/i.test(
    text,
  );
}

export function formatAvailabilitySummary(
  availability: AvailabilityMap,
  catalog?: readonly AssistantCatalogItem[],
): string {
  const items =
    catalog && catalog.length > 0
      ? catalog
      : PACKS.map((p) => ({ product_id: p.id, name: p.name }));
  const entries = items.map((p) => {
    const st = availability[p.product_id];
    const readable =
      st === "in_stock"
        ? "In stock"
        : st === "low_stock"
          ? "Low stock"
          : st === "unavailable"
            ? "Currently out of stock"
            : "Confirm by phone";
    return `${p.name}: ${readable}`;
  });
  return entries.join(" | ");
}

export function buildAppointmentWhatsAppUrl(input: {
  name: string;
  phone: string;
  preferredDate: string;
  preferredTime: string;
  channel: "phone_call" | "in_person" | "whatsapp";
  topic: string;
  appointmentId?: string;
}): string {
  const channelLabel =
    input.channel === "in_person"
      ? "In-person visit"
      : input.channel === "whatsapp"
        ? "WhatsApp chat/call"
        : "Phone call";
  const lines = [
    `Namaste ${SHOP.name}, I requested an appointment with your team:`,
    `Name: ${sanitizeLine(input.name, 80)}`,
    `Phone: ${sanitizeLine(input.phone, 24)}`,
    `Preferred Date: ${sanitizeLine(input.preferredDate, 30)}`,
    `Preferred Time: ${sanitizeLine(input.preferredTime, 40)}`,
    `Preference: ${channelLabel}`,
    `Topic: ${sanitizeLine(input.topic, 300)}`,
  ];
  if (input.appointmentId) {
    lines.push(`Reference: ${input.appointmentId}`);
  }
  return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Free, zero-cost, hallucination-free built-in shop helper engine.
 * Understands English, Nepali Devanagari, and Roman Nepali.
 */
export function generateLocalAssistantReply(
  rawInput: string,
  availability: AvailabilityMap,
  catalog?: readonly AssistantCatalogItem[],
): AssistantReply {
  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const nepali = isNepaliScript(text);
  const roman = !nepali && isRomanNepali(text);

  // 1. Human / Appointment / Complex issue / Complaint / Wholesale pricing
  if (
    /(?:\b(?:appoint\w*|schedule|book a call|callback|call me|human|real person|staff|owner|meet|visit|complaint|problem|issue|refund|damaged|custom|bulk price|wholesale rate|rate|price|cost|kati|bhau|daam)\b|अपोइन्टमेन्ट|भेट|मान्छे|कुरा|भाउ|कति|समस्या|गुनासो)/i.test(
      lower,
    )
  ) {
    const reply = nepali
      ? `यस विषयमा सिधै हाम्रो टिमसँग कुरा गर्नु उत्तम हुन्छ। तलको फर्म भरेर तपाईंको मनपर्ने मिति र समयमा Appointment / Callback फिक्स गर्नुहोस्, वा सिधै ${SHOP.phoneDisplay} मा कल गर्नुहोस्।`
      : roman
        ? `Yo kura ko lagi sidhai hamro team sanga kura garnu best huncha. Tala ko form bharepachi tapai ko time ma Appointment / Callback fix huncha, wa sidhai ${SHOP.phoneDisplay} ma call garna saknuhuncha.`
        : `A real person from our ${SHOP.city} shop should help you with this directly. Book a quick callback or in-person appointment below, or call ${SHOP.phoneDisplay}.`;
    return {
      text: reply,
      openAppointment: true,
      actions: [
        { kind: "appointment", label: "Fix an appointment" },
        { kind: "call", label: `Call ${SHOP.phoneDisplay}` },
      ],
      source: "local",
    };
  }

  // 2. Live Stock Inquiry
  if (/(?:\b(?:stock|available|availability|in stock|out of stock)\b|स्टक|उपलब्ध|छ कि)/i.test(lower)) {
    const summary = formatAvailabilitySummary(availability, catalog);
    const reply = nepali
      ? `अहिलेको live स्टक अवस्था: ${summary}। अनलाइन अर्डर पठाएपछि हामी फोन गरेर स्टक पक्का गर्छौं।`
      : roman
        ? `Ahile ko live stock status: ${summary}. Online order pathayepachi hami phone garera confirm garchau.`
        : `Here is our current live stock status: ${summary}. Online orders stay pending until we call you to confirm.`;
    return {
      text: reply,
      actions: [
        { kind: "navigate", target: "order", label: "Place an order" },
        { kind: "navigate", target: "products", label: "See all packs" },
      ],
      source: "local",
    };
  }

  // 3. Payment & Global IME QR
  if (/(?:\b(?:pay|payment|qr|ime|esewa|khalti|bank|cash|cod)\b|पैसा|पेमेन्ट|भुक्तानी)/i.test(lower)) {
    const reply = nepali
      ? `अनलाइन अर्डर गर्दा अग्रिम पैसा तिर्नुपर्दैन। पहिले हामी फोनमा स्टक र डेलिभरी पक्का गर्छौं, त्यसपछि मात्र ${SHOP.payNetwork} QR (${SHOP.payName}) वा भेटमा भुक्तानी गर्नुहोला।`
      : roman
        ? `Online order garda pahile paisa tirnupardaina. Hami phone garera stock ra delivery confirm garepachi matra ${SHOP.payNetwork} QR (${SHOP.payName}) wa cash ma pay garnuhola.`
        : `You do not pay upfront when ordering online. We call you first to confirm stock and pickup or delivery, and only then you pay via ${SHOP.payNetwork} QR (${SHOP.payName}) or in person.`;
    return {
      text: reply,
      actions: [
        { kind: "navigate", target: "order", label: "Open Order & QR" },
        { kind: "call", label: `Call ${SHOP.phoneDisplay}` },
      ],
      source: "local",
    };
  }

  // 4. Packs, Maize, Ingredients, Wholesale info
  if (/(pack|snack|party|bulk|wholesale|kirana|maize|corn|dhungro|dhunro|प्याक|ढुंग्रो|मकै|होलसेल)/i.test(lower)) {
    const reply = nepali
      ? `हामी भरतपुर-१५, मंगलपुरमा परम्परागत मकैबाट प्रि-अर्डरमा ३ साइजका ढुंग्रो बनाउँछौं: Snack bag (घर/खाजाको लागि), Party pack (जन्मदिन/पूजाको लागि), र Bulk order (किराना पसल वा कार्यक्रमको लागि)।`
      : roman
        ? `Hami Bharatpur-15, Mangalpur ma traditional makai bata aile pre-order ma 3 size ma Dhungro banauchau: Snack bag (ghar ra khaja ko lagi), Party pack (birthday/puja ko lagi), ra Bulk order (kirana pasal ra events ko lagi).`
        : `We puff traditional non-hybrid maize on pre-order in ${SHOP.city} in three sizes: Snack bag (home and teatime), Party pack (birthdays, puja, and gatherings), and Bulk order (wholesale sacks for kirana shops and events).`;
    return {
      text: reply,
      actions: [
        { kind: "navigate", target: "products", label: "Compare packs" },
        { kind: "navigate", target: "order", label: "Order Dhungro" },
        { kind: "appointment", label: "Wholesale appointment" },
      ],
      source: "local",
    };
  }

  // 5. Ordering & Delivery / Location
  if (/(order|pre-?order|deliver|delivery|pickup|location|bharatpur|mangalpur|chitwan|kathmandu|where|address|reach|area|अर्डर|प्रि-अर्डर|डेलिभरी|कहाँ|ठेगाना|भरतपुर|मंगलपुर|चितवन)/i.test(lower)) {
    const reply = nepali
      ? `हाम्रो पसल भरतपुर-१५, मंगलपुरमा छ र अहिले चितवनभित्रै प्रि-अर्डर मात्र लिइरहेका छौं। ब्याच तयार हुनासाथ मिनेटमै डेलिभरी गर्छौं। Pre-Order पेजबाट अर्डर पठाउनुहोस् वा ${SHOP.phoneDisplay} मा फोन गर्नुहोस्।`
      : roman
        ? `Hamro pasal Bharatpur-15, Mangalpur ma cha ra aile hamro reach Chitwan bhitra matra (pre-order only) ho. Batch ready bhayepachi within minutes delivery garchau. Pre-Order page bata pathaunu wa ${SHOP.phoneDisplay} ma call garnu.`
        : `Our pasal is in ${SHOP.city}, and right now we serve inside Chitwan on pre-order only, delivering within minutes once your fresh batch is ready. Submit your pre-order on the Pre-Order page or call ${SHOP.phoneDisplay}.`;
    return {
      text: reply,
      actions: [
        { kind: "navigate", target: "order", label: "Open Order page" },
        { kind: "appointment", label: "Schedule a callback" },
      ],
      source: "local",
    };
  }

  // 6. Android App / APK
  if (/(?:\b(?:app|apk|android|download|install)\b|फोन|एप)/i.test(lower)) {
    const reply = nepali
      ? `हाम्रो आधिकारिक Android App (${APP_DOWNLOAD.version}) Download पेजबाट सिधै डाउनलोड गरेर ३ सजिलो चरणमा इन्स्टल गर्न सकिन्छ।`
      : `You can download our signed Android app (${APP_DOWNLOAD.version}) from the Android App page and install it in three quick steps.`;
    return {
      text: reply,
      actions: [{ kind: "navigate", target: "download", label: `Get Android App (${APP_DOWNLOAD.version})` }],
      source: "local",
    };
  }

  // 7. Dhunro Inferno Game & Vouchers
  if (/(game|inferno|voucher|point|play|reward|खेल|भौचर|पोइन्ट)/i.test(lower)) {
    const reply = nepali
      ? `Dhunro Inferno फुल-स्क्रिन गेम खेल्न Google वा इमेलबाट Sign in गर्नुहोस्। तपाईंको पोइन्ट सर्भरमा सेभ हुन्छ र पुगेपछि पसलको आधिकारिक भौचर लिन मिल्छ।`
      : `Sign in with Google or email before playing Dhunro Inferno so your points save to your account. Once you reach a reward tier, redeem a single-use shop voucher and share the code when ordering.`;
    return {
      text: reply,
      actions: [{ kind: "navigate", target: "games", label: "Open Dhunro Inferno" }],
      source: "local",
    };
  }

  // 8. Greeting
  if (/^(?:(?:hi|hello|hey|namaste|namaskar)\b|(?:नमस्ते|नमस्कार)(?:$|[\s!.,?।]))/i.test(lower)) {
    const reply = nepali
      ? `नमस्ते! म ${SHOP.name} को सहयोगी हुँ। ढुंग्रो प्याक, स्टक, अर्डर, पेमेन्ट वा सिधै मान्छेसँग Appointment फिक्स गर्ने बारे जे सोध्नु छ भन्नुहोस्।`
      : `Namaste! Welcome to ${SHOP.name} in ${SHOP.city}. We currently take pre-orders only for fresh batches. Ask about our Dhungro packs, pre-ordering, or book a callback with our team anytime.`;
    return {
      text: reply,
      actions: [
        { kind: "navigate", target: "order", label: "Order Dhungro" },
        { kind: "appointment", label: "Fix an appointment" },
      ],
      source: "local",
    };
  }

  // 9. Fallback for anything complex -> smoothly hand off to human appointment!
  const reply = nepali
    ? `यो प्रश्न अलि विशेष भएकोले हाम्रो पसलको मान्छेसँग सिधै कुरा गर्नु राम्रो हुन्छ। तलको बटन थिचेर मिति र समयसहित Appointment फिक्स गर्नुहोस्, वा ${SHOP.phoneDisplay} मा फोन गर्नुहोस्।`
    : roman
      ? `Yo question ali detail ma bhayeko le hamro pasal ko manche sanga sidhai kura garnu ramro huncha. Tala bata Appointment fix garnuhos wa ${SHOP.phoneDisplay} ma call garnuhos.`
      : `That sounds like something our team should answer directly so we get every detail right. You can book a quick appointment or callback right here, or reach us on ${SHOP.phoneDisplay}.`;
  return {
    text: reply,
    openAppointment: true,
    actions: [
      { kind: "appointment", label: "Book appointment with staff" },
      { kind: "call", label: `Call ${SHOP.phoneDisplay}` },
    ],
    source: "local",
  };
}

/**
 * Hybrid entry point:
 * - Today ($0): uses `generateLocalAssistantReply` immediately.
 * - Future AI mode (`VITE_ASSISTANT_AI_ENABLED=true`): calls `pasal-assistant` Supabase Edge Function
 *   and falls back seamlessly to the local engine if unavailable.
 */
export async function askPasalAssistant(
  message: string,
  availability: AvailabilityMap,
  catalog?: readonly AssistantCatalogItem[],
): Promise<AssistantReply> {
  if (AI_ASSISTANT_ENABLED) {
    const fnUrl = getSupabaseFunctionsUrl("pasal-assistant");
    const anonKey = getSupabaseAnonKey();
    if (fnUrl && anonKey) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(fnUrl, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
          body: JSON.stringify({
            message: message.slice(0, 500),
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { reply?: string; suggestAppointment?: boolean };
          if (data.reply) {
            return {
              text: data.reply,
              openAppointment: Boolean(data.suggestAppointment),
              actions: data.suggestAppointment
                ? [
                    { kind: "appointment", label: "Fix an appointment" },
                    { kind: "call", label: `Call ${SHOP.phoneDisplay}` },
                  ]
                : undefined,
              source: "ai",
            };
          }
        }
      } catch {
        // Fall back silently to built-in local helper so customers are never blocked
      } finally {
        window.clearTimeout(timer);
      }
    }
  }

  return generateLocalAssistantReply(message, availability, catalog);
}
