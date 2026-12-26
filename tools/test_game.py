"""Use the game like a person would.   python tools/test_game.py [part ...]     (all parts, four at a time; timing-sensitive ones run alone)"""
import subprocess, sys, time
from pw import *
bad = []
def ok(name, c, info=''):
    print(('ok   ' if c else 'FAIL ') + name, info, flush=True); c or bad.append(name)
def ready(p): p.wait_for_function('window.ready', timeout=90000)
def enter(p): p.keyboard.press('KeyZ'); p.wait_for_function('()=>game.state==="menu"')
SIM = '''async([i,l,auto,sec])=>{game.sim=true;game.auto=auto;const idx=list.findIndex(e=>e.id===game.now.entry.id);if(idx!==i)await choose(i,true);game.setLevel(l);for(let k=0;k<150;k++)game.step(1/60);const started=game.start();let n=0,maxStep=0;while(["play","dying"].includes(game.state)&&n<sec*60){game.step(1/60);n++}return {started,state:game.state,t:game.t,run:game.run,bits:stage.bits.length}}'''
def full(i, levels):
    with Page(640, 360) as p:
        ready(p); enter(p)
        for l in levels:
            r = p.evaluate(SIM, [i, l, True, 200]); q = r['run']; ok(f'song {i+1} {l}: perfect pilot finishes', r['started'] and r['state'] == 'over' and q['miss'] == 0 and q['crash'] == 0 and q.get('acc', 0) >= (.985 if l == 'cruise' else .93), f"{q.get('rank')} acc {q.get('acc', 0):.3f} score {q['score']} combo {q['best']} miss {q['miss']} crash {q['crash']}")
            p.evaluate('()=>{game.quit();for(let k=0;k<400;k++)game.step(1/60)}'); ok('  back at the menu', p.evaluate('()=>game.state') == 'menu' and p.locator('#menu').is_visible())
        ok('  no errors', not p.errors, p.errors[:2])
def t_song1cruise(): full(0, ['cruise'])
def t_song1crush(): full(0, ['crush'])
def t_song2cruise(): full(1, ['cruise'])
def t_song2crush(): full(1, ['crush'])
def t_song3cruise(): full(2, ['cruise'])
def t_song3crush(): full(2, ['crush'])
def t_idle():
    with Page(640, 360) as p:
        ready(p); enter(p); r = p.evaluate(SIM, [0, 'cruise', False, 200]); ok('doing nothing on Cruise ends the run', r['state'] == 'over' and not r['run']['done'], f"at {r['t']:.0f}s"); p.wait_for_timeout(300); ok('  says so', 'Shield' in p.locator('#over').inner_text())
        p.evaluate('()=>{game.quit();for(let k=0;k<400;k++)game.step(1/60)}'); r = p.evaluate(SIM, [0, 'chill', False, 200]); ok('doing nothing on Chill still finishes', r['state'] == 'over' and r['run']['done'], f"rank {r['run']['rank']}")
def t_menu():
    with Page(1280, 720) as p:
        ready(p); ok('title waits', p.locator('#press').is_visible() and p.evaluate('()=>game.state') == 'title'); enter(p); p.wait_for_timeout(600)
        p.keyboard.press('ArrowDown'); p.wait_for_function('()=>game.now.entry.id.startsWith("2-")&&!game.pending&&!game.morph', timeout=20000); ok('arrow keys pick a song', p.locator('.song[aria-selected=true] b').inner_text() == 'Chrome Milkshake')
        p.keyboard.press('ArrowRight'); ok('left and right pick a level', p.locator('#levels [aria-checked=true]').inner_text() == 'Crush'); p.wait_for_timeout(1200)
        p.click('#paints button:nth-child(3)'); p.click('#gear'); ok('settings open', p.locator('#settings').is_visible()); p.fill('#off', '60'); ok('sound delay applies', p.evaluate('()=>game.offset') == .06); p.fill('#off', '0'); p.click('#settings .candy'); ok('settings close', not p.locator('#settings').is_visible())
        p.click('#go'); p.wait_for_timeout(300); ok('Play launches', p.evaluate('()=>game.state') == 'play'); p.wait_for_timeout(4500); t = p.evaluate('()=>game.t'); ok('the song is running', .3 < t < 3, round(t, 2))
        p.keyboard.press('Escape'); p.wait_for_timeout(250); a = p.evaluate('()=>game.t'); p.wait_for_timeout(700); b = p.evaluate('()=>game.t'); ok('Esc pauses', a == b and p.locator('#pause').is_visible()); p.keyboard.press('Escape'); p.wait_for_timeout(2600); c = p.evaluate('()=>[game.t,game.state]'); ok('and carries on', c[1] == 'play' and .2 < c[0] - b < 1.6, c)
        p.keyboard.press('KeyR'); p.wait_for_timeout(2200); c = p.evaluate('()=>[game.t,game.state]'); ok('R restarts', c[1] == 'play' and c[0] < 0, c); p.keyboard.press('Escape'); p.wait_for_timeout(200); p.click('#pause >> text=Back to menu'); p.wait_for_function('()=>game.state==="menu"', timeout=8000); ok('quit to menu', p.locator('#menu').is_visible())
        p.reload(); ready(p); ok('remembers song, level and paint', p.evaluate('()=>[game.now.entry.id[0],game.level,document.querySelector("#paints [aria-checked=true]").title]') == ['2', 'crush', 'Grape']); ok('no errors', not p.errors, p.errors[:3])
def t_mouse():
    with Page(1280, 720) as p:
        ready(p); enter(p); p.wait_for_timeout(1500); p.click('#go'); p.wait_for_timeout(3300); out = []
        for x in (.2, .8, .5): p.mouse.move(1280 * x, 400, steps=4); p.wait_for_timeout(450); out.append(p.evaluate('()=>game.ship.x'))
        ok('mouse steers', out[0] < -3 and out[1] > 3 and abs(out[2]) < .6, [round(v, 1) for v in out]); p.mouse.move(640, 80, steps=3); p.wait_for_timeout(400); hi = p.evaluate('()=>game.ship.y'); p.mouse.move(640, 690, steps=3); p.wait_for_timeout(400); lo = p.evaluate('()=>game.ship.y'); ok('up and down too', hi - lo > 4, [round(hi, 1), round(lo, 1)])
        p.mouse.down(); p.mouse.up(); ok('click dashes', p.evaluate('()=>game.t-game.pressed') < .3); p.keyboard.down('KeyA'); p.wait_for_timeout(500); x = p.evaluate('()=>[game.ship.x,input.mode]'); p.keyboard.up('KeyA'); ok('keys take over', x[0] < -3 and x[1] == 'keys', x); ok('cursor hides while flying', p.evaluate('()=>getComputedStyle(document.body).cursor') == 'none')
def t_songs():
    d = ROOT / 'shots'; m = ROOT / 'music/out/2-chrome-milkshake.mp3'
    for args, f in ((['-t', '50', '-af', 'atempo=1.12'], "My_song & <b>co</b>.m4a"), (['-t', '40', '-ac', '1', '-ar', '22050'], 'mono.wav'), (['-t', '5'], 'short.mp3')): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(m), '-vn', *args, str(d / f.replace('<b>', '').replace('</b>', ''))], check=True)
    (d / 'fake.mp3').write_bytes(b'not music' * 500); (d / 'notes.txt').write_text('hi')
    with Page(1280, 720) as p:
        ready(p); enter(p); p.set_input_files('#file', str(d / 'My_song & co.m4a')); p.wait_for_function('()=>game.now.entry.mine&&!document.querySelector("#go.busy")', timeout=30000); r = p.evaluate('()=>({bpm:game.now.song.bpm,items:game.map.items.length,title:document.querySelector(".song[aria-selected=true] b").textContent})'); ok('add a song', abs(r['bpm'] - 106 * 1.12) < 1.5 and r['items'] > 40 and r['title'] == 'My song & co', r)
        p.set_input_files('#file', str(d / 'mono.wav')); p.wait_for_function('()=>game.now.entry.title==="mono"', timeout=30000); ok('a mono low-rate file', True); p.wait_for_timeout(1500); p.click('#go'); p.wait_for_timeout(500); ok('and it plays', p.evaluate('()=>game.state') == 'play'); p.keyboard.press('Escape'); p.click('#pause >> text=Back to menu'); p.wait_for_function('()=>game.state==="menu"')
        for f, want in (('short.mp3', 'too short'), ('fake.mp3', "Can't read"), ('notes.txt', "isn't a sound file")): p.set_input_files('#file', str(d / f)); p.wait_for_function('w=>document.querySelector("#note").textContent.includes(w)', arg=want, timeout=15000); ok(f'{f} is refused kindly', True, p.locator('#note').inner_text())
        p.reload(); ready(p); n = p.evaluate('()=>list.map(e=>e.title)'); ok('added songs survive a reload', 'My song & co' in n and 'mono' in n, n); ok('broken ones are not kept', 'fake' not in n and 'short' not in n)
        enter(p); i = n.index('mono'); s = p.locator('.song').nth(i); s.hover(); s.locator('.x').click(); s.locator('.x').click(); p.wait_for_timeout(800); ok('remove a song', 'mono' not in p.evaluate('()=>list.map(e=>e.title)')); p.reload(); ready(p); ok('and it stays gone', 'mono' not in p.evaluate('()=>list.map(e=>e.title)'))
LIVE = '''sec=>new Promise(r=>{const f=[],e=[],w=[];let l=performance.now();const t0=l;(function g(n){f.push(n-l);l=n;const c=audio.ctx;if(game.state==='play')e.push((c.currentTime-game.zero-(c.outputLatency||0)-game.t)*1000);if(n-t0<sec*1000)requestAnimationFrame(g);else{f.sort((a,b)=>a-b);const a=e.slice(20).map(Math.abs).sort((a,b)=>a-b);r({fps:1000/(f.reduce((a,b)=>a+b)/f.length),p99:f[f.length*.99|0],worst:f[f.length-1],sync:a[a.length>>1],sync99:a[a.length*.99|0],tier:tier(),hit:game.run.hit,miss:game.run.miss,calls:world.renderer.info.render.calls,tris:world.renderer.info.render.triangles})}})(l);function tier(){return world.scale+(stage.lite?' lite':'')}})'''
def live(weak):
    with Page(2560, 1440, weak=weak) as p:
        ready(p); enter(p); gpu = p.evaluate('()=>{const g=world.renderer.getContext(),e=g.getExtension("WEBGL_debug_renderer_info");return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)}'); print('    ', gpu[:90]); p.evaluate('()=>{game.auto=true}')
        if weak: p.wait_for_timeout(9000)
        p.evaluate('()=>game.start()'); p.wait_for_timeout(1200); r = p.evaluate(LIVE, 24); r = {k: round(v, 1) if isinstance(v, float) else v for k, v in r.items()}; ok('real-time run at 1440p' + (' on the weak chip' if weak else ''), r['fps'] > (30 if weak else 58) and r['sync99'] < 25 and r['miss'] == 0, r); p.screenshot(path=str(ROOT / f"shots/live{'_weak' if weak else ''}.png"))
def t_live(): live(False)
def t_weak(): live(True)
T = {k[2:]: v for k, v in list(globals().items()) if k.startswith('t_')}; ALONE = ['live', 'weak']
if __name__ == '__main__':
    a = sys.argv[1:] or list(T)
    if len(a) == 1: T[a[0]](); sys.exit(1 if bad else 0)
    t0 = time.time(); run = {}; logs = {}
    def launch(n): run[n] = subprocess.Popen([sys.executable, __file__, n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8')
    fail = 0; todo = [n for n in a if n not in ALONE]
    import threading
    sem = threading.Semaphore(4)
    def go(n):
        global fail
        with sem: launch(n); out = run[n].communicate()[0]; fail += run[n].returncode != 0; print(f'[{n}]\n{out}', flush=True)
    th = [threading.Thread(target=go, args=(n,)) for n in todo]; [x.start() for x in th]; [x.join() for x in th]
    for n in a:
        if n in ALONE: go(n)
    print(f'{fail} parts failed, {time.time()-t0:.0f}s'); sys.exit(fail > 0)
