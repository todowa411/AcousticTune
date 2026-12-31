"""Erzeugt die Testdateien (2.0, 5.1, 7.1). Zeitplan muss zu SIG/LAY in core.js passen."""
import numpy as np, subprocess, struct, os
from PIL import Image, ImageDraw, ImageFont
fs=48000; A=10**(-15/20); os.makedirs('build',exist_ok=True); os.makedirs('dist/media',exist_ok=True)
NAME=dict(L='Vorne links',R='Vorne rechts',C='Center',Ls='Surround links',Rs='Surround rechts',Lb='Hinten links',Rb='Hinten rechts',LFE='Subwoofer-Kanal (LFE)')
# Reihenfolge der Messung, Kanalplatz in der WAV-Datei, Kanalmaske
LAY={'20':(['L','R'],['L','R'],0x3),'51':(['L','R','C','Ls','Rs','LFE'],['L','R','C','LFE','Ls','Rs'],0x60F),'71':(['L','R','C','Ls','Rs','Lb','Rb','LFE'],['L','R','C','LFE','Lb','Rb','Ls','Rs'],0x63F)}
def ch(a,b):
    t=np.arange(int(.5*fs))/fs; return np.sin(2*np.pi*(a*t+(b-a)*t*t))*np.sin(np.pi*np.arange(len(t))/len(t))**2
m=int(5.5*fs); t=np.arange(m)/fs; R=np.log(1000)
sw=np.sin(2*np.pi*20*5.5/R*(np.exp(t/5.5*R)-1)); fi=int(.02*fs); fo=int(.005*fs)
sw[:fi]*=.5-.5*np.cos(np.pi*np.arange(fi)/fi); sw[-fo:]*=.5+.5*np.cos(np.pi*np.arange(fo)/fo)
F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
for lay,(order,wav,mask) in LAY.items():
    down=4.5+7*len(order)+.5; T=down+2.5; X=np.zeros((int(T*fs),len(wav)))
    for t0,s in((3.0,ch(1000,4000)),(down,ch(4000,1000))):
        i=int(round(t0*fs))
        for c in('L','R','C'):
            if c in wav: X[i:i+len(s),wav.index(c)]+=.8*A*s
    for k,c in enumerate(order):
        i=int(round((4.5+7*k)*fs)); X[i:i+m,wav.index(c)]+=A*sw*(.4 if c=='LFE' else 1)
    n=len(wav); d=(np.clip(X,-1,1)*32767).astype('<i2').tobytes()
    with open(f'build/{lay}.wav','wb') as f:
        fmt=struct.pack('<HHIIHHHHI',0xFFFE,n,fs,fs*2*n,2*n,16,22,16,mask)+bytes.fromhex('0100000000001000800000aa00389b71')
        f.write(b'RIFF'+struct.pack('<I',20+len(fmt)+len(d))+b'WAVEfmt '+struct.pack('<I',len(fmt))+fmt+b'data'+struct.pack('<I',len(d))+d)
    items=[(3.0,'Ruhe: Raumgeräusch'),(1.5,'Startmarke')]+[(7.0,NAME[c]) for c in order]+[(.5,'Pause'),(2.5,'Endmarke')]; lst=''
    for i,(du,tx) in enumerate(items):
        im=Image.new('RGB',(1280,720),(6,18,24)); dr=ImageDraw.Draw(im)
        dr.text((90,250),tx,font=ImageFont.truetype(F,72),fill=(228,238,240)); dr.text((90,370),f'AcousticTune Testsignal {lay[0]}.{lay[1]}',font=ImageFont.truetype(F,30),fill=(143,168,174))
        if 1<i<len(order)+2:
            for k in range(len(order)): dr.rectangle((90+k*70,470,140+k*70,482),fill=(242,169,59) if k<=i-2 else (36,60,68))
        im.save(f'build/{lay}_{i}.png'); lst+=f"file '{lay}_{i}.png'\nduration {du}\n"
    open(f'build/{lay}.txt','w').write(lst+f"file '{lay}_{len(items)-1}.png'\n")
    base=['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',f'build/{lay}.txt','-i',f'build/{lay}.wav','-map','0:v','-map','1:a','-t',str(T),'-r','25','-c:v','libx264','-tune','stillimage','-crf','26','-pix_fmt','yuv420p','-g','25','-movflags','+faststart']
    o=f'dist/media/test-{lay}'
    if lay=='20': subprocess.check_call(base+['-c:a','aac','-b:a','320k',o+'-aac.mp4'])
    if lay=='51':
        subprocess.check_call(base+['-c:a','eac3','-b:a','640k','-dialnorm','-31',o+'-dolby.mp4'])
        subprocess.check_call(base+['-c:a','ac3','-b:a','640k','-dialnorm','-31',o+'-dd.mp4'])
        subprocess.check_call(base+['-c:a','aac','-b:a','512k','-af','channelmap=channel_layout=5.1',o+'-aac.mp4'])
    if lay=='71':
        subprocess.check_call(base+['-c:a','flac','-strict','-2',o+'-flac.mp4'])
        subprocess.check_call(base+['-c:a','aac','-b:a','640k',o+'-aac.mp4'])
