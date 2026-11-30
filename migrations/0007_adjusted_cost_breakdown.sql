ALTER TABLE member_cost_adjustments ADD COLUMN adjusted_cost INTEGER CHECK (adjusted_cost >= 0);
ALTER TABLE member_cost_adjustments ADD COLUMN adjusted_base_cost INTEGER CHECK (adjusted_base_cost >= 0);
ALTER TABLE member_cost_adjustments ADD COLUMN vacant_area_cost INTEGER CHECK (vacant_area_cost >= 0);

UPDATE member_cost_adjustments SET adjusted_cost = initial_cost - aid_amount;
