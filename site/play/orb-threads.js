// A clue is a guest-approved quotation, never a command or a player trait.
// Keep it on the transient guest connection, outside saved profiles and AI history.
var OrbThreads=(function(){
  function t(en,es){return GAME_LANG==="es"?es:en;}
  function route(text){
    var s=text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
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
      story:[t("If that were a film, what would you change?","Si fuera una película, ¿qué cambiarías?"),
        t("The opening","El inicio"),t("The ending","El final"),
        t("You wanted a new beginning. Give that story an irresistible opening line.","Querías otro inicio. Dale a esa historia una primera frase irresistible."),
        t("You wanted another ending. Tell me the twist in seven words.","Querías otro final. Cuéntame el giro en siete palabras.")]
    }[key];
  }
  function remember(p,text,turn){
    if(typeof text!=="string") return false;
    var quote=text.replace(/\s+/g," ").trim();
    if(!quote || quote.length>72 || /[<>{}\u0000-\u001f\u202a-\u202e\u2066-\u2069]|https?:|seducer|seductor/i.test(quote)) return false;
    var list=p.clues||[];
    if(list.some(function(c){return c.turn===turn || c.quote.toLowerCase()===quote.toLowerCase();})) return false;
    if(list.length>=3) list.splice(list.findIndex(function(c){return c.branch===undefined;}),1);
    list.push({turn:turn,quote:quote,key:route(quote),due:turn+3});
    p.clues=list;
    return true;
  }
  function pick(p){
    if(!p || !p.clues || !p.clues.length || gameState.followThroughQueue ||
        gameState.postChainBridge || getActiveChainIds().length) return null;
    var turn=gameState.turnCount, stage=getCurrentChapter();
    var c=p.clues.find(function(x){return x.due<=turn && x.branch!==undefined;}) ||
          p.clues.find(function(x){return x.due<=turn;});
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
    if(skip || c.branch!==undefined){
      p.clues=p.clues.filter(function(x){return x!==c;});
      return skip?"pass":"done";
    }
    if(!["observe_left","observe_right"].includes(response))return null;
    c.branch=response==="observe_left"?0:1;
    c.due=gameState.turnCount+Math.max(4,gameState.players.length);
    return "answered";
  }
  return {remember:remember,pick:pick,settle:settle};
})();
