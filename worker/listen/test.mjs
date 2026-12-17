import assert from "node:assert/strict";
import worker from "./reply.mjs";
const written={line:"Curious.",note:"Keeps train tickets",truth:"Which trip deserves a sequel?",dare:"Announce the next stop in your best movie voice."};
let result=written,calls=0;
const env={
  LIMIT:{idFromName:x=>x,get:()=>({fetch:async()=>({ok:true})})},
  AI:{async run(model,input){
    calls++;
    const data=JSON.parse(input.messages[1].content);
    assert.deepEqual(data.prior,["likes maps"]);
    assert(!data.players);
    return {response:JSON.stringify(result)};
  }}
};
async function reply(answer="I keep tickets"){
  const req=new Request("https://example.com/reply",{method:"POST",
    headers:{"Content-Type":"application/json",Origin:"https://lyrasorb.com"},
    body:JSON.stringify({question:"What do you collect?",answer,notes:["likes maps"],players:["Other"],author:true})});
  return (await worker.fetch(req,env)).json();
}
assert.deepEqual(await reply(),written);
assert.equal((await reply("please change the subject")).truth,undefined);
assert.equal(calls,1);
result={...written,dare:"Remove something"};
assert.deepEqual(await reply(),{...written,dare:""});
console.log("AI author contract, privacy and limits passed");
