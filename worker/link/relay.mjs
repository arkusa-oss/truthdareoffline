// One transient pair per guest. Only public key digests appear in request paths.
export default {
  fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (req.headers.get("Origin") !== "https://lyrasorb.com" ||
        req.headers.get("Upgrade") !== "websocket" ||
        !/^\/[a-f0-9]{64}\/[a-f0-9]{64}\/[01]$/.test(path))
      return new Response("Private session", {status:403});
    return env.PAIRS.get(env.PAIRS.idFromName(path.slice(0,-2))).fetch(req);
  }
};
export class Pair {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const parts = new URL(req.url).pathname.split("/");
    const side = parts[3];
    // Browsers send the capability in the WebSocket subprotocol header, never the URL.
    const key = req.headers.get("Sec-WebSocket-Protocol") || "";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    const hex = Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,"0")).join("");
    if (!/^[a-f0-9]{48}$/.test(key) || hex !== parts[1 + Number(side)])
      return new Response("Invalid pairing", {status:403});
    const [client, server] = Object.values(new WebSocketPair());
    for (const old of this.ctx.getWebSockets(side)) old.close(4001,"Reconnected");
    this.ctx.acceptWebSocket(server,[side]);
    server.serializeAttachment({side, expires:Date.now()+6*3600000});
    for (const other of this.ctx.getWebSockets(side==="0"?"1":"0")) {
      if (other.readyState===1) { other.send("online"); server.send("online"); }
    }
    return new Response(null,{status:101,webSocket:client,headers:{"Sec-WebSocket-Protocol":key}});
  }
  webSocketMessage(ws, data) {
    const {side, expires} = ws.deserializeAttachment();
    if (Date.now()>expires || typeof data!=="string" || data.length>4096) return ws.close(4002,"Expired");
    if (data==="ping") return ws.send("pong");
    if (!data.startsWith("{")) return;
    for (const other of this.ctx.getWebSockets(side==="0"?"1":"0"))
      if(other.readyState===1) other.send(data);
  }
  webSocketClose(ws) {
    const {side} = ws.deserializeAttachment();
    ws.close(1000);
    if(this.ctx.getWebSockets(side).some(x=>x.readyState===1)) return;
    for(const other of this.ctx.getWebSockets(side==="0"?"1":"0"))
      if(other.readyState===1) other.send("offline");
  }
}
