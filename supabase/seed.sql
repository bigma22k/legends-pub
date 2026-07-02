insert into categories (slug, name, sort_order) values
  ('sorok', 'Sörök', 1),
  ('koktelok', 'Koktélok', 2),
  ('roviditalok', 'Röviditalok', 3),
  ('uditok', 'Üdítők', 4),
  ('burgerek', 'Burgerek', 5),
  ('snackek', 'Snackek', 6);

insert into menu_items (category_id, name, description, price_huf, is_promo, sort_order)
select id, x.name, x.descr, x.price, x.promo, x.ord from categories c,
lateral (values
  ('sorok', 'Soproni 0,5 l', 'csapolt', 790, true, 1),
  ('sorok', 'Heineken 0,5 l', 'csapolt', 990, false, 2),
  ('sorok', 'IPA válogatás 0,33 l', 'üveges', 1290, false, 3),
  ('koktelok', 'Mojito', 'rum, menta, lime', 1890, false, 1),
  ('koktelok', 'Aperol Spritz', 'aperol, prosecco, szóda', 1990, false, 2),
  ('roviditalok', 'Jägermeister 4 cl', null, 990, false, 1),
  ('uditok', 'Coca-Cola 0,33 l', null, 590, false, 1),
  ('burgerek', 'Legends burger', 'marhahús, cheddar, bacon, hasábbal', 3490, false, 1),
  ('burgerek', 'Chicken burger', 'rántott csirkemell, coleslaw, hasábbal', 3190, false, 2),
  ('snackek', 'Nachos', 'sajtszósz, jalapeño', 1790, false, 1),
  ('snackek', 'Szárnyak 8 db', 'BBQ vagy buffalo', 2490, false, 2)
) as x(cat, name, descr, price, promo, ord)
where c.slug = x.cat;
