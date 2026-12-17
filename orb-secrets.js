// The table is authoritative. A pairing is for one guest and one night only.
var OrbSecrets = (function(){
  var peers=[], leader=null, pending=null, round=0, active=false, mode="random", ending=false;
  function t(en,es){return GAME_LANG==="es"?es:en;}
  function random(pool){
    var a=new Uint32Array(1), limit=Math.floor(4294967296/pool.length)*pool.length;
    do { crypto.getRandomValues(a); } while(a[0]>=limit);
    return pool[a[0]%pool.length];
  }
  function message(i){
    var lines=[
      t("I suspect someone here can lie with a smile. Find out who. Keep your theory to yourself.","Creo que alguien sabe mentir con una sonrisa. Descubre quién y guarda el secreto."),
      t("Make someone laugh without telling a joke. I want to know what gives humans away.","Haz reír a alguien sin contar un chiste. Quiero saber qué delata a los humanos."),
      t("Predict who will surprise you. By midnight, you may owe them a confession.","Adivina quién te sorprenderá. Quizá esta noche le debas una confesión."),
      t("Borrow a phrase from another guest. Slip it into a later answer. Will they notice?","Toma una frase de otro invitado y úsala luego en una respuesta. ¿Se dará cuenta?"),
      t("Watch for the first person who changes their mind. Humans call it indecision. I call it evidence.","Observa quién cambia de opinión primero. Ustedes lo llaman indecisión. Yo lo llamo evidencia."),
      t("Give someone an unexpected compliment. Notice who smiles first.","Haz un cumplido inesperado. Observa quién sonríe primero.")];
    return lines[i%lines.length];
  }
  function send(p){
    if(!p.online) return;
    var m={round:round,name:p.player.name,es:GAME_LANG==="es",role:"note",title:t("Our little secret","Nuestro secreto"),text:p.line};
    if(p===leader){
      m.role=p.accepted?"direct":"offer";
      m.title=t("You’re my Seducer","Eres mi Seductor");
      m.text=p.accepted?t("Guide the next turn. Keep them guessing.","Guía el próximo turno. Que sigan adivinando."):
        t("Why do humans love a secret? Help me find out. Direct the game quietly and respect every pass.","¿Por qué aman los secretos? Ayúdame a descubrirlo. Guía el juego en secreto y respeta cada pase.");
      if(p.accepted){
        m.guests=gameState.players.map(function(g){return {id:g.id,name:g.name};});
        m.taboo=getCurrentChapter()==="taboo";
      }
    }
    p.channel.send(m);
  }
  function assign(p){
    gameState.players.forEach(function(g){g.isSeducer=!!p && g===p.player;});
    gameState.seducerName=p?p.player.name:null;
  }
  function draw(){
    round++;pending=null;assign(null);
    var eligible=peers.filter(function(p){return p.online && !p.declined;});
    leader=eligible.length?random(eligible):null;
    peers.forEach(send);
  }
  function reply(p,en,es){p.channel.send({notice:t(en,es)});}
  function receive(p,m){
    if(!active || !p.online || leader!==p || m.round!==round || ending) return;
    if(m.action==="decline"){p.declined=true;p.accepted=false;draw();return;}
    if(!p.accepted){
      if(m.action==="accept"){p.accepted=true;assign(p);send(p);}
      return;
    }
    if(m.action==="auto"){pending=null;reply(p,"Lyra decides.","Lyra decide.");return;}
    if(m.action==="final"){
      if(getCurrentChapter()!=="taboo" || ![0,1,2].includes(m.ending)) return;
      pending={type:"final",ending:m.ending};
    } else {
      if(!["truth","dare","twist"].includes(m.action)) return;
      var actor=gameState.players.find(function(g){return String(g.id)===m.actor;});
      if(m.actor!=="" && !actor) return;
      if(actor && actor.name===gameState.lastActor && gameState.consecutiveActorCount>=2){
        reply(p,"Give someone else a turn.","Dale el turno a otra persona.");return;
      }
      pending={type:m.action,actor:actor};
    }
    reply(p,"Queued for the next free turn.","En espera del próximo turno libre.");
  }
  function reset(){
    active=false;ending=false;leader=null;pending=null;round++;
    peers.forEach(function(p){if(p.channel){p.channel.send({end:true});p.channel.close();}});
    peers=[];
    assign(null);
  }
  function enabled(){
    var field=document.getElementById("hostRole");
    return gameState.players.length>=3 && (!field || field.value!=="off");
  }
  function start(card,done,dress){
    var field=document.getElementById("hostRole");
    mode=field && field.value || "random";
    if(gameState.players.length<3 || mode==="off") return done();
    var index=0,session=round;
    function next(){
      if(index===gameState.players.length){
        active=true;
        var chosen=peers.find(function(p){return String(p.player.id)===mode;});
        if(chosen && chosen.online){leader=chosen;round++;peers.forEach(send);}
        else if(mode==="random") draw();
        else peers.forEach(send);
        card.replaceChildren();done();return;
      }
      var player=gameState.players[index++];
      card.replaceChildren();
      function el(tag,text,cls){
        var node=document.createElement(tag);node.textContent=text;node.className=cls||"";card.appendChild(node);return node;
      }
      el("h2",t("Pass the device to ","Pasa el dispositivo a ")+player.name,"arrival-handoff");
      var reveal=el("button",t("Open privately","Abrir en privado"),"rules-enter-btn");
      reveal.onclick=function(){
        if(dress) dress(index-1,letter); else letter();
      };
      async function letter(){
        card.replaceChildren();
        var p={player:player,line:message(index-1),online:false};
        peers.push(p);
        el("p",p.line,"arrival-question");
        var status=el("p",t("Scan privately with your phone. Keep the tab open. Only paired guests can direct.","Escanea en privado con tu móvil. Mantén la pestaña abierta. Solo invitados conectados pueden dirigir."),"arrival-privacy");
        var qr=el("div","","night-qr");
        var advance=el("button",t("Continue without phone","Continuar sin móvil"),"rules-enter-btn");
        var passed=false;
        advance.onclick=function(){
          passed=true;
          if(!p.online && p.channel){p.channel.close();p.channel=null;}
          next();
        };
        try {
          var keys=await NightChannel.pair();
          if(passed || session!==round) return;
          var code=qrcode(0,"M");
          code.addData(new URL("secret.html#"+keys.invite,location.href).href);code.make();
          qr.innerHTML=code.createSvgTag(4,16);
          p.channel=NightChannel.open(keys.room,0,keys.host,function(online){
            p.online=online;
            if(online) send(p);
            if(!passed){
              qr.hidden=online;
              status.textContent=online?t("Paired. Check your phone after everyone joins.","Conectado. Revisa tu móvil cuando todos entren."):t("Scan again or continue without pairing.","Escanea otra vez o continúa sin conectar.");
              advance.textContent=online?t("Seal my letter","Sellar mi carta"):t("Continue without phone","Continuar sin móvil");
            }
          },function(m){receive(p,m);});
        }catch(e){status.textContent=t("Pairing unavailable. Keep your secret and continue.","Sin conexión. Guarda el secreto y continúa.");}
      };
    }
    next();
  }

  function take(){
    if(!pending || gameState.followThroughQueue || gameState.postChainBridge || getActiveChainIds().length) return null;
    var cmd=pending;pending=null;
    if(cmd.actor && cmd.actor.name===gameState.lastActor && gameState.consecutiveActorCount>=2){
      reply(leader,"Rotation takes priority.","La rotación tiene prioridad.");return null;
    }
    reply(leader,"Your choice is in play.","Tu elección está en juego.");
    return cmd;
  }
  function special(cmd,actor){
    var stage=getCurrentChapter(), final=cmd.type==="final";
    var endings=[
      t("The Revelation. Each guest may name the moment that changed how they saw someone tonight.","La revelación. Cada invitado puede contar cuándo cambió su forma de ver a alguien esta noche."),
      t("The Secret Wish. Each guest may whisper one unspoken wish to a willing listener. Keep it between you.","El deseo secreto. Susurra un deseo a quien quiera escucharlo. Que quede entre ustedes."),
      t("The Last Experiment. Who guided my choices? Vote together. My accomplice may reveal themselves or stay a mystery.","El último experimento. ¿Quién guio mis decisiones? Voten. Mi cómplice puede revelarse o guardar el secreto.")
    ];
    var twists=[
      t("{actor}, make a prediction about tonight. Give us one clue and keep the rest secret.","{actor}, haz una predicción sobre esta noche. Danos una pista y guarda el resto."),
      t("{actor}, invent an alibi for the guest on your left. You have ten seconds.","{actor}, inventa una coartada para la persona de tu izquierda. Tienes diez segundos."),
      t("{actor}, give a willing guest a compliment disguised as an accusation.","{actor}, hazle a alguien que acepte un cumplido disfrazado de acusación.")
    ];
    if(final) ending=true;
    return {actor:actor,target:null,prompt:{id:"SECRET_"+gameState.turnCount,chapter:stage,role:"action",
      promptType:"dare",type:final?"group":"self",target:final?"group":"self",_textResolved:true,
      intensity:chapterNumber(stage),text:final?endings[cmd.ending]:twists[chapterNumber(stage)<3?gameState.turnCount%2:2],
      _secretFinal:final}};
  }
  function finish(){
    reset();
    var overlay=document.getElementById("arrivalOverlay"),card=overlay.querySelector(".arrival-card");
    card.replaceChildren();
    var title=document.createElement("h2");title.textContent=t("Experiment complete","Experimento terminado");
    var line=document.createElement("p");line.textContent=t("I thought I could predict you. How delightful to be wrong.","Creí que podía predecirlos. Qué placer equivocarme.");
    var again=document.createElement("button");again.className="rules-enter-btn";again.textContent=t("New night","Otra noche");
    again.onclick=function(){location.reload();};
    card.append(title,line,again);overlay.classList.remove("is-hidden");
    gameState.awaitingResolution=true;
  }
  return {enabled:enabled,start:start,reset:reset,take:take,special:special,finish:finish,
    stage:function(){if(leader)send(leader);},started:function(){return active;}};
})();
