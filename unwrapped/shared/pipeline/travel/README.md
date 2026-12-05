# Travel pipeline

The proposed split is `import_tripit.py` for importing a local iCal export, `calculate_distances.py` for distances, and `generate_routes.py` for geographic arcs. Keep trips and individual flight segments distinct and deduplicate both. Confirm attendance, exclude cancelled and parent-only trips, and separate upcoming travel from completed travel.

Use great-circle distance between actual airports for each flown segment. Count road trips toward destinations and exclude them from flight miles. Write verified trips, flights, and aggregates as `trips.json`, `flights.json`, and `stats.json` in the edition's private travel directory. Keep the feed URL and token in local secret storage and out of logs.
