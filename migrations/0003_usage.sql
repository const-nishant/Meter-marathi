-- How many calls that cost Sarvam credits each route has had, per day (UTC).
CREATE TABLE usage (
  day TEXT NOT NULL,
  route TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, route)
);
