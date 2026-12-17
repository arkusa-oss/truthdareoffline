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
  function missionName(index){
    return [t("The Lie Detector","El detector de mentiras"),t("The Instigator","La chispa"),
      t("The Fortune Teller","El oráculo"),t("The Echo","El eco"),
      t("The Witness","El testigo"),t("The Secret Admirer","La admiración secreta")][index%6];
  }
  function nextMission(p,choice){
    var i=p.index+checkId;
    var titles=[
      [t("Undercover Research","Investigación encubierta"),t("The Wandering Eye","La mirada errante")],
      [t("The Award Ceremony","La ceremonia"),t("The Cliffhanger","El suspenso")],
      [t("The Hidden Detail","El detalle oculto"),t("The False Confession","La falsa confesión")],
      [t("The Quiet Kindness","La bondad discreta"),t("The Unlikely Compliment","El cumplido inesperado")],
      [t("The Victory Sign","El gesto de victoria"),t("The Smile Counter","Contando sonrisas")],
      [t("The Hidden Talent","El talento oculto"),t("The Forbidden Words","Las palabras prohibidas")]
    ];
    p.line=choice?p.task[2+choice]:message(i);
    p.title=choice?titles[(i-1)%titles.length][choice-1]:missionName(i);
  }
  // Votes are enumerated. Quoted story clues require a separate guest action.
  var check=null, checkId=0, lastCheck=0, crowd=null, tablePreference=null;
  function assignment(i){
    var questions=[
      [t("What gets your attention?","¿Qué llama tu atención?"),
       t("A clever line","Una frase ingeniosa"),t("A glance","Una mirada"),
       t("Work the phrase ‘purely for research’ into your next answer. Keep a straight face.","Incluye «solo por investigar» en tu próxima respuesta sin reírte."),
       t("Predict who will look at whom when Lyra says the next name. Check your hunch.","Adivina quién mirará a quién cuando Lyra diga el próximo nombre. Compruébalo.")],
      [t("Which game suits you?","¿Qué juego prefieres?"),
       t("Make them laugh","Hacer reír"),t("Keep them guessing","Crear misterio"),
       t("Give a perfectly serious award for the most ridiculous thing said tonight.","Entrega con toda seriedad un premio a la frase más absurda de esta noche."),
       t("Mention a surprising fact about yourself. Leave out the ending until someone asks.","Cuenta algo sorprendente sobre ti. Guarda el final hasta que te pregunten.")],
      [t("What makes a story irresistible?","¿Qué hace irresistible una historia?"),
       t("An unexpected detail","Un detalle inesperado"),t("A plot twist","Un giro inesperado"),
       t("Remember one tiny detail from a guest’s story. Bring it back in a toast.","Recuerda un detalle de la historia de alguien. Úsalo en un brindis."),
       t("Start a story that sounds like a confession. End it with a harmless punchline.","Empieza una historia como si fuera una confesión. Termina con un chiste inocente.")],
      [t("How would you win someone over?","¿Cómo conquistarías a alguien?"),
       t("With sincerity","Con sinceridad"),t("With mischief","Con picardía"),
       t("Notice something kind a guest does. Thank them before Lyra calls you again.","Fíjate en un gesto amable. Agradécelo antes de que Lyra vuelva a llamarte."),
       t("Give a playful compliment using a word nobody expects. See who repeats it.","Haz un cumplido con una palabra inesperada. Observa quién la repite.")],
      [t("What do you enjoy more?","¿Qué disfrutas más?"),
       t("Leading","Llevar la iniciativa"),t("Observing","Observar"),
       t("Invent a tiny victory gesture. See if someone copies it before the next phone call.","Inventa un gesto de victoria. Observa si alguien lo imita antes del próximo aviso."),
       t("Count how many people smile before answering. Tell nobody your total.","Cuenta cuántas personas sonríen antes de responder. Guarda el resultado.")],
      [t("Which intrigues you more?","¿Qué te intriga más?"),
       t("A secret","Un secreto"),t("A challenge","Un desafío"),
       t("Offer two clues about a hidden talent. Reveal it only if someone guesses.","Da dos pistas sobre un talento oculto. Revélalo solo si alguien lo adivina."),
       t("Answer the next question without saying yes or no. Make it sound effortless.","Responde a la próxima pregunta sin decir sí ni no. Que parezca fácil.")]
    ];
    return questions[i%questions.length];
  }
  function report(p,m){
    if(!check || m.check!==checkId || p.reported===checkId || !p.task) return;
    if(!["more","switch","skip"].includes(m.vote) || ![0,1,2].includes(m.choice) ||
       !["done","missed","skip"].includes(m.result)) return;
    p.reported=checkId;
    if(m.result==="done") p.completed=(p.completed||0)+1;
    nextMission(p,m.choice);
    if(m.vote!=="skip") check[m.vote]++;
    send(p);
  }
  function clearCheck(){
    if(!check) return;
    clearInterval(check.timer);
    check.panel.remove();
    check=null;
  }
  function pause(){
    if(check) return true;
    if(!active || mode==="off" || ending || gameState.turnCount-lastCheck<3 ||
       gameState.followThroughQueue || gameState.postChainBridge || getActiveChainIds().length ||
       (pending && pending.type==="final") || !peers.some(function(p){return p.online;}) ||
       document.querySelector(".toast-overlay:not(.is-hidden),.rules-overlay:not(.is-hidden)")) return false;
    lastCheck=gameState.turnCount;
    checkId++;
    var panel=document.createElement("div");
    panel.id="phoneBreak";panel.className="rules-overlay story-overlay";
    panel.setAttribute("role","dialog");
    panel.innerHTML='<div class="rules-card intro-card"><div class="experiment-mark">✦ LYRA ✦</div><h2 class="rules-title"></h2><p class="rules-intro"></p><button class="rules-enter-btn" type="button"></button></div>';
    var title=t("Everyone, check your phones.","Todos, miren sus móviles.");
    panel.querySelector("h2").textContent=title;
    panel.querySelector("p").textContent=t("Tell me what you noticed. Read your new mission in silence. No phone? Guess who’s hiding a smile.","Dime qué notaste. Lee tu misión en silencio. ¿Sin móvil? Adivina quién oculta una sonrisa.");
    var btn=panel.querySelector("button");
    document.body.appendChild(panel);
    var last=gameState.lastPrompt;
    var current=check={panel:panel,more:0,switch:0,until:Date.now()+25000,
      type:last && last.promptType==="truth"?"truth":"dare"};
    peers.forEach(function(p){
      p.task=assignment(p.index+checkId-1);
      send(p);
    });
    function resume(){
      if(check!==current) return;
      crowd=null;tablePreference=null;
      peers.forEach(function(p){
        if(p.reported!==checkId) nextMission(p,0);
      });
      if(current.more!==current.switch){
        var type=current.more>current.switch?current.type:(current.type==="truth"?"dare":"truth");
        crowd={type:type,expires:gameState.turnCount+3};
        if(current.more+current.switch>=2) tablePreference=type;
      }
      if(window.OrbAI && OrbAI.clearPrefetch) OrbAI.clearPrefetch();
      clearCheck();
      peers.forEach(send);
      nextTurn();
    }
    function tick(){
      var seconds=Math.ceil((current.until-Date.now())/1000);
      if(seconds<=0) return resume();
      btn.textContent=t("Back to the table","Volver a la mesa")+" · "+seconds;
    }
    btn.onclick=resume;
    current.timer=setInterval(tick,500);tick();
    speakCue(title);
    return true;
  }
  function speakCue(title,isReply,finished){
    try {
      if(!window.speechSynthesis || typeof LyraVoice==="undefined" || !LyraVoice.isEnabled()) return;
      var voice=window.speechSynthesis.getVoices().find(function(v){
        return v.localService && v.lang.slice(0,2)===(GAME_LANG==="es"?"es":"en");
      });

      var cue=new SpeechSynthesisUtterance(title);
      if(voice)cue.voice=voice;cue.lang=voice?voice.lang:t("en-US","es-ES");
      if(isReply){
        if(speaking) window.speechSynthesis.cancel();
        speaking=cue;
        cue.onend=cue.onerror=function(){if(speaking===cue){speaking=null;if(finished)finished();}};
      }
      window.speechSynthesis.speak(cue);return true;
    } catch(e) { /* The visual invitation is always available. */ }
  }
  function opening(){
    var title=t("Everyone, check your phones.","Todos, miren sus móviles.");
    showToast(title,t("Read your first mission in silence. I’ll call everyone back to their phones together.",
      "Lean su primera misión en secreto. Les avisaré cuando toque volver a mirar."),null);
    speakCue(title);
    return true;
  }
  // Only the table issues turn invitations. The paired channel determines identity.
  var invitation=null, speaking=null;
  var lastCallback=-10;
  function guest(actor){return peers.find(function(p){return p.player.name===actor;});}
  function callback(actor){
    if(check || ending || gameState.turnCount-lastCallback<3) return null;
    var selection=OrbThreads.pick(guest(actor));
    if(selection) lastCallback=gameState.turnCount;
    return selection;
  }
  function settle(prompt,actor,response){
    var p=guest(actor);
    var result=OrbThreads.settle(p,prompt,response);
    if(p && p.online)send(p);
    return result;
  }
  function closeAnswer(response){
    if(invitation && (response==="pass" || response==="refused")){
      var p=invitation.peer;
      p.clues=(p.clues||[]).filter(function(c){return c.turn!==invitation.id;});
    }
    var old=invitation;invitation=null;
    if(old){
      if(old.cleanup)old.cleanup();
      if(old.request)old.request.abort();
      clearTimeout(old.advance);
    }
    var root=document.getElementById("tableTalk");
    if(root){root.hidden=true;root.replaceChildren();}
    if(old && old.peer.online) send(old.peer);
    if(speaking && window.speechSynthesis) window.speechSynthesis.cancel();
    speaking=null;
    var chip=document.getElementById("voiceReaction");
    if(chip){chip.hidden=true;chip.textContent="";chip.onclick=null;}
  }
  function listen(prompt,actor,question){
    closeAnswer();
    if(ending || check || prompt.promptType!=="truth" || prompt.type==="group" || isSpinnerPrompt(prompt) || isRatingPrompt(prompt) || isVerdictPrompt(prompt) || prompt._secretFinal) return;
    var choice=prompt._observer && prompt._options && prompt._options.length===2 &&
      prompt._options.every(function(o){return !o.onPick && /^observe_/.test(o.response);});
    if(prompt._options && !choice)return;
    var p=guest(actor);
    if(!p){
      var player=gameState.players.find(function(x){return x.name===actor;});
      if(!player)return;
      p={player:player,online:false};peers.push(p);
    }
    var a=invitation={peer:p,prompt:prompt,id:gameState.turnCount,question:question.slice(0,320),shared:false};
    if(choice){
      a.choices=prompt._options.map(function(o){return o.label;});
      send(p);
      return;
    }
    send(p);
    var root=document.getElementById("tableTalk");
    if(root && typeof LyraHold!=="undefined"){
      root.hidden=false;
      a.cleanup=LyraHold.mount(root,GAME_LANG==="es",function(text){
        if(a===invitation)quick(p,{turn:a.id,text:text});
      });
    }
  }
  async function quick(p,m){
    var a=invitation;
    function current(){
      return invitation===a && gameState.lastPrompt===a.prompt && gameState.awaitingResolution &&
        gameState.turnCount===a.id && gameState.currentPlayer===p.player.name;
    }
    if(!a || a.choices || a.shared || a.peer!==p || m.turn!==a.id || !current() || typeof m.text!=="string")return;
    var text=m.text.trim().replace(/\s+/g," ").slice(0,360);
    if(!text)return;
    if(/^(pass|skip|stop|no thanks|paso|pasar|parar)[.!?]*$/i.test(text)){recordFeedback("pass");return;}
    a.shared=true;a.quick=true;
    if(a.cleanup){a.cleanup();a.cleanup=null;}
    var chip=document.getElementById("voiceReaction");
    chip.hidden=false;
    chip.textContent=t("✦ Lyra is thinking…","✦ Lyra está pensando…");
    var replied=false,saved=false, generation=p.generation||0;
    send(p);
    var line=t("You humans keep surprising me.","Los humanos siempre me sorprenden.");
    a.request=new AbortController();
    var timeout=setTimeout(function(){a.request.abort();},12000);
    try{
      var res=await fetch("https://lyra-answer.ark-usa.workers.dev/reply",{
        method:"POST",headers:{"Content-Type":"application/json"},signal:a.request.signal,
        body:JSON.stringify({lang:GAME_LANG==="es"?"es":"en",author:true,stage:getCurrentChapter(),notes:OrbThreads.notes(p),question:a.question,answer:text})
      });
      var data=await res.json();
      if(res.ok && typeof data.line==="string" && data.line.trim() && data.line.length<=220 &&
         !/[<>]|https?:|seducer|seductor/i.test(data.line)){
        if(!current() || generation!==(p.generation||0))return;
        replied=true;line=data.line.trim();
        saved=OrbThreads.author(p,data,a.id,a.prompt._clue);
        if(saved)send(p);
      }
    }catch(e){ /* A local line keeps the turn moving offline. */ }
    finally{clearTimeout(timeout);}
    if(!current())return;
    var reply=p.player.name+", "+line;
    if(!saved)chip.title=t("No new AI follow-up saved","No se guardó una nueva pregunta");
    else chip.title=t("AI follow-up ready","Pregunta de IA lista");
    chip.textContent="✦ "+reply+(replied?"":t(" · AI unavailable"," · IA no disponible"));
    chip.onclick=function(){speakCue(reply,true);};
    if(saved && p.clues.some(function(c){return c.turn===a.id;})){
      var root=document.getElementById("tableTalk");
      var forget=document.createElement("button");
      forget.textContent=t("Remembered · Forget this answer","Guardado · Olvidar esta respuesta");
      forget.onclick=function(){p.clues=p.clues.filter(function(c){return c.turn!==a.id;});send(p);forget.remove();};
      root.appendChild(forget);
    }
    function finish(){
      if(!current())return;
      clearTimeout(a.advance);
      a.advance=setTimeout(function(){if(current())recordFeedback("answered");},1800);
    }
    if(!speakCue(reply,true,finish))finish();
    else a.advance=setTimeout(finish,18000);
  }
  function share(p,m){
    var a=invitation;
    if(!a || a.choices || a.shared || a.peer!==p || m.turn!==a.id || a.id!==gameState.turnCount ||
       gameState.lastPrompt!==a.prompt || !gameState.awaitingResolution ||
       gameState.currentPlayer!==p.player.name || typeof m.line!=="string" ||
       !m.line.trim() || m.line.length>220 || /[<>]|https?:|seducer|seductor/i.test(m.line)) return;
    a.shared=true;
    if(a.cleanup){a.cleanup();a.cleanup=null;}
    var text=p.player.name+", "+m.line.trim();
    var chip=document.getElementById("voiceReaction");
    if(chip){
      chip.hidden=false;chip.textContent="✦ "+text;
      chip.onclick=function(){speakCue(text,true);};
    }
    speakCue(text,true);
    p.channel.send({shared:a.id});
  }
  function send(p){
    if(!p.online) return;
    var m={round:round,name:p.player.name,es:GAME_LANG==="es",role:"note",title:t("Our little secret","Nuestro secreto"),text:p.line};
    if(invitation && !invitation.shared && invitation.peer===p)
      m.answer={choices:invitation.choices,id:invitation.id,question:invitation.question,saved:(p.clues||[]).some(function(c){return c.turn===invitation.id;})};
    m.mission=p.line;
    m.missionTitle=p.title;
    m.memoryCount=(p.clues||[]).length;
    m.completed=p.completed||0;
    m.voiceOnly=mode==="off";
    if(check && p.task){
      m.check=checkId;
      m.type=check.type;
      if(p.reported!==checkId) m.question=p.task.slice(0,3);
    }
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
    if(active && p.online && m.action==="sync"){send(p);return;}
    if(!active || !p.online || m.round!==round || ending) return;
    if(m.action==="choice"){
      var turn=invitation;
      if(!turn || !turn.choices || turn.peer!==p || turn.shared || turn.id!==m.turn ||
         turn.id!==gameState.turnCount || gameState.lastPrompt!==turn.prompt ||
         gameState.currentPlayer!==p.player.name || !gameState.awaitingResolution ||
         ![0,1,2].includes(m.index))return;
      turn.shared=true;
      recordFeedback(m.index===2?"pass":turn.prompt._options[m.index].response);
      return;
    }
    if(m.action==="quick"){quick(p,m);return;}
    if(m.action==="forget"){
      p.generation=(p.generation||0)+1;
      p.clues=[];
      if(invitation && invitation.peer===p && invitation.quick)closeAnswer("pass");
      var live=gameState.lastPrompt;
      if(live && live._clue && gameState.currentPlayer===p.player.name){
        live._clue.quote="";
        if(promptTextEl) promptTextEl.textContent=t("Clue withdrawn. Pass to continue.","Pista retirada. Pasa para continuar.");
      }
      send(p);return;
    }
    if(m.action==="remember"){
      var a=invitation;
      if(!a || a.choices || a.peer!==p || m.turn!==a.id || a.id!==gameState.turnCount ||
          !gameState.awaitingResolution || a.prompt!==gameState.lastPrompt ||
          p.player.name!==gameState.currentPlayer || a.shared) return;
      var ok=OrbThreads.remember(p,m.clue,a.id);
      if(ok)send(p);
      p.channel.send({memoryAck:a.id,ok:ok});
      return;
    }
    if(m.action==="spoken") return share(p,m);
    if(m.action==="report") return report(p,m);
    if(leader!==p) return;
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
    closeAnswer();
    lastCallback=-10;clearCheck();lastCheck=0;checkId=0;crowd=null;tablePreference=null;
    active=false;ending=false;leader=null;pending=null;round++;
    peers.forEach(function(p){if(p.channel){p.channel.send({end:true});p.channel.close();}});
    peers=[];
    assign(null);
  }
  function enabled(){
    var field=document.getElementById("hostRole");
    var option=document.getElementById("answerPair");
    return (gameState.players.length>=3 && (!field || field.value!=="off")) || !!(option && option.checked);
  }
  function start(card,done,dress){
    var field=document.getElementById("hostRole");
    mode=field && field.value || "random";
    if(!enabled()) return done();
    if(gameState.players.length<3) mode="off";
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
        var p={player:player,index:index-1,line:message(index-1),title:missionName(index-1),online:false};
        peers.push(p);
        if(mode==="off") p.line=t("On your turn, open this phone to answer Lyra.","Cuando sea tu turno, responde desde este móvil.");
        if(mode!=="off") el("h2",p.title,"rules-title");
        el("p",p.line,"arrival-question");
        var status=el("p",t("Scan privately. Keep the tab open to answer Lyra on your turn.","Escanea en privado. Mantén la pestaña abierta para responder en tu turno."),"arrival-privacy");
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
    if(gameState.followThroughQueue || gameState.postChainBridge || getActiveChainIds().length) return null;
    if(!pending){
      var choice=crowd;crowd=null;
      return choice && gameState.turnCount<=choice.expires ? choice : null;
    }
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
  return {quickAnswered:function(){return !!(invitation && invitation.quick && invitation.prompt===gameState.lastPrompt);},callback:callback,settle:settle,listen:listen,closeAnswer:closeAnswer,opening:opening,paired:function(){return mode!=="off" && peers.some(function(p){return p.online;});},tablePreference:function(){return tablePreference;},pause:pause,enabled:enabled,start:start,reset:reset,take:take,special:special,finish:finish,
    stage:function(){if(leader)send(leader);},started:function(){return active;}};
})();
