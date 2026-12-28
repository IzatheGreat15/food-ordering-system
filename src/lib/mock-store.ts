/**
 * MOCK DATA LAYER (UI preview only).
 *
 * Everything is saved in localStorage so the staff page and the customer page
 * can be opened in two tabs and talk to each other. When Supabase is added,
 * replace this file: keep the same types and the same action names.
 * In the mock, the customer link token is simply the date (YYYY-MM-DD).
 * In production it should be a random token that maps to a date.
 */
import { useSyncExternalStore } from "react";
import { addDays, todayISO } from "./format";

export type Dish = {
  id: string;
  name: string;
  price: number;
  /** null = no limit */
  max: number | null;
};

export type OrderStatus = "not_yet" | "packed" | "needs_repack";

export type OrderItem = { dishId: string; qty: number };

export type Order = {
  id: string;
  date: string;
  customerId: string;
  customerName: string;
  items: OrderItem[];
  note: string;
  status: OrderStatus;
};

export type Day = { date: string; delivered: boolean; dishes: Dish[] };

export type User = { id: string; name: string };

export type State = {
  days: Record<string, Day>;
  orders: Order[];
  /** The signed-in customer (stands in for Facebook login). */
  user: User | null;
};

export type Result = { ok: true } | { ok: false; error: string };

const KEY = "kenzo-mock-v2";
const MOCK_USER: User = { id: "me", name: "Maria Santos" };

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

function seed(): State {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const dishes = (p: string): Dish[] => [
    { id: `${p}-chicken`, name: "Fried Chicken", price: 120, max: 20 },
    { id: `${p}-lumpia`, name: "Lumpia (5 pcs)", price: 60, max: null },
    { id: `${p}-pancit`, name: "Pancit Bihon", price: 90, max: 8 },
    { id: `${p}-rice`, name: "Extra Rice", price: 20, max: null },
  ];
  const mk = (
    id: string,
    customerName: string,
    items: [string, number][],
    note: string,
    status: OrderStatus,
  ): Order => ({
    id,
    date: today,
    customerId: `c-${id}`,
    customerName,
    items: items.map(([d, qty]) => ({ dishId: `t-${d}`, qty })),
    note,
    status,
  });
  return {
    user: null,
    days: {
      [today]: { date: today, delivered: false, dishes: dishes("t") },
      [tomorrow]: { date: tomorrow, delivered: false, dishes: dishes("n") },
    },
    orders: [
      mk("o1", "Ben Dela Cruz", [["pancit", 6], ["rice", 3]], "", "needs_repack"),
      mk("o2", "Carla Mendoza", [["chicken", 2]], "Leave at the guard house", "not_yet"),
      mk("o3", "Fe Aquino", [["chicken", 1], ["lumpia", 1]], "", "not_yet"),
      mk("o4", "Ana Reyes", [["chicken", 1], ["lumpia", 2]], "No gravy please", "packed"),
      mk("o5", "Dan Villanueva", [["lumpia", 4]], "", "packed"),
      mk("o6", "Gina Lopez", [["chicken", 3], ["rice", 1]], "", "packed"),
    ],
  };
}

/* ---------- tiny external store ---------- */

let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* fall through to seed */
  }
  return seed();
}

function getSnapshot(): State {
  if (!state) state = load();
  return state;
}

function getServerSnapshot(): State | null {
  return null;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l());
}

/** Returns null on the server and during the first client render. */
export function useStore(): State | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* ---------- helpers ---------- */

export function qtyOrdered(
  s: State,
  date: string,
  dishId: string,
  excludeOrderId?: string,
): number {
  return s.orders
    .filter((o) => o.date === date && o.id !== excludeOrderId)
    .reduce(
      (sum, o) => sum + (o.items.find((i) => i.dishId === dishId)?.qty ?? 0),
      0,
    );
}

export function orderTotal(day: Day, items: OrderItem[]): number {
  return items.reduce((sum, i) => {
    const d = day.dishes.find((x) => x.id === i.dishId);
    return sum + (d ? d.price * i.qty : 0);
  }, 0);
}

/* ---------- actions ---------- */

const cur = () => getSnapshot();

export function signIn() {
  commit({ ...cur(), user: MOCK_USER });
}

export function signOut() {
  commit({ ...cur(), user: null });
}

export function addDish(date: string, dish: Omit<Dish, "id">) {
  const s = cur();
  const day = s.days[date] ?? { date, delivered: false, dishes: [] };
  commit({
    ...s,
    days: {
      ...s.days,
      [date]: { ...day, dishes: [...day.dishes, { ...dish, id: uid() }] },
    },
  });
}

export function updateDish(date: string, dish: Dish) {
  const s = cur();
  const day = s.days[date];
  if (!day) return;
  commit({
    ...s,
    days: {
      ...s.days,
      [date]: {
        ...day,
        dishes: day.dishes.map((d) => (d.id === dish.id ? dish : d)),
      },
    },
  });
}

export function removeDish(date: string, dishId: string) {
  const s = cur();
  const day = s.days[date];
  if (!day) return;
  commit({
    ...s,
    days: {
      ...s.days,
      [date]: { ...day, dishes: day.dishes.filter((d) => d.id !== dishId) },
    },
  });
}

/** Copy the dishes (not orders) from one date to another. */
export function copyMenu(from: string, to: string) {
  const s = cur();
  const src = s.days[from];
  if (!src) return;
  const day = s.days[to] ?? { date: to, delivered: false, dishes: [] };
  commit({
    ...s,
    days: {
      ...s.days,
      [to]: {
        ...day,
        dishes: [...day.dishes, ...src.dishes.map((d) => ({ ...d, id: uid() }))],
      },
    },
  });
}

export function setDelivered(date: string, delivered: boolean) {
  const s = cur();
  const day = s.days[date];
  if (!day) return;
  commit({ ...s, days: { ...s.days, [date]: { ...day, delivered } } });
}

export function setOrderStatus(orderId: string, status: OrderStatus) {
  const s = cur();
  commit({
    ...s,
    orders: s.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
  });
}

/** Create or update the signed-in customer's order for a date. */
export function saveOrder(
  date: string,
  items: OrderItem[],
  note: string,
): Result {
  const s = cur();
  const user = s.user;
  if (!user) return { ok: false, error: "Please log in first." };
  const day = s.days[date];
  if (!day) return { ok: false, error: "There is no menu for this day." };
  if (day.delivered)
    return { ok: false, error: "This day is already out for delivery." };

  const clean = items.filter((i) => i.qty > 0);
  if (clean.length === 0)
    return { ok: false, error: "Please choose at least one dish." };

  const existing = s.orders.find(
    (o) => o.date === date && o.customerId === user.id,
  );

  for (const item of clean) {
    const dish = day.dishes.find((d) => d.id === item.dishId);
    if (!dish) return { ok: false, error: "A dish is no longer available." };
    if (dish.max !== null) {
      const others = qtyOrdered(s, date, dish.id, existing?.id);
      if (others + item.qty > dish.max) {
        const left = Math.max(dish.max - others, 0);
        return {
          ok: false,
          error:
            left === 0
              ? `Sorry, ${dish.name} just sold out.`
              : `Sorry, only ${left} ${dish.name} left.`,
        };
      }
    }
  }

  const trimmed = note.trim();
  if (existing) {
    const changed =
      JSON.stringify(
        [...existing.items].sort((a, b) => a.dishId.localeCompare(b.dishId)),
      ) !==
        JSON.stringify(
          [...clean].sort((a, b) => a.dishId.localeCompare(b.dishId)),
        ) || existing.note !== trimmed;
    const status: OrderStatus =
      changed && existing.status === "packed" ? "needs_repack" : existing.status;
    commit({
      ...s,
      orders: s.orders.map((o) =>
        o.id === existing.id
          ? { ...o, items: clean, note: trimmed, status }
          : o,
      ),
    });
  } else {
    commit({
      ...s,
      orders: [
        ...s.orders,
        {
          id: uid(),
          date,
          customerId: user.id,
          customerName: user.name,
          items: clean,
          note: trimmed,
          status: "not_yet",
        },
      ],
    });
  }
  return { ok: true };
}
