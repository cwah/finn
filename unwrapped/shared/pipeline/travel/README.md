# Travel pipeline

`import_tripit.py CALENDAR SUMMARY --year 2026 --timezone America/Los_Angeles` summarizes an existing local iCal export into calendar-entry counts. Write `SUMMARY` to the edition's ignored `data/travel/calendar_summary.json`. The importer excludes calendar entries marked cancelled and separates ended, in-progress, and upcoming entries. These counts are for review.

Pass `--attendance data/travel/attendance.json` and write `SUMMARY` to `data/travel/stats.json` for the 2026 reel's trip counts. The private attendance file contains `attendedFrom` (an inclusive ISO calendar date) and `excludedTripIds` (TripIt trip IDs as strings). The count uses trip headers and keeps completed trips, trips in progress, and upcoming trips separate.
`calculate_distances.py` summarizes dated flight segments using airport coordinates. It counts segments marked `flown` through the requested date, deduplicates them, and reports great-circle miles and distinct airports. Keep the segment records and any completed trips missing from TripIt in the edition’s ignored travel directory. Geographic route generation is a separate step.

Use great-circle distance between actual airports for each flown segment. Count road trips toward destinations and exclude them from flight miles. Write verified trips, flights, and aggregates as `trips.json`, `flights.json`, and `stats.json` in the edition's private travel directory. Keep the feed URL and token in local secret storage and out of logs.
