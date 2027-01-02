-- Saves (creates or replaces) one customer's order for a day in a single step.
-- Checks stock and saves under a per-day lock, so two customers ordering the
-- last serving at the same moment can't both succeed.
create or replace function public.save_order(
  p_date     date,
  p_customer text,
  p_items    jsonb,   -- [{ "dish_id": "<uuid>", "qty": 2 }, ...] with unique dish ids
  p_note     text
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_delivered boolean;
  v_order_id  uuid;
  v_status    text;
  v_old_note  text;
  v_note      text := left(trim(coalesce(p_note, '')), 300);
  v_changed   boolean;
  r           record;
  v_others    integer;
  v_left      integer;
begin
  perform pg_advisory_xact_lock(hashtext('save_order:' || p_date::text));

  select delivered into v_delivered from menu_days where date = p_date;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'There is no menu for this day.');
  end if;
  if v_delivered then
    return jsonb_build_object('ok', false, 'error', 'This day is already out for delivery.');
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Please choose at least one dish.');
  end if;

  select id, status, note into v_order_id, v_status, v_old_note
  from orders where date = p_date and customer_id = p_customer;

  for r in
    select (e->>'dish_id')::uuid as dish_id, (e->>'qty')::integer as qty,
           d.name, d.max_qty, d.id as found
    from jsonb_array_elements(p_items) e
    left join dishes d on d.id = (e->>'dish_id')::uuid and d.date = p_date
  loop
    if r.found is null then
      return jsonb_build_object('ok', false, 'error', 'A dish is no longer available.');
    end if;
    if r.qty is null or r.qty < 1 then
      return jsonb_build_object('ok', false, 'error', 'Please choose at least one dish.');
    end if;
    if r.max_qty is not null then
      select coalesce(sum(oi.qty), 0) into v_others
      from order_items oi join orders o on o.id = oi.order_id
      where oi.dish_id = r.dish_id and o.id is distinct from v_order_id;
      if v_others + r.qty > r.max_qty then
        v_left := greatest(r.max_qty - v_others, 0);
        return jsonb_build_object('ok', false, 'error',
          case when v_left = 0 then 'Sorry, ' || r.name || ' just sold out.'
               else 'Sorry, only ' || v_left || ' ' || r.name || ' left.' end);
      end if;
    end if;
  end loop;

  if v_order_id is null then
    insert into orders (date, customer_id, note)
    values (p_date, p_customer, v_note) returning id into v_order_id;
  else
    select exists (
      (select (e->>'dish_id')::uuid, (e->>'qty')::integer from jsonb_array_elements(p_items) e
       except select dish_id, qty from order_items where order_id = v_order_id)
      union all
      (select dish_id, qty from order_items where order_id = v_order_id
       except select (e->>'dish_id')::uuid, (e->>'qty')::integer from jsonb_array_elements(p_items) e)
    ) into v_changed;

    update orders set
      note = v_note,
      status = case when (v_changed or v_old_note is distinct from v_note)
                         and v_status = 'packed' then 'needs_repack' else v_status end
    where id = v_order_id;
    delete from order_items where order_id = v_order_id;
  end if;

  insert into order_items (order_id, dish_id, qty)
  select v_order_id, (e->>'dish_id')::uuid, (e->>'qty')::integer
  from jsonb_array_elements(p_items) e;

  return jsonb_build_object('ok', true);
end $$;

-- Only the server (service role) may call it.
revoke all on function public.save_order(date, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.save_order(date, text, jsonb, text) to service_role;
