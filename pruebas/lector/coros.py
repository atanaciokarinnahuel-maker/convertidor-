# Himnos de prueba con coro repetido, estribillo al pie de cada estrofa y marca de agua, para ver que no se borre letra
import subprocess,json,os,sys
from PIL import Image,ImageDraw,ImageFont
D='/tmp/cor'; os.makedirs(D,exist_ok=True); W,H=960,540; F='/home/claude/fu/ttf/lobster.ttf'
S=["Hay un camino que sube al monte,\nlargo y angosto pero es de luz;","Cuando la noche cubre la aldea,\nbrilla en el cielo su resplandor;","Todo mi canto quiero ofrecerte,\nmi vida entera pongo a tus pies;"]
CO="Gloria al Cordero, gloria sin fin,\ncantan los cielos y canto yo;\nsuya es la fuerza, suyo el poder."
P="grande es tu amor."
casos={
 'coro':       ([(S[0],10),(CO,16),(S[1],10),(CO,16),(S[2],10),(CO,16)],None),
 'coro_marca': ([(S[0],10),(CO,16),(S[1],10),(CO,16),(S[2],10),(CO,16)],('CANAL GETSEMANI',30,495,20)),
 'pie':        ([(s+'\n'+P,9) for s in S],None),
 'pie_marca':  ([(s+'\n'+P,9) for s in S],('@himnosviejos',720,20,20)),
 'corto':      ([(CO,6)],None),
 'corto_marca':([(CO,6)],('CANAL GETSEMANI',30,495,20)),
 'titulo':     ([(s,9) for s in S],('Himno 214 - Camino de luz',340,14,26)),
}
def hacer(n):
    l,m=casos[n]; t=1.0; v=[]; ent=[]; fil=[]; 
    for i,(e,d) in enumerate(l):
        im=Image.new('RGBA',(W,H),(0,0,0,0)); dr=ImageDraw.Draw(im); r=e.split('\n'); f=ImageFont.truetype(F,48); al=72; y=H/2-al*len(r)/2+al/2
        if '\n'+P in e or e.endswith(P): y=H/2-al*1.5+al/2
        for k,x in enumerate(r): dr.text((W/2,y+al*k),x,font=f,fill='white',anchor='mm',stroke_width=3,stroke_fill='#7a1f4f')
        im.save(f'{D}/{n}{i}.png'); v.append((t,t+d,e)); ent+=['-loop','1','-framerate','10','-t',str(d),'-i',f'{D}/{n}{i}.png']; fil.append(f"[{i+1}:v]format=rgba,fade=in:st=0:d=0.3:alpha=1,fade=out:st={d-.3}:d=0.3:alpha=1,setpts=PTS+{t}/TB[c{i}]"); t+=d+.2
    T=t+1; g=["[0:v]gblur=70:steps=3,crop=960:540:x='60+50*sin(t/4)':y='40+30*cos(t/6)'"+(f",drawtext=fontfile=/home/claude/fu/ttf/poppins.ttf:text='{m[0]}':x={m[1]}:y={m[2]}:fontsize={m[3]}:fontcolor=white" if m else '')+"[bg]"]+fil; u='bg'
    for i in range(len(l)): g.append(f"[{u}][c{i}]overlay=eof_action=pass:enable='between(t,{v[i][0]},{v[i][1]})'[o{i}]"); u=f'o{i}'
    subprocess.run(['ffmpeg','-v','error','-y','-loop','1','-framerate','10','-t',str(T),'-i','/tmp/hv/f.png',*ent,'-filter_complex',';'.join(g),'-map',f'[{u}]','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p',f'{D}/{n}.mp4'],check=True); return v,T
for n in casos:
    v,T=hacer(n)
    for x in sys.argv[1:]:
        subprocess.run([x,'/usr/local/bin/ffmpeg',f'{D}/{n}.json','2','960','540',str(T),'-i',f'{D}/{n}.mp4'],capture_output=True); e=json.load(open(f'{D}/{n}.json'))['estrofas']
        lim=lambda s:''.join(c for c in s.lower() if c.isalpha() or c in ' \n').split('\n')
        esp=[lim(a[2]) for a in v]; sal=[lim(a['t']) for a in e]; ok=len(esp)==len(sal) and all(len(p)==len(q) for p,q in zip(esp,sal))
        print(f"{n:12} {x[5:]:6} {'BIEN' if ok else 'MAL '} estrofas {len(sal)}/{len(esp)} renglones {sum(map(len,sal))}/{sum(map(len,esp))}", '' if ok else [a['t'] for a in e])
