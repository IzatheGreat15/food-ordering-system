"use client";

import { signOut } from "next-auth/react";
import { Suspense, useEffect, useState } from "react";
import { Modal } from "@/components/modal";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Avatar,
  Breadcrumb,
  DatePill,
  Icon,
  Logo,
  Pill,
  Segment,
  Tabs,
  outlineBtn,
  primaryBtn,
} from "@/components/ui";
import {
  addDays,
  formatDateLong,
  formatDateShort,
  formatPeso,
  todayISO,
} from "@/lib/format";
import {
  orderTotal,
  type MenuDay,
  type MenuDish,
  type Order,
  type OrderStatus,
} from "@/lib/types";
import {
  addDish,
  copyMenu,
  getMenu,
  getOrders,
  removeDish,
  setDelivered,
  setOrderStatus,
  updateDish,
  type MenuResult,
} from "./actions";

type Day = MenuDay;
type Dish = MenuDish;

export default function StaffPage() {
  // StaffView starts on today's date, which is only known at request time.
  return (
    <Suspense fallback={<Loading />}>
      <StaffView />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-app">
      <div className="flex animate-pulse items-center gap-3 text-muted">
        <Logo size={32} />
        Loading…
      </div>
    </div>
  );
}

type Filter = "all" | OrderStatus;

const STATUS_RANK: Record<OrderStatus, number> = {
  needs_repack: 0,
  not_yet: 1,
  packed: 2,
};

const itemsText = (day: Day, o: Order) =>
  o.items
    .map((i) => `${i.qty} × ${day.dishes.find((d) => d.id === i.dishId)?.name ?? "Removed dish"}`)
    .join(", ");

/* ================================================================ */

function StaffView() {
  const [date, setDate] = useState(() => todayISO());
  const [tab, setTab] = useState<"orders" | "menu">("orders");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Dish | "new" | null>(null);
  const [confirmDelivered, setConfirmDelivered] = useState(false);
  const [copied, setCopied] = useState(false);

  const [menus, setMenus] = useState<Record<string, Day>>({});
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const [ordersByDate, setOrdersByDate] = useState<Record<string, Order[]>>({});

  // Load the menu when the date changes, and the orders now and every 15 seconds.
  useEffect(() => {
    let live = true;
    getMenu(date)
      .then((r) => {
        if (!live) return;
        if (r.ok) {
          setMenus((m) => ({ ...m, [date]: r.day }));
          setLoadError("");
        } else setLoadError(r.error);
      })
      .catch(() => live && setLoadError("Could not load the menu."));
    const loadOrders = () =>
      getOrders(date)
        .then((r) => {
          if (live && r.ok) setOrdersByDate((o) => ({ ...o, [date]: r.orders }));
        })
        .catch(() => {});
    loadOrders();
    const timer = setInterval(loadOrders, 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [date]);

  /** Runs a menu change, shows any error and stores the refreshed day. */
  const run = async (fn: () => Promise<MenuResult>): Promise<boolean> => {
    setBusy(true);
    setActionError("");
    try {
      const r = await fn();
      if (!r.ok) {
        setActionError(r.error);
        return false;
      }
      setMenus((m) => ({ ...m, [r.day.date]: r.day }));
      return true;
    } catch (e) {
      console.error("menu action failed:", e);
      setActionError("Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const day: Day | undefined = menus[date];
  const dishes = day?.dishes ?? [];
  const delivered = day?.delivered ?? false;
  const orders = ordersByDate[date] ?? [];
  const count = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const packed = count("packed");
  const repack = count("needs_repack");

  const copyLink = async () => {
    const url = `${window.location.origin}/order/${date}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this link and send it to your customers:", url);
    }
  };

  // Most recent earlier date we have loaded that has a menu.
  const previousMenuDate = Object.keys(menus)
    .filter((d) => d < date && menus[d].dishes.length > 0)
    .sort()
    .pop();

  const actions = (
    <>
      <button
        onClick={copyLink}
        disabled={dishes.length === 0}
        className={`${outlineBtn} h-12 shrink-0 lg:h-10`}
      >
        <Icon name="link" />
        {copied ? (
          "Link copied!"
        ) : (
          <>
            <span className="lg:hidden">Copy link</span>
            <span className="hidden lg:inline">Copy link for customers</span>
          </>
        )}
      </button>
      {delivered ? (
        <span className="inline-flex h-12 flex-1 items-center justify-center lg:h-10 lg:flex-none">
          <Pill kind="delivered" />
        </span>
      ) : (
        <button
          onClick={() => setConfirmDelivered(true)}
          disabled={orders.length === 0}
          className={`${primaryBtn} h-12 min-w-0 flex-1 lg:h-10 lg:flex-none`}
        >
          <Icon name="truck" />
          <span className="lg:hidden">Mark day delivered</span>
          <span className="hidden lg:inline">Mark day as delivered</span>
        </button>
      )}
    </>
  );

  return (
    <div className="flex min-h-dvh bg-app">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:px-7">
          <div className="flex items-center gap-2.5">
            <Logo size={32} />
            <span className="text-[15px] font-semibold">Kenzo YumFoods</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="hidden text-sm text-muted min-[400px]:inline">
              Staff
            </span>
            <Avatar text="S" size={32} />
            <button
              onClick={() => signOut({ redirectTo: "/" })}
              className="h-9 rounded-md px-1.5 text-sm text-muted underline"
            >
              Log out
            </button>
            <ThemeToggle />
          </div>
        </div>

        {/* Page header */}
        <header className="border-b border-line bg-surface px-4 pt-4 lg:px-7 lg:pb-5 lg:pt-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold">Orders &amp; menu</h1>
              <div className="mt-1 lg:mt-1.5">
                <Breadcrumb parts={["Staff", formatDateLong(date)]} />
              </div>
            </div>
            <div className="hidden gap-2.5 lg:flex">{actions}</div>
          </div>
          <div className="mt-3.5 lg:hidden">
            <Tabs
              active={tab}
              onChange={setTab}
              items={[
                { key: "orders", label: `Orders (${orders.length})` },
                { key: "menu", label: "Menu" },
              ]}
            />
          </div>
        </header>

        {delivered && (
          <div className="bg-info-bg px-4 py-2.5 text-center text-sm font-medium text-info-fg">
            This day is delivered. Orders and the menu are locked.
          </div>
        )}

        <main className="flex-1 px-4 pb-28 pt-3 lg:px-6 lg:pb-8 lg:pt-5">
          <div className="lg:rounded-xl lg:border lg:border-line lg:bg-surface lg:p-5 lg:shadow-[0_1px_2px_rgba(16,24,40,.04)]">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
              <div className="flex items-center gap-4">
                <DatePill
                  label={formatDateShort(date)}
                  value={date}
                  onPrev={() => setDate(addDays(date, -1))}
                  onNext={() => setDate(addDays(date, 1))}
                  onPick={setDate}
                />
                <span className="text-[13px] text-muted lg:text-sm">
                  <b className="font-semibold text-ink">
                    {packed} of {orders.length}
                  </b>{" "}
                  packed
                  {repack > 0 && (
                    <span className="hidden lg:inline">
                      {" "}
                      ·{" "}
                      <b className="font-semibold text-accent-fg">{repack}</b>{" "}
                      needs repack
                    </span>
                  )}
                </span>
              </div>
              <Segment<Filter>
                className={`w-full lg:w-auto ${tab === "orders" ? "" : "hidden lg:flex"}`}
                active={filter}
                onChange={setFilter}
                items={[
                  { key: "all", label: `All ${orders.length}` },
                  {
                    key: "needs_repack",
                    label: (
                      <>
                        <span className="lg:hidden">Repack</span>
                        <span className="hidden lg:inline">Needs repack</span>{" "}
                        {repack}
                      </>
                    ),
                  },
                  {
                    key: "not_yet",
                    label: (
                      <>
                        <span className="lg:hidden">Not yet</span>
                        <span className="hidden lg:inline">Not packed</span>{" "}
                        {count("not_yet")}
                      </>
                    ),
                  },
                  { key: "packed", label: `Packed ${packed}` },
                ]}
              />
            </div>

            {/* Panels */}
            <div className="mt-3 flex flex-col gap-7 lg:mt-5 lg:flex-row lg:items-start">
              <section
                className={`lg:block lg:w-[392px] lg:shrink-0 ${tab === "menu" ? "block" : "hidden"}`}
              >
                <MenuPanel
                  dishes={dishes}
                  loading={!day && !loadError}
                  error={loadError || actionError}
                  busy={busy}
                  locked={delivered}
                  previousMenuDate={previousMenuDate}
                  onCopy={(from) => run(() => copyMenu(from, date))}
                  onAdd={() => setEditing("new")}
                  onEdit={setEditing}
                />
              </section>
              <section
                className={`min-w-0 lg:block lg:flex-1 ${tab === "orders" ? "block" : "hidden"}`}
              >
                <OrdersPanel
                  onStatus={async (id, status) => {
                    const r = await setOrderStatus(id, status);
                    if (r.ok) setOrdersByDate((o) => ({ ...o, [date]: r.orders }));
                    else setActionError(r.error);
                  }}
                  day={day}
                  orders={orders}
                  filter={filter}
                  locked={delivered}
                />
              </section>
            </div>
          </div>
        </main>

        {/* Phone action bar */}
        <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2.5 border-t border-line bg-surface px-4 pb-5 pt-3 lg:hidden">
          {actions}
        </div>
      </div>

      {editing && (
        <DishForm
          key={editing === "new" ? "new" : editing.id}
          dish={editing === "new" ? null : editing}
          ordered={editing === "new" ? 0 : editing.ordered}
          busy={busy}
          error={actionError}
          onClose={() => {
            setActionError("");
            setEditing(null);
          }}
          onSave={async (data) => {
            const ok = await run(() =>
              editing === "new"
                ? addDish(date, data)
                : updateDish(date, editing.id, data),
            );
            if (ok) setEditing(null);
          }}
          onRemove={
            editing !== "new" && editing.ordered === 0
              ? async () => {
                  if (await run(() => removeDish(date, editing.id)))
                    setEditing(null);
                }
              : undefined
          }
        />
      )}

      {confirmDelivered && (
        <Modal
          title="Mark this day as delivered?"
          onClose={() => setConfirmDelivered(false)}
        >
          <p className="text-base text-gray-700">
            Customers will no longer be able to change their orders for{" "}
            <strong>{formatDateLong(date)}</strong>.
          </p>
          {orders.some((o) => o.status !== "packed") && (
            <p className="mt-3 rounded-lg bg-accent-soft p-3 text-sm font-medium text-accent-fg">
              {orders.filter((o) => o.status !== "packed").length} order(s) are
              not packed yet.
            </p>
          )}
          <div className="mt-5 flex gap-3">
            <button
              onClick={() => setConfirmDelivered(false)}
              className={`${outlineBtn} h-12 flex-1`}
            >
              Not yet
            </button>
            <button
              onClick={() => {
                run(() => setDelivered(date, true));
                setConfirmDelivered(false);
              }}
              className={`${primaryBtn} h-12 flex-1`}
            >
              Yes, delivered
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------------- Menu ---------------- */

const thead =
  "hidden h-9 items-center rounded-md bg-thead px-3.5 text-[12.5px] font-medium text-gray-600 lg:flex";

function MenuPanel({
  dishes,
  loading,
  error,
  busy,
  locked,
  previousMenuDate,
  onCopy,
  onAdd,
  onEdit,
}: {
  dishes: Dish[];
  loading: boolean;
  error: string;
  busy: boolean;
  locked: boolean;
  previousMenuDate?: string;
  onCopy: (from: string) => void;
  onAdd: () => void;
  onEdit: (d: Dish) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="hidden text-base font-semibold lg:block">Menu</h2>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-err-bg p-3 text-sm font-medium text-err-fg"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div
          className="h-40 animate-pulse rounded-xl bg-gray-200"
          aria-label="Loading menu"
        />
      ) : dishes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-surface p-6 text-center lg:bg-transparent">
          <p className="text-base font-semibold">No menu for this day yet</p>
          <p className="mt-1 text-muted">
            Add dishes so your customers can order.
          </p>
          {previousMenuDate && !locked && (
            <button
              disabled={busy}
              onClick={() => onCopy(previousMenuDate)}
              className={`${outlineBtn} mt-4 h-11 w-full`}
            >
              Copy menu from {formatDateShort(previousMenuDate)}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={thead}>
            <div className="flex-1">Dish</div>
            <div className="w-14">Price</div>
            <div className="w-[140px]">Ordered</div>
            <div className="w-8" />
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-surface lg:rounded-none lg:border-0">
            {dishes.map((d) => {
              const ordered = d.ordered;
              const full = d.max !== null && ordered >= d.max;
              const pct = d.max ? Math.min(100, (ordered * 100) / d.max) : 0;
              return (
                <div
                  key={d.id}
                  className="flex min-h-[60px] items-center gap-3 border-b border-line px-4 py-2.5 text-sm last:border-b-0 lg:gap-0 lg:border-b lg:px-3.5 lg:last:border-b"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{d.name}</p>
                    <p className="text-[13px] text-muted lg:hidden">
                      {formatPeso(d.price)} ·{" "}
                      {d.max === null
                        ? `${ordered} ordered`
                        : `${ordered} / ${d.max} ordered`}
                    </p>
                  </div>
                  <div className="hidden w-14 lg:block">{formatPeso(d.price)}</div>
                  <div className="hidden w-[140px] lg:block">
                    {full ? (
                      <Pill kind="sold" />
                    ) : d.max === null ? (
                      <span>
                        {ordered} <span className="text-muted">· no limit</span>
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span>
                          {ordered} / {d.max}
                        </span>
                        <div className="h-1.5 w-11 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className="h-full bg-accent"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  {full && <span className="lg:hidden"><Pill kind="sold" /></span>}
                  <div className="w-9 lg:w-8">
                    {!locked && (
                      <button
                        onClick={() => onEdit(d)}
                        aria-label={`Edit ${d.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted hover:bg-gray-50 lg:h-8 lg:w-8"
                      >
                        <Icon name="edit" size={16} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!locked && (
        <button onClick={onAdd} className={`${primaryBtn} mt-1 h-11 lg:h-10`}>
          <Icon name="plus" /> Add a dish
        </button>
      )}
    </div>
  );
}

/* ---------------- Orders ---------------- */

function OrdersPanel({
  onStatus,
  day,
  orders,
  filter,
  locked,
}: {
  onStatus: (id: string, status: OrderStatus) => void;
  day?: Day;
  orders: Order[];
  filter: Filter;
  locked: boolean;
}) {
  const shown = orders
    .filter((o) => filter === "all" || o.status === filter)
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);

  const totals = (day?.dishes ?? [])
    .map((d) => ({
      dish: d,
      qty: orders.reduce(
        (s, o) => s + (o.items.find((i) => i.dishId === d.id)?.qty ?? 0),
        0,
      ),
    }))
    .filter((t) => t.qty > 0);
  const grand = orders.reduce(
    (s, o) => s + (day ? orderTotal(day, o.items) : 0),
    0,
  );

  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="hidden text-base font-semibold lg:block">Orders</h2>

      {orders.length === 0 || !day ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-surface p-8 text-center text-muted lg:bg-transparent">
          No orders yet for this day.
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-center text-muted">
          No orders match this filter.
        </div>
      ) : (
        <>
          <div className={thead}>
            <div className="w-[130px]">Customer</div>
            <div className="flex-1">Items</div>
            <div className="w-16">Total</div>
            <div className="w-[122px]">Status</div>
            <div className="w-[112px]" />
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-surface lg:rounded-none lg:border-0">
            {shown.map((o) => (
              <OrderRow
                key={o.id}
                order={o}
                day={day}
                locked={locked}
                onStatus={onStatus}
              />
            ))}
          </div>
        </>
      )}

      {totals.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-line bg-gray-50 px-3.5 py-3 text-sm sm:flex-row sm:items-center sm:gap-5">
          <span className="font-semibold">To prepare</span>
          <span className="flex-1 text-gray-600">
            {totals.map((t, i) => (
              <span key={t.dish.id}>
                {i > 0 && <span className="mx-1.5">·</span>}
                {t.dish.name}{" "}
                <b className="font-semibold text-ink">{t.qty}</b>
              </span>
            ))}
          </span>
          <span className="font-semibold">Total {formatPeso(grand)}</span>
        </div>
      )}
    </div>
  );
}

function OrderRow({
  order,
  day,
  locked,
  onStatus,
}: {
  order: Order;
  day: Day;
  locked: boolean;
  onStatus: (id: string, status: OrderStatus) => void;
}) {
  const repack = order.status === "needs_repack";
  const total = formatPeso(orderTotal(day, order.items));
  const action = locked ? null : order.status === "packed" ? (
    <button
      onClick={() => onStatus(order.id, "not_yet")}
      className="h-9 rounded-md px-2 text-[13px] text-muted underline"
    >
      Undo
    </button>
  ) : (
    <button
      onClick={() => onStatus(order.id, "packed")}
      className={`${primaryBtn} h-9 px-3 text-[13px]`}
    >
      {repack ? (
        "Repacked"
      ) : (
        <>
          <span className="lg:hidden">Mark as packed</span>
          <span className="hidden lg:inline">Mark packed</span>
        </>
      )}
    </button>
  );
  const note = order.note && (
    <p className="mt-1 flex items-center gap-1.5 text-[13px] text-warn-fg">
      <Icon name="note" size={15} /> {order.note}
    </p>
  );

  return (
    <div
      className={`border-b border-line last:border-b-0 ${
        repack ? "bg-repack-row" : ""
      }`}
    >
      {/* phone */}
      <div className="px-4 py-3.5 lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[15px] font-semibold">{order.customerName}</p>
          <Pill kind={order.status} />
        </div>
        <p className="mt-1 text-muted">{itemsText(day, order)}</p>
        {note}
        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-[15px] font-semibold">{total}</p>
          {action}
        </div>
      </div>

      {/* desktop */}
      <div className="hidden min-h-[62px] items-center px-3.5 py-2 text-sm lg:flex">
        <div className="w-[130px] font-medium">{order.customerName}</div>
        <div className="min-w-0 flex-1 pr-3">
          <p>{itemsText(day, order)}</p>
          {order.note && (
            <p className="mt-0.5 text-[12.5px] text-warn-fg">
              Note: {order.note}
            </p>
          )}
        </div>
        <div className="w-16 font-medium">{total}</div>
        <div className="w-[122px]">
          <Pill kind={order.status} />
        </div>
        <div className="flex w-[112px] justify-end">{action}</div>
      </div>
    </div>
  );
}

/* ---------------- Add / edit dish ---------------- */

function DishForm({
  dish,
  ordered,
  busy,
  error: serverError,
  onClose,
  onSave,
  onRemove,
}: {
  dish: Dish | null;
  ordered: number;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSave: (d: { name: string; price: number; max: number | null }) => void;
  onRemove?: () => void;
}) {
  const [name, setName] = useState(dish?.name ?? "");
  const [price, setPrice] = useState(dish ? String(dish.price) : "");
  const [limited, setLimited] = useState(dish?.max != null);
  const [max, setMax] = useState(dish?.max != null ? String(dish.max) : "");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(price);
    const m = Number(max);
    if (!name.trim()) return setError("Please type the dish name.");
    if (!price || Number.isNaN(p) || p < 0)
      return setError("Please type a price, like 120.");
    if (limited) {
      if (!max || !Number.isInteger(m) || m < 1)
        return setError("Please type how many servings, like 20.");
      if (m < ordered)
        return setError(
          `${ordered} are already ordered, so the limit can't be lower than that.`,
        );
    }
    onSave({ name: name.trim(), price: p, max: limited ? m : null });
  };

  const field =
    "mt-1.5 h-11 w-full rounded-lg border border-gray-300 bg-surface px-3 text-base text-ink placeholder:text-gray-500 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

  return (
    <Modal title={dish ? "Edit dish" : "Add a dish"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">
          Dish name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Example: Fried Chicken"
            className={field}
            autoFocus
          />
        </label>
        <label className="block text-sm font-medium">
          Price (₱)
          <input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="decimal"
            placeholder="120"
            className={field}
          />
        </label>

        <label className="flex items-center gap-3 rounded-lg bg-thead p-3 text-sm font-medium">
          <input
            type="checkbox"
            checked={limited}
            onChange={(e) => setLimited(e.target.checked)}
            className="h-5 w-5 accent-accent"
          />
          Limit how many servings
        </label>
        {limited && (
          <label className="block text-sm font-medium">
            Maximum servings
            <input
              value={max}
              onChange={(e) => setMax(e.target.value)}
              inputMode="numeric"
              placeholder="20"
              className={field}
            />
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-err-bg p-3 text-sm font-medium text-err-fg"
          >
            {error || serverError}
          </p>
        )}

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`${outlineBtn} h-12 flex-1`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className={`${primaryBtn} h-12 flex-1`}
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
        {dish && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            className="h-10 w-full text-sm font-medium text-err-fg underline"
          >
            Remove this dish
          </button>
        )}
        {dish && !onRemove && (
          <p className="text-center text-[13px] text-muted">
            This dish has orders, so it can&apos;t be removed.
          </p>
        )}
      </form>
    </Modal>
  );
}
