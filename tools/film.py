"""Make docs/launch.gif: from the menu, through the title, into the song.   python tools/film.py"""
import subprocess, shutil
from pw import *
D = ROOT / 'shots/film'; shutil.rmtree(D, ignore_errors=True); D.mkdir(parents=True)
with Page(960, 540) as p:
    p.wait_for_function('window.ready', timeout=90000); p.evaluate('()=>{game.sim=true;game.auto=true;for(let i=0;i<150;i++)game.step(1/60)}'); p.keyboard.press('KeyZ'); p.evaluate('()=>{for(let i=0;i<60;i++)game.step(1/60)}'); p.wait_for_timeout(900); n = 0
    def shoot(frames):
        global n
        for _ in range(frames): p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>{game.step(1/40);game.step(1/40);world.render(.05);r()}))'); p.screenshot(path=str(D / f'{n:04}.jpg'), type='jpeg', quality=92); n += 1
    shoot(12); p.evaluate('()=>game.start()'); shoot(66)
    p.evaluate('''()=>{game.t=61.0;game.i=game.map.items.findIndex(o=>o.t>=61);game.run.combo=37;for(let i=0;i<60;i++){game.t=61.0;game.step(1/600)}}'''); shoot(50)
(ROOT / 'docs').mkdir(exist_ok=True); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '20', '-i', str(D / '%04d.jpg'), '-vf', 'scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', str(ROOT / 'docs/launch.gif')], check=True); print((ROOT / 'docs/launch.gif').stat().st_size / 1e6, 'MB', n, 'frames')
