"""Photograph moments of the game, several at once:   python tools/shots.py name ... | all      -> shots/<name>.png
Each scene is a song, a level and a list of (seconds to run, picture name)."""
import subprocess, sys, time
from pw import *
SCENES = {
 'title': (0, 'cruise', None, [(2.5, 'title')]), 'menu': (0, 'cruise', 'menu', [(1.5, 'menu')]), 'launch': (0, 'cruise', 'play', [(.5, 'launch1'), (.7, 'launch2'), (.55, 'launch3'), (.25, 'launch4')]),
 'drop': (0, 'cruise', 'play@59', [(2.2, 'drop1'), (.75, 'drop2'), (.12, 'drop3'), (.35, 'drop4'), (1.6, 'drop5')]), 'mid': (1, 'crush', 'play@66', [(1, 'mid1'), (2.5, 'mid2'), (2, 'mid3'), (2, 'mid4')]),
 'fast': (2, 'crush', 'play@30', [(1, 'fast1'), (1.5, 'fast2'), (1.5, 'fast3'), (1.5, 'fast4')]), 'calm': (0, 'cruise', 'play@94', [(1, 'calm1'), (3, 'calm2'), (3, 'calm3')]), 'end': (0, 'cruise', 'play@146', [(1.5, 'end1'), (2.4, 'end2'), (2, 'end3')]), 'rewind': (0, 'cruise', 'play@70', [(1, 'rw0'), ('quit', ''), (.7, 'rw1'), (.6, 'rw2'), (3.2, 'rw3')]),
 'dead': (1, 'cruise', 'play@36', [(1, 'dead0'), ('die', ''), (.8, 'dead1'), (3.6, 'dead2')]),
}
def one(name):
    song, level, start, steps = SCENES[name]
    with Page(1600, 900) as p:
        p.wait_for_function('window.ready', timeout=90000)
        p.evaluate('async([i,l])=>{game.sim=true;game.auto=true;if(i!==cur())await choose(i,true);game.setLevel(l);function cur(){return list.findIndex(e=>e.id===game.now?.entry.id)}}', [song, level])
        run = lambda s: p.evaluate('''s=>{const n=Math.round(s*60);for(let i=0;i<n;i++)game.step(1/60);return new Promise(r=>requestAnimationFrame(()=>{world.render(.016);r()}))}''', s)
        run(2.2)
        if start: p.keyboard.press('KeyZ'); run(.1); p.wait_for_timeout(850)
        if start and start.startswith('play'):
            p.evaluate('()=>game.start()')
            if '@' in start: p.evaluate('''t=>{game.t=t;game.i=game.map.items.findIndex(o=>o.t>=t);game.run.combo=30;game.run.score=48200;game.pose=1;game.mix=1;for(const l of world.letters)l.hit=true,l.o={x:999,y:0,z:0,vx:0,vy:0,vz:0,r:0,w:0};for(let i=0;i<60;i++){game.t=t;game.step(1/600)}}''', float(start.split('@')[1]))
        for s, pic in steps:
            if s == 'die': p.evaluate('()=>{game.auto=false;game.die()}'); continue
            if s == 'quit': p.evaluate('()=>game.quit()'); continue
            run(s)
            if pic[:3] in ('end', 'dea'): p.wait_for_timeout(650)
            p.screenshot(path=str(ROOT / f'shots/{pic}.png'))
if __name__ == '__main__':
    a = list(SCENES) if sys.argv[1:] == ['all'] else sys.argv[1:]; (ROOT / 'shots').mkdir(exist_ok=True)
    if len(a) == 1: one(a[0])
    else:
        run = []
        for n in a:                     # three browsers at a time is as much as the graphics card likes
            while sum(q.poll() is None for _, q in run) >= 3: time.sleep(.1)
            run.append((n, subprocess.Popen([sys.executable, __file__, n])))
        for n, q in run:
            if q.wait(): print('FAIL', n)
