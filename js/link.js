/* Verbindung iPhone <-> Player: kleiner MQTT-3.1.1-Client über WebSocket.
   Übertragen werden nur Steuerbefehle (Start, Stopp, Status), nie Audiodaten. Die Zeitbasis der Messung
   kommt aus den hörbaren Sync-Marken, deshalb beeinflusst Netzwerklatenz kein Messergebnis. */
(function(root){
'use strict';
var BROKERS=root.AT_BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
var ABC='23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function code(){var a=new Uint8Array(8),s='';crypto.getRandomValues(a);for(var i=0;i<8;i++)s+=ABC[a[i]%ABC.length];return s;}
function norm(s){return String(s||'').toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,8);}
function utf(s){return new TextEncoder().encode(s);}
function str(s){var u=utf(s),o=new Uint8Array(u.length+2);o[0]=u.length>>8;o[1]=u.length&255;o.set(u,2);return o;}
function pack(type,parts){var n=0,i;for(i=0;i<parts.length;i++)n+=parts[i].length;var h=[type],l=n;do{var d=l%128;l=l>>7;if(l)d|=128;h.push(d);}while(l);
  var o=new Uint8Array(h.length+n),p=h.length;o.set(h,0);for(i=0;i<parts.length;i++){o.set(parts[i],p);p+=parts[i].length;}return o;}
/* role: 'phone' oder 'player'. Beide Broker werden parallel genutzt, doppelte Nachrichten anhand der Nummer verworfen. */
function Link(sess,role,onMsg,onState){
  this.sess=norm(sess);this.role=role;this.onMsg=onMsg;this.onState=onState||function(){};this.seen={};this.socks=[];this.closed=false;this.n=0;this.me=Math.random().toString(36).slice(2,8);
  for(var i=0;i<BROKERS.length;i++)this._open(i,0);}
Link.prototype._topic=function(r){return'acoustictune/v1/'+this.sess+'/'+r;};
Link.prototype._open=function(i,tries){
  var me=this,ws,buf=new Uint8Array(0),ping;if(me.closed)return;
  try{ws=new WebSocket(BROKERS[i],['mqtt']);}catch(e){return;}
  ws.binaryType='arraybuffer';me.socks[i]={ws:ws,up:false};
  ws.onopen=function(){ws.send(pack(0x10,[str('MQTT'),new Uint8Array([4,2,0,30]),str('at-'+me.role+'-'+me.me+i)]));ping=setInterval(function(){if(ws.readyState===1)ws.send(new Uint8Array([0xC0,0]));},20000);};
  ws.onmessage=function(e){var a=new Uint8Array(e.data),b=new Uint8Array(buf.length+a.length);b.set(buf);b.set(a,buf.length);buf=b;
    for(;;){var l=0,m=1,p=1,d;if(buf.length<2)return;do{if(p>=buf.length)return;d=buf[p++];l+=(d&127)*m;m*=128;}while(d&128);if(buf.length<p+l)return;
      var t=buf[0]>>4,body=buf.slice(p,p+l);buf=buf.slice(p+l);
      if(t===2&&body[1]===0)ws.send(pack(0x82,[new Uint8Array([0,1]),str(me._topic(me.role)),new Uint8Array([0])]));
      if(t===9){me.socks[i].up=true;me.onState(me.up());}
      if(t===3){var tl=body[0]*256+body[1],o=null;if(body.length>4000)continue;try{o=JSON.parse(new TextDecoder().decode(body.slice(2+tl)));}catch(x){}
        if(o&&typeof o.n==='string'&&typeof o.t==='string'&&!me.seen[o.n]){me.seen[o.n]=1;me.onMsg(o);}}}};
  ws.onclose=function(){clearInterval(ping);me.socks[i].up=false;me.onState(me.up());if(!me.closed)setTimeout(function(){me._open(i,tries+1);},Math.min(20000,1500*(tries+1)));};
  ws.onerror=function(){};};
Link.prototype.up=function(){return this.socks.some(function(s){return s&&s.up;});};
Link.prototype.send=function(o){o.n=this.me+'-'+(++this.n);var p=pack(0x30,[str(this._topic(this.role==='phone'?'player':'phone')),utf(JSON.stringify(o))]),k=0;
  this.socks.forEach(function(s){if(s&&s.up&&s.ws.readyState===1){s.ws.send(p);k++;}});return k>0;};
Link.prototype.close=function(){this.closed=true;this.socks.forEach(function(s){if(s)s.ws.close();});};
root.ATLink={Link:Link,code:code,norm:norm};
})(self);
