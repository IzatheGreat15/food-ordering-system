import "server-only";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type { MenuDay } from "@/lib/types";

export const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Reads one day's menu. A date with no row yet is an empty, open day. */
export async function readDay(date: string): Promise<MenuDay> {
  const [{ data: day, error: dayErr }, { data: dishes, error: dishErr }] =
    await Promise.all([
      supabaseAdmin
        .from("menu_days")
        .select("delivered")
        .eq("date", date)
        .maybeSingle(),
      supabaseAdmin
        .from("dishes")
        .select("id, name, price, max_qty, created_at, order_items(qty)")
        .eq("date", date)
        .order("created_at"),
    ]);
  if (dayErr) throw new Error(dayErr.message);
  if (dishErr) throw new Error(dishErr.message);
  return {
    date,
    delivered: day?.delivered ?? false,
    dishes: (dishes ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      price: Number(d.price),
      max: d.max_qty,
      ordered: (d.order_items ?? []).reduce(
        (s: number, i: { qty: number }) => s + i.qty,
        0,
      ),
    })),
  };
}
