-- Bind the first local date, IANA time zone, and exclusive snapshot cutoff.
WITH settings AS (
    SELECT CAST(? AS DATE) AS first_date, CAST(? AS VARCHAR) AS zone,
           CAST(? AS TIMESTAMPTZ) AS cutoff
), windows AS (
    SELECT day::DATE AS night,
           timezone(zone, day + INTERVAL '19 hours') AS window_start,
           timezone(zone, day + INTERVAL '1 day 9 hours') AS window_end,
           cutoff
    FROM settings, UNNEST(generate_series(first_date, timezone(zone, cutoff)::DATE, INTERVAL '1 day')) AS days(day)
), clipped AS (
    SELECT night, greatest(window_start, started_at) AS sleep_start,
           least(window_end, ended_at) AS sleep_end
    FROM windows
    JOIN sleep_events ON started_at < window_end AND ended_at > window_start
    WHERE window_end <= cutoff AND ended_at <= cutoff AND ended_at > started_at
), ordered AS (
    SELECT *, max(sleep_end) OVER (
        PARTITION BY night ORDER BY sleep_start, sleep_end
        ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ) AS previous_end
    FROM clipped
), grouped AS (
    SELECT *, sum(CASE WHEN previous_end IS NULL OR sleep_start > previous_end THEN 1 ELSE 0 END)
        OVER (PARTITION BY night ORDER BY sleep_start, sleep_end) AS stretch
    FROM ordered
), stretches AS (
    SELECT night, epoch(max(sleep_end) - min(sleep_start)) / 3600 AS hours
    FROM grouped
    GROUP BY night, stretch
), nightly AS (
    SELECT night, max(hours) AS longest_hours
    FROM stretches
    GROUP BY night
)
SELECT strftime(night, '%Y-%m') AS month, round(median(longest_hours), 3) AS median_longest_hours,
       count(*) AS logged_nights
FROM nightly
GROUP BY month
ORDER BY month
