import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  MessageCircle,
  Phone,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AI_ASSISTANT_ENABLED,
  askPasalAssistant,
  ASSISTANT_QUICK_PROMPTS,
  buildAppointmentWhatsAppUrl,
  type AssistantAction,
} from "@/lib/assistant";
import { createIdempotencyKey, sanitizeInputDraft, sanitizeLine, SHOP, telHref } from "@/lib/shop";
import { isNativeAndroidApp, supabase } from "@/lib/supabase";
import { useInventoryAvailability } from "@/lib/use-inventory-availability";
import { useProductCatalog } from "@/lib/use-product-catalog";

type ChatMessage = {
  id: string;
  sender: "assistant" | "user";
  text: string;
  actions?: AssistantAction[];
};

const TIME_SLOTS = [
  "Morning (9:00 AM - 12:00 PM)",
  "Afternoon (12:00 PM - 4:00 PM)",
  "Evening (4:00 PM - 7:00 PM)",
] as const;

function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function defaultTomorrowDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalDateInputValue(d);
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Could not book appointment. Please call us directly.";
}

export function PasalAssistant({
  onNavigate,
}: {
  onNavigate: (page: "order" | "products" | "download" | "games" | "about") => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: `Namaste! Need help picking a Dhungro pack, checking stock, or scheduling a call with our team in ${SHOP.city}? Ask below or pick a quick topic.`,
    },
  ]);

  // Appointment form state
  const [apptName, setApptName] = useState("");
  const [apptPhone, setApptPhone] = useState("");
  const [apptDate, setApptDate] = useState(defaultTomorrowDate);
  const [apptTime, setApptTime] = useState<string>(TIME_SLOTS[0]);
  const [apptChannel, setApptChannel] = useState<"phone_call" | "in_person" | "whatsapp">("phone_call");
  const [apptTopic, setApptTopic] = useState("");
  const [apptIdempotencyKey, setApptIdempotencyKey] = useState(() => createIdempotencyKey());
  const [apptPending, setApptPending] = useState(false);
  const [apptError, setApptError] = useState("");

  const { availability } = useInventoryAvailability();
  const { products } = useProductCatalog();
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, showAppointmentForm, open]);

  useEffect(() => {
    setApptIdempotencyKey(createIdempotencyKey());
  }, [apptName, apptPhone, apptDate, apptTime, apptChannel, apptTopic]);

  async function sendQuestion(questionText: string) {
    const clean = questionText.trim();
    if (!clean || thinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setThinking(true);

    try {
      const reply = await askPasalAssistant(clean, availability, products);
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        sender: "assistant",
        text: reply.text,
        actions: reply.actions,
      };
      setMessages((prev) => [...prev, botMsg]);
      if (reply.openAppointment) {
        setApptTopic((prev) => prev || clean.slice(0, 200));
      }
    } finally {
      setThinking(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  function handleAction(action: AssistantAction) {
    if (action.kind === "navigate") {
      setOpen(false);
      onNavigate(action.target);
    } else if (action.kind === "appointment") {
      setApptError("");
      setShowAppointmentForm(true);
    } else if (action.kind === "whatsapp") {
      if (isNativeAndroidApp()) {
        const bridge = (
          window as unknown as { AndroidApp?: { openExternalUrl?: (url: string) => boolean } }
        ).AndroidApp;
        if (bridge?.openExternalUrl) {
          bridge.openExternalUrl(action.url);
          return;
        }
      }
      window.open(action.url, "_blank", "noopener,noreferrer");
    } else if (action.kind === "call") {
      window.location.href = telHref;
    }
  }

  async function submitAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApptError("");

    const cleanName = sanitizeLine(apptName, 80);
    const cleanPhone = sanitizeLine(apptPhone, 24);
    const cleanTopic = sanitizeLine(apptTopic, 300);

    if (cleanName.length < 2) {
      setApptError("Please enter your name.");
      return;
    }
    if (cleanPhone.replace(/\D/g, "").length < 7) {
      setApptError("Please enter a valid phone number.");
      return;
    }
    if (cleanTopic.length < 3) {
      setApptError("Please write a short note on what you need help with.");
      return;
    }

    setApptPending(true);
    let savedId: string | undefined;
    let savedToStaffDesk = false;

    try {
      if (supabase) {
        const { data, error } = await supabase.rpc("book_customer_appointment", {
          p_customer_name: cleanName,
          p_customer_phone: cleanPhone,
          p_preferred_date: apptDate,
          p_preferred_time: apptTime,
          p_channel: apptChannel,
          p_topic: cleanTopic,
          p_idempotency_key: apptIdempotencyKey,
        });
        if (error) {
          const msg = error.message.toLowerCase();
          // If rate-limited or validation error, surface it honestly; if migration not yet applied, fall back cleanly to WhatsApp
          if (msg.includes("several appointment") || msg.includes("valid phone") || msg.includes("please")) {
            throw error;
          }
        } else if (data?.appointment_id) {
          savedId = data.appointment_id;
          savedToStaffDesk = true;
        }
      }

      const waUrl = buildAppointmentWhatsAppUrl({
        name: cleanName,
        phone: cleanPhone,
        preferredDate: apptDate,
        preferredTime: apptTime,
        channel: apptChannel,
        topic: cleanTopic,
        appointmentId: savedId,
      });

      const confirmText = savedToStaffDesk
        ? `Appointment request saved for ${apptDate} (${apptTime}). Reference: ${savedId?.slice(0, 8)}. Our team will reach out to ${cleanPhone}. You can also send it on WhatsApp now for faster confirmation.`
        : `Your appointment details for ${apptDate} (${apptTime}) are ready. Tap WhatsApp below to send them straight to ${SHOP.name}, or call ${SHOP.phoneDisplay}.`;

      setMessages((prev) => [
        ...prev,
        {
          id: `appt-${Date.now()}`,
          sender: "assistant",
          text: confirmText,
          actions: [
            { kind: "whatsapp", label: "Send on WhatsApp", url: waUrl },
            { kind: "call", label: `Call ${SHOP.phoneDisplay}` },
          ],
        },
      ]);

      setShowAppointmentForm(false);
      setApptName("");
      setApptPhone("");
      setApptTopic("");
      setApptIdempotencyKey(createIdempotencyKey());
    } catch (err: unknown) {
      setApptError(messageOf(err));
    } finally {
      setApptPending(false);
    }
  }

  return (
    <>
      {/* Floating Chat Trigger (sits cleanly above mobile bottom dock & safe-area inset) */}
      <div className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 sm:right-6 sm:bottom-6">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="pasal-assistant-panel"
          aria-label={open ? "Close Pasal Helper" : "Open Pasal Helper"}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-accent-foreground shadow-[0_12px_32px_rgba(24,20,16,0.22)] ring-1 ring-white/10 transition-[transform,background-color,box-shadow] duration-180 hover:bg-accent/92"
        >
          {open ? <X className="size-4" /> : <MessageCircle className="size-4" />}
          <span>{open ? "Close" : "Help & Booking"}</span>
        </button>
      </div>

      {/* Apple-style Translucent Chat & Appointment Popover */}
      {open && (
        <aside
          id="pasal-assistant-panel"
          aria-label="Acharya Dhungro Pasal customer helper"
          className="fixed right-3 bottom-[calc(8.25rem+env(safe-area-inset-bottom))] left-3 z-40 flex max-h-[min(calc(100dvh-9.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)),560px)] origin-bottom-right flex-col overflow-hidden rounded-[26px] border border-border/80 bg-surface/95 shadow-[0_24px_60px_rgba(24,20,16,0.2)] backdrop-blur-xl sm:right-6 sm:bottom-[5.25rem] sm:left-auto sm:max-h-[min(calc(100dvh-6.5rem),560px)] sm:w-[390px]"
        >
          {/* Header */}
          <header className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-3.5">
            <div className="min-w-0">
              <p className="truncate font-display text-base font-medium text-fg">
                {SHOP.name} Helper
              </p>
              <p className="text-xs text-muted">
                {AI_ASSISTANT_ENABLED ? "AI + Human callback" : "Instant answers · Human callback"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setApptError("");
                  setShowAppointmentForm((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-bg px-2.5 py-1.5 text-xs font-semibold text-fg shadow-[var(--shadow-border)]"
              >
                <CalendarClock className="size-3.5 text-primary" />
                <span>{showAppointmentForm ? "Back to chat" : "Appointment"}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close helper"
                className="grid size-8 place-items-center rounded-full text-muted hover:bg-bg hover:text-fg"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>

          {showAppointmentForm ? (
            <form
              onSubmit={(e) => void submitAppointment(e)}
              className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
            >
              <div>
                <p className="text-sm font-semibold text-fg">Fix an appointment with a person</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  Leave your details and preferred time. Our team in {SHOP.city} will call or meet
                  you as requested.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="appt-name" className="text-xs">
                    Your name
                  </Label>
                  <Input
                    id="appt-name"
                    value={apptName}
                    onChange={(e) => setApptName(sanitizeInputDraft(e.target.value, 80))}
                    placeholder="Full name"
                    maxLength={80}
                    required
                    disabled={apptPending}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="appt-phone" className="text-xs">
                    Phone number
                  </Label>
                  <Input
                    id="appt-phone"
                    type="tel"
                    inputMode="tel"
                    value={apptPhone}
                    onChange={(e) => setApptPhone(sanitizeInputDraft(e.target.value, 24))}
                    placeholder="98XXXXXXXX"
                    maxLength={24}
                    required
                    disabled={apptPending}
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="appt-date" className="text-xs">
                    Preferred date
                  </Label>
                  <Input
                    id="appt-date"
                    type="date"
                    value={apptDate}
                    min={toLocalDateInputValue(new Date())}
                    onChange={(e) => setApptDate(e.target.value)}
                    required
                    disabled={apptPending}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="appt-time" className="text-xs">
                    Preferred time
                  </Label>
                  <select
                    id="appt-time"
                    value={apptTime}
                    onChange={(e) => setApptTime(e.target.value)}
                    disabled={apptPending}
                    className="h-11 w-full rounded-xl bg-bg px-3 text-sm text-fg shadow-[var(--shadow-border)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">How should we connect?</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "phone_call", label: "Phone call" },
                      { id: "whatsapp", label: "WhatsApp" },
                      { id: "in_person", label: "Visit shop" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setApptChannel(opt.id)}
                      className={`rounded-xl px-2 py-2 text-xs font-medium transition-colors ${
                        apptChannel === opt.id
                          ? "bg-accent text-accent-foreground"
                          : "bg-bg text-muted hover:text-fg"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="appt-topic" className="text-xs">
                  What do you need help with?
                </Label>
                <textarea
                  id="appt-topic"
                  rows={2}
                  maxLength={300}
                  value={apptTopic}
                  onChange={(e) => setApptTopic(sanitizeInputDraft(e.target.value, 300))}
                  placeholder="Wholesale sack inquiry, delivery timing, or custom order"
                  required
                  disabled={apptPending}
                  className="w-full resize-none rounded-xl bg-bg px-3 py-2.5 text-sm text-fg shadow-[var(--shadow-border)] outline-none placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {apptError && (
                <p
                  role="alert"
                  className="rounded-xl border border-primary/25 bg-primary/8 px-3 py-2 text-xs text-primary"
                >
                  {apptError}
                </p>
              )}

              <Button type="submit" variant="walnut" className="w-full" disabled={apptPending}>
                <Check className="size-4" />
                <span>{apptPending ? "Booking appointment…" : "Confirm appointment request"}</span>
              </Button>
            </form>
          ) : (
            <>
              {/* Messages */}
              <div
                className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
                aria-live="polite"
              >
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        msg.sender === "user"
                          ? "rounded-br-sm bg-accent text-accent-foreground"
                          : "rounded-bl-sm bg-bg text-fg shadow-[var(--shadow-border)]"
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={`${msg.id}-act-${idx}`}
                            type="button"
                            onClick={() => handleAction(act)}
                            className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-primary shadow-[var(--shadow-border)] hover:bg-bg"
                          >
                            {act.kind === "call" && <Phone className="size-3" />}
                            {act.kind === "appointment" && <CalendarClock className="size-3" />}
                            <span>{act.label}</span>
                            {act.kind === "navigate" && <ArrowRight className="size-3" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {thinking && (
                  <p className="text-xs text-muted">Checking details…</p>
                )}
                <div ref={scrollEndRef} />
              </div>

              {/* Quick Topic Chips */}
              <div className="flex gap-1.5 overflow-x-auto border-t border-border/60 bg-bg/60 px-3 py-2">
                {ASSISTANT_QUICK_PROMPTS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={thinking}
                    onClick={() => {
                      if (chip.id === "appointment") {
                        setApptError("");
                        setShowAppointmentForm(true);
                      } else {
                        void sendQuestion(chip.label);
                      }
                    }}
                    className="shrink-0 rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-fg shadow-[var(--shadow-border)] hover:bg-surface-muted"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Input Row */}
              <form
                onSubmit={handleFormSubmit}
                className="flex items-center gap-2 border-t border-border/70 bg-surface p-2.5"
              >
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask in English or Nepali…"
                  maxLength={300}
                  aria-label="Ask the Pasal Helper a question"
                  className="h-10 rounded-full bg-bg text-sm"
                  disabled={thinking}
                />
                <Button
                  type="submit"
                  variant="walnut"
                  size="icon"
                  aria-label="Send message"
                  className="size-10 shrink-0"
                  disabled={thinking || !input.trim()}
                >
                  <Send className="size-4" />
                </Button>
              </form>
            </>
          )}
        </aside>
      )}
    </>
  );
}
