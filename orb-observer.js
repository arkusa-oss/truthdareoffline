// First Experiment. Only explicit table choices enter this night's memory.
// The actor has already been selected. Never inspect or announce their secret role.
var OrbObserver = (function () {
  function active() {
    var n = gameState.narrative;
    return !!(n && n.storyId && n.experiment !== false);
  }
  function say(en, es) { return GAME_LANG === "es" ? es : en; }

  // Parallel variants let guests hear different questions about the same preference.
  function question(topic, index, previous) {
    var spark = topic === "spark";
    var lines = spark ? [
      say("Humans flirt without speaking? What gets through to you first — a look or a voice?",
          "¿Coquetean sin hablar? ¿Qué te cautiva primero, una mirada o una voz?"),
      say("I have no eyelashes. Am I at a disadvantage, or does a beautiful voice win?",
          "No tengo pestañas. ¿Estoy en desventaja o gana una voz preciosa?"),
      say("Across a crowded room, would you follow a gaze or the sound of a laugh?",
          "En una sala llena, ¿seguirías una mirada o el sonido de una risa?"),
      say("Which gives away your attraction first — your eyes or your voice?",
          "¿Qué delata primero tu atracción, tus ojos o tu voz?")
    ] : [
      say("Why do humans leave hints? Would you rather hear a confession or decipher a clue?",
          "¿Por qué dejan pistas? ¿Prefieres una confesión o descifrar una pista?"),
      say("Your admirer sends a note. Signed, or just enough clues to keep you guessing?",
          "Recibes una nota de admiración. ¿Con firma o con pistas para adivinar?"),
      say("Someone finds you irresistible. Should they say so or make you wonder?",
          "Alguien te encuentra irresistible. ¿Que te lo diga o que te deje con la duda?"),
      say("I could explain my intentions. Would that please you or spoil the mystery?",
          "Podría explicarte mis intenciones. ¿Quieres saberlas o prefieres el misterio?")
    ];
    var revisit = {
      eyes: say("You chose eyes. Still a look, or has a voice tempted you tonight?",
                "Elegiste los ojos. ¿Sigues con la mirada o te ha tentado una voz?"),
      voice: say("You chose a voice. Could a single look change your mind tonight?",
                 "Elegiste la voz. ¿Una sola mirada podría hacerte cambiar de opinión?"),
      direct: say("You wanted honesty. Still want the confession, or shall I leave a clue?",
                  "Querías sinceridad. ¿Aún prefieres la confesión o te dejo una pista?"),
      mystery: say("You liked the mystery. Keep guessing, or hear the confession?",
                   "Te gustaba el misterio. ¿Seguir jugando o escuchar la confesión?")
    };
    return {
      line: revisit[previous] || lines[index % lines.length],
      topic: topic,
      options: spark ? {eyes:say("Eyes","Mirada"), voice:say("Voice","Voz")} :
                       {direct:say("Tell me","Dímelo"), mystery:say("Leave a clue","Una pista")}
    };
  }

  function callback(stage, a) {
    var eyes = a.spark === "eyes", direct = a.style === "direct";
    if (stage === "flirty" && a.spark) return eyes ?
      say("You chose eyes. Give a willing guest a five-second look that says ‘stay’.",
          "Elegiste la mirada. Con alguien que acepte, di «quédate» con los ojos durante cinco segundos.") :
      say("You chose voice. Say ‘good evening’ twice. Make the second one a proposition.",
          "Elegiste la voz. Di «buenas noches» dos veces. Que la segunda sea una proposición.");
    if (stage === "intimate" && a.style) return direct ?
      say("You like confessions. Finish this one aloud. ‘I find it impossible to resist…’",
          "Te gustan las confesiones. Termina esta en voz alta. «Me resulta imposible resistirme a…»") :
      say("You like clues. Describe your perfect kiss in three words. Let the room invent the scene.",
          "Te gustan las pistas. Describe tu beso perfecto en tres palabras. Que el grupo imagine la escena.");
    if (stage === "erotic" && a.spark && a.style) {
      if (eyes) return direct ?
        say("Eyes and honesty. Meet a willing guest’s gaze and name one thing you find irresistible about them.",
            "Mirada y sinceridad. Mira a alguien que acepte y dile qué te resulta irresistible de esa persona.") :
        say("Eyes and mystery. Give a willing guest a silent invitation. Let them guess what you meant.",
            "Mirada y misterio. Hazle una invitación silenciosa a alguien que acepte. Que adivine qué quisiste decir.");
      return direct ?
        say("Voice and candor. In your most seductive voice, finish ‘If we had ten minutes alone…’",
            "Voz y franqueza. Con tu voz más seductora, termina «Si tuviéramos diez minutos a solas…»") :
        say("Voice and mystery. Whisper the first half of a tempting invitation. Leave the ending to the room.",
            "Voz y misterio. Susurra la primera mitad de una invitación tentadora. Deja el final al grupo.");
    }
    if (stage === "taboo" && a.style) return direct ?
      say("One last confession for my research. Say the daring invitation you almost made tonight, without naming anyone.",
          "Una confesión para mi estudio. Di la invitación atrevida que casi hiciste esta noche, sin nombres.") :
      say("My favorite mystery. Give two clues about a forbidden fantasy. Keep the answer yours.",
          "Mi misterio favorito. Da dos pistas sobre una fantasía prohibida. Guarda el secreto.");
  }

  function pick(actor) {
    if (!active() || !actor || gameState.followThroughQueue || gameState.postChainBridge ||
        getActiveChainIds().length) return null;
    var n = gameState.narrative, stage = getCurrentChapter();
    var night = n.observer || (n.observer = { people:Object.create(null), last:-10, used:[] });
    var p = night.people[actor] || (night.people[actor] = { answers:{}, seen:{}, blocked:{} });
    if (p.seen[stage] || gameState.turnCount - night.last < 2) return null;
    var i = gameState.players.findIndex(function (x) { return x.name === actor; });
    var a = p.answers, q, topics;
    if (stage === "personal" || stage === "playful") {
      var first = i % 2 ? "style" : "spark";
      var topic = [first, first === "style" ? "spark" : "style"].find(function (t) {
        return !a[t] && !p.blocked[t];
      });
      if (!topic) return null;
      q = question(topic, Math.floor(i / 2));
    } else if (stage === "suggestive") {
      var revisit = i % 2 ? "style" : "spark";
      if (!a[revisit]) revisit = a.spark ? "spark" : "style";
      if (!a[revisit]) return null;
      q = question(revisit, i, a[revisit]);
    }
    var line = q ? q.line : callback(stage, a);
    if (!line) return null;
    topics = q ? [q.topic] : stage === "erotic" ? ["spark","style"] :
      [stage === "flirty" ? "spark" : "style"];
    var key = [stage].concat(topics.map(function(t) { return a[t]; })).join("-");
    if (!q && night.used.indexOf(key) >= 0) return null;
    if (!q) night.used.push(key);
    night.last = gameState.turnCount;
    p.seen[stage] = true;
    var prompt = {
      id:"OBS_" + stage + "_" + i, chapter:stage, role:q ? "setup" : "action",
      promptType:q ? "truth" : "dare", type:"self", target:"self",
      intensity:chapterNumber(stage), _textResolved:true, text:"{actor}, " + line,
      _observer:{ topics:topics, choices:q && q.options }
    };
    if (q) prompt._options = Object.keys(q.options).map(function (value) {
      return { label:q.options[value], response:"observe_" + value };
    });
    return {prompt:prompt, actor:actor, target:null};
  }

  function settle(prompt, actor, response) {
    var meta = prompt._observer, p = gameState.narrative.observer.people[actor];
    if (response === "pass" || response === "refused") {
      // Retire that line of inquiry. A pass never implies the opposite preference.
      meta.topics.forEach(function (t) { delete p.answers[t]; p.blocked[t] = true; });
      return "pass";
    }
    if (!meta.choices) return "done";
    var choice = response.slice(8);
    if (response.indexOf("observe_") !== 0 ||
        !Object.prototype.hasOwnProperty.call(meta.choices, choice)) return null;
    p.answers[meta.topics[0]] = choice;
    return "answered";
  }
  return {active:active, pick:pick, settle:settle};
})();
