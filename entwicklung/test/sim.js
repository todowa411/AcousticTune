/* Virtuelles Wohnzimmer mit bekannten Eigenschaften */
const AT=require('../../js/core.js'),fs=require('fs');const FS=48000;
const ORD={'20':['L','R'],'51':['L','R','C','LFE','Ls','Rs'],'71':['L','R','C','LFE','Lb','Rb','Ls','Rs']};const src={};
function load(l){if(src[l])return src[l];const b=fs.readFileSync(__dirname+'/../build/raw/'+l+'.f32'),raw=new Float32Array(b.buffer,b.byteOffset,b.length/4),k=ORD[l].length,n=raw.length/k,o={n};ORD[l].forEach((c,j)=>{const a=new Float64Array(n);for(let i=0;i<n;i++)a[i]=raw[i*k+j];o[c]=a;});return src[l]=o;}
let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;},g=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(2*Math.PI*rnd());
const RT=.42,side=c=>c==='Ls'||c==='Rs',back=c=>c==='Lb'||c==='Rb';
/* Wahre Wirkung je Stufe weicht bewusst von der Annahme der App ab */
function tone(f,x,c){let d=0;AT.EQF.forEach((q,k)=>d+=(x['eq'+k]||0)*.75*Math.exp(-.5*(Math.log2(f/q)/.8)**2));
  if(!x.dead)d+=(x.bass||0)*.7/(1+(f/130)**2);d+=(x.treble||0)*.9/(1+(6000/f)**2)+(x.woofer||0)*1.3/(1+(f/100)**4);
  if(c==='C')d+=(x.center||0)*.8;if(side(c))d+=(x.side||0)*.9;if(back(c))d+=(x.rear||0)*.9;
  d+=7*Math.exp(-.5*(Math.log2(f/55)/.35)**2)-3*Math.exp(-.5*(Math.log2(f/300)/.4)**2)+4*Math.exp(-.5*(Math.log2(f/3000)/.5)**2);
  if(c==='C')d-=2.5;if(side(c))d-=5;if(back(c))d+=3;d-=12*Math.log10(1+(28/f)**4);if(c==='LFE')d-=20*Math.log10(1+(f/120)**4);return d;}
const irc={},refl={L:[[3.1,.35],[6.0,.3]],R:[[4.4,.35],[6.0,.3]],C:[[6.0,.2]],Ls:[[5.2,.9],[9,.4]],Rs:[[6.8,.9],[10,.4]],Lb:[[2.5,.4]],Rb:[[2.9,.4]],LFE:[]};
function roomIR(c){if(irc[c])return irc[c];const a=new Float64Array(1<<16);a[240]=1;if(process.env.ANECHOIC)return irc[c]=a;
  for(const[t,l]of refl[c])a[240+Math.round(t*48)]+=l;for(let i=400;i<48000;i++)a[i]+=.012*g()*Math.pow(10,-3*(i/FS)/RT);return irc[c]=a;}
exports.sim=function(x,o){o=o||{};const lay=o.lay||'51',s=load(lay),n=s.n,N=1<<22,Yr=new Float64Array(N),Yi=new Float64Array(N),q=new Float64Array(N),r=new Float64Array(N);
  const add=(sig,c,k0)=>{r.fill(0);q.fill(0);r.set(sig);AT.fft(r,q);const hr=new Float64Array(N),hi=new Float64Array(N);hr.set(roomIR(c));if(o.hall&&!side(c)&&!back(c)){/* Front 8 ms später als hinten, dazu ein Echo so laut wie der Direktschall */const h=roomIR(c),e=Math.round(o.hall[0]*48);for(let i=N-1;i>=0;i--)hr[i]=(h[i-384]||0)+o.hall[1]*(h[i-384-e]||0);}AT.fft(hr,hi);
    for(let i=0;i<=N/2;i++){const f=Math.max(5,i*FS/N),k=10**(tone(f,x,c)/20)*.3*k0,a=(r[i]*hr[i]-q[i]*hi[i])*k,b=(r[i]*hi[i]+q[i]*hr[i])*k;Yr[i]+=a;Yi[i]+=b;if(i&&i<N/2){Yr[N-i]+=a;Yi[N-i]-=b;}}};
  for(const c of ORD[lay]){if(o.mute&&o.mute.includes(c))continue;if(o.downmix){if(c==='LFE')continue;if(c==='C'){add(s[c],'L',.7);add(s[c],'R',.7);}else add(s[c],c[0],c.length>1?.7:1);}
    else if(o.fold71&&back(c))add(s[c],c[0]==='L'?'Ls':'Rs',1);else add(s[c],c,1);}
  AT.fft(Yr,Yi,true);const dr=1+(o.ppm===undefined?35:o.ppm)*1e-6,off=Math.round((o.lead||2.37)*FS),M=Math.round((n/FS+6.5)*FS),y=new Float32Array(M);let p=0;
  for(let i=0;i<M;i++){let t=(i-off)/dr;if(o.gapAt&&t>o.gapAt*FS)t-=o.gapMs*48;let v=0;if(t>=0&&t<n+40000){const k=Math.floor(t);v=Yr[k]*(1-t+k)+Yr[k+1]*(t-k);}p=.995*p+.005*g()*6;y[i]=(v+(p+g()*.15)*(o.noise===undefined?.002:o.noise))*(o.agc?10**(-o.agc*i/M/20):1);if(o.gain)y[i]=Math.max(-1,Math.min(1,y[i]*o.gain));}
  if(o.click)for(let i=0;i<4000;i++)y[i]+=.5*Math.exp(-i/900)*g();
  if(o.burst){const[t,d,lv]=o.burst;let a=0,b=0;for(let i=off+Math.round(t*FS);i<off+(t+d)*FS;i++){const w=rnd()*2-1;a+=.4*(w-a);b+=.04*(a-b);y[i]+=(a-b)*lv;}}
  return y;};
exports.tone=tone;exports.RT=RT;
