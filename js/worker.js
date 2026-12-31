importScripts('core.js');
onmessage=e=>{const{id,cmd,rec,fs,opt}=e.data;let r;try{r=cmd==='detect'?AT.detect(rec,fs):cmd==='tone'?AT.toneLevel(rec,fs):AT.analyze(rec,fs,opt);}catch(x){r={ok:false,why:'error',msg:String(x)};}postMessage({id,r});};
