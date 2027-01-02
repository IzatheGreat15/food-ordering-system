"use server";

import { auth } from "@/auth";
import { readDay, validDate } from "@/lib/menu";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type { MenuDay, Order, OrderStatus } from "@/lib/types";

export type DishInput = { name: string; price: number; max: number | null };
export type MenuResult =
  | { ok: true; day: MenuDay }
  | { ok: false; error: string };

const fail = (error: string): MenuResult => ({ ok: false, error });

async function requireStaff() {
  const session = await auth();
  if (session?.user?.role !== "staff") throw new Error("Not allowed.");
}

function checkInput(input: DishInput): string | null {
  const name = input.name?.trim();
  if (!name) return "Please type the dish name.";
  if (name.length > 100) return "The dish name is too long.";
  if (!Number.isFinite(input.price) || input.price < 0 || input.price > 100000)
    return "Please type a valid price.";
  if (
    input.max !== null &&
    (!Number.isInteger(input.max) || input.max < 1 || input.max > 10000)
  )
    return "Please type a valid number of servings.";
  return null;
}

async function ensureOpenDay(date: string): Promise<string | null> {
  if (!validDate(date)) return "Invalid date.";
  const { error } = await supabaseAdmin
    .from("menu_days")
    .upsert({ date }, { onConflict: "date", ignoreDuplicates: true });
  if (error) return error.message;
  const { data } = await supabaseAdmin
    .from("menu_days")
    .select("delivered")
    .eq("date", date)
    .single();
  return data?.delivered ? "This day is delivered. The menu is locked." : null;
}

export async function getMenu(date: string): Promise<MenuResult> {
  await requireStaff();
  if (!validDate(date)) return fail("Invalid date.");
  return { ok: true, day: await readDay(date) };
}

export async function addDish(
  date: string,
  input: DishInput,
): Promise<MenuResult> {
  await requireStaff();
  const bad = checkInput(input) ?? (await ensureOpenDay(date));
  if (bad) return fail(bad);
  const { error } = await supabaseAdmin.from("dishes").insert({
    date,
    name: input.name.trim(),
    price: input.price,
    max_qty: input.max,
  });
  if (error) return fail(error.message);
  return { ok: true, day: await readDay(date) };
}

export async function updateDish(
  date: string,
  dishId: string,
  input: DishInput,
): Promise<MenuResult> {
  await requireStaff();
  const bad = checkInput(input) ?? (await ensureOpenDay(date));
  if (bad) return fail(bad);
  const current = (await readDay(date)).dishes.find((d) => d.id === dishId);
  if (!current) return fail("That dish no longer exists.");
  if (input.max !== null && input.max < current.ordered)
    return fail(
      `${current.ordered} are already ordered, so the limit can't be lower than that.`,
    );
  const { error } = await supabaseAdmin
    .from("dishes")
    .update({ name: input.name.trim(), price: input.price, max_qty: input.max })
    .eq("id", dishId)
    .eq("date", date);
  if (error) return fail(error.message);
  return { ok: true, day: await readDay(date) };
}

export async function removeDish(
  date: string,
  dishId: string,
): Promise<MenuResult> {
  await requireStaff();
  const bad = await ensureOpenDay(date);
  if (bad) return fail(bad);
  const { error } = await supabaseAdmin
    .from("dishes")
    .delete()
    .eq("id", dishId)
    .eq("date", date);
  if (error)
    return fail(
      error.code === "23503"
        ? "This dish has orders, so it can't be removed."
        : error.message,
    );
  return { ok: true, day: await readDay(date) };
}

/** Copies the dishes (not orders) from one date onto another. */
export async function copyMenu(from: string, to: string): Promise<MenuResult> {
  await requireStaff();
  if (!validDate(from)) return fail("Invalid date.");
  const bad = await ensureOpenDay(to);
  if (bad) return fail(bad);
  const source = await readDay(from);
  if (source.dishes.length === 0) return fail("That day has no menu to copy.");
  const { error } = await supabaseAdmin.from("dishes").insert(
    source.dishes.map((d) => ({
      date: to,
      name: d.name,
      price: d.price,
      max_qty: d.max,
    })),
  );
  if (error) return fail(error.message);
  return { ok: true, day: await readDay(to) };
}

export async function setDelivered(
  date: string,
  delivered: boolean,
): Promise<MenuResult> {
  await requireStaff();
  if (!validDate(date)) return fail("Invalid date.");
  const { error } = await supabaseAdmin
    .from("menu_days")
    .upsert({ date, delivered }, { onConflict: "date" });
  if (error) return fail(error.message);
  return { ok: true, day: await readDay(date) };
}

export type OrdersResult =
  | { ok: true; orders: Order[] }
  | { ok: false; error: string };

export async function getOrders(date: string): Promise<OrdersResult> {
  await requireStaff();
  if (!validDate(date)) return { ok: false, error: "Invalid date." };
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select(
      "id, date, customer_id, note, status, created_at, users(name), order_items(dish_id, qty)",
    )
    .eq("date", date)
    .order("created_at");
  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    orders: (data ?? []).map((o) => ({
      id: o.id,
      date: o.date,
      customerId: o.customer_id,
      customerName:
        (o.users as unknown as { name: string | null } | null)?.name ??
        "Customer",
      note: o.note,
      status: o.status as OrderStatus,
      items: (o.order_items ?? []).map(
        (i: { dish_id: string; qty: number }) => ({
          dishId: i.dish_id,
          qty: i.qty,
        }),
      ),
    })),
  };
}

export async function setOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<OrdersResult> {
  await requireStaff();
  if (!["not_yet", "packed", "needs_repack"].includes(status))
    return { ok: false, error: "Invalid status." };
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select("date, menu_days(delivered)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { ok: false, error: "That order no longer exists." };
  if ((order.menu_days as unknown as { delivered: boolean } | null)?.delivered)
    return { ok: false, error: "This day is delivered. Orders are locked." };
  const { error } = await supabaseAdmin
    .from("orders")
    .update({ status })
    .eq("id", orderId);
  if (error) return { ok: false, error: error.message };
  return getOrders(order.date);
}
