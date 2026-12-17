"""Build an offline guest preview from a positive selection, never a redacted private release."""
import argparse
import base64
import calendar
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import subprocess
import sys
import tempfile

from upload_unwrapped import EDITIONS, HERE, SOUND_ASSETS, source, require, check_values
from review_images import clean_embedded
from friends_media import checked, drawing, extras, still, friends_message, photo_strip

ROOT = EDITIONS / '2026'
DATA = ROOT / 'data'
AUDIO = ROOT / 'assets/curated/audio'
PREVIEW = DATA / 'friends.html'


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def count(value):
    require(type(value) is int and 0 <= value < 1000000, 'Invalid count')
    return value


def label(value):
    require(isinstance(value, str) and re.fullmatch(r"[A-Za-zÀ-ž ’'?:.-]{1,55}", value), 'Invalid label')
    return value


def clock_visuals(months):
    # Preserve the family clock's 96 sectors. Only shade and relative marker
    # size travel, never counts, minutes or coverage denominators.
    require(months and all(len(m['bins']) == 96 and m['name'] in calendar.month_name[1:]
                           for m in months), 'Invalid rhythm months')
    maxima = [max(1, max(count(b[k]) for m in months for b in m['bins'])) for k in ('milk', 'solids')]

    def visual(b):
        minutes = b['eligibleMinutes']
        asleep = b['recordedSleepMinutes']
        require(0 <= asleep <= minutes, 'Invalid sleep coverage')
        return [round(100 * asleep / minutes) if minutes else None,
                round(100 * b['milk'] / maxima[0]), round(100 * b['solids'] / maxima[1])]

    return [dict(name=m['name'], sectors=list(map(visual, m['bins']))) for m in months]


def trend(months, metric):
    values = list(map(metric, months))
    maximum = max(values) or 1
    return [dict(name=calendar.month_name[date.fromisoformat(row['month'] + '-01').month],
                 height=count(round(100 * value / maximum))) for row, value in zip(months, values)]


def care_summary(care):
    pump = care['pumping']
    diapers = count(care['diapers'])
    if care.get('diaperWetLoggingChange'):
        day = date.fromisoformat(care['diaperWetLoggingChange']) + timedelta(days=1)
        cutoff = datetime.fromisoformat(care['diaperAsOf'].replace('Z', '+00:00')).astimezone(
            ZoneInfo('America/Los_Angeles')).date()
        while day < cutoff:
            diapers += 4.5 if day.weekday() >= 5 else 2
            day += timedelta(days=1)
    return dict(left=round(care['nursingLeftPercent'], 1), hours=round(care['nursingHours'], 1),
                pumpHours=round(pump['durationSeconds'] / 3600, 1), pumpDays=round(pump['durationSeconds'] / 86400, 1),
                gallons=round(pump['volumeMl'] / 3785.411784, 1), diapers=int(diapers + .5))


def cast_drawings(root, approved, roles):
    # Drawings have a separate allowlist. Never substitute a family photo.
    if not approved:
        return None
    require(set(approved) == set(roles), 'Check the approved portrait drawings')
    drawings = {}
    for role in roles:
        item = approved[role]
        path = source(root, item['file'])
        require(path.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'), 'Invalid drawing format')
        drawings[role] = drawing(checked(path.read_bytes(), item['sha256']))
    return drawings


def project(data, rhythm, selection):
    snapshot, camera = data['snapshot'], data['photography']
    food, sleep = snapshot['food'], snapshot['sleep']
    times = {item['title']: date.fromisoformat(item['date']) for item in data['milestones']['items']}
    portraits = camera['milestonePhotos']
    images = {}

    def register(item):
        src = item if isinstance(item, str) else item['src']
        key = digest(base64.b64decode(src.split(',')[1], validate=True))
        images[key] = src
        return key

    # Family spreads, cast, quiz and private wrapping photos stay out.
    earliest = min(portraits)
    require(register(portraits[earliest]['Birth']) == selection['portrait'], 'Review the earliest portrait')
    for group in portraits.values():
        for item in group.values():
            register(item)
    for item in camera['offMenuPhotos']:
        register(item)
    for group in data['sleepStyles']:
        for item in group['photos']:
            register(item)
    works = {register(work): work for work in data['artwork']['works']}

    covers = {}
    for key, field in [('dining', 'finnaleDining'), ('dreamland', 'finnaleDreamland'), ('sun', 'sunFace')]:
        require(register(camera[field]) == selection['covers'][key], 'Review changed cover: ' + field)
        covers[key] = camera[field]
    for key, crop in selection['crops'].items():
        if key in images:
            require(crop, 'Missing approved crop')
            images[key] = still(base64.b64decode(images[key].split(',')[1]), crop)
    require(len(selection['dining']) <= 6, 'Off Menu has room for six photos')
    covers['strip'] = extras(ROOT / 'assets/curated', selection, images)
    covers['paparazzi'] = photo_strip(ROOT / 'assets/curated', selection['photoStrip'])

    def photo(key, alt):
        require(key in images, 'Selected image changed or missing')
        result = dict(src=images[key], alt=alt)
        if key in selection['positions']:
            result['position'] = '50% ' + str(count(selection['positions'][key])) + '%'
        return result

    def photos(keys, alt):
        require(keys, 'Empty photo selection')
        return [photo(key, alt) for key in keys]

    milestones = []
    for title, key in selection['milestones'].items():
        months = round((times[title] - times['Birth']).days / 30.44)
        require(months > 0 and (not milestones or months > milestones[-1]['months']), 'Choose distinct increasing ages')
        milestones.append(dict(title=title if title == "100 days" else label(title), months=months, photo=photo(key, title) if key else None))
    gallery = [dict(title=label(title), width=count(works[key]['width']), height=count(works[key]['height']),
                    **photo(key, title)) for title, key in selection['art'].items()]
    eras = [dict(title=label(title), photos=photos(keys, title)) for title, keys in selection['sleep'].items()]
    require(gallery and eras and 2 <= len(milestones) <= 7, 'Check art, sleep and milestone selections')
    require(len(eras) == 6 and all(len(g['photos']) == 4 for g in eras), 'Select four photos per era')
    curated = ROOT / 'assets/curated'
    drawings = cast_drawings(curated, selection.get('drawings'), ('mom', 'dad', 'babka'))
    quiz_drawings = cast_drawings(curated, selection.get('quizDrawings'), ('mom', 'dad'))
    media = camera['takenByBothParents']
    # Match the family reel. The combined media scan has a different scope.
    by_parent = {key: count(camera['byPhotographerPhotos'][key]) for key in ('mom', 'dad')}
    appearances = {}
    for role, fallback in [('mom', 'me'), ('dad', 'adam'), ('babka', 'babka')]:
        people = camera['appearsWithFinn']
        row = camera.get('appearsWithBabka') if role == 'babka' else None
        if row is None:
            row = people.get(camera.get('appearanceRoles', {}).get(role, role), people.get(fallback))
        require(isinstance(row, dict), 'Missing appearance counts for ' + role)
        appearances[role] = {field: count(row[field]) for field in ('photos', 'videos')}
    days = (date.fromisoformat(camera['through']) - times['Birth']).days + 1
    photographed = count(camera['nonDaycarePhotographedDays'])
    require(0 <= photographed <= days, 'Invalid photography coverage')
    categories = {key: [label(name) for name, _ in food['flavorCategories'][key]['foods'][:8]]
                  for key in ('fruit', 'vegetables', 'grains', 'protein', 'seafood', 'nutsAndSeeds', 'herbsAndSpices')}
    # Preserve the relative planet diameters without exporting meal counts.
    totals = {key: count(food['flavorCategories'][key]['meals']) for key in categories}
    largest = max(1, *totals.values())
    scales = {key: round(max(.43, (total / largest) ** .5), 2) for key, total in totals.items()}
    trip = data['tripit']
    hours = sleep['lifetimeEstimateHours']

    def parse(value):
        return datetime.fromisoformat(value.replace('Z', '+00:00'))

    elapsed = (parse(sleep['lifetimeEstimateAsOf']) - parse(snapshot['birthStats']['birthAt'])).total_seconds() / 3600
    require(0 < hours < elapsed, 'Invalid sleep estimate')
    return dict(
        covers=covers, care=care_summary(snapshot['care']),
        portrait=photo(selection['portrait'], 'Hello, Finn'),
        highlights=photos(selection['highlights'], 'Finn in the spotlight'),
        camera=dict(percent=round(100 * photographed / days), timed=count(media['videosWithDuration']),
                    photos=sum(by_parent.values()), byParent=by_parent, appearances=appearances,
                    drawings=drawings, quizDrawings=quiz_drawings,
                    mediaTotal=count(media['photos']) + count(media['videos']), videos=count(media['videos']),
                    minutes=count(round(media['videoRuntimeMinutes']))),
        travel=dict(destinations=sorted(map(label, selection['destinations'])),
                    miles=count(round(trip['greatCircleMiles'], -2)), trips=count(trip['completedTrips'])),
        food=dict(categories=categories, planetScales=scales,
                  count=count(food['namedLabels']), first=label(food['first'].split(' · ')[0]),
                  top=[[label(name), count(n)] for name, n in food['topFoods'][:6]],
                  loved=list(map(label, food['loved'])), meh=list(map(label, food['meh'])),
                  photos=photos(selection['dining'], 'Finn at the table')),
        sleep=dict(percent=round(100 * hours / elapsed), eras=eras,
                   learning=trend(sleep['longestNighttimeByMonth'], lambda m: m['medianLongestHours']),
                   night=trend(sleep['overnightByMonth'], lambda m: m['feeds'] / m['loggedDays'])),
        months=clock_visuals(rhythm['months']), milestones=milestones, works=gallery)


def build(mobile=False):
    def read(name):
        return json.loads(source(DATA, name).read_text())
    selection = read('friends-selection.json')
    content = clean_embedded(project(read('approved-demo-stats.json'), read('approved-demo-rhythm.json'), selection), mobile=mobile)
    with tempfile.TemporaryDirectory(dir=DATA) as tmp:
        work = Path(tmp)
        check_values(content, work)
        audio = {}
        cues = {key: SOUND_ASSETS[key] for key in ('opening', 'cabin', 'care', 'maybe', 'lullabies', 'shushing', 'pump-music', 'pumping')}
        cues['adventure'] = 'send-me-on-my-way.mp3'
        for cue, name in cues.items():
            raw = source(AUDIO, name).read_bytes()
            require(digest(raw) == selection['audio'][name], 'Review changed audio: ' + name)
            track = subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-f', 'mp3', '-i', 'pipe:0',
                                    '-map', '0:a:0', '-map_metadata', '-1', '-b:a', '80k', '-id3v2_version', '0',
                                    '-f', 'mp3', 'pipe:1'], input=raw, stdout=subprocess.PIPE, check=True).stdout
            audio['/reel-audio/' + cue + '.mp3'] = 'data:audio/mpeg;base64,' + base64.b64encode(track).decode()
        payload = work / 'content.json'
        payload.write_text(json.dumps(dict(content, audio=audio, message=friends_message(ROOT / 'assets/curated', selection)),
                                      allow_nan=False, separators=(',', ':')))
        result = work / 'friends.html'
        subprocess.run([sys.executable, HERE / 'bundle-review.py', result, '--friends', payload], check=True)
        result.chmod(0o600)
        result.replace(PREVIEW)
    print(PREVIEW)
    print('Preview SHA-256', digest(PREVIEW.read_bytes()))


def manage(args):
    # The command-line workflow uses the operator’s Render SSH key.
    root = (args.local_root or Path('/pb/pb_data')) / 'unwrapped/friends-2026'

    def run(script, *values, payload=b''):
        command = ['sh', '-ec', 'umask 077; mkdir -p "$1"; cd "$1"; shift; ' + script,
                   'friends', str(root), *values]
        if not args.local_root:
            host = os.environ.get('FINN_RENDER_SSH', '')
            require(re.fullmatch(r'srv-[a-z0-9-]+@ssh\.[a-z0-9-]+\.render\.com', host),
                    'Set FINN_RENDER_SSH from Render Connect → SSH')
            command = ['ssh', '-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', host, shlex.join(command)]
        return subprocess.run(command, input=payload, stdout=subprocess.PIPE, check=True).stdout.decode()

    if args.command == 'list':
        records = run('for f in invites/*; do [ -f "$f" ] || continue; echo "${f##*/} $(cat "$f")"; done')
        for line in records.splitlines():
            key, release, expiry, alias = line.split()
            until = datetime.fromtimestamp(int(expiry), timezone.utc)
            state = 'expired' if until <= datetime.now(timezone.utc) else 'expires'
            print(f'{alias}  {state} {until.isoformat()}  ID {key}  release {release}')
        return
    if args.command == 'revoke':
        require(re.fullmatch('[0-9a-f]{64}', args.id), 'Use the invitation ID from list')
        run('rm "invites/$1"; rm -f "encrypted/$1"', args.id)
        print('Revoked', args.id)
        return
    require(re.fullmatch('[0-9a-f]{64}', args.release), 'Use the preview SHA-256')
    if args.command == 'publish':
        raw = PREVIEW.read_bytes()
        require(digest(raw) == args.release, 'Preview has changed. Review again.')
        run("""
            mkdir -p releases
            tmp=$(mktemp releases/.preview.XXXXXX)
            trap 'rm -f "$tmp"' EXIT
            cat > "$tmp"
            echo "$1  $tmp" | sha256sum -c -
            mv "$tmp" "releases/$1.html"
        """, args.release, payload=raw)
        print('Published', args.release)
        return
    require(re.fullmatch('[a-zA-Z0-9_-]{1,48}', args.label), 'Use a short alias without spaces')
    secret = secrets.token_hex(32)
    key = digest(secret.encode())
    expiry = run("""
        test -f "releases/$1.html"
        mkdir -p invites
        expires=$(($(date +%s) + 2592000))
        set -C
        echo "$1 $expires $3" > "invites/$2"
        echo "$expires"
    """, args.release, key, args.label)
    print('Invitation ID', key, 'expires', datetime.fromtimestamp(int(expiry), timezone.utc).isoformat())
    origin = '' if args.local_root else 'https://finnbook.wahsin.ski'
    print(origin + '/unwrapped/2026/invite/#' + secret)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--local-root', type=Path, help='use a local test disk instead of SSH')
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('preview').add_argument('--mobile', action='store_true', help='Compress photo copies using Pillow')
    commands.add_parser('publish').add_argument('release')
    invite = commands.add_parser('invite')
    invite.add_argument('release')
    invite.add_argument('label')
    commands.add_parser('list')
    commands.add_parser('revoke').add_argument('id')
    args = parser.parse_args()
    if args.command == 'preview':
        build(args.mobile)
    else:
        manage(args)


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit('Friends edition failed: ' + str(error))
