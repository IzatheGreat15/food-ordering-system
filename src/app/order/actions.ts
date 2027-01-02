"use server";

import { auth } from "@/auth";
import { readDay, validDate } from "@/lib/menu";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type { MenuDay, OrderItem, OrderStatus } from "@/lib/types";

export type MyOrder = {
  id: string;
  items: OrderItem[];
  note: string;
  status: OrderStatus;
};
export type OrderViewResult =
  | { ok: true; userName: string; day: MenuDay; order: MyOrder | null }
  | { ok: false; error: string };

async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Please log in first.");
  return session.user;
}

async function readMyOrder(
  date: string,
  customerId: string,
): Promise<MyOrder | null> {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select("id, note, status, order_items(dish_id, qty)")
    .eq("date", date)
    .eq("customer_id", customerId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    id: data.id,
    note: data.note,
    status: data.status as OrderStatus,
    items: (data.order_items ?? []).map(
      (i: { dish_id: string; qty: number }) => ({ dishId: i.dish_id, qty: i.qty }),
    ),
  };
}

export async function getOrderView(date: string): Promise<OrderViewResult> {
  const user = await requireUser();
  if (!validDate(date)) return { ok: false, error: "Invalid date." };
  const [day, order] = await Promise.all([
    readDay(date),
    readMyOrder(date, user.id),
  ]);
  return { ok: true, userName: user.name ?? "Customer", day, order };
}

/** Creates or replaces the signed-in customer's order for a date. */
export async function saveOrder(
  date: string,
  items: OrderItem[],
  note: string,
): Promise<OrderViewResult> {
  const user = await requireUser();
  if (!validDate(date)) return { ok: false, error: "Invalid date." };

  // One entry per dish, with a whole number of servings.
  const merged = new Map<string, number>();
  for (const i of items) {
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 1000)
      return { ok: false, error: "Please choose at least one dish." };
    merged.set(i.dishId, (merged.get(i.dishId) ?? 0) + i.qty);
  }
  const { data, error } = await supabaseAdmin.rpc("save_order", {
    p_date: date,
    p_customer: user.id,
    p_items: [...merged].map(([dish_id, qty]) => ({ dish_id, qty })),
    p_note: note,
  });
  if (error) {
    console.error("save_order failed:", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
  if (!data?.ok) return { ok: false, error: String(data?.error ?? "Could not save.") };
  return getOrderView(date);
}
