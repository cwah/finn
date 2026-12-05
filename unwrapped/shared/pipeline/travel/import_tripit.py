"""Summarize a local TripIt calendar without exporting itineraries or attendance claims."""

import argparse
import json
import re
from datetime import date, datetime
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo


def parse_datetime(value, parameters, local_zone):
    if len(value) == 8:
        return datetime.strptime(value, "%Y%m%d").replace(tzinfo=local_zone)
    if value.endswith("Z"):
        return datetime.strptime(value, "%Y%m%dT%H%M%SZ").replace(tzinfo=ZoneInfo("UTC"))
    match = re.search(r'(?:^|;)TZID="?([^";]+)"?', parameters)
    zone = ZoneInfo(match[1]) if match else local_zone
    return datetime.strptime(value, "%Y%m%dT%H%M%S").replace(tzinfo=zone)


def calendar_events(calendar):
    events = re.findall(r"^BEGIN:VEVENT\n(.*?)^END:VEVENT$", re.sub(r"\n[ \t]", "", calendar), re.M | re.S)
    for event in events:
        properties = {}
        for line in event.splitlines():
            head, separator, value = line.partition(":")
            if separator:
                name, _, parameters = head.partition(";")
                properties[name] = (value, parameters)
        if properties.get("STATUS", ("", ""))[0].upper() == "CANCELLED":
            continue
        if not {"UID", "DTSTART", "DTEND"} <= properties.keys():
            continue
        yield properties


def calendar_summary(calendar, year, now):
    local_zone = now.tzinfo
    seen = set()
    counts = {"endedEntries": 0, "upcomingEntries": 0, "inProgressEntries": 0}
    for properties in calendar_events(calendar):

        start = parse_datetime(*properties["DTSTART"], local_zone)
        end = parse_datetime(*properties["DTEND"], local_zone)
        key = (properties["UID"][0], properties.get("RECURRENCE-ID", ("", ""))[0])
        if start.astimezone(local_zone).year != year or end < start or key in seen:
            continue
        seen.add(key)
        if end <= now:
            counts["endedEntries"] += 1
        elif start > now:
            counts["upcomingEntries"] += 1
        else:
            counts["inProgressEntries"] += 1
    return counts


def trip_header_id(properties):
    # In this export, trip headers use a query ID. Booking links embed it in the path.
    description = properties.get("DESCRIPTION", ("", ""))[0]
    for link in re.findall(r"https://[^\\\s]+", description):
        url = urlsplit(link)
        if url.hostname == "www.tripit.com" and url.path == "/trip/show":
            ids = parse_qs(url.query).get("id", [])
            if len(ids) == 1 and ids[0].isdigit():
                return ids[0]
    return None


def attendance_summary(calendar, year, now, attendance):
    first_day = date.fromisoformat(attendance["attendedFrom"])
    excluded = set(attendance["excludedTripIds"])
    seen = set()
    counts = {"completedTrips": 0, "upcomingTrips": 0, "inProgressTrips": 0}
    for properties in calendar_events(calendar):
        trip_id = trip_header_id(properties)
        if trip_id is None or trip_id in excluded or trip_id in seen:
            continue
        start = parse_datetime(*properties["DTSTART"], now.tzinfo)
        end = parse_datetime(*properties["DTEND"], now.tzinfo)
        travel_day = start.astimezone(now.tzinfo).date()
        if travel_day.year != year or travel_day < first_day or end < start:
            continue
        seen.add(trip_id)
        if end <= now:
            counts["completedTrips"] += 1
        elif start > now:
            counts["upcomingTrips"] += 1
        else:
            counts["inProgressTrips"] += 1
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("calendar", type=Path)
    parser.add_argument("summary", type=Path)
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--timezone", required=True)
    parser.add_argument("--attendance", type=Path, help="Local attendance rule for trip-level statistics")
    args = parser.parse_args()
    now = datetime.now(ZoneInfo(args.timezone))
    calendar = args.calendar.read_text()
    if args.attendance:
        attendance = json.loads(args.attendance.read_text())
        counts = attendance_summary(calendar, args.year, now, attendance)
    else:
        counts = calendar_summary(calendar, args.year, now)
    args.summary.write_text(json.dumps(counts, indent=2) + "\n")


if __name__ == "__main__":
    main()
