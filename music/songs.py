"""The built-in songs, written as code.   python music/songs.py [name ...]   ->  music/out/*.mp3 and *.json (the true note times, for tests)"""
import json, pathlib, subprocess, sys, time, wave
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import synth as S
OUT = pathlib.Path(__file__).parent / 'out'; OUT.mkdir(exist_ok=True)

class Song:
    def __init__(s, name, title, bpm, bars):
        s.name, s.title, s.bpm, s.bars = name, title, bpm, bars; s.step = 60 / bpm / 4; s.bar = s.step * 16; s.sec = s.bar * bars + 2.5
        s.bus = {k: S.Bus(s.sec) for k in ('kick', 'drums', 'bass', 'chords', 'pluck', 'lead', 'pad', 'fx')}; s.kicks = []; s.log = []; s.auto = []
    def at(s, bar, step=0): return bar * s.bar + step * s.step
    def put(s, bus, sig, bar, step=0, g=1.0, what=None):
        t = s.at(bar, step); s.bus[bus].add(sig, t, g)
        if what: s.log.append([round(t, 4), what])
    def drums(s, bar, kick='', snare='', clap='', hat='', snap='', g=1.0, swing=0.0):
        for kind, pat, fn, bus in (('kick', kick, S.kick, 'kick'), ('snare', snare, S.snare, 'drums'), ('clap', clap, S.clap, 'drums'), ('hat', hat, S.hat, 'drums'), ('snap', snap, S.snap, 'drums')):
            for i, c in enumerate(pat.replace(' ', '')):
                if c == '.': continue
                step = i * 16 / len(pat.replace(' ', '')); step += swing if int(step) % 2 else 0; v = {'x': 1, 'o': .6, '-': .35}.get(c, 1) * g
                s.put(bus, S.hat(.13) if (kind == 'hat' and c == 'O') else fn(), bar, step, v * (.8 if kind == 'hat' else 1), kind)
                if kind == 'kick': s.kicks.append(s.at(bar, step))
    def tune(s, bus, inst, bar, notes, g=1.0, tr=0, what='note', **k):
        for st, m, ln in notes: s.put(bus, inst(m + tr, round(ln * s.step, 5), **k), bar, st, g, what)
    def mix(s, levels, verb, echo, duckers, sweeps=()):
        n = s.bus['kick'].x.shape[1]; g = S.duck(n, s.kicks); out = np.zeros((2, n)); wet = np.zeros((2, n)); ec = np.zeros((2, n))
        for bus, kind, pts in sweeps:       # filter automation: points of (bar, cutoff)
            t = np.arange(n) / S.SR / s.bar; s.bus[bus].x = S.sweep(s.bus[bus].x, np.exp(np.interp(t, [p[0] for p in pts], [np.log(p[1]) for p in pts])), kind)
        for k, b in s.bus.items():
            x = b.x; e = np.sqrt(np.convolve((x ** 2).mean(0)[::50], np.ones(400) / 400, 'same')); top = np.percentile(e[e > 1e-4], 88) if (e > 1e-4).any() else 1; x = x * (levels[k] / top)
            if duckers.get(k): x = x * (1 - duckers[k] * (1 - g))
            out += x; wet += x * verb.get(k, 0); ec += x * echo.get(k, 0)
        out += S.pingpong(ec, s.step * 3); out += S.reverb(wet, 2.0) * (1 - .45 * (1 - g)); return S.master(out)
    def save(s, x):
        fade = np.ones(x.shape[1]); m = S.n_(2.0); fade[-m:] = np.linspace(1, 0, m) ** 1.5; x = x * fade; w = OUT / (s.name + '.wav')
        with wave.open(str(w), 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(S.SR); f.writeframes((x.T * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(w), '-c:a', 'libmp3lame', '-b:a', '160k', '-metadata', 'title=' + s.title, '-metadata', 'artist=spacejam', str(OUT / (s.name + '.mp3'))], check=True)
        (OUT / (s.name + '.json')).write_text(json.dumps({'title': s.title, 'bpm': s.bpm, 'bars': s.bars, 'sec': s.sec, 'events': sorted(s.log)}))
        rms = 20 * np.log10(np.sqrt((x ** 2).mean())); print(f'{s.title}: {x.shape[1]/S.SR:.0f}s, {rms:.1f} dB rms, peak {np.abs(x).max():.2f}, {len(s.log)} notes', flush=True)

# ================================================================ 1. bright, bouncy, big chords
def bubble_theory():
    s = Song('1-bubble-theory', 'Bubble Theory', 124, 76)
    ch = [(46, (58, 62, 65, 69, 72)), (48, (60, 64, 67, 72, 74)), (45, (57, 60, 64, 67, 72)), (50, (57, 60, 65, 69, 74)), (46, (58, 62, 65, 69, 72)), (48, (60, 64, 67, 72, 76)), (45, (57, 60, 65, 69, 72)), (50, (57, 62, 65, 69, 74))]
    A, G, E, F, D, C, d, c = 81, 79, 76, 77, 74, 72, 86, 84
    hook = [[(0, A, 3), (3, c, 3), (6, d, 2), (8, c, 3), (11, A, 3), (14, G, 2)], [(0, G, 3), (3, A, 3), (6, G, 2), (8, E, 4), (12, C, 2), (14, D, 2)], [(0, E, 3), (3, G, 3), (6, A, 2), (8, c, 3), (11, A, 3), (14, G, 2)], [(0, A, 6), (6, F, 2), (8, D, 2), (10, F, 2), (12, G, 2), (14, A, 2)],
            [(0, A, 3), (3, c, 3), (6, d, 2), (8, c, 3), (11, A, 3), (14, G, 2)], [(0, G, 3), (3, c, 3), (6, d, 2), (8, 88, 6), (14, d, 2)], [(0, c, 3), (3, A, 3), (6, G, 2), (8, F, 3), (11, G, 3), (14, A, 2)], [(0, F, 8), (12, c, 2), (14, d, 2)]]
    verse = [[(0, F, 4), (6, A, 2), (8, G, 6)], [(0, E, 4), (6, G, 2), (8, E, 6)], [(0, D, 2), (2, E, 2), (4, G, 4), (10, E, 4)], [(0, D, 8), (10, C, 2), (12, D, 2), (14, E, 2)], [(0, F, 4), (6, A, 2), (8, c, 6)], [(0, G, 4), (6, c, 2), (8, G, 6)], [(0, F, 2), (2, E, 2), (4, F, 4), (10, A, 4)], [(0, G, 8), (10, A, 2), (12, c, 2), (14, d, 2)]]
    stab = [(0, 3), (3, 3), (6, 2), (8, 3), (11, 3), (14, 2)]
    def chords(bar, i, mode):
        root, notes = ch[i % 8]
        if mode == 'drop':
            for st, ln in stab:
                for m in notes + (notes[1] + 12,): s.put('chords', S.supersaw(m, ln * s.step * .86), bar, st, what=None)
                s.log.append([round(s.at(bar, st), 4), 'chord'])
                s.put('bass', S.sub(root - 12, ln * s.step * .9), bar, st)
        elif mode == 'pad':
            for m in notes: s.put('pad', S.pad(m, s.bar), bar)
        elif mode == 'pump':
            for b in range(0, 16, 4):
                for m in notes: s.put('chords', S.supersaw(m, 2 * s.step, .55), bar, b + 2, .8)
                s.put('bass', S.bassline(root - 12, 1.8 * s.step), bar, b + 2); s.log.append([round(s.at(bar, b + 2), 4), 'bass'])
    def arp(bar, i, g=1.0):
        notes = ch[i % 8][1]
        for k, j in enumerate([0, 2, 4, 1, 3, 4, 2, 1, 0, 2, 4, 3, 4, 2, 3, 1]): s.put('pluck', S.pluck(notes[j] + 12, .12), bar, k, g * (.9 if k % 4 == 0 else .55), 'arp' if k % 2 == 0 else None)
    # intro: bells and bubbles
    for b in range(8):
        chords(b, b, 'pad'); s.tune('lead', S.bell, b, verse[b], .9)
        for k in (2, 7, 10, 13): s.put('fx', S.bubble(ch[b][1][(k * 3 + b) % 5] + 12), b, k, .5)
        if b >= 4: arp(b, b, .4); s.drums(b, snap='....x.......x...')
    # verse
    for b in range(8, 24):
        chords(b, b, 'pump'); chords(b, b, 'pad'); s.drums(b, kick='x...x...x...x...', clap='....x.......x...', hat='..O...O...O...O.' if b >= 16 else '--x---x---x---x-'); s.tune('lead', S.pluck, b, verse[b % 8], 1.1)
        if b >= 16: s.tune('lead', S.bell, b, verse[b % 8], .5, what=None); arp(b, b, .35)
    # build
    def build(b0):
        for k in range(8):
            b = b0 + k; chords(b, b, 'pad'); arp(b, b, .5 + k * .06)
            if k < 6: s.tune('lead', S.chop, b, [(0, ch[b % 8][1][4], 5), (8, ch[b % 8][1][3], 5)], .9, vowel='o')
            pat = ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx', '........        '][k]
            s.drums(b, snare=pat.replace('x', 'o') if k < 7 else '................', kick='x...x...x...x...' if k < 4 else '................')
        s.put('fx', S.riser(s.bar * 7.5), b0, 0, 1.0); s.put('lead', S.chop(84, 2 * s.step, 'a'), b0 + 7, 8, 1.1, 'vox'); s.put('lead', S.chop(86, 2 * s.step, 'e'), b0 + 7, 11, 1.1, 'vox'); s.put('lead', S.chop(88, 2 * s.step, 'a', 2), b0 + 7, 14, 1.1, 'vox')
    def drop(b0, bars, extra):
        s.put('fx', S.impact(), b0, 0, 1.1); s.put('drums', S.crash(), b0, 0, 1.2, 'crash')
        for b in range(b0, b0 + bars):
            i = b - b0; chords(b, i, 'drop'); s.tune('lead', S.chop, b, hook[i % 8], 1.0, vowel='aoei'[i % 4]); s.tune('lead', S.bell, b, hook[i % 8], .55, what=None)
            s.drums(b, kick='x.....x...x.....', snare='....x.......x...', clap='....x.......x...', hat='x.x.x.x.x.x.x.x.' if i % 2 else 'x.x.x.xxx.x.xxx.')
            if i % 8 == 7: s.drums(b, snare='..........o.oxxx')
            if i % 8 == 0 and i: s.put('drums', S.crash(), b, 0, .9)
            if extra: arp(b, i, .45)
            for k in (5, 13): s.put('fx', S.bubble(84 + (i * 5 + k) % 9), b, k, .6)
    build(24); drop(32, 16, False)
    # breather
    for b in range(48, 56):
        chords(b, b, 'pad'); s.tune('lead', S.lead, b, verse[b % 8], .8, tr=-12); arp(b, b, .3); s.drums(b, snap='....x.......x...')
    build(56); drop(64, 8, True)
    for b in range(72, 76): chords(b, b, 'pad'); s.tune('lead', S.bell, b, verse[b % 8], .8)
    x = s.mix(dict(kick=.235, drums=.115, bass=.165, chords=.19, pluck=.065, lead=.135, pad=.055, fx=.05), dict(drums=.10, chords=.2, pluck=.35, lead=.32, pad=.4, fx=.5), dict(pluck=.35, lead=.28), dict(bass=.85, chords=.9, pad=.8, pluck=.45, lead=.25),
              [('pluck', 'low', [(0, 1500), (8, 4000), (24, 1200), (31.5, 12000), (56, 1500), (63.5, 14000), (76, 9000)]), ('pad', 'high', [(0, 80), (24, 80), (31, 900), (32, 80), (56, 80), (63, 900), (64, 80)])]); s.save(x)

# ================================================================ 2. slower, shiny, night-drive
def chrome_milkshake():
    s = Song('2-chrome-milkshake', 'Chrome Milkshake', 106, 60)
    ch = [(41, (53, 60, 63, 68, 72)), (37, (56, 60, 61, 65, 72)), (44, (56, 60, 63, 67, 72)), (39, (55, 58, 63, 65, 70))]; Q = [ch[0], ch[0], ch[1], ch[1], ch[2], ch[2], ch[3], ch[3]]
    f, g, af, bf, c, db, eb, F2, G2, A2 = 65, 67, 68, 70, 72, 73, 75, 77, 79, 80
    tune = [[(0, c, 6), (6, eb, 2), (8, c, 4), (12, bf, 4)], [(0, af, 10), (12, g, 2), (14, af, 2)], [(0, bf, 6), (6, c, 2), (8, af, 8)], [(2, f, 2), (4, af, 2), (6, c, 2), (8, eb, 8)], [(0, eb, 6), (6, F2, 2), (8, eb, 4), (12, c, 4)], [(0, c, 10), (12, bf, 2), (14, c, 2)], [(0, bf, 4), (4, c, 4), (8, bf, 4), (12, g, 4)], [(0, g, 8), (10, af, 2), (12, bf, 2), (14, c, 2)]]
    top = [[(0, F2, 8), (8, G2, 4), (12, F2, 4)], [(0, eb, 6), (6, c, 10)], [(0, F2, 6), (6, G2, 2), (8, A2, 8)], [(0, G2, 4), (4, F2, 4), (8, eb, 8)], [(0, A2, 6), (6, G2, 2), (8, eb, 8)], [(0, c, 4), (4, eb, 4), (8, F2, 8)], [(0, G2, 8), (8, F2, 4), (12, eb, 4)], [(0, F2, 12), (14, eb, 2)]]
    def bass(b, i, busy=True):
        r = Q[i % 8][0] - 12
        for k in range(0, 16, 2 if not busy else 1):
            if busy and k % 4 == 0: continue
            s.put('bass', S.bassline(r + (12 if k % 4 == 2 else 0), .85 * s.step, .9), b, k, 1 if k % 4 == 2 else .7, 'bass' if k % 4 == 2 else None)
    def pads(b, i):
        for m in Q[i % 8][1]: s.put('pad', S.pad(m, s.bar), b)
    def stabs(b, i, br=.8):
        for st, ln in ((0, 1.5), (3, 1.5), (6, 3), (10, 1.5), (12, 3)):
            for m in Q[i % 8][1]: s.put('chords', S.supersaw(m, ln * s.step, br, 5, .1), b, st)
            s.log.append([round(s.at(b, st), 4), 'chord'])
    def arp(b, i, g):
        n = Q[i % 8][1]
        for k in range(16): s.put('pluck', S.pluck(n[[0, 2, 3, 4, 3, 2, 4, 1][k % 8]] + 12 * (k // 8 % 2) + 12, .1, .8), b, k, g * (1 if k % 4 == 0 else .6), 'arp' if k % 2 == 0 else None)
    def beat(b, full): s.drums(b, kick='x...x...x...x...', snare='....x.......x...', clap='....x.......x...', hat='x-O-x-O-x-O-x-O-' if full else '..x...x...x...x.'); (b % 4 == 3 and [s.put('drums', S.tom(m), b, st, .8, 'tom') for st, m in ((12, 55), (13, 52), (14, 48), (15, 45))])
    for b in range(0, 8): pads(b, b); arp(b, b, .7 if b < 4 else .9); b >= 4 and bass(b, b, False); b >= 4 and s.drums(b, hat='..x...x...x...x.')
    s.put('fx', S.riser(s.bar * 2), 6)
    for b in range(8, 24): pads(b, b); bass(b, b); beat(b, b >= 16); s.tune('lead', S.lead, b, tune[b % 8], 1.0, slide=1.0); b >= 16 and arp(b, b, .5)
    s.put('drums', S.crash(), 8, 0, 1); s.put('drums', S.crash(), 16, 0, 1)
    for b in range(24, 28): pads(b, b); arp(b, b, .9); s.drums(b, snap='....x.......x...'); s.tune('lead', S.chop, b, [(0, Q[b % 8][1][4], 7), (8, Q[b % 8][1][3], 7)], .9, vowel='o')
    for b, p in ((26, 'x...x...x...x...'), (27, 'x.x.x.x.xxxxxxxx')): s.drums(b, snare=p.replace('x', 'o'))
    s.put('fx', S.riser(s.bar * 4), 24, 0, 1.2)
    for b in range(28, 44):
        i = b - 28; bass(b, i); beat(b, True); stabs(b, i); arp(b, i, .45); s.tune('lead', S.lead, b, top[i % 8], 1.0, slide=2.0); s.tune('lead', S.chop, b, top[i % 8], .45, tr=-12, what=None, vowel='a')
        if i % 8 == 0: s.put('fx', S.impact(), b); s.put('drums', S.crash(), b, 0, 1.2, 'crash')
    for b in range(44, 48): pads(b, b); s.tune('lead', S.bell, b, tune[b % 8], 1, tr=12); b == 47 and s.drums(b, snare='o.o.o.o.oooooooo')
    s.put('fx', S.riser(s.bar * 2), 46, 0, 1.2)
    for b in range(48, 56):
        i = b - 48; bass(b, i); beat(b, True); stabs(b, i, 1); arp(b, i, .55); s.tune('lead', S.lead, b, top[i % 8], 1.0, slide=2.0); s.tune('lead', S.bell, b, tune[i % 8], .5, tr=12, what=None)
        if i == 0: s.put('fx', S.impact(), b); s.put('drums', S.crash(), b, 0, 1.2, 'crash')
    for b in range(56, 60): pads(b, b); arp(b, b, .8 - (b - 56) * .15)
    x = s.mix(dict(kick=.23, drums=.125, bass=.16, chords=.14, pluck=.07, lead=.14, pad=.07, fx=.05), dict(drums=.22, chords=.25, pluck=.3, lead=.35, pad=.4, fx=.5), dict(pluck=.4, lead=.35), dict(bass=.6, chords=.75, pad=.7, pluck=.3, lead=.15),
              [('pluck', 'low', [(0, 700), (7.5, 5000), (24, 1500), (28, 9000), (56, 9000), (60, 900)])]); s.save(x)

# ================================================================ 3. fast and mean
def jawbreaker():
    s = Song('3-jawbreaker', 'Jawbreaker', 172, 96)
    ch = [(36, (60, 63, 67, 70)), (32, (60, 63, 67, 68)), (34, (58, 62, 65, 69)), (31, (58, 62, 65, 67))]; Q = [ch[0], ch[0], ch[1], ch[1], ch[2], ch[2], ch[3], ch[3]]
    C, D, Eb, F, G, Ab, Bb, c, d, eb, f, g2 = 72, 74, 75, 77, 79, 80, 82, 84, 86, 87, 89, 91
    riff = [[(0, C, 2), (3, Eb, 2), (6, G, 2), (8, F, 2), (11, Eb, 2), (14, D, 2)], [(0, C, 4), (6, Bb, 2), (8, G, 6)], [(0, C, 2), (3, Eb, 2), (6, Ab, 2), (8, G, 2), (11, F, 2), (14, Eb, 2)], [(0, F, 4), (6, G, 2), (8, Eb, 6)], [(0, D, 2), (3, F, 2), (6, Bb, 2), (8, Ab, 2), (11, G, 2), (14, F, 2)], [(0, D, 4), (6, F, 2), (8, Bb, 6)], [(0, G, 2), (3, Bb, 2), (6, d, 2), (8, c, 2), (11, Bb, 2), (14, G, 2)], [(0, d, 4), (4, c, 4), (8, Bb, 4), (12, G, 4)]]
    sky = [[(0, G, 12), (12, Bb, 4)], [(0, c, 16)], [(0, Bb, 8), (8, Ab, 8)], [(0, G, 16)], [(0, F, 12), (12, G, 4)], [(0, Bb, 16)], [(0, d, 8), (8, c, 8)], [(0, Bb, 12), (12, G, 4)]]
    def brk(b, v): s.drums(b, kick=['x.........x.....', 'x.........x..x..', 'x..x......x.....', 'x.........x.....'][v % 4], snare='....x.......x...' if v % 4 != 3 else '....x..o....x.oo', hat='x.x.x.x.x.x.x.x.' if v % 2 else 'x-x-x-xxx-x-x-x-')
    def low(b, i, wob):
        r = Q[i % 8][0]
        for st, ln, o in ((0, 6, 0), (6, 4, 0), (10, 3, 12), (13, 3, 7)) if i % 2 == 0 else ((0, 8, 0), (8, 4, 3 if i % 8 != 7 else 2), (12, 4, 0)): s.put('bass', S.reese(r + o, round(ln * s.step * .95, 5), wob), b, st, 1, 'bass')
    def pads(b, i):
        for m in Q[i % 8][1]: s.put('pad', S.pad(m, s.bar), b)
    def arp(b, i, g):
        n = Q[i % 8][1]
        for k in range(0, 16, 2): s.put('pluck', S.pluck(n[[0, 1, 2, 3, 2, 3, 1, 2][k // 2]] + 12, .15), b, k, g, 'arp')
    for b in range(0, 16): pads(b, b); arp(b, b, .6 + b * .02); b >= 8 and s.tune('lead', S.bell, b, sky[b % 8], .9); b >= 8 and s.drums(b, hat='x.x.x.x.x.x.x.x.', kick='x...............')
    for b, p in ((12, 'x.......x.......'), (13, 'x...x...x...x...'), (14, 'x.x.x.x.x.x.x.x.'), (15, 'xxxxxxxxxxxx....')): s.drums(b, snare=p.replace('x', 'o'))
    s.put('fx', S.riser(s.bar * 7.7), 8, 0, 1.2); s.put('lead', S.chop(84, 2 * s.step, 'a', -5), 15, 13, 1.2, 'vox')
    def drop(b0, bars, hard):
        for b in range(b0, b0 + bars):
            i = b - b0; brk(b, i); low(b, i, s.bpm / 60 * (2 if hard and i % 4 == 3 else 1)); s.tune('lead', S.pluck, b, riff[i % 8], 1.2); s.tune('lead', S.lead, b, riff[i % 8], .5, what=None)
            if hard:
                for st in (0, 6): [s.put('chords', S.supersaw(m, 1.6 * s.step), b, st) for m in Q[i % 8][1]]
            if i % 16 == 0: s.put('fx', S.impact(), b); s.put('drums', S.crash(), b, 0, 1.2, 'crash')
            elif i % 8 == 0: s.put('drums', S.crash(), b, 0, .8)
    drop(16, 32, False)
    for b in range(48, 64): pads(b, b); s.tune('lead', S.lead, b, sky[b % 8], 1.1, slide=1.0); arp(b, b, .45); s.drums(b, kick='x...............', snare='........x.......', hat='..x...x...x...x.')
    for b, p in ((60, 'x.......x.......'), (61, 'x...x...x...x...'), (62, 'x.x.x.x.x.x.x.x.'), (63, 'xxxxxxxxxxxx....')): s.drums(b, snare=p.replace('x', 'o'))
    s.put('fx', S.riser(s.bar * 7.7), 56, 0, 1.2); s.put('lead', S.chop(87, 2 * s.step, 'e', -7), 63, 13, 1.2, 'vox')
    drop(64, 28, True)
    for b in range(92, 96): pads(b, b); s.tune('lead', S.bell, b, sky[b % 8], .9)
    x = s.mix(dict(kick=.225, drums=.135, bass=.165, chords=.11, pluck=.09, lead=.13, pad=.07, fx=.05), dict(drums=.12, chords=.25, pluck=.35, lead=.25, pad=.4, fx=.5), dict(pluck=.35, lead=.25), dict(bass=.7, chords=.6, pad=.6, pluck=.3, lead=.15),
              [('pluck', 'low', [(0, 600), (15.5, 9000), (48, 1200), (63.5, 12000), (96, 8000)])]); s.save(x)

ALL = dict(bubble=bubble_theory, chrome=chrome_milkshake, jaw=jawbreaker)
if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    if len(names) == 1: ALL[names[0]]()
    else:       # one process per song
        for p in [subprocess.Popen([sys.executable, __file__, n]) for n in names]: p.wait()
