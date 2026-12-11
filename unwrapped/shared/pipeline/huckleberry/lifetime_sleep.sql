-- Bind birth time, exclusive snapshot cutoff, and IANA zone.
-- Impute only periods with zero recorded sleep. Use the median sleep fraction
-- from matching periods in the same month, or the nearest month with coverage.
WITH settings AS (
    SELECT CAST(? AS TIMESTAMPTZ) AS birth,
           CAST(? AS TIMESTAMPTZ) AS cutoff,
           CAST(? AS VARCHAR) AS zone
), periods AS (
    SELECT date_trunc('month', day)::DATE AS month, slot,
           timezone(zone, day + begins) AS window_start,
           timezone(zone, day + ends) AS window_end,
           birth, cutoff
    FROM settings,
         UNNEST(generate_series(timezone(zone, birth)::DATE, timezone(zone, cutoff)::DATE,
                                INTERVAL '1 day')) AS dates(day),
         (VALUES (0, INTERVAL '0 hours', INTERVAL '9 hours'),
                 (1, INTERVAL '9 hours', INTERVAL '19 hours'),
                 (2, INTERVAL '19 hours', INTERVAL '1 day')) AS slots(slot, begins, ends)
), windows AS (
    SELECT *, greatest(window_start, birth) AS starts, least(window_end, cutoff) AS ends
    FROM periods
    WHERE window_end > birth AND window_start < cutoff
), clipped AS (
    SELECT window_start, greatest(starts, started_at) AS sleep_start,
           least(ends, ended_at) AS sleep_end
    FROM windows
    JOIN sleep_events ON started_at < ends AND ended_at > starts
    WHERE ended_at > started_at AND ended_at <= cutoff
), ordered AS (
    SELECT *, max(sleep_end) OVER (
        PARTITION BY window_start ORDER BY sleep_start, sleep_end
        ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ) AS previous_end
    FROM clipped
), grouped AS (
    SELECT *, sum(CASE WHEN previous_end IS NULL OR sleep_start > previous_end THEN 1 ELSE 0 END) OVER (
        PARTITION BY window_start ORDER BY sleep_start, sleep_end ROWS UNBOUNDED PRECEDING
    ) AS stretch
    FROM ordered
), merged AS (
    SELECT window_start, stretch, epoch(max(sleep_end) - min(sleep_start)) / 3600 AS hours
    FROM grouped
    GROUP BY window_start, stretch
), recorded AS (
    SELECT w.month, w.slot, w.window_start,
           epoch(w.ends - w.starts) / 3600 AS elapsed_hours,
           epoch(w.window_end - w.window_start) / 3600 AS full_hours,
           coalesce(sum(m.hours), 0) AS hours
    FROM windows w
    LEFT JOIN merged m USING (window_start)
    GROUP BY ALL
), rates AS (
    SELECT month, slot,
           median(hours / elapsed_hours) FILTER (
               WHERE hours > 0 AND elapsed_hours = full_hours
           ) AS month_rate
    FROM recorded
    GROUP BY month, slot
), reference_rates AS (
    SELECT q.*, coalesce(q.month_rate, (
        SELECT other.month_rate
        FROM rates other
        WHERE other.slot = q.slot AND other.month_rate IS NOT NULL
        ORDER BY abs(date_diff('month', q.month, other.month)), other.month
        LIMIT 1
    )) AS rate
    FROM rates q
)
SELECT round(sum(hours), 3) AS recorded_hours,
       round(sum(CASE WHEN hours = 0 THEN rate * elapsed_hours ELSE hours END), 3) AS estimated_hours,
       round(sum(elapsed_hours), 3) AS elapsed_hours
FROM recorded
JOIN reference_rates USING (month, slot)
HAVING count(*) FILTER (WHERE hours = 0 AND rate IS NULL) = 0;
