# Huckleberry pipeline

Use logged sleep, feeding, and diaper events. Normalize ingredient labels and retain source coverage. Pumping totals require an export or a connector that exposes pumping events. Bottle volume measures a different quantity.

For the daily rhythm, compute sleep overlap in 96 local quarter-hour bins per day, grouped by month. Account for daylight saving transitions, report coverage and the denominator, and preserve uncertainty when records are missing. Track milk and solids separately.
