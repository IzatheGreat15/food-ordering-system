"use client";

import { signOut } from "next-auth/react";
import { Suspense, use, useEffect, useState } from "react";
import {
  Avatar,
  Breadcrumb,
  Card,
  Icon,
  Logo,
  Pill,
  Tag,
  initials,
  outlineBtn,
  primaryBtn,
  type IconName,
} from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatDateLong, formatPeso } from "@/lib/format";
import { orderTotal, type MenuDay as Day, type OrderStatus } from "@/lib/types";
import {
  getOrderView,
  saveOrder,
  type MyOrder,
  type OrderViewResult,
} from "../actions";

type View = Extract<OrderViewResult, { ok: true }>;

export default function CustomerPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<Shell>{<Skeleton />}</Shell>}>
      <CustomerContent params={params} />
    </Suspense>
  );
}

function CustomerContent({ params }: { params: Promise<{ token: string }> }) {
  // For now the link token is the date. Later: look the date up from menu_days.link_token.
  const { token } = use(params);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState("");

  // Load now, then refresh every 15 seconds so stock and order status stay current.
  useEffect(() => {
    let live = true;
    const load = () =>
      getOrderView(token)
        .then((r) => {
          if (!live) return;
          if (r.ok) {
            setView(r);
            setError("");
          } else setError(r.error);
        })
        .catch(() => live && setError("Could not load the menu."));
    load();
    const timer = setInterval(load, 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [token]);

  return (
    <Shell user={view ? { name: view.userName } : null}>
      {error && !view ? (
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
          <Card className="p-6 text-center text-muted">{error}</Card>
        </main>
      ) : !view ? (
        <Skeleton />
      ) : (
        <OrderView
          date={token}
          day={view.day}
          existing={view.order}
          onSaved={setView}
        />
      )}
    </Shell>
  );
}

function Shell({
  children,
  user,
}: {
  children: React.ReactNode;
  user?: { name: string } | null;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <Logo size={32} />
            <span className="text-[15px] font-semibold">Kenzo YumFoods</span>
          </div>
          <div className="flex items-center gap-2.5">
            {user && (
              <>
                <span className="hidden text-sm text-muted min-[400px]:inline">
                  {user.name.split(" ")[0]}
                </span>
                <Avatar text={initials(user.name)} size={32} />
                <button
                  onClick={() => signOut({ redirectTo: "/" })}
                  className="h-9 rounded-md px-1.5 text-sm text-muted underline"
                >
                  Log out
                </button>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

function Skeleton() {
  return (
    <div
      className="mx-auto w-full max-w-xl animate-pulse space-y-3 px-4 py-6"
      aria-label="Loading"
    >
      <div className="h-7 w-2/3 rounded-lg bg-gray-200" />
      <div className="h-64 rounded-xl bg-gray-200" />
    </div>
  );
}

/* ---------- order view ---------- */

type StepState = "done" | "now" | "todo";

const STEPS: { label: string; icon: IconName }[] = [
  { label: "Order received", icon: "note" },
  { label: "Packed", icon: "box" },
  { label: "On the way", icon: "truck" },
];

function currentStep(order: { status: OrderStatus }, delivered: boolean) {
  if (delivered) return 3; // all done
  return order.status === "packed" ? 1 : 0;
}

const MESSAGES: Record<
  OrderStatus | "delivered",
  { text: string; cls: string }
> = {
  not_yet: {
    text: "We got your order. We'll start packing it soon.",
    cls: "bg-warn-bg text-warn-fg",
  },
  needs_repack: {
    text: "Thanks! We'll repack your order with your changes.",
    cls: "bg-accent-soft text-accent-fg",
  },
  packed: {
    text: "Your order is packed and ready.",
    cls: "bg-ok-bg text-ok-fg",
  },
  delivered: {
    text: "Your order is on its way!",
    cls: "bg-info-bg text-info-fg",
  },
};

function Step({
  label,
  icon,
  state,
}: {
  label: string;
  icon: IconName;
  state: StepState;
}) {
  return (
    <div className="flex w-[84px] flex-col items-center gap-2">
      <div
        className={`flex h-7 w-7 items-center justify-center rounded-full ${
          state === "done"
            ? "bg-[#16a34a] text-white"
            : state === "now"
              ? "bg-accent text-white ring-4 ring-accent-soft"
              : "box-border border border-gray-300 bg-surface text-gray-400"
        }`}
      >
        {state === "done" ? (
          <Icon name="check" size={16} strokeWidth={2.6} />
        ) : state === "now" ? (
          <Icon name={icon} size={15} strokeWidth={2} />
        ) : (
          <Icon name={icon} size={15} strokeWidth={2} />
        )}
      </div>
      <span
        className={`text-center text-[13px] font-medium ${
          state === "todo" ? "text-muted" : "text-ink"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function Tracker({
  order,
  delivered,
}: {
  order: { status: OrderStatus };
  delivered: boolean;
}) {
  const cur = currentStep(order, delivered);
  const stateOf = (i: number): StepState =>
    i < cur ? "done" : i === cur ? "now" : "todo";
  const msg = MESSAGES[delivered ? "delivered" : order.status];
  return (
    <Card className="px-3 pb-4 pt-5" >
      <div className="flex justify-between px-1" aria-live="polite">
        {STEPS.map((s, i) => (
          <div key={s.label} className="contents">
            {i > 0 && (
              <div
                className={`mt-[13px] h-0.5 flex-1 ${
                  i <= cur ? "bg-[#16a34a]" : "bg-gray-200"
                }`}
              />
            )}
            <Step label={s.label} icon={s.icon} state={stateOf(i)} />
          </div>
        ))}
      </div>
      <p className={`mx-1 mt-4 rounded-lg px-3 py-2.5 text-sm font-medium ${msg.cls}`}>
        {msg.text}
      </p>
    </Card>
  );
}

function ItemsTable({ day, order }: { day: Day; order: MyOrder }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex h-9 items-center bg-thead px-4 text-[12.5px] font-medium text-gray-600">
        <div className="flex-1">Item</div>
        <div className="w-12 text-center">Qty</div>
        <div className="w-[72px] text-right">Amount</div>
      </div>
      {order.items.map((i) => {
        const d = day.dishes.find((x) => x.id === i.dishId);
        return (
          <div
            key={i.dishId}
            className="flex min-h-12 items-center border-b border-line px-4 py-2"
          >
            <div className="flex-1">{d?.name ?? "Removed dish"}</div>
            <div className="w-12 text-center">{i.qty}</div>
            <div className="w-[72px] text-right">
              {formatPeso((d?.price ?? 0) * i.qty)}
            </div>
          </div>
        );
      })}
      {order.note && (
        <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-muted">
          <Icon name="note" size={16} /> {order.note}
        </div>
      )}
      <div className="flex justify-between px-4 py-3.5 text-base font-semibold">
        <span>Total</span>
        <span>{formatPeso(orderTotal(day, order.items))}</span>
      </div>
    </Card>
  );
}

function Stepper({
  q,
  name,
  max,
  onChange,
}: {
  q: number;
  name: string;
  max: number | null;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        onClick={() => onChange(q - 1)}
        disabled={q === 0}
        aria-label={`Less ${name}`}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-300 bg-surface text-ink active:scale-95 disabled:opacity-40"
      >
        <Icon name="minus" strokeWidth={2} />
      </button>
      <span
        className="w-[30px] text-center text-base font-semibold tabular-nums"
        aria-live="polite"
      >
        {q}
      </span>
      <button
        onClick={() => onChange(q + 1)}
        disabled={max !== null && q >= max}
        aria-label={`More ${name}`}
        className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-white active:scale-95 disabled:opacity-40"
      >
        <Icon name="plus" strokeWidth={2} />
      </button>
    </div>
  );
}

function OrderView({
  date,
  day,
  existing,
  onSaved,
}: {
  date: string;
  day: Day;
  existing: MyOrder | null;
  onSaved: (v: View) => void;
}) {

  const [editing, setEditing] = useState(false);
  // draft = what the customer changed on screen; null = untouched
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const title = (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto max-w-xl px-4 pb-3.5 pt-4">
        <h1 className="text-xl font-semibold">{formatDateLong(date)}</h1>
        <div className="mt-1">
          <Breadcrumb
            parts={
              existing && !editing
                ? ["Your order", "Order status"]
                : ["Menu", "Choose your food"]
            }
          />
        </div>
      </div>
    </div>
  );

  if (day.dishes.length === 0) {
    return (
      <>
        {title}
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-5">
          <Card className="p-8 text-center">
            <h2 className="text-lg font-semibold">No menu yet</h2>
            <p className="mt-2 text-muted">
              The menu for this day isn&apos;t posted yet. Please check again
              later.
            </p>
          </Card>
        </main>
      </>
    );
  }

  const locked = day.delivered;
  const showMenu = !locked && (!existing || editing);

  const existingQty: Record<string, number> = Object.fromEntries(
    (existing?.items ?? []).map((i) => [i.dishId, i.qty]),
  );
  const qty = draft ?? existingQty;
  const note = noteDraft ?? existing?.note ?? "";
  const items = Object.entries(qty)
    .filter(([, q]) => q > 0)
    .map(([dishId, q]) => ({ dishId, qty: q }));
  const total = orderTotal(day, items);
  const count = items.reduce((s, i) => s + i.qty, 0);
  const unchanged =
    !!existing &&
    JSON.stringify(Object.entries(qty).filter(([, q]) => q > 0).sort()) ===
      JSON.stringify(Object.entries(existingQty).sort()) &&
    note.trim() === existing.note;

  const setQty = (dishId: string, next: number) => {
    setSaved(false);
    setError("");
    setDraft((d) => ({ ...(d ?? existingQty), [dishId]: Math.max(0, next) }));
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft(null);
    setNoteDraft(null);
    setError("");
  };

  const submit = async () => {
    setSaving(true);
    try {
      const res = await saveOrder(date, items, note);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSaved(res);
      setDraft(null);
      setNoteDraft(null);
      setError("");
      setEditing(false);
      setSaved(true);
    } catch (e) {
      console.error("saveOrder failed:", e);
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const barWrap =
    "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface";
  const barInner = "mx-auto max-w-xl px-4 pb-5 pt-3";

  /* ----- placed view ----- */
  if (!showMenu) {
    return (
      <>
        {title}
        <main
          className={`mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-4 pt-3.5 ${
            existing && !locked ? "pb-40" : "pb-8"
          }`}
        >
          {saved && (
            <p
              role="status"
              className="rounded-lg bg-ok-bg px-3 py-2.5 text-sm font-medium text-ok-fg"
            >
              ✓ Saved! Thank you for your order.
            </p>
          )}
          {existing ? (
            <>
              <Tracker order={existing} delivered={locked} />
              <ItemsTable day={day} order={existing} />
            </>
          ) : (
            <Card className="p-8 text-center">
              <div className="flex justify-center">
                <Pill kind="delivered" />
              </div>
              <p className="mt-3 text-base">
                This day is already out for delivery, so ordering is closed.
              </p>
            </Card>
          )}
        </main>
        {existing && !locked && (
          <div className={barWrap}>
            <div className={`${barInner} flex flex-col gap-2.5`}>
              <button
                onClick={() => {
                  setSaved(false);
                  setEditing(true);
                }}
                className={`${outlineBtn} h-12 text-[15px]`}
              >
                <Icon name="edit" size={18} /> Change my order
              </button>
              <p className="text-center text-[13px] leading-snug text-muted">
                You can change your order until the food is on its way. A
                packed order will be packed again.
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  /* ----- menu view ----- */
  return (
    <>
      {title}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-4 pb-44 pt-3.5">
        <Card className="overflow-hidden">
          {day.dishes.map((dish, idx) => {
            const q = qty[dish.id] ?? 0;
            const others = dish.ordered - (existingQty[dish.id] ?? 0);
            const left =
              dish.max === null ? null : Math.max(dish.max - others, 0);
            const soldOut = left === 0 && q === 0;
            return (
              <div
                key={dish.id}
                className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
                  idx < day.dishes.length - 1 ? "border-b border-line" : ""
                } ${soldOut ? "opacity-60" : ""}`}
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold">{dish.name}</p>
                  <p className="mt-0.5 text-muted">{formatPeso(dish.price)}</p>
                  {left !== null && left <= 5 && !soldOut && (
                    <div className="mt-1.5">
                      <Tag>Only {left} left</Tag>
                    </div>
                  )}
                </div>
                {soldOut ? (
                  <Pill kind="sold" />
                ) : (
                  <Stepper
                    q={q}
                    name={dish.name}
                    max={left}
                    onChange={(n) => setQty(dish.id, n)}
                  />
                )}
              </div>
            );
          })}
        </Card>

        <Card className="p-4">
          <label className="block">
            <span className="text-sm font-medium">
              Notes <span className="font-normal text-muted">(optional)</span>
            </span>
            <textarea
              value={note}
              onChange={(e) => {
                setSaved(false);
                setNoteDraft(e.target.value);
              }}
              rows={2}
              maxLength={300}
              placeholder="Example: less spicy, no onions"
              className="mt-2 w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-ink placeholder:text-gray-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
          </label>
        </Card>
      </main>

      <div className={barWrap}>
        <div className={barInner}>
          {error && (
            <p
              role="alert"
              className="mb-2.5 rounded-lg bg-err-bg px-3 py-2 text-sm font-medium text-err-fg"
            >
              {error}
            </p>
          )}
          <div className="flex items-center gap-3">
            <div className="min-w-[72px]">
              <p className="text-[13px] text-muted">
                {count} {count === 1 ? "item" : "items"}
              </p>
              <p className="text-xl font-semibold">{formatPeso(total)}</p>
            </div>
            {existing && (
              <button
                onClick={cancelEdit}
                className={`${outlineBtn} h-12 text-[15px]`}
              >
                Cancel
              </button>
            )}
            <button
              onClick={submit}
              disabled={count === 0 || unchanged || saving}
              className={`${primaryBtn} h-12 flex-1 text-[15px]`}
            >
              {saving ? "Saving…" : existing ? "Update my order" : "Place my order"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
