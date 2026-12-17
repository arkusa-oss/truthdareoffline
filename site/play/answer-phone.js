// The browser owns speech recognition. Only a reviewed answer can leave this form.
var PhoneAnswer=(function(){
  var current=null, recognition=null, timer=null, request=null;
  var root=document.getElementById("answer");
  function cancel(){
    clearTimeout(timer);
    if(recognition){
      var old=recognition;recognition=null;
      try{old.abort();}catch(e){}
    }
    if(request){request.abort();request=null;}
  }
  function clear(){
    cancel();current=null;root.replaceChildren();root.hidden=true;
  }
  function render(turn,es,send){
    if(!turn){clear();return;}
    if(current===turn.id)return;
    clear();current=turn.id;root.hidden=false;
    function t(en,sp){return es?sp:en;}
    function make(tag,text){
      var el=document.createElement(tag);el.textContent=text;root.appendChild(el);return el;
    }
    function button(label,fn){var b=make("button",label);b.onclick=fn;return b;}
    make("h1",t("Your truth","Tu verdad"));
    make("p",turn.question);
    var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    var hint=make("small",SR?t("Tap to speak. Your browser may process audio online. Review before sending.",
      "Toca para hablar. El navegador puede procesar el audio en línea. Revisa antes de enviar."):
      t("Use your keyboard’s microphone or type your answer.","Usa el micrófono del teclado o escribe tu respuesta."));
    var startLabel=t("🎙 Speak","🎙 Hablar");
    var mic=button(startLabel,listen);
    mic.hidden=!SR;
    var field=make("textarea","");
    field.rows=3;field.maxLength=360;field.autocomplete="off";
    field.placeholder=t("Your answer…","Tu respuesta…");field.setAttribute("aria-label",field.placeholder);
    var status=make("small","");status.setAttribute("role","status");
    var local=button(t("Simple reply · on this phone","Respuesta sencilla · en el móvil"),function(){answer(false);});
    var cloud=button(t("Ask Lyra · Cloudflare AI","Preguntar a Lyra · IA de Cloudflare"),function(){answer(true);});
    make("small",t("AI sends the question and edited answer to Cloudflare. Preview either reply privately before sharing.",
      "La IA envía la pregunta y la respuesta editada a Cloudflare. Revisa la réplica en privado antes de compartirla."));
    var preview=make("p","");preview.className="reply";
    var share=button(t("Share Lyra’s reply aloud","Compartir la réplica en voz alta"),function(){
      if(!preview.textContent || current!==turn.id)return;
      send("spoken",{turn:turn.id,line:preview.textContent});
      share.disabled=true;
      status.textContent=t("Sent. Finish your turn on the main screen.","Enviado. Termina tu turno en la pantalla principal.");
    });
    share.hidden=true;
    button(t("Discard","Descartar"),function(){
      cancel();field.value="";status.textContent="";reset();ready();
    });
    function reset(){preview.textContent="";share.hidden=true;share.disabled=false;}
    function ready(){
      mic.textContent=recognition?t("Stop","Detener"):startLabel;
      mic.disabled=!!request;field.readOnly=!!(request||recognition);
      local.disabled=cloud.disabled=field.readOnly||!field.value.trim();
    }
    field.oninput=function(){reset();status.textContent="";ready();};
    ready();
    function listen(){
      if(recognition){recognition.stop();return;}
      reset();
      var prefix=field.value.trim();
      function fail(){status.textContent=t("No speech captured. Check microphone access or use keyboard dictation.",
        "No se captó la voz. Revisa el permiso del micrófono o usa el dictado del teclado.");}
      try{
        var r=recognition=new SR();
        r.lang=es?"es-ES":"en-US";r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
        r.onresult=function(e){
          if(recognition!==r)return;
          var words=Array.from(e.results).map(function(v){return v[0].transcript;}).join(" ");
          field.value=(prefix+" "+words).trim().slice(0,360);
          status.textContent=t("Check what I heard.","Revisa lo que escuché.");
        };
        r.onerror=function(){if(recognition===r){fail();clearTimeout(timer);recognition=null;ready();}};
        r.onend=function(){
          if(recognition!==r)return;
          recognition=null;clearTimeout(timer);ready();
          if(!field.value.trim())fail();
        };
        status.textContent=t("Listening…","Escuchando…");ready();r.start();
        timer=setTimeout(function(){if(recognition===r)r.stop();},20000);
      }catch(e){cancel();fail();ready();}
    }
    function simple(text){
      var s=text.toLowerCase();
      if(/\b(stop|pass|uncomfortable|prefiero no|paso|parar)\b/.test(s))return t("We can leave it there. Some mysteries belong to you.","Lo dejamos aquí. Algunos misterios te pertenecen.");
      if(/\b(eyes?|look|gaze|ojos?|mirada)\b/.test(s))return t("A glance can say all that? I may have to grow eyelashes.","¿Una mirada dice tanto? Tendré que conseguir pestañas.");
      if(/\b(voice|whisper|voz|susurro)\b/.test(s))return t("Is it the voice you remember, or how it said your name?","¿Recuerdas la voz o cómo dijo tu nombre?");
      if(/\b(laugh|funny|humor|risa|reír)\b/.test(s))return t("You humans disguise so much as a joke. What gave it away?","Disfrazan tantas cosas de broma. ¿Qué lo delató?");
      if(/\b(dance|dancing|bailar|baile)\b/.test(s))return t("Does the music make you brave, or is it who’s watching?","¿Te da valor la música o quien te mira?");
      if(/\b(shy|blush|nervous|nervios|timidez)\b/.test(s))return t("How curious. Your cheeks sometimes answer before you do.","Qué curioso. A veces tus mejillas responden primero.");
      return t("Which part of that would have surprised you a year ago?","¿Qué parte de eso te habría sorprendido hace un año?");
    }
    async function answer(useAI){
      var text=field.value.trim();
      if(!text||request||recognition)return;
      reset();status.textContent="";
      var line=simple(text);
      if(useAI){
        var ctrl=request=new AbortController();
        var timeout=setTimeout(function(){ctrl.abort();},11000);
        status.textContent=t("Lyra is thinking…","Lyra está pensando…");ready();
        try{
          var res=await fetch("https://lyra-answer.ark-usa.workers.dev/reply",{
            method:"POST",headers:{"Content-Type":"application/json"},signal:ctrl.signal,
            body:JSON.stringify({lang:es?"es":"en",question:turn.question,answer:text})
          });
          var data=await res.json();
          if(!res.ok || !data.line)throw Error();
          line=data.line;
          if(request===ctrl)status.textContent="";
        }catch(e){
          if(request===ctrl)status.textContent=t("AI unavailable. Showing a simple reply.","IA no disponible. Respuesta sencilla.");
        }finally{clearTimeout(timeout);}
        if(request!==ctrl)return;
        request=null;ready();
      }
      preview.textContent=line;
      share.hidden=false;
    }
  }
  return {render:render,clear:clear};
})();
