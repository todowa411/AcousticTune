/* AcousticTune – Messkern (ohne Oberfläche, läuft auch in Node) */
(function(root){
'use strict';
/* Kanalreihenfolge je Testdatei. Der Abstand der Sync-Marken verrät, welche Datei lief. */
const LAY={'20':['L','R'],'51':['L','R','C','Ls','Rs','LFE'],'71':['L','R','C','Ls','Rs','Lb','Rb','LFE']};
/* Zeitplan der Testdatei in Sekunden. Muss zu make_signal.py passen. */
const SIG={up:3.0,mark:0.5,mf0:1000,mf1:4000,first:4.5,slot:7.0,len:5.5,f0:20,f1:20000};
const downAt=l=>SIG.first+LAY[l].length*SIG.slot+.5, totalOf=l=>downAt(l)+2.5;

function fft(re,im,inv){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  const cs=new Float64Array(n>>1),sn=new Float64Array(n>>1),s=inv?1:-1;
  for(let i=0;i<n>>1;i++){cs[i]=Math.cos(2*Math.PI*i/n);sn[i]=s*Math.sin(2*Math.PI*i/n);}
  for(let len=2;len<=n;len<<=1){const h=len>>1,st=n/len;
    for(let i=0;i<n;i+=len)for(let k=0,t=0;k<h;k++,t+=st){
      const a=i+k,b=a+h,xr=re[b]*cs[t]-im[b]*sn[t],xi=re[b]*sn[t]+im[b]*cs[t];
      re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi;}}
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
}
const pow2=n=>{let p=1;while(p<n)p<<=1;return p;};
const db=p=>10*Math.log10(Math.max(p,1e-20));

function chirp(fs,down){const n=Math.round(SIG.mark*fs),y=new Float64Array(n),a=down?SIG.mf1:SIG.mf0,b=down?SIG.mf0:SIG.mf1;
  for(let i=0;i<n;i++){const t=i/fs;y[i]=Math.sin(2*Math.PI*(a*t+(b-a)*t*t/(2*SIG.mark)))*Math.sin(Math.PI*i/n)**2;}return y;}
function sweep(fs){const n=Math.round(SIG.len*fs),y=new Float64Array(n),R=Math.log(SIG.f1/SIG.f0),fi=0.02*fs,fo=0.005*fs;
  for(let i=0;i<n;i++){const t=i/fs;let g=1;if(i<fi)g=.5-.5*Math.cos(Math.PI*i/fi);if(n-i<fo)g=.5-.5*Math.cos(Math.PI*(n-i)/fo);
    y[i]=g*Math.sin(2*Math.PI*SIG.f0*SIG.len/R*(Math.exp(t/SIG.len*R)-1));}return y;}

/* Sync-Marken suchen: Auf-Chirp am Anfang, Ab-Chirp am Ende, Abstand bekannt */
function detect(rec,fs){
  const d=Math.max(1,Math.round(fs/12000)),f=fs/d,m=Math.floor(rec.length/d),x=new Float64Array(m);
  for(let i=0;i<m;i++){let s=0;for(let k=0;k<d;k++)s+=rec[i*d+k];x[i]=s/d;}
  const N=pow2(m+Math.ceil(f)),xr=new Float64Array(N),xi=new Float64Array(N);xr.set(x);fft(xr,xi);
  const cor=dn=>{const c=chirp(f,dn),cr=new Float64Array(N),ci=new Float64Array(N);cr.set(c);fft(cr,ci);
    for(let i=0;i<N;i++){const a=xr[i]*cr[i]+xi[i]*ci[i],b=xi[i]*cr[i]-xr[i]*ci[i];cr[i]=a;ci[i]=b;}
    fft(cr,ci,true);const o=new Float64Array(m);for(let i=0;i<m;i++)o[i]=Math.abs(cr[i]);return o;};
  const cu=cor(false),cd=cor(true);
  const mean=a=>{let s=0;for(const v of a)s+=v;return s/a.length;},mu=mean(cu)+1e-30,md=mean(cd)+1e-30;
  /* Abstand der Marken darf um 80 ms abweichen: so wird ein Aussetzer beziffert, statt dass gar nichts erkannt wird */
  let best=0,at=-1,atd=-1,lay=null;const pk=(c,mn)=>{let k=0;for(let i=0;i<m;i++)if(c[i]>c[k])k=i;return{t:+(k/f).toFixed(2),s:+(c[k]/mn).toFixed(1)};},diag={up:pk(cu,mu),down:pk(cd,md)};
  for(const l in LAY){const D=(downAt(l)-SIG.up)*f,tol=Math.ceil(.08*f);
    for(let i=0;i+D-tol<m;i++){if(cu[i]<mu*7)continue;
      for(let j=Math.max(0,Math.round(D-tol)+i);j<=Math.min(m-1,Math.round(D+tol)+i);j++){if(cd[j]<md*7)continue;const q=cu[i]/(cd[j]+1e-30);if(q>6||q<1/6)continue;const s=Math.min(cu[i]/mu,cd[j]/md);if(s>best){best=s;at=i;atd=j;lay=l;}}}}
  if(best<14)return{ok:false,score:best,diag};
  /* Echos sind oft so laut wie die Marke selbst. Darum nicht zwei einzelne Spitzen vergleichen, sondern das ganze Echomuster beider Marken übereinanderlegen */
  {const D=Math.round((downAt(lay)-SIG.up)*f),w=Math.ceil(.04*f),tol=Math.ceil(.08*f),h=Math.round(.0003*f),env=(c,i)=>{let s=0;for(let k=-h;k<=h;k++)s+=c[i+k]||0;return s;};
   const U=[];for(let k=-w;k<=w;k++)U.push(env(cu,at+k));const n=U.length,mU=mean(U);let b=-2,l=atd-at-D;
   for(let g=-tol;g<=tol;g++){let s=0,q=0,qq=0;for(let k=0;k<n;k++){const v=env(cd,at+D+g+k-w);s+=(U[k]-mU)*v;q+=v;qq+=v*v;}const r=s/Math.sqrt(qq-q*q/n+1e-30);if(r>b){b=r;l=g;}}
   atd=at+D+l;}
  const mk=i=>{const w=Math.round(.7*f);let a=0,b=0;for(let k=1;k<w;k++){const u=(x[i+k]||0)-(x[i+k-1]||0),v=(x[i-w+k-Math.round(.05*f)]||0)-(x[i-w+k-1-Math.round(.05*f)]||0);a+=u*u;b+=v*v;}return Math.max(a-b,a*.01);};
  /* Anfangs- und Endmarke sind gleich laut. Unterschied = Pegelautomatik oder verstellte Lautstärke */
  const span=(downAt(lay)-SIG.up)*f,gap=(atd-at-span)/f*1000,jump=Math.abs(gap)>5;
  return{ok:true,score:best,diag,lay,t0:at/f,gap,jump,drift:jump?1:(atd-at)/span,agc:db(mk(atd)/mk(at))};
}

/* Frequenzraster 1/6 Oktave, Energie über 1/3 Oktave gemittelt */
const F=[];for(let k=0;;k++){const f=25*Math.pow(2,k/6);if(f>16500)break;F.push(f);}
const NF=F.length;
function smooth(pr,df){return F.map(f=>{const a=Math.max(1,Math.floor(f*Math.pow(2,-1/6)/df)),b=Math.max(a,Math.ceil(f*Math.pow(2,1/6)/df));let s=0;for(let i=a;i<=b;i++)s+=pr[i];return s/(b-a+1);});}
function specOf(ir,fs){const N=65536,r=new Float64Array(N),q=new Float64Array(N);r.set(ir.subarray(0,Math.min(N,ir.length)));fft(r,q);const p=new Float64Array(N/2);for(let i=0;i<N/2;i++)p[i]=r[i]*r[i]+q[i]*q[i];return smooth(p,fs/N);}

const cache={};
function ref(fs){if(cache[fs])return cache[fs];const s=sweep(fs),N=pow2(Math.ceil(fs*6.9)),r=new Float64Array(N),q=new Float64Array(N);r.set(s);fft(r,q);
  let mx=0;for(let i=0;i<N;i++)mx=Math.max(mx,r[i]*r[i]+q[i]*q[i]);
  /* Regularisierung nur ausserhalb des Sweep-Bereichs stark */
  const eps=new Float64Array(N);for(let i=0;i<N;i++){const f=Math.min(i,N-i)*fs/N;eps[i]=(f<18||f>19500)?mx*.05:mx*1e-7;}
  return cache[fs]={N,r,q,eps};}
function impulse(rec,fs,start){
  const{N,r,q,eps}=ref(fs),a=new Float64Array(N),b=new Float64Array(N),L=Math.round(fs*6.8),s=Math.round(start*fs);
  for(let i=0;i<L;i++){const k=s+i;a[i]=k>=0&&k<rec.length?rec[k]:0;}
  fft(a,b);
  for(let i=0;i<N;i++){const p=r[i]*r[i]+q[i]*q[i]+eps[i],x=(a[i]*r[i]+b[i]*q[i])/p,y=(b[i]*r[i]-a[i]*q[i])/p;a[i]=x;b[i]=y;}
  fft(a,b,true);return a; /* negative Zeiten stehen am Ende */
}
const seg=(ir,a,n)=>{const N=ir.length,o=new Float64Array(n);for(let i=0;i<n;i++)o[i]=ir[((a+i)%N+N)%N];return o;};
function bandpass(x,fs,f1,f2){const N=pow2(x.length*2),r=new Float64Array(N),q=new Float64Array(N);r.set(x);fft(r,q);
  for(let i=0;i<=N/2;i++){const f=i*fs/N;let g=0;if(f>0){const u=Math.log2(f/f1)*6,v=Math.log2(f2/f)*6;g=.5+.5*Math.sin(Math.PI/2*Math.max(-1,Math.min(1,u)));g*=.5+.5*Math.sin(Math.PI/2*Math.max(-1,Math.min(1,v)));}
    r[i]*=g;q[i]*=g;if(i&&i<N/2){r[N-i]*=g;q[N-i]*=g;}}
  fft(r,q,true);return r.subarray(0,x.length);}

/* Nachhallzeit nach Schroeder, T20 hochgerechnet auf 60 dB; null, wenn der Störabstand nicht reicht */
function decay(x,noise,fs,f1,f2){
  const y=bandpass(x,fs,f1,f2),z=bandpass(noise,fs,f1,f2);let nz=0;for(const v of z)nz+=v*v;nz/=z.length;
  const w=Math.round(fs*.02),e=[];for(let i=0;i+w<=y.length;i+=w){let s=0;for(let k=0;k<w;k++)s+=y[i+k]**2;e.push(s/w);}
  const pk=Math.max(...e),ip=e.indexOf(pk);if(db(pk/nz)<32)return null;
  let end=ip;while(end<e.length&&e[end]>nz*3)end++;
  const n=end*w;let s=0;const sch=new Float64Array(n);for(let i=n-1;i>=0;i--){s+=Math.max(0,y[i]*y[i]-nz);sch[i]=s;}
  if(!s)return null;let sx=0,sy=0,sxx=0,sxy=0,c=0;
  for(let i=ip*w;i<n;i+=16){const l=db(sch[i]/sch[0]);if(l<=-5&&l>=-25){const t=i/fs;sx+=t;sy+=l;sxx+=t*t;sxy+=t*l;c++;}}
  if(c<10)return null;const sl=(c*sxy-sx*sy)/(c*sxx-sx*sx);return sl<0?-60/sl:null;}

function xcor(a,b){ /* grösster normierter Kreuzkorrelationswert */
  const N=pow2(a.length*2),ar=new Float64Array(N),ai=new Float64Array(N),br=new Float64Array(N),bi=new Float64Array(N);ar.set(a);br.set(b);fft(ar,ai);fft(br,bi);
  let ea=0,eb=0;for(const v of a)ea+=v*v;for(const v of b)eb+=v*v;
  for(let i=0;i<N;i++){const x=ar[i]*br[i]+ai[i]*bi[i],y=ai[i]*br[i]-ar[i]*bi[i];ar[i]=x;ai[i]=y;}fft(ar,ai,true);let m=0;for(const v of ar)m=Math.max(m,Math.abs(v));return m/Math.sqrt(ea*eb+1e-30);}

function reflections(ir,fs,geo){
  const y=bandpass(ir,fs,1000,8000),w=Math.max(1,Math.round(fs*2e-4)),n=Math.round(fs*.03),e=new Float64Array(n);
  for(let i=0;i<n;i++){let s=0;for(let k=-w;k<=w;k++){const v=y[Math.max(0,i+k)]||0;s+=v*v;}e[i]=s;}
  let ip=0;const lim=Math.round(fs*.006);for(let i=0;i<lim;i++)if(e[i]>e[ip])ip=i;
  const out=[];for(let i=ip+Math.round(fs*.0012);i<n-2;i++){if(e[i]>e[i-1]&&e[i]>=e[i+1]){const l=db(e[i]/e[ip]),t=(i-ip)/fs*1000;if(l>-14)out.push({t,l});}}
  out.sort((a,b)=>b.l-a.l);const keep=[];for(const r of out){if(keep.every(k=>Math.abs(k.t-r.t)>1))keep.push(r);if(keep.length===5)break;}
  if(geo)for(const r of keep){let b=null;for(const k in geo){const d=Math.abs(geo[k]-r.t);if(d<.8&&(!b||d<b.d))b={k,d};}r.from=b?b.k:null;}
  return keep.sort((a,b)=>a.t-b.t);}

function analyze(rec,fs,opt){
  opt=opt||{};let clip=0;for(let i=0;i<rec.length;i++)if(Math.abs(rec[i])>=.985)clip++;
  const m=detect(rec,fs);if(!m.ok)return{ok:false,why:'sync',score:m.score,diag:m.diag};
  const CH=LAY[m.lay];if(m.t0+(downAt(m.lay)-SIG.up+.4)>rec.length/fs)return{ok:false,why:'short'};
  const out={ok:true,lay:m.lay,agc:+m.agc.toFixed(2),score:m.score,drift:(m.drift-1)*1e6,gap:+m.gap.toFixed(1),jump:m.jump,clip,S:{},snr:{},t:{}},irs={},nl={};
  const win=Math.round(.4*fs),pre0=Math.round(.003*fs),pre=pre0;
  CH.forEach((c,k)=>{
    const ir=impulse(rec,fs,m.t0+(SIG.first+k*SIG.slot-SIG.up)*m.drift);
    let p=0,pv=0;const ex=m.jump?Math.abs(m.gap)/1000:0,a=-Math.round((.03+(m.gap<0?ex:0))*fs),b=Math.round((.06+(m.gap>0?ex:0))*fs);for(let i=a;i<b;i++){const v=Math.abs(ir[(i+ir.length)%ir.length]);if(v>pv){pv=v;p=i;}}
    /* Direktschall suchen: Die Startmarke kann auf einem Echo sitzen, nahe Lautsprecher kommen früher an. Sonst läge der Ton im Rauschfenster und der Kanal schiene zu fehlen */
    if(c==='LFE')p=Math.min(...['L','R','C'].filter(k=>irs[k]).map(k=>irs[k].p));
    else for(let i=Math.max(a,p-Math.round(.025*fs));i<p;i++)if(Math.abs(ir[(i+ir.length)%ir.length])>=pv*.4){p=i;break;}
    /* Nach einem Aussetzer beginnt das Fenster früher, damit beide Teile des Gleittons enthalten sind */
    const pre=pre0+Math.round(ex*fs);
    const x=seg(ir,p-pre,win),nz=seg(ir,p-pre-win,win);for(let i=0;i<win*.25;i++){const g=.5-.5*Math.cos(Math.PI*i/(win*.25));x[win-1-i]*=g;}
    const s=specOf(x,fs),n=specOf(nz,fs),cal=opt.cal;nl[c]=db(mid(n));
    out.S[c]=s.map((v,i)=>+(db(v)+(cal?-interp(cal,F[i]):0)).toFixed(2));out.snr[c]=s.map((v,i)=>+Math.max(-60,db(v/(n[i]+1e-30))).toFixed(1));out.t[c]=p/fs*1000;
    irs[c]={ir,p};});
  out.miss=missing(out.snr);
  /* Warum fehlt ein Kanal? Störpegel gut 6 dB über dem der übrigen Kanäle: überdeckt. Sonst kam zu wenig Signal an */
  out.mid={};for(const c in out.snr)if(c!=='LFE')out.mid[c]=+mid(out.snr[c]).toFixed(1);
  out.cause={};for(const c of out.miss){const o=Object.keys(nl).filter(k=>k!==c&&k!=='LFE').map(k=>nl[k]).sort((a,b)=>a-b);out.cause[c]=nl[c]-o[o.length>>1]>6?'noise':'silent';}
const has=(a,b)=>!out.miss.includes(a)&&!out.miss.includes(b);
  const n20=Math.round(.03*fs),e=c=>bandpass(seg(irs[c].ir,irs[c].p-pre,n20),fs,400,8000);
  out.corr={};for(const[a,b]of[['Ls','L'],['Rs','R'],['Lb','Ls'],['Rb','Rs']])if(irs[a]&&has(a,b))out.corr[a]=+xcor(e(a),e(b)).toFixed(3);
  out.fold=!!irs.Ls&&Math.min(out.corr.Ls,out.corr.Rs)>.88;out.foldBack=!!irs.Lb&&Math.min(out.corr.Lb,out.corr.Rb)>.88;
  out.lfe=irs.LFE?+(out.snr.LFE.slice(4,10).reduce((a,b)=>a+b,0)/6).toFixed(1):null;
  const long=Math.round(1.2*fs),x=seg(irs.L.ir,irs.L.p-pre,long),nz=seg(irs.L.ir,irs.L.p-pre-Math.round(.35*fs),Math.round(.33*fs));
  out.rt=[125,250,500,1000,2000,4000].map(f=>({f,t:decay(x,nz,fs,f/1.414,f*1.414)}));
  out.ring=[31.5,40,50,63,80,100,125,160].map(f=>({f,t:decay(x,nz,fs,f/1.122,f*1.122)}));
  out.refl={L:reflections(e2(irs.L,fs,pre),fs,opt.geoL),R:reflections(e2(irs.R,fs,pre),fs,opt.geoR)};
  let e50=0,el=0;const br=bandpass(x,fs,500,4000),n50=pre+Math.round(.05*fs),nL=Math.round(.4*fs);for(let i=0;i<nL;i++)i<n50?e50+=br[i]**2:el+=br[i]**2;out.c50=+db(e50/el).toFixed(1);
  return out;}
const e2=(o,fs,pre)=>seg(o.ir,o.p-pre,Math.round(.05*fs));
function interp(cal,f){if(f<=cal[0][0])return cal[0][1];for(let i=1;i<cal.length;i++)if(f<=cal[i][0]){const[a,b]=cal[i-1],[c,d]=cal[i];return b+(d-b)*Math.log(f/a)/Math.log(c/a);}return cal[cal.length-1][1];}
function parseCal(txt){const o=[];for(const l of txt.split(/\r?\n/)){const m=l.trim().replace(/,(?=\d)/g,'.').match(/^(\d+(?:\.\d+)?)[\s;,\t]+(-?\d+(?:\.\d+)?)/);if(m)o.push([+m[1],+m[2]]);}o.sort((a,b)=>a[0]-b[0]);return o.length>=5?o:null;}

/* Kanäle ohne messbares Signal: mittlerer Störabstand 500–2000 Hz unter 8 dB (gleiche Grenze wie in weight).
   Arbeitet nur mit snr, gilt damit auch für gespeicherte ältere Messungen. LFE wird gesondert geprüft. */
function mid(v){let s=0,n=0;for(let i=0;i<NF;i++)if(F[i]>=500&&F[i]<=2000){s+=v[i];n++;}return s/n;}
function missing(snr){return Object.keys(snr).filter(c=>c!=='LFE'&&!(mid(snr[c])>=8));}

/* Testrauschen gilt erst ab 10 dB über der Raumruhe. Darunter verfälscht das Raumgeräusch den Pegel um mehr als 0,5 dB */
const TONE_MIN=10,toneOk=(v,quiet)=>isFinite(v)&&isFinite(quiet)&&v-quiet>=TONE_MIN;
/* Pegel eines laufenden Tons 500–2000 Hz */
function toneLevel(x,fs){const N=pow2(Math.min(x.length,fs*8)/2),r=new Float64Array(N),q=new Float64Array(N);let tot=0,c=0;
  for(let o=0;o+N<=x.length;o+=N>>1){for(let i=0;i<N;i++){r[i]=x[o+i]*(.5-.5*Math.cos(2*Math.PI*i/N));q[i]=0;}fft(r,q);for(let i=Math.floor(500*N/fs);i<2000*N/fs;i++)tot+=(r[i]*r[i]+q[i]*q[i])/N/N;c++;}return db(tot/Math.max(1,c));}

/* ---------- Zielkurve, Bewertung, lernendes Modell ---------- */
function target(kind){return F.map(f=>{const o=Math.log2(f/1000);
  const hf=f>1000?-(kind==='neutral'?.6:1.1)*o:0,bs=(kind==='neutral'?2.5:4)/(1+Math.pow(f/140,3));return bs+hf;});}
const RANGE={L:[35,12500,1],R:[35,12500,1],C:[80,12500,1],Ls:[200,6000,.35],Rs:[200,6000,.35],Lb:[150,10000,.35],Rb:[150,10000,.35]};
function weight(c,i,snr,cal){const[a,b,w]=RANGE[c],f=F[i];if(f<a||f>b||snr[i]<8)return 0;let g=w;if(!cal){if(f>8000)g*=.3;else if(f<60)g*=.6;}return g;}
/* m: {S,snr}; Rückgabe: RMS-Abweichung in dB von der Zielkurve (Pegel frei), Spitzen zählen doppelt */
function score(S,snr,T,cal,seats){
  const list=seats&&seats.length?seats:[{w:1,d:null}];let num=0,den=0;
  for(const s of list){let a=0,b=0;
    const v=(c,i)=>S[c][i]+(s.d?s.d[c][i]:0);
    for(const c of['L','R','C'])if(S[c])for(let i=0;i<NF;i++){if(F[i]<200||F[i]>4000)continue;const w=weight(c,i,snr[c],cal);a+=w*(v(c,i)-T[i]);b+=w;}
    if(!b)return NaN;const an=a/b;
    for(const c in RANGE)if(S[c])for(let i=0;i<NF;i++){const w=weight(c,i,snr[c],cal)*s.w;if(!w)continue;const d=v(c,i)-an-T[i];num+=w*(d>0?1.3:.7)*d*d;den+=w;}}
  return Math.sqrt(num/den);}
function anchor(S,snr,T,cal){let a=0,b=0;for(const c of['L','R','C'])if(S[c])for(let i=0;i<NF;i++){if(F[i]<200||F[i]>4000)continue;const w=weight(c,i,snr[c],cal);a+=w*(S[c][i]-T[i]);b+=w;}return a/b;}

const EQF=[150,300,600,1200,2500,5000,10000];
const ALL=['L','R','C','Ls','Rs','Lb','Rb'];
const CTRL=[
 ...EQF.map((f,k)=>({id:'eq'+k,name:'EQ '+(f<1000?f+' Hz':String(f/1000).replace('.',',')+' kHz'),min:-6,max:3,hw:[-6,6],pen:.010,ch:ALL,prior:F.map(x=>Math.exp(-.5*(Math.log2(x/f)/.6)**2))})),
 {id:'bass',name:'Bass',min:-6,max:3,hw:[-6,6],pen:.014,ch:ALL,prior:F.map(x=>1/(1+(x/160)**2))},
 {id:'treble',name:'Treble',min:-6,max:3,hw:[-6,6],pen:.014,ch:ALL,prior:F.map(x=>1/(1+(5000/x)**2))},
 {id:'woofer',name:'Woofer',min:-6,max:4,hw:[-6,6],pen:.008,ch:ALL,prior:F.map(x=>1/(1+(x/110)**4))},
 {id:'center',name:'Center Level',min:-4,max:4,hw:[-6,6],pen:.010,ch:['C'],prior:F.map(()=>1)},
 {id:'side',name:'Side Level',min:-4,max:6,hw:[-6,6],pen:.010,ch:['Ls','Rs'],prior:F.map(()=>1)},
 {id:'rear',name:'Rear Level',min:-4,max:6,hw:[-6,6],pen:.010,ch:['Lb','Rb'],prior:F.map(()=>1)}];
/* Bei 5.1 ist offen, ob die Soundbar Surround seitlich oder hinten ausgibt: beide Regler je halb ansetzen, die Messung klärt es */
const chOf=(k,lay)=>lay!=='71'&&k.id==='rear'?['Ls','Rs']:k.ch;
function newModel(lay){lay=lay||'51';const M={lay,B:{},v:{},n:{},locked:{}};
  for(const c of CTRL){const h=lay==='51'&&(c.id==='side'||c.id==='rear');M.B[c.id]=c.prior.map(v=>h?v*.5:v);M.v[c.id]=h?.3:.16;}
  if(lay==='20')['center','side','rear'].forEach(k=>M.locked[k]='kein eigener Kanal im Stereosignal');return M;}
function predict(S,dx,M){const o={};for(const c in S){o[c]=S[c].slice();if(c==='LFE')continue;for(const k of CTRL){const d=dx[k.id];if(!d||!chOf(k,M.lay).includes(c))continue;const b=M.B[k.id];for(let i=0;i<NF;i++)o[c][i]+=d*b[i];}}return o;}
/* Kalman-artige Aktualisierung: gemessene Wirkung verbessert die angenommene Wirkung je Regler */
function learn(M,S0,S1,snr,dx,noise){
  const ks=CTRL.filter(k=>dx[k.id]&&!M.locked[k.id]);if(!ks.length)return[];
  const R=Math.max(.15,noise||.4)**2,P=predict(S0,dx,M),vv={};ks.forEach(k=>vv[k.id]=M.v[k.id]);
  const obs={};
  for(const grp of[['L','R'],['C'],['Ls','Rs'],['Lb','Rb']]){if(!S0[grp[0]])continue;const act=ks.filter(k=>chOf(k,M.lay).includes(grp[0]));if(!act.length)continue;
    const den=act.reduce((s,k)=>s+dx[k.id]**2*M.v[k.id],0)+R/grp.length;
    for(let i=0;i<NF;i++){let e=0,n=0;for(const c of grp)if(snr[c][i]>=8){e+=S1[c][i]-P[c][i];n++;}if(!n)continue;e/=n;
      for(const k of act)M.B[k.id][i]+=M.v[k.id]*dx[k.id]/den*e;}
    for(const k of act)vv[k.id]=Math.min(vv[k.id],M.v[k.id]*(1-dx[k.id]**2*M.v[k.id]/den));}
  /* Wirkungskontrolle: tut ein Regler (allein bewegt, >=2 Stufen) nichts, wird er gesperrt */
  if(ks.length===1&&Math.abs(dx[ks[0].id])>=2){const k=ks[0];let a=0,b=0;for(const c of chOf(k,M.lay))if(S0[c])for(let i=0;i<NF;i++)if(snr[c][i]>=8&&k.prior[i]>.5){a+=(S1[c][i]-S0[c][i])/dx[k.id];b++;}
    if(b){obs[k.id]=a/b;if(Math.abs(a/b)<.2)M.locked[k.id]='zeigt in diesem Modus keine messbare Wirkung';}}
  ks.forEach(k=>{M.v[k.id]=Math.max(.01,vv[k.id]);M.n[k.id]=(M.n[k.id]||0)+1;});
  return obs;}
const key=x=>CTRL.map(c=>x[c.id]||0).join(',');
/* Sucht max. 3 Regleränderungen mit dem grössten erwarteten Gewinn */
function propose(S,snr,x,M,T,cal,seats,seen,maxStep){
  const pen=y=>CTRL.reduce((s,k)=>s+k.pen*Math.max(0,y[k.id]||0)**1.5+k.pen*.35*Math.abs(y[k.id]||0),0);
  const J0=score(S,snr,T,cal,seats),base=J0+pen(x);let cur=Object.assign({},x),best=base;const used=new Set();
  for(let r=0;r<3;r++){let pick=null;
    for(const k of CTRL){if(M.locked[k.id]||(used.has(k.id)))continue;
      for(let v=Math.max(k.min,(x[k.id]||0)-maxStep);v<=Math.min(k.max,(x[k.id]||0)+maxStep);v++){if(v===(x[k.id]||0))continue;
        const y=Object.assign({},cur,{[k.id]:v});if(seen&&seen.has(key(y)))continue;const dx={};for(const q of CTRL)dx[q.id]=(y[q.id]||0)-(x[q.id]||0);
        const j=score(predict(S,dx,M),snr,T,cal,seats)+pen(y);if(j<best-.02&&(!pick||j<pick.j))pick={j,y,id:k.id};}}
    if(!pick)break;cur=pick.y;best=pick.j;used.add(pick.id);}
  if(!used.size)return null;const dx={};for(const q of CTRL)dx[q.id]=(cur[q.id]||0)-(x[q.id]||0);
  return{x:cur,ids:[...used],J0,J1:score(predict(S,dx,M),snr,T,cal,seats)};}

/* Raumgeometrie: Laufzeitunterschiede der ersten Reflexionen in ms, Raummoden */
function geometry(r){const c=343,d=r.dist,hb=r.barH,he=r.earH,H=r.height,dir=Math.hypot(d,hb-he),ms=p=>(p-dir)/c*1000;
  const up=2*H-hb-he,o={dir,ceil:ms(Math.hypot(d,up)),floor:ms(Math.hypot(d,hb+he)),left:ms(Math.hypot(d,2*r.left,hb-he)),right:ms(Math.hypot(d,2*r.right,hb-he)),back:2*r.back/c*1000};
  o.hit=d*(H-hb)/up;o.angle=Math.atan2(up,d)*180/Math.PI;
  o.modes=[];for(const[n,l]of[['Länge',r.len],['Breite',r.wid],['Höhe',H]])for(let k=1;k<=3;k++){const f=171.5*k/l;if(f<200)o.modes.push({f,n,k});}o.modes.sort((a,b)=>a.f-b.f);return o;}

/* Höhenanteil: Pegel bei Front Top -6 und +6; Annahme 1 dB pro Stufe */
function heightShare(m1,m2){let pt=0,pr=0,n=0,chg=0;for(const c of['L','R'])for(let i=0;i<NF;i++){if(F[i]<1500||F[i]>10000)continue;if(m1.snr[c][i]<8||m2.snr[c][i]<8)continue;
  const a=10**(m1.S[c][i]/10),b=10**(m2.S[c][i]/10),t=(b-a)/(10**.6-10**-.6);pt+=t;pr+=a-t*10**-.6;chg+=m2.S[c][i]-m1.S[c][i];n++;}
  return n?{share:pt>0?db(pt/(pt+pr)):null,chg:chg/n}:null;}
const spread=(a,b)=>{let s=0,n=0;for(const c of['L','R','C'])if(a.S[c])for(let i=0;i<NF;i++)if(F[i]>=40&&F[i]<=12500&&a.snr[c][i]>=8){s+=(a.S[c][i]-b.S[c][i])**2;n++;}return Math.sqrt(s/n/2);};
const meanOf=(a,b)=>({S:Object.fromEntries(Object.keys(a.S).map(c=>[c,a.S[c].map((v,i)=>+db((10**(v/10)+10**(b.S[c][i]/10))/2).toFixed(2))])),snr:Object.fromEntries(Object.keys(a.S).map(c=>[c,a.snr[c].map((v,i)=>Math.min(v,b.snr[c][i]))]))});

const api={LAY,SIG,downAt,totalOf,chOf,F,NF,fft,chirp,sweep,detect,analyze,missing,parseCal,toneLevel,toneOk,TONE_MIN,target,score,anchor,weight,CTRL,EQF,newModel,predict,learn,propose,key,geometry,heightShare,spread,meanOf,db};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AT=api;
})(typeof self!=='undefined'?self:this);
