-- EU 14 allergen markers per menu item, for the menu filter.
-- Empty array = no marked allergens (or unknown, e.g. the monthly special).
alter table menu_items add column allergens int[] not null default '{}';
