/* Nimmt das unveränderte Mikrofonsignal auf und meldet Pegel und Spitzen in Echtzeit */
class Capture extends AudioWorkletProcessor{
  constructor(){super();this.b=new Float32Array(4096);this.n=0;this.pk=0;this.sq=0;}
  process(inp){const i=inp[0];if(!i||!i.length)return true;
    /* Safari liefert teils Stereo mit Ton nur links: Kanal 0 verwenden, falls dieser still ist Kanal 1 */
    let c=i[0];if(i[1]&&c.every(v=>v===0))c=i[1];
    for(let k=0;k<c.length;k++){const v=c[k];this.b[this.n++]=v;const a=v<0?-v:v;if(a>this.pk)this.pk=a;this.sq+=v*v;
      if(this.n===4096){this.port.postMessage({b:this.b,pk:this.pk,rms:Math.sqrt(this.sq/4096)},[this.b.buffer]);this.b=new Float32Array(4096);this.n=0;this.pk=0;this.sq=0;}}
    return true;}
}
registerProcessor('capture',Capture);
