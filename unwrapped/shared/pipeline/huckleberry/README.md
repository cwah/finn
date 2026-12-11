# Huckleberry pipeline

Use logged sleep, feeding, diaper, and pumping events. Normalize ingredient labels and retain source coverage.

For the birth scene, run [the birth growth query](birth_growth.sql) through Finn MCP with the edition's time zone and the local birth-day bounds, including their offsets. Verify that the first growth entry records birth measurements. For entries with `ft.in` units, convert the source value from fractional feet to inches because the normalized height can misinterpret that encoding. The query returns the growth entry time, so confirm it independently before displaying it as the birth time. Store display values and provenance in the ignored snapshot's `birthStats` object.

For pumping, query Finn MCP `pumping_events` over the snapshot’s half-open `started_at` range. Count all sessions and sum `volume_ml` and `duration_seconds` separately, preserving missing values. Record the number of sessions contributing to each sum. The reel reads these aggregates in `care.pumping` as `sessions`, `volumeMl`, `durationSeconds`, `sessionsWithVolume`, and `sessionsWithDuration`. Bottle volume measures milk logged as fed.

For Flavor Universe, run the [food category query](flavor_categories.sql) through Finn MCP. The query counts distinct `feeding_event_id` values in each culinary category, including meals with multiple foods in the category only once. It groups recorded aliases such as almond and almond butter, and returns up to eight foods per category ranked by meal count. Store the category meal totals and ranked `[name, meals]` pairs in the ignored snapshot’s `food.flavorCategories` object. Record the exclusive query cutoff as `food.flavorCategoriesAsOf`.

For Hours with Mom, divide active nursing hours by elapsed hours from birth to the snapshot cutoff. If the source records a date only, use the start of the birth date in the snapshot time zone and display an approximate whole percent. The reel reads the fraction from `care.nursingLifeShare`.

For the daily rhythm, compute sleep overlap in 96 local quarter-hour bins per day, grouped by month. Account for daylight saving transitions, report coverage and the denominator, and preserve uncertainty when records are missing. Track milk and solids separately.

For Learning to Sleep, run [the nighttime sleep query](nighttime_sleep.sql) through Finn MCP. Assign each night to the local date when its 7 p.m. to 9 a.m. window begins. Clip records to that window and merge overlapping or touching records. Each night contributes its longest continuous stretch to the monthly median. Exclude incomplete windows and nights without logged sleep. Save the monthly medians and logged-night counts as `sleep.longestNighttimeByMonth` in the ignored snapshot.
