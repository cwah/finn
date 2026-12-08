"""Aggregate only confirmed, completed flight segments using airport coordinates."""

import math
from datetime import date

EARTH_RADIUS_MILES = 3958.7613


def great_circle_miles(origin, destination):
    start_lat, start_lon = map(math.radians, origin)
    end_lat, end_lon = map(math.radians, destination)
    half_chord = (
        math.sin((end_lat - start_lat) / 2) ** 2
        + math.cos(start_lat) * math.cos(end_lat) * math.sin((end_lon - start_lon) / 2) ** 2
    )
    return 2 * EARTH_RADIUS_MILES * math.asin(math.sqrt(min(1, half_chord)))


def flight_summary(segments, coordinates, year, through):
    seen = set()
    airports = set()
    miles = 0.0
    for segment in segments:
        if segment["status"] != "flown":
            continue
        day = date.fromisoformat(segment["date"])
        if day.year != year or day > through:
            continue
        origin, destination = segment["origin"], segment["destination"]
        key = (day, segment["flight"], origin, destination)
        if key in seen:
            continue
        seen.add(key)
        airports.update((origin, destination))
        miles += great_circle_miles(coordinates[origin], coordinates[destination])
    return {
        "flownSegments": len(seen),
        "airportCount": len(airports),
        "greatCircleMiles": round(miles),
    }
