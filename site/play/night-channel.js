// The fragment contains the guest capability. It never goes to the Pages server.
var NightChannel = (function() {
  function hex(bytes) { return Array.from(bytes, function(x){return x.toString(16).padStart(2,"0");}).join(""); }
  function key() { return hex(crypto.getRandomValues(new Uint8Array(24))); }
  async function digest(k) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(k)))); }
  async function pair() {
    var host=key(), guest=key();
    var room=await digest(host)+"/"+await digest(guest);
    return {room:room,host:host,invite:room+"/"+guest};
  }
  function open(room,side,secret,status,message) {
    var ws, timer, stopped=false, last=Date.now(), wait=800;
    function connect() {
      if(stopped) return;
      ws=new WebSocket("wss://lyra-night-link.ark-usa.workers.dev/"+room+"/"+side,secret);
      ws.onopen=function(){wait=800;last=Date.now();};
      ws.onmessage=function(e){
        if(stopped) return;
        last=Date.now();
        if(e.data==="online" || e.data==="offline") return status(e.data==="online");
        if(e.data==="pong") return;
        var data;
        try {data=JSON.parse(e.data);} catch(err){return;}
        if(data && typeof data==="object") message(data);
      };
      ws.onclose=function(e){
        if(stopped) return;
        status(false);
        if(e.code===4001 || e.code===4002) return close();
        timer=setTimeout(connect,wait); wait=Math.min(8000,wait*2);
      };
    }
    function heartbeat(){
      if(ws.readyState!==1) return;
      if(Date.now()-last>65000) ws.close();
      else ws.send("ping");
    }
    var pulse=setInterval(heartbeat,25000);
    document.addEventListener("visibilitychange",heartbeat);
    function close(){
      stopped=true;clearTimeout(timer);clearInterval(pulse);
      document.removeEventListener("visibilitychange",heartbeat);
      ws.close();
    }
    connect();
    return {close:close,send:function(x){
      if(stopped || ws.readyState!==1) return false;
      ws.send(JSON.stringify(x));return true;
    }};
  }
  return {pair:pair,open:open};
})();
