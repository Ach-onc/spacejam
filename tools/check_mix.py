"""Measure the songs, since numbers are easier to trust than small speakers:  python tools/check_mix.py"""
import json, pathlib, wave
import numpy as np
from scipy.signal import stft
O = pathlib.Path(__file__).resolve().parent.parent / 'music/out'
B = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
for p in sorted(O.glob('*.wav')):
    w = wave.open(str(p)); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).T / 32768; j = json.loads(p.with_suffix('.json').read_text())
    f, t, Z = stft(x.mean(0), 44100, nperseg=4096, noverlap=2048); P = np.abs(Z) ** 2; bar = 240 / j['bpm']
    band = lambda m: ' '.join(f"{10*np.log10(P[(f >= a) & (f < b)][:, m].sum(0).mean() + 1e-12):6.1f}" for a, b in B)
    print(j['title'], ' bands from', B[0][0], 'Hz'); side = (x[0] - x[1]) / 2; print('   width', round(float(np.sqrt((side ** 2).mean() / (x.mean(0) ** 2).mean())), 2), ' clipped samples', int((np.abs(x) > .985).sum()))
    for b in range(0, j['bars'], 8):
        m = (t >= b * bar) & (t < (b + 8) * bar); r = x[:, int(b * bar * 44100):int((b + 8) * bar * 44100)]; print(f'   bar {b:3} {20*np.log10(np.sqrt((r**2).mean())):6.1f} dB | {band(m)}')
