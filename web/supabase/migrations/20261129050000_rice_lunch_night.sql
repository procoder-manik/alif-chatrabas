-- =============================================================================
-- 0025 — Rice typed on the meal page keeps lunch and night apart.
--   count stays the day's total (what compute_period sums); lunch_pots / night_pots
--   say how it splits. A row is only stored when it differs from meals × the person's pots.
-- =============================================================================
alter table rice_entries
  add column if not exists lunch_pots numeric(3,1) check (lunch_pots between 0 and 5),
  add column if not exists night_pots numeric(3,1) check (night_pots between 0 and 5);
