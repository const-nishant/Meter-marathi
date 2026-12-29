-- How many calls that cost Sarvam credits each route has had today (UTC). The caller is a
-- scrambled code that changes daily, or '' for the total. Earlier days are deleted.
CREATE TABLE usage (
  day TEXT NOT NULL,
  route TEXT NOT NULL,
  caller TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, route, caller)
);
