"""Run with python3 -B deploy/test_friends.py. Uses only synthetic fixtures."""
import base64
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
from types import SimpleNamespace
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from unittest.mock import patch

import friends
import friends_media


def month():
    return dict(name='June', bins=[dict(eligibleDays=30, eligibleMinutes=450, recordedSleepMinutes=201,
                                         milk=3, solids=1, note='private')] * 96)


class ExportTest(unittest.TestCase):
    @patch.object(friends, 'photo_strip', return_value='strip')
    def test_only_selected_fields_and_images(self, strip):
        key = friends.digest(b'selected')
        photo = dict(src='data:image/jpeg;base64,' + base64.b64encode(b'selected').decode(), alt='private')
        food = dict(first='Apple · private', topFoods=[['Apple', 5]], namedLabels=7,
                    loved=['apple'], meh=['egg'], allergenEntries=['private'])
        categories = ('fruit', 'vegetables', 'grains', 'protein', 'seafood', 'nutsAndSeeds', 'herbsAndSpices')
        food['flavorCategories'] = {k: dict(meals=789, foods=[['apple', 321]]) for k in categories}
        food['flavorCategories']['fruit']['meals'] = 197
        food['flavorCategories']['seafood']['meals'] = 1
        care = dict(diapers=100, nursingHours=4.42, nursingLeftPercent=50.75, nursingLeftHours='private',
                    nursingRightHours='private', nursingLifeShare='private', milkFeedsBreastMilkOnly='private',
                    pumping=dict(durationSeconds=7200, volumeMl=3785, sessions='private'))
        data = dict(snapshot=dict(food=food, care=care, birthStats=dict(birthAt='2026-01-01T01:42:00Z'),
                                  sleep=dict(overnightByMonth=[dict(month='2026-03', feeds=78, loggedDays=31)],
                                             longestNighttimeByMonth=[dict(month='2026-03', medianLongestHours=3.7)],
                                             lifetimeEstimateAsOf='2026-06-01T17:42:00Z', lifetimeEstimateHours=1401)),
                    photography=dict(milestonePhotos={'2026-01-01': {'Birth': photo}},
                                     familyPhotos=['private'], offMenuPhotos=[photo], through='2026-01-10',
                                     byPhotographerPhotos=dict(mom=36, dad=71, through='private'),
                                     castPhotos=dict(mom='private'), quizPhotos=dict(dad='private'),
                                     appearanceRoles=dict(mom='me', dad='other'),
                                     appearsWithFinn=dict(me=dict(photos=23, videos=4, dates='private'),
                                                          other=dict(photos=18, videos=2), extra='private'),
                                     appearsWithBabka=dict(photos=7, videos=1),
                                     nonDaycarePhotographedDays=8, finnaleDining=photo['src'],
                                     finnaleDreamland=photo['src'], sunFace=photo['src'],
                                     takenByBothParents=dict(photos=100, videos=8, videosWithDuration=8, videoRuntimeMinutes=10.5)),
                    milestones=dict(items=[dict(title=t, date=f'2026-0{i}-01') for i, t in
                                           enumerate(['Birth', 'Smile', 'Roll'], 1)]),
                    artwork=dict(works=[dict(photo, width=500, height=200, createdOn='private')]),
                    tripit=dict(greatCircleMiles=2345, completedTrips=3, map='private'), sleepStyles=[])
        selection = dict(portrait=key, dining=[key], highlights=[key], art={'Sun': key}, burrito="wrap-only", photoStrip={},
                         covers=dict(dining=key, dreamland=key, sun=key), crops={}, positions={},
                         sleep={name: [key] * 4 for name in 'ABCDEF'},
                         milestones={'Smile': None, 'Roll': key}, destinations=['Chicago'])
        with patch.object(friends, 'extras', return_value=photo['src']):
            out = friends.project(data, dict(months=[month()]), selection)
        self.assertNotRegex(json.dumps(out), 'private|2026-|birthAt|eligible|route|date|bins')
        self.assertEqual(out['months'][0]['sectors'], [[45, 100, 100]] * 96)
        self.assertEqual(len(out['highlights']), 1)
        self.assertNotIn('hours', out['sleep'])
        self.assertNotIn('weeks', out['sleep'])
        self.assertEqual(out['sleep']['percent'], 38)
        self.assertEqual(out['sleep']['night'], [dict(name='March', height=100)])
        self.assertEqual(out['camera']['percent'], 80)
        self.assertIsNone(out['camera']['drawings'])
        self.assertIsNone(out['camera']['quizDrawings'])
        self.assertEqual(out['camera']['photos'], 107)
        self.assertEqual(out['camera']['mediaTotal'], 108)
        self.assertEqual(out['camera']['byParent'], dict(mom=36, dad=71))
        self.assertEqual(out['camera']['appearances'], dict(
            mom=dict(photos=23, videos=4), dad=dict(photos=18, videos=2), babka=dict(photos=7, videos=1)))
        self.assertEqual(out['food']['categories']['fruit'], ['apple'])
        self.assertEqual(out['food']['planetScales']['fruit'], .5)
        self.assertEqual(out['food']['planetScales']['seafood'], .43)
        self.assertEqual(out['food']['planetScales']['protein'], 1)
        self.assertEqual(out['care']['left'], 50.8)
        self.assertNotRegex(json.dumps(out), 'loggedDays|loggedNights|nursingLifeShare|meals|789|321')
        self.assertEqual(out['milestones'][0]['months'], 1)
        self.assertEqual(out['travel']['miles'], 2300)
        with self.assertRaisesRegex(ValueError, 'Off Menu'):
            friends.project(data, dict(months=[month()]), dict(selection, dining=[key] * 7))
        selection['highlights'] = ['unreviewed']
        with patch.object(friends, 'extras', return_value=photo['src']), self.assertRaises(ValueError):
            friends.project(data, dict(months=[month()]), selection)


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'Requires FFmpeg')
class MediaTest(unittest.TestCase):
    def test_only_cropped_pixels_are_delivered(self):
        raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=160x120',
                                       '-frames:v', '1', '-c:v', 'mjpeg', '-f', 'image2pipe', 'pipe:1'])
        shot = raw + b'ftypMOVIE_PRIVATE'
        result = friends_media.still(shot, [.25, .25, .5, .5])
        jpeg = base64.b64decode(result.split(',')[1])
        self.assertNotIn(b'MOVIE_PRIVATE', jpeg)
        self.assertTrue(jpeg.endswith(b'\xff\xd9'))
        dimensions = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height',
                                               '-of', 'csv=p=0', 'pipe:0'], input=jpeg)
        self.assertEqual(dimensions.strip(), b'80,60')
        with self.assertRaises(ValueError):
            friends_media.still(shot, [.8, 0, .6, 1])

    def test_cast_drawings_require_approved_bytes_for_each_role(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'drawing.png').write_bytes(b'approved')
            item = dict(file='drawing.png', sha256=friends.digest(b'approved'))
            roles = ('mom', 'dad', 'babka')
            selected = dict.fromkeys(roles, item)
            with patch.object(friends, 'drawing', return_value='clean'):
                self.assertEqual(friends.cast_drawings(root, selected, roles), dict.fromkeys(roles, 'clean'))
            with self.assertRaises(ValueError):
                friends.cast_drawings(root, {'mom': item}, roles)
            (root / 'drawing.png').write_bytes(b'changed')
            with self.assertRaises(ValueError):
                friends.cast_drawings(root, selected, roles)

    def test_friends_video_does_not_fall_back_to_private(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'finn_message_edit.mp4').write_bytes(b'private')
            with self.assertRaises(ValueError):
                friends_media.friends_message(root, {'message': {}})


@unittest.skipUnless(shutil.which('pocketbase'), 'Install PocketBase to exercise HTTP')
class InvitationTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        hooks = self.root / 'hooks'
        hooks.mkdir()
        for name in ['friends.html', 'fann-errors.pb.js', 'friends.pb.js', 'friends-admin.pb.js', 'friends-access.js', 'review.pb.js', 'review-content.pb.js', 'cache.pb.js']:
            shutil.copy(friends.HERE / 'pb_hooks' / name, hooks)
        public = self.root / 'pb_public/js'
        public.mkdir(parents=True)
        shutil.copy(friends.HERE.parent / 'scrapbook/js/fann-playback.js', public)
        migrations = self.root / 'pb_migrations'
        migrations.mkdir()
        for path in (friends.HERE.parent / 'scrapbook/pb_migrations').glob('175*_*.js'):
            if path.name.startswith(('175750', '175780', '175790', '175800', '175810', '175820')):
                shutil.copy(path, migrations)
        (migrations / '1750000000_fixture.js').write_text("""
        migrate(app => {
          const admin = new Record(app.findCollectionByNameOrId('_superusers'));
          admin.set('email', 'fixture@example.com');
          admin.setPassword('fixture-password');
          app.save(admin);
          const users = app.findCollectionByNameOrId('users');
          users.fields.add(new TextField({name: 'username'}), new BoolField({name: 'canPost'}));
          app.save(users);
          for (const name of ['catherine', 'adam', 'viewer', 'poster']) {
            const user = new Record(users);
            user.set('username', name);
            user.set('canPost', name !== 'viewer');
            user.set('email', name + '@example.com');
            user.setPassword('fixture-password');
            app.save(user);
          }
        });
        """)
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            address = '127.0.0.1:' + str(sock.getsockname()[1])
        self.base = 'http://' + address
        server = subprocess.Popen(['pocketbase', 'serve', '--dir=disk', '--hooksDir=hooks',
                                   '--http=' + address, '--dev=false'], cwd=self.root, stdout=subprocess.DEVNULL)
        self.addCleanup(server.wait, 5)
        self.addCleanup(server.terminate)
        for _ in range(100):
            try:
                with urlopen(self.base + '/api/health', timeout=1):
                    return
            except URLError:
                time.sleep(.05)
        self.fail('PocketBase failed to start')

    def command(self, command, **kwargs):
        with redirect_stdout(io.StringIO()) as out:
            friends.manage(SimpleNamespace(local_root=self.root / 'disk', command=command, **kwargs))
        return out.getvalue()

    def request(self, secret='', path='/api/unwrapped/2026/friends', code=404):
        try:
            response = urlopen(Request(self.base + path, headers={'X-Finn-Invite': secret}), timeout=5)
        except HTTPError as error:
            response = error
        with response:
            self.assertEqual(response.status, code)
            if code == 200:
                self.assertIn('no-store', response.headers['Cache-Control'])
            raw = response.read()
            if code == 200 and path == '/api/unwrapped/2026/friends':
                self.assertEqual(int(response.headers['X-Reel-Bytes']), len(raw))
            return raw

    def admin(self, token='', code=200, **body):
        req = Request(self.base + '/api/finnbook/invitations/2026', json.dumps(body).encode(),
                      {'Authorization': token, 'Content-Type': 'application/json'})
        try:
            response = urlopen(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            data = response.read()
            self.assertEqual(response.status, code, data)
            self.assertIn('no-store', response.headers['Cache-Control'])
            return json.loads(data) if data else None

    def progress(self, secret, position, scene='hello', code=204, action='scene-enter',
                 session='11111111-1111-4111-8111-111111111111', **sample):
        data = json.dumps(dict(position=position, total=4, scene=scene, action=action, session=session, **sample)).encode()
        req = Request(self.base + '/api/unwrapped/2026/friends/progress', data,
                      {'Content-Type': 'application/json', 'X-Finn-Invite': secret})
        try:
            response = urlopen(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            self.assertEqual(response.status, code, response.read())

    def test_admin(self):
        def login(name, collection='users'):
            req = Request(self.base + '/api/collections/' + collection + '/auth-with-password',
                          json.dumps(dict(identity=name+'@example.com', password='fixture-password')).encode(),
                          {'Content-Type': 'application/json'})
            with urlopen(req) as response:
                return json.load(response)['token']

        owner = login('catherine')
        adam = login('adam')
        for token in ['', login('viewer'), login('poster')]:
            for action in ['list', 'create', 'reveal', 'revoke']:
                self.admin(token, 404, action=action)
        self.assertIsNone(self.admin(owner, action='list')['edition'])
        content = b'<html>approved friends edition</html>'
        release = friends.digest(content)
        preview = self.root / 'preview'
        preview.write_bytes(content)
        with patch.object(friends, 'PREVIEW', preview):
            self.command('publish', release=release)
        legacy = self.command('invite', label='old', release=release).strip().split('#')[1]
        self.admin(owner, 400, action='create', release=release, label='../bad')
        self.admin(owner, 400, action='create', release='0'*64, label='A')
        created = self.admin(owner, 201, action='create', release=release, label='Alex')
        key, secret = created['id'], created['secret']
        self.assertEqual(key, friends.digest(secret.encode()))
        self.assertEqual(self.request(secret, code=200), content)
        listing = self.admin(owner, action='list')
        self.assertEqual(listing['edition']['release'], release)
        self.assertNotIn(secret, str(listing))
        self.assertEqual({i['label']: i['available'] for i in listing['invitations']},
                         {'Alex': True, 'old': False})
        self.assertTrue(all(row['activity'] is None for row in listing['invitations']))
        self.progress('', 1, code=404)
        self.progress(secret, 5, code=400)
        self.progress(secret, 1, '../bad', code=400)
        self.progress(secret, 1, '--', code=400)
        self.progress(secret, 1, action='unapproved', code=400)
        self.progress(secret, 1, action='reload', session='bad', code=400)
        self.progress(secret, 1, action='open')
        self.progress(secret, 4, 'finnale')
        self.progress(secret, 4, 'finnale', action='sound')
        self.progress(secret, 1, action='reload', session='22222222-1111-4111-8111-111111111111')
        db = sqlite3.connect(self.root / 'disk/data.db')
        self.addCleanup(db.close)
        self.assertEqual(db.execute('SELECT invitation, alias, events, sessions, viewed FROM friendReviewActivity').fetchall(),
                         [(key, 'Alex', 4, 2, 2)])
        self.assertEqual(db.execute("SELECT release, scene FROM friendReviewEvents WHERE action='sound'").fetchall(),
                         [(release, 'finnale')])
        superuser = login('fixture', '_superusers')
        for collection in ['friendReviewEvents', 'friendReviewActivity']:
            path = self.base + '/api/collections/' + collection + '/records'
            for token in ['', owner, adam]:
                with self.assertRaises(HTTPError) as denied:
                    urlopen(Request(path, headers={'Authorization': token}))
                self.assertEqual(denied.exception.code, 403)
            with urlopen(Request(path, headers={'Authorization': superuser})) as response:
                records = json.load(response)['items']
                self.assertNotIn(secret, str(records))
                self.assertEqual(len(records), 4 if collection == 'friendReviewEvents' else 1)
        self.assertEqual(records[0]['scene'], 'finnale')
        self.assertTrue(records[0]['lastSeen'])
        rows = self.admin(owner, action='list')['invitations']
        self.assertEqual(self.admin(adam, action='list')['invitations'], rows)
        self.assertEqual(self.admin(adam, action='reveal', id=key)['secret'], secret)
        activity = {row['label']: row['activity'] for row in rows}
        self.assertIsNone(activity['old'])
        self.assertAlmostEqual(activity['Alex'].pop('lastViewed') / 1000, time.time(), delta=5)
        self.assertEqual(activity['Alex'], dict(position=4, scene='finnale', viewed=2, total=4, sessions=2, reloads=1))
        # Keep the URL and expiration when moving a link to an updated player.
        folder = self.root / 'disk/unwrapped/friends-2026'
        updated = content + b'<!-- player update -->'
        replacement = friends.digest(updated)
        (folder / 'releases' / (replacement + '.html')).write_bytes(updated)
        record = folder / 'invites' / key
        record.write_text(record.read_text().replace(release, replacement, 1))
        self.assertEqual(self.request(secret, code=200), updated)
        self.progress(secret, 2)
        self.progress(secret, 1, action='reload', session='33333333-1111-4111-8111-111111111111')
        moved = next(r for r in self.admin(owner, action='list')['invitations'] if r['id'] == key)
        self.assertEqual(moved['expires'], created['expires'])
        self.assertEqual(moved['release'], replacement)
        self.assertTrue(moved['activity'].pop('lastViewed'))
        self.assertEqual(moved['activity'], dict(position=4, scene='finnale', viewed=3, total=4, sessions=3, reloads=2))
        self.assertEqual(self.admin(owner, action='reveal', id=key)['secret'], secret)
        sample = dict(videoMs=27000, videoPlayedMs=8000, videoDurationMs=36000)
        self.progress(secret, 1, action='fann-error-prime-unsupported', code=400, **sample)
        self.progress(secret, 1, action='fann-error-prime-private', code=400)
        self.progress(secret, 1, action='fann-error-prime-unsupported',
                      browserError='MediaError 4 — Cannot open https://private.example/clip ' + secret)
        self.assertEqual(db.execute("SELECT browserError FROM friendReviewEvents WHERE action='fann-error-prime-unsupported'").fetchone(),
                         ('MediaError 4 — Cannot open [URL] [redacted]',))
        early = next(r for r in self.admin(owner, action='list')['invitations'] if r['id'] == key)
        self.assertEqual(early['activity']['message']['errors'], 'prime-unsupported')
        failure, = early['activity']['message']['failures']
        self.assertGreater(failure.pop('at'), 0)
        self.assertEqual(failure, dict(action='fann-error-prime-unsupported',
                                       browserError='MediaError 4 — Cannot open [URL] [redacted]'))
        self.assertEqual(early['activity']['message']['started'], 0)
        self.assertEqual(early['activity']['viewed'], 3)
        self.progress(secret, 3, action='fann-playing', code=400, **sample)
        self.progress(secret, 3, 'fann-message', action='fann-error-private', code=400, **sample)
        self.progress(secret, 3, 'fann-message', action='fann-progress', code=400,
                      **dict(sample, videoPlayedMs=30000))
        self.progress(secret, 3, 'fann-message', action='fann-progress', code=400,
                      **dict(sample, videoMs=90000))
        for i in range(4):
            self.progress(secret, 3, 'fann-message', action='fann-error-unsupported',
                          browserError='MediaError 4 — Failure ' + str(i), **sample)
        for event in ('fann-error-unsupported', 'fann-retry', 'fann-playing'):
            self.progress(secret, 3, 'fann-message', action=event, videoMs=0, videoPlayedMs=0, videoDurationMs=0)
        self.progress(secret, 3, 'fann-message', action='fann-progress', **sample)
        row = next(r for r in self.admin(adam, action='list')['invitations'] if r['id'] == key)
        self.assertCountEqual(row['activity']['message'].pop('errors').split(','), ['prime-unsupported', 'unsupported'])
        failures = row['activity']['message'].pop('failures')
        self.assertEqual([f['browserError'] for f in failures],
                         ['MediaError 4 — Failure ' + str(i) for i in (3, 2, 1)])
        self.assertEqual(row['activity']['message'], dict(sample, started=1, ended=0,
                         blocked=0, stalled=0, retries=1))
        self.progress(secret, 3, 'fann-message', action='fann-ended',
                      videoMs=36000, videoPlayedMs=17000, videoDurationMs=36000)
        row = next(r for r in self.admin(owner, action='list')['invitations'] if r['id'] == key)
        self.assertEqual(row['activity']['message']['ended'], 1)
        self.assertEqual(row['activity']['message']['videoPlayedMs'], 17000)

        user = db.execute("SELECT id FROM users WHERE username='catherine'").fetchone()[0]
        body = dict(sample, action='fann-progress', browserError='discard', user=user, edition='2026', scene='fann-message',
                    session='11111111-1111-4111-8111-111111111111')
        req = Request(self.base + '/api/collections/reviewEvents/records', json.dumps(body).encode(),
                      {'Authorization': owner, 'Content-Type': 'application/json'})
        with urlopen(req) as response:
            self.assertEqual(response.status, 200)
        self.assertEqual(db.execute("SELECT seconds, videoMs, videoPlayedMs, videoDurationMs "
                                    "FROM reviewActivity WHERE action='fann-progress'").fetchone(),
                         (0, 27000, 8000, 36000))
        self.assertEqual(db.execute("SELECT browserError FROM reviewEvents WHERE action='fann-progress'").fetchone(), ('',))
        body.update(action='fann-blocked', browserError='NotAllowedError — Playback denied blob:https://private/clip')
        req = Request(self.base + '/api/collections/reviewEvents/records', json.dumps(body).encode(),
                      {'Authorization': owner, 'Content-Type': 'application/json'})
        with urlopen(req) as response:
            self.assertEqual(response.status, 200)
        self.assertEqual(db.execute("SELECT browserError FROM reviewEvents WHERE action='fann-blocked'").fetchone(),
                         ('NotAllowedError — Playback denied [URL]',))
        old_id = friends.digest(legacy.encode())
        self.admin(owner, 404, action='reveal', id=old_id)
        self.admin(owner, 404, action='revoke', id='../bad')
        self.admin(adam, 204, action='revoke', id=key)
        self.request(secret)
        self.progress(secret, 2, code=404)
        for name in ('friendReviewEvents', 'friendReviewActivity'):
            self.assertEqual(db.execute('SELECT COUNT(*) FROM ' + name).fetchone(), (0,))
        self.admin(owner, 404, action='reveal', id=key)
        self.request(legacy, code=200)
        self.admin(owner, 204, action='revoke', id=old_id)
        self.request(legacy)

        expiring = self.admin(adam, 201, action='create', release=replacement, label='Sam')
        self.assertEqual(self.admin(owner, action='reveal', id=expiring['id'])['secret'], expiring['secret'])
        encrypted = folder / 'encrypted' / expiring['id']
        self.assertNotIn(expiring['secret'], encrypted.read_text())
        self.progress(expiring['secret'], 1)
        (folder / 'invites' / expiring['id']).write_text(replacement + ' 1000000000 Sam')
        self.admin(owner, 404, action='reveal', id=expiring['id'])
        self.assertFalse(self.admin(owner, action='list')['invitations'][0]['available'])
        self.command('revoke', id=expiring['id'])
        self.assertFalse(encrypted.exists())
        self.request(expiring['secret'])

    def test_independent_links(self):
        content = b'<html>friends fixture</html>'
        preview = self.root / 'preview'
        preview.write_bytes(content)
        release = friends.digest(content)
        with patch.object(friends, 'PREVIEW', preview):
            self.command('publish', release=release)
            with self.assertRaises(ValueError):
                self.command('publish', release='0' * 64)
        a, b = [self.command('invite', label=name, release=release).strip().split('#')[1] for name in ('A', 'B')]
        self.assertNotEqual(a, b)
        listing = self.command('list')
        self.assertIn(friends.digest(a.encode()), listing)
        self.assertNotIn(a, listing)
        landing = self.request(path='/unwrapped/2026/invite/', code=200)
        self.assertNotIn(content, landing)
        self.assertIn(b'function observeFann(', landing)
        self.assertIn(b'property="og:image" content="https://finnbook.wahsin.ski/assets/finn-unwrapped-social.jpg"', landing)
        self.assertIn(b'property="og:url" content="https://finnbook.wahsin.ski/unwrapped/2026/invite/"', landing)
        self.assertNotIn(a.encode(), landing)
        self.request()
        self.request('0' * 64)
        self.request(a, '/api/finnbook/review/2026')
        self.request(a, '/api/finnbook/review/2026/content/status')
        self.assertEqual(self.request(a, code=200), content)
        self.command('revoke', id=friends.digest(a.encode()))
        self.request(a)
        self.assertEqual(self.request(b, code=200), content)
        self.request(b, '/api/unwrapped/2026/friends?check=1', 204)
        record = self.root / 'disk/unwrapped/friends-2026/invites' / friends.digest(b.encode())
        self.assertAlmostEqual(int(record.read_text().split()[1]) - time.time(), 30 * 86400, delta=5)
        record.write_text(release + ' 1000000000 B')
        self.request(b)
        self.progress(b, 1, code=404)


if __name__ == '__main__':
    unittest.main()
