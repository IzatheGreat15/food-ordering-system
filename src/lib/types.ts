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

export type MenuDish = {
  id: string;
  name: string;
  price: number;
  /** null = no limit */
  max: number | null;
  /** servings already ordered by everyone */
  ordered: number;
};

export type MenuDay = { date: string; delivered: boolean; dishes: MenuDish[] };

export function orderTotal(day: MenuDay, items: OrderItem[]): number {
  return items.reduce((sum, i) => {
    const d = day.dishes.find((x) => x.id === i.dishId);
    return sum + (d ? d.price * i.qty : 0);
  }, 0);
}
