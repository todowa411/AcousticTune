/* Testsignal je Kanal im Speicher, gleicher Aufbau wie make_signal.py. Ersetzt die früheren Rohdateien. */
const AT=require('../../js/core.js');
exports.channels=(lay,fs)=>{const S=AT.SIG,A=10**(-15/20),n=Math.floor(AT.totalOf(lay)*fs),o={n};
  for(const c of AT.LAY[lay])o[c]=new Float64Array(n);
  const add=(c,y,t,g)=>{if(!o[c])return;const p=Math.round(t*fs);for(let i=0;i<y.length;i++)o[c][p+i]+=g*y[i];};
  for(const c of['L','R','C']){add(c,AT.chirp(fs,false),S.up,.8*A);add(c,AT.chirp(fs,true),AT.downAt(lay),.8*A);}
  const sw=AT.sweep(fs);AT.LAY[lay].forEach((c,k)=>add(c,sw,S.first+k*S.slot,A*(c==='LFE'?.4:1)));
  return o;};
