// A clue is a guest-approved quotation, never a command or a player trait.
// Keep it on the transient guest connection, outside saved profiles and AI history.
var OrbThreads=(function(){
  function t(en,es){return GAME_LANG==="es"?es:en;}
  function route(text){
    var s=text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    if(/\b(smile\w*|grin|sonris\w*|sonreir)\b/.test(s)) return "smile";
    if(/\b(confiden\w*|bold\w*|seguridad|atrevid\w*)\b/.test(s)) return "confidence";
    if(/\b(danc\w*|music\w*|song|salsa|tango|bail\w*|cancion\w*)\b/.test(s)) return "dance";
    if(/\b(gaze|eyes?|eye contact|mirad\w*|ojos?)\b/.test(s)) return "eyes";
    if(/\b(voice\w*|whisper\w*|voz|voces|susurr\w*)\b/.test(s)) return "voice";
    if(/\b(competi\w*|win\w*|losing|ganar|perder|reto|challenge\w*)\b/.test(s)) return "game";
    if(/\b(laugh\w*|humou?r|funny|joke\w*|risa\w*|reir|chist\w*|broma\w*)\b/.test(s)) return "laugh";
    if(/\b(travel\w*|trip|beach|island|viaj\w*|playa|isla)\b/.test(s)) return "trip";
    return "story";
  }
  // Each question opens a choice. Only the player's answer decides the ending.
  function arc(key){
    return {
      smile:[t("Which smile would make you look twice?","¿Qué sonrisa te haría mirar dos veces?"),
        t("A shy one","Una tímida"),t("A mischievous one","Una traviesa"),
        t("Give me that shy smile. Now try to hide it.","Enséñame esa sonrisa tímida. Ahora intenta ocultarla."),
        t("Give the room that mischievous smile. Let them guess what you’re plotting.","Dedica al grupo esa sonrisa traviesa. Que adivinen qué tramas.")],
      confidence:[t("How do you recognize confidence?","¿Cómo reconoces la seguridad?"),
        t("The entrance","Al entrar"),t("The first words","Al hablar"),
        t("Walk in as if the party was waiting for you.","Entra como si la fiesta te estuviera esperando."),
        t("Give me your most confident opening line. Five words.","Dime tu frase de presentación más segura. Cinco palabras.")],
      dance:[t("What changes the dance more?","¿Qué cambia más el baile?"),
        t("The song","La canción"),t("Who’s watching","Quién mira"),
        t("You chose the song. Hum three notes and show me the first move.","Elegiste la canción. Tararea tres notas y enséñame el primer paso."),
        t("You chose the audience. Give an imaginary admirer the last five seconds of a dance.","Elegiste al público. Regálale a un admirador imaginario los últimos cinco segundos de un baile.")],
      eyes:[t("Which look tells me more?","¿Qué mirada me dice más?"),
        t("The first","La primera"),t("The last","La última"),
        t("You chose the first look. Show me the moment a stranger becomes interesting.","Elegiste la primera mirada. Muéstrame cuándo empieza a interesarte alguien."),
        t("You chose the last look. Say goodbye with your eyes and make me doubt you’re leaving.","Elegiste la última mirada. Despídete con los ojos y hazme dudar de que te vayas.")],
      voice:[t("What gives a voice its power?","¿De dónde viene el poder de una voz?"),
        t("Words","Palabras"),t("Pauses","Pausas"),
        t("You chose words. Make a five-word invitation sound impossible to forget.","Elegiste las palabras. Haz una invitación inolvidable de cinco palabras."),
        t("You chose pauses. Say ‘I almost told you’ with one perfectly timed silence.","Elegiste las pausas. Di «Casi te lo cuento» con un silencio perfecto.")],
      game:[t("Which is more delicious?","¿Qué disfrutas más?"),
        t("Winning","Ganar"),t("A worthy rival","Un buen rival"),
        t("You chose victory. Give a ten-second victory speech for a prize you just invented.","Elegiste ganar. Improvisa un discurso de victoria de diez segundos para un premio inventado."),
        t("You chose rivalry. Toast a worthy opponent without giving away their name.","Elegiste la rivalidad. Brinda por un rival digno sin revelar su nombre.")],
      laugh:[t("Who has the advantage?","¿Quién tiene ventaja?"),
        t("The joker","Quien bromea"),t("The straight face","Quien no se ríe"),
        t("You backed the joker. Invent an absurd excuse for arriving late to my experiment.","Elegiste la broma. Inventa una excusa absurda por llegar tarde a mi experimento."),
        t("You backed a straight face. Declare your devotion to a spoon without smiling.","Elegiste la seriedad. Declara tu amor a una cuchara sin sonreír.")],
      trip:[t("What would you pack first?","¿Qué llevarías primero?"),
        t("A map","Un mapa"),t("A secret","Un secreto"),
        t("You chose a map. Describe a perfect escape in three landmarks. Let us guess the destination.","Elegiste un mapa. Describe tu escapada con tres pistas. Adivinaremos el destino."),
        t("You packed a secret. Invent the one sentence missing from your postcard.","Elegiste un secreto. Inventa la frase que falta en tu postal.")],
      story:[t("What made you tell me that?","¿Qué te llevó a contarme eso?"),
        t("An old memory","Un recuerdo"),t("Someone here","Alguien de aquí"),
        t("Give that memory a movie title. Let the room guess the genre.","Dale a ese recuerdo un título de película. Que adivinen el género."),
        t("Describe that person in three words. Keep the name to yourself.","Describe a esa persona en tres palabras. Guarda el nombre.")]
    }[key];
  }
  function remember(p,text,turn){
    if(typeof text!=="string") return false;
    var quote=text.replace(/\s+/g," ").trim();
    if(!quote || quote.length>360 || /[<>{}\u0000-\u001f\u202a-\u202e\u2066-\u2069]|https?:|seducer|seductor/i.test(quote)) return false;
    // Keep the full reply for topic matching. Show only a short excerpt on the table.
    var answer=quote, key=route(answer);
    if(answer.length>72){
      var parts=answer.split(/[.!?;]+\s+|,\s+|\s+(?:but|pero)\s+/i);
      var detail=parts.find(function(x){return x.length<=72 && route(x)===key && key!=="story";}) || answer;
      quote=detail.length<=72?detail:detail.slice(0,71).replace(/\s+\S*$/,"")+"…";
    }
    var list=p.clues||[];
    if(list.some(function(c){return c.turn===turn || (c.answer||c.quote).toLowerCase()===answer.toLowerCase();})) return false;
    if(list.length>=3) list.splice(list.findIndex(function(c){return c.branch===undefined;}),1);
    list.push({turn:turn,quote:quote,answer:answer,key:key,due:turn+3});
    p.clues=list;
    return true;
  }
  // Only short, player-specific summaries are carried into another generation.
  function notes(p){
    return (p.clues||[]).filter(function(c){return c.generated;}).map(function(c){return c.note;}).slice(-3);
  }
  function author(p,data,turn,current){
    if(!data || !["note","truth","dare"].every(function(k){
      var v=data[k];
      if(k==="dare" && v==="")return true;
      return typeof v==="string" && v.trim() && v.length<=(k==="note"?120:180) &&
        !/[<>{}\u0000-\u001f]|https?:|seducer|seductor/i.test(v);
    }) || !data.truth.endsWith("?"))return false;
    var list=p.clues||(p.clues=[]);
    if(list.some(function(c){return c.turn===turn || c.truth===data.truth;}))return false;
    if(list.length>=3){
      var drop=list.findIndex(function(c){return c!==current && c.spent;});
      if(drop<0)drop=list.findIndex(function(c){return c!==current;});
      if(drop<0)return false;
      list.splice(drop,1);
    }
    list.push({generated:true,turn:turn,note:data.note,truth:data.truth,dare:data.dare,due:turn+3});
    return true;
  }
  function pick(p){
    if(!p || !p.clues || !p.clues.length || gameState.followThroughQueue ||
        gameState.postChainBridge || getActiveChainIds().length) return null;
    var turn=gameState.turnCount, stage=getCurrentChapter();
    var written=p.clues.find(function(x){return x.generated && !x.spent && x.due<=turn;});
    if(written){
      var dare=!!written.asked;
      return {actor:p.player.name,target:null,prompt:{
        id:"LYRA_"+turn,chapter:stage,role:dare?"action":"build",type:"self",target:"self",
        promptType:dare?"dare":"truth",intensity:chapterNumber(stage),_textResolved:true,
        text:"{actor}, "+(dare?written.dare:written.truth),_clue:written,_observer:{choices:null}
      }};
    }
    var c=p.clues.find(function(x){return !x.generated && x.due<=turn && x.branch!==undefined;}) ||
          p.clues.find(function(x){return !x.generated && x.due<=turn;});
    if(!c) return null;
    var a=arc(c.key), ask=c.branch===undefined;
    var prompt={id:"THREAD_"+turn,chapter:stage,role:ask?"build":"action",type:"self",target:"self",
      promptType:ask?"truth":"dare",intensity:chapterNumber(stage),_textResolved:true,
      text:"{actor}, "+(ask?a[0]:a[3+c.branch]),_clue:c,
      _observer:{choices:ask?{left:true,right:true}:null}};
    if(ask) prompt._options=[{label:a[1],response:"observe_left"},{label:a[2],response:"observe_right"}];
    return {actor:p.player.name,target:null,prompt:prompt};
  }
  function settle(p,prompt,response){
    var c=prompt._clue;
    if(!p || !p.clues || !p.clues.includes(c))return "pass";
    var skip=response==="pass"||response==="refused";
    if(c.generated && !skip){
      if(c.asked){c.spent=true;return "done";}
      if(!c.dare){c.spent=true;return "answered";}
      c.asked=true;c.due=gameState.turnCount+Math.max(3,gameState.players.length);
      return "answered";
    }
    if(skip || c.branch!==undefined){
      p.clues=p.clues.filter(function(x){return x!==c;});
      return skip?"pass":"done";
    }
    if(!["observe_left","observe_right"].includes(response))return null;
    c.branch=response==="observe_left"?0:1;
    c.due=gameState.turnCount+Math.max(4,gameState.players.length);
    return "answered";
  }
  return {author:author,notes:notes,remember:remember,pick:pick,settle:settle};
})();
