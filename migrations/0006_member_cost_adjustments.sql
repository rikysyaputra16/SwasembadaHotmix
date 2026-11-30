CREATE TABLE IF NOT EXISTS member_cost_adjustments (
  member_id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
  initial_cost INTEGER NOT NULL CHECK (initial_cost >= 0),
  aid_amount INTEGER NOT NULL CHECK (aid_amount >= 0 AND aid_amount <= initial_cost)
);
