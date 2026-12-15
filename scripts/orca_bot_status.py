#!/usr/bin/env python3
"""Enumerate Orca bot chats' live status (same source as the UI spinning indicator).

Reads %APPDATA%/orca/agent-session-domain.db (copied to temp together with -wal/-shm
so the live database is never touched):
  - journal_items: latest kind='turn' row's lifecycle_state == 'running' -> spinner ON
  - journal_chat_state.last_activity_at -> last activity time / age
A spinner that is ON but has no activity for more than STALE_MINUTES is reported as stale.

Usage:
  python scripts/orca_bot_status.py                         # all sessions active in last 12h
  python scripts/orca_bot_status.py front1=ff1cd07b arch=6e45ac58   # named view
"""
import datetime
import os
import shutil
import sqlite3
import sys
import tempfile
import time

STALE_MINUTES = 10


def main():
    args = sys.argv[1:]
    named = []
    for a in args:
        if '=' in a:
            name, prefix = a.split('=', 1)
            named.append((name, prefix.strip()))
        else:
            named.append((a, a))

    base = os.path.join(os.environ.get('APPDATA', ''), 'orca')
    src = os.path.join(base, 'agent-session-domain.db')
    if not os.path.exists(src):
        print('agent-session-domain.db not found: ' + src)
        return 1
    tmp = os.path.join(tempfile.gettempdir(), 'orca_asd_status_cli.db')
    c = None
    try:
        uri = 'file:' + src.replace('\\', '/') + '?mode=ro'
        c = sqlite3.connect(uri, uri=True, timeout=2)
        c.execute('select count(*) from journal_chat_state').fetchone()
    except Exception:
        if c is not None:
            c.close()
        for suffix in ('', '-wal', '-shm'):
            s = src + suffix
            if os.path.exists(s):
                for attempt in range(5):
                    try:
                        shutil.copy2(s, tmp + suffix)
                        break
                    except PermissionError:
                        time.sleep(0.2)
        c = sqlite3.connect(tmp, timeout=2)
    now = time.time() * 1000

    def fmt(ms):
        if not ms:
            return '-'
        return datetime.datetime.fromtimestamp(ms / 1000).strftime('%H:%M:%S')

    def rows_for(sid_like):
        out = []
        for sid, act in c.execute(
            'select session_id, last_activity_at from journal_chat_state where session_id like ?',
            (sid_like + '%',),
        ):
            turn = c.execute(
                "select sequence, lifecycle_state from journal_items "
                "where session_id=? and kind='turn' order by sequence desc limit 1",
                (sid,),
            ).fetchone()
            spinner = bool(turn and turn[1] == 'running')
            age = round((now - act) / 60000, 1) if act else None
            stale = spinner and age is not None and age > STALE_MINUTES
            out.append((sid, spinner, stale, age, act, turn[0] if turn else None))
        return out

    if named:
        for name, prefix in named:
            rs = rows_for(prefix)
            if not rs:
                print(f'{name:12s} NOT FOUND ({prefix})')
                continue
            for sid, spinner, stale, age, act, seq in rs:
                flag = 'ON' if spinner else 'OFF'
                tail = ' STALE(>%dm)' % STALE_MINUTES if stale else ''
                print(f'{name:12s} {sid[:8]} spinner={flag:3s} age_min={age} last={fmt(act)} seq={seq}{tail}')
        return 0

    seen = set()
    rows = []
    for sid, act in c.execute('select session_id, last_activity_at from journal_chat_state'):
        if not act or now - act > 12 * 3600 * 1000:
            continue
        if sid in seen:
            continue
        seen.add(sid)
        for r in rows_for(sid):
            rows.append(r)
    rows.sort(key=lambda r: (not r[1], r[0]))
    for sid, spinner, stale, age, act, seq in rows:
        flag = 'ON' if spinner else 'OFF'
        tail = ' STALE(>%dm)' % STALE_MINUTES if stale else ''
        print(f'{sid[:8]} spinner={flag:3s} age_min={age} last={fmt(act)} seq={seq}{tail}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
