#!/bin/bash
# Crea videos y audios de prueba, sin material de nadie.
set -e
D=${1:-medios}; mkdir -p "$D"; cd "$D"; F="ffmpeg -hide_banner -loglevel error -y"
# Canción sintética: batería, bajo, acordes y una voz de computadora
/usr/bin/python3 - <<'P'
import numpy as np, wave
sr=44100;T=20;n=sr*T;t=np.arange(n)/sr;L=np.zeros(n);R=np.zeros(n);g=np.random.default_rng(3)
def pon(s,x,a=1,b=1):
    s=int(s*sr);m=min(len(x),n-s)
    if m>0: L[s:s+m]+=x[:m]*a;R[s:s+m]+=x[:m]*b
ac=[[220,261.6,329.6],[174.6,220,261.6],[261.6,329.6,392],[196,246.9,293.7]]
for b in range(40):
    s=b*.5;k=np.arange(int(.28*sr))/sr;pon(s if b%2==0 else s+.25,np.sin(2*np.pi*(48*k+14*(1-np.exp(-k*32))))*np.exp(-k*14)*.55)
    if b%2: h=np.arange(int(.2*sr))/sr;pon(s,(g.normal(size=len(h))*.25+np.sin(2*np.pi*190*h)*.3)*np.exp(-h*20))
    for q in (0,.25): h=np.arange(int(.05*sr))/sr;pon(s+q,np.diff(g.normal(size=len(h)+1))*np.exp(-h*90)*.09,.7,1)
    c=ac[(b//4)%4];h=np.arange(int(.48*sr))/sr;f=c[0]/4;pon(s,sum(np.sin(2*np.pi*f*i*h)/i for i in range(1,6))*np.exp(-h*3)*.2)
    for j,f in enumerate(c):
        h=np.arange(int(1.1*sr))/sr;pon(s+j*.012,sum(np.sin(2*np.pi*f*i*(1+.0004*i*i)*h)*np.exp(-h*(2.2+i*1.1))/i for i in range(1,9))*.055,1 if j%2 else .5,.5 if j%2 else 1)
x=np.stack([L,R],1);x/=np.abs(x).max()*1.35;w=wave.open('base.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes())
P
espeak-ng -v es-419 -s 125 -p 60 -w voz.wav "Esta es una canción de prueba. Vamos a separar la voz de los instrumentos, y después a mezclarla de nuevo."
$F -i base.wav -i voz.wav -filter_complex "[1]aresample=44100,adelay=2000|2000,volume=1.5,apad[v];[0][v]amix=2:duration=first:normalize=0,alimiter=limit=.95" -b:a 256k "Cancion de prueba.mp3"
$F -f lavfi -i "testsrc2=s=1280x720:r=30:d=20" -i "Cancion de prueba.mp3" -c:v libx264 -preset veryfast -b:v 2500k -pix_fmt yuv420p -c:a aac -b:a 192k -shortest "Video musical.mp4"
$F -f lavfi -i "gradients=s=720x1280:c0=0x0b3d91:c1=0xf2a65a:x0=0:y0=0:x1=720:y1=1280:d=6:speed=0.02:r=30" -f lavfi -i "sine=330:d=6" -c:v libx264 -preset veryfast -pix_fmt yuv420p -c:a aac "Video vertical.mp4"
$F -f lavfi -i "color=red:s=640x360:r=25:d=2,format=yuv420p" -f lavfi -i "color=lime:s=640x360:r=25:d=2,format=yuv420p" -f lavfi -i "color=blue:s=640x360:r=25:d=2,format=yuv420p" -f lavfi -i "sine=440:d=6" -filter_complex "[0][1][2]concat=n=3[v]" -map "[v]" -map 3:a -c:v libx264 -g 10 -c:a aac "Tres colores.mp4"
$F -f lavfi -i "testsrc2=s=640x480:r=25:d=5" -f lavfi -i "sine=500:d=5" -c:v mpeg4 -vtag xvid -c:a libmp3lame "Video viejo.avi"
# Himno con la letra escrita en la imagen: tres estrofas de dominio público sobre un fondo que se mueve
L=$(fc-match -f '%{file}' "DejaVu Serif:bold" 2>/dev/null || ls /usr/share/fonts/truetype/dejavu/*Bold.ttf | head -1)
printf 'Castillo fuerte es nuestro Dios,\ndefensa y buen escudo;\ngrande es tu amor.' > l1.txt; printf 'Noche de paz, noche de amor,\ntodo duerme en derredor;\ngrande es tu amor.' > l2.txt; printf 'Roca de la eternidad,\nsolo encuentro paz en ti.\ngrande es tu amor.' > l3.txt
T="fontfile=$L:fontsize=52:line_spacing=22:fontcolor=white:borderw=4:bordercolor=black:x=(w-tw)/2:y=(h-th)/2"
$F -f lavfi -i "gradients=s=1280x720:c0=0x0b3d2e:c1=0x3f7fa6:x0=0:y0=0:x1=1280:y1=720:d=24:speed=0.03:r=25" -f lavfi -i "sine=262:d=24" -vf "drawtext=textfile=l1.txt:$T:enable='between(t,1,8)',drawtext=textfile=l2.txt:$T:enable='between(t,9,16)',drawtext=textfile=l3.txt:$T:enable='between(t,17,23)'" -c:v libx264 -preset veryfast -pix_fmt yuv420p -c:a aac "Himno.mp4"; rm -f l1.txt l2.txt l3.txt
cp voz.wav "Charla.wav"; rm -f base.wav voz.wav; ls -la
