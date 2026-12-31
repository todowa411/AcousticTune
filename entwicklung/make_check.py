"""Kurzer Kanalcheck: Rauschen nacheinander auf jedem Kanal, Name im Bild."""
import runpy,io,contextlib,numpy as np,subprocess,struct
from PIL import Image,ImageDraw,ImageFont
src=open('src/make_signal.py').read();ns={};exec(src.split("def ch(a,b):")[0],ns);LAY,NAME=ns['LAY'],ns['NAME'];F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';fs=48000;rng=np.random.default_rng(1)
def noise(lo,hi,n):
    f=np.fft.rfftfreq(n,1/fs);X=(rng.normal(size=len(f))+1j*rng.normal(size=len(f)))*((f>lo)&(f<hi))/np.sqrt(np.maximum(f,1));x=np.fft.irfft(X,n);x*=.09/np.sqrt((x**2).mean());e=int(.05*fs);w=np.ones(n);w[:e]=np.linspace(0,1,e);w[-e:]=w[:e][::-1];return np.clip(x*w,-.5,.5)
for lay,(order,wav,mask) in LAY.items():
    T=1+2.2*len(order)+.5;X=np.zeros((int(T*fs),len(wav)));lst='';items=[(1,'Kanalcheck')]+[(2.2,NAME[c]) for c in order]+[(.5,'Fertig')]
    for k,c in enumerate(order):
        i=int((1+2.2*k)*fs);n=int(1.8*fs);X[i:i+n,wav.index(c)]=noise(30,90,n) if c=='LFE' else noise(300,6000,n)
    n=len(wav);d=(X*32767).astype('<i2').tobytes()
    with open(f'build/c{lay}.wav','wb') as f:
        fmt=struct.pack('<HHIIHHHHI',0xFFFE,n,fs,fs*2*n,2*n,16,22,16,mask)+bytes.fromhex('0100000000001000800000aa00389b71');f.write(b'RIFF'+struct.pack('<I',20+len(fmt)+len(d))+b'WAVEfmt '+struct.pack('<I',len(fmt))+fmt+b'data'+struct.pack('<I',len(d))+d)
    for i,(du,tx) in enumerate(items):
        im=Image.new('RGB',(1280,720),(6,18,24));dr=ImageDraw.Draw(im);dr.text((90,280),tx,font=ImageFont.truetype(F,84),fill=(242,169,59) if 0<i<len(items)-1 else (228,238,240));im.save(f'build/c{lay}_{i}.png');lst+=f"file 'c{lay}_{i}.png'\nduration {du}\n"
    open(f'build/c{lay}.txt','w').write(lst+f"file 'c{lay}_{len(items)-1}.png'\n")
    base=['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',f'build/c{lay}.txt','-i',f'build/c{lay}.wav','-map','0:v','-map','1:a','-t',str(T),'-r','25','-c:v','libx264','-tune','stillimage','-crf','26','-pix_fmt','yuv420p','-g','25','-movflags','+faststart'];o=f'dist/media/check-{lay}'
    for name,arg in {'20':{'aac':['-c:a','aac','-b:a','256k']},'51':{'dolby':['-c:a','eac3','-b:a','640k','-dialnorm','-31'],'dd':['-c:a','ac3','-b:a','640k','-dialnorm','-31'],'aac':['-c:a','aac','-b:a','512k','-af','channelmap=channel_layout=5.1']},'71':{'flac':['-c:a','flac','-strict','-2'],'aac':['-c:a','aac','-b:a','640k']}}[lay].items(): subprocess.check_call(base+arg+[f'{o}-{name}.mp4'])
