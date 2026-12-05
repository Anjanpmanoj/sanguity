#!/usr/bin/env python3
"""The demo with the vitals it doesn't have, served for a look at Body and activity's Vitals cards (#1285).

The demo has no glucose, no home blood pressure, temperature or blood oxygen, and no workouts with heart rate, so
those cards don't show on it. This serves a throwaway copy of the demo (tools/screenshots.py's) with the fictional
fixtures the browser check adds for them: a meter's finger-sticks and a fortnight of CGM days (#181), home and
visit blood pressure, body temperature and blood oxygen, a visit's reading flagged by its report among them (#180,
#184), and workouts with heart rate (#197), with a birth date so their zones show. Nothing real is read or written:
the data folder, key and account exist only while it runs.

  python3 tests/vitals_fixture.py [PORT]    # prints READY <address>; sign in as tools/screenshots.py's USER and PW
"""
import os, socket, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
sys.path.insert(0, os.path.join(ROOT, "tests"))


def add(tmp):
    """The fixtures, into the demo's build and watch summary in tmp (screenshots.start's extra)"""
    import browser_check as bc
    build, watch = os.path.join(tmp, "build"), os.path.join(tmp, "watch")
    bc.add_glucose_watch(watch)
    bc.add_vitals_records(build, watch)
    bc.add_workout_hr(watch)


def birth_date():
    """the birth date the zones are worked out from (browser_check's ZONE_BIRTH), as About this person saves it"""
    import browser_check as bc
    from server import db as dbm, settings
    db = dbm.connect()
    settings.put(db, "person.birthDate", bc.ZONE_BIRTH, "profile", 1)
    db.commit()
    db.close()


if __name__ == "__main__":
    import screenshots
    if len(sys.argv) > 1:   # on the port asked for: the next socket bound to any port gets it
        port, bind = int(sys.argv[1]), socket.socket.bind
        socket.socket.bind = lambda self, addr: bind(self, ("127.0.0.1", port) if addr == ("127.0.0.1", 0) else addr)
    srv, base = screenshots.start(tempfile.mkdtemp(prefix="sanguity-vitals-"), extra=add)
    birth_date()
    print("READY", base, flush=True)
    while True:
        time.sleep(3600)
