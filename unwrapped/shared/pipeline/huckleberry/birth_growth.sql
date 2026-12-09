-- Bind the edition's time zone and the birth day's inclusive start and exclusive end.
-- Use the first growth entry on that day after confirming it records birth measurements.
SELECT
    timezone(CAST(? AS VARCHAR), started_at) AS local_growth_time,
    CASE
        WHEN weight_units = 'lbs.oz' THEN round(weight * 16)
        ELSE round(weight_kg / 0.45359237 * 16)
    END AS weight_oz,
    CASE
        WHEN height_units = 'ft.in' THEN height * 12
        ELSE height_cm / 2.54
    END AS length_in,
    head_circumference_cm
FROM growth_events
WHERE started_at >= CAST(? AS TIMESTAMPTZ)
  AND started_at < CAST(? AS TIMESTAMPTZ)
ORDER BY started_at, event_id
LIMIT 1
