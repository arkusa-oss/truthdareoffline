// One gesture owns one recognition session. Late browser events cannot submit a cancelled turn.
var LyraHold=(function(){
  function mount(root,es,submit,dare){
    function t(en,sp){return es?sp:en;}
    root.innerHTML='<button type="button" class="holdMic"></button><small role="status"></small><details><summary></summary><form><input autocomplete="off" maxlength="360" required><button></button></form></details>';
    root.style.cssText="pointer-events:auto;position:relative;max-width:95%;margin:4px auto;color:#ffe7c0;text-align:center;line-height:1.3;font-size:14px";
    var mic=root.querySelector("button"),note=root.querySelector("small"),form=root.querySelector("form"),input=form.querySelector("input");
    var SR=window.SpeechRecognition||window.webkitSpeechRecognition,run=null;
    var label=dare?t("🎙 Hold to react","🎙 Mantén para reaccionar"):t("🎙 Hold to answer","🎙 Mantén para responder");
    mic.textContent=label;
    mic.style.cssText="touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;display:block;margin:auto;background:#502165;color:white;border:1px solid #eac388;border-radius:26px;padding:12px 22px;font:bold 17px sans-serif;cursor:pointer";
    note.style.display="block";
    note.textContent=t("Browser may process audio online. Release to send question + answer to Cloudflare AI. Lyra may quote you tonight. Slide away to cancel.","El navegador puede procesar audio en línea. Suelta para enviar pregunta y respuesta a la IA de Cloudflare. Lyra puede citarte esta noche. Desliza fuera para cancelar.");
    root.querySelector("summary").textContent=t("Type instead","Escribir");
    input.placeholder=t("Your answer","Tu respuesta");input.setAttribute("aria-label",input.placeholder);
    input.style.cssText="width:60%;font-size:16px;padding:8px;color:white;background:#211332";
    form.querySelector("button").textContent=t("Send","Enviar");
    if(!SR){mic.style.display="none";root.querySelector("details").open=true;
      note.textContent=t("Type or dictate. Send shares the question and answer with Cloudflare AI. Lyra may quote you tonight.","Escribe o dicta. Enviar comparte pregunta y respuesta con la IA de Cloudflare. Lyra puede citarte esta noche.");}
    if(dare)note.textContent=t("Optional. Browser may process audio online. Send or release shares dare + reply with Cloudflare AI. Slide away to cancel.","Opcional. El navegador puede procesar audio en línea. Enviar o soltar comparte reto y respuesta con la IA de Cloudflare. Desliza fuera para cancelar.");
    function cancel(){
      var r=run;run=null;
      if(!r)return;
      clearTimeout(r.timer);mic.textContent=label;
      try{r.sr.abort();}catch(e){}
    }
    function send(text){
      text=text.trim().slice(0,360);
      cancel();
      if(!text){mic.textContent=t("Nothing heard · Hold again","No te oí · Mantén de nuevo");return;}
      submit(text);
    }
    function fail(code){
      cancel();
      var messages={
        "not-allowed":t("Allow microphone access for this site and browser.","Permite el micrófono para este sitio y navegador."),
        "service-not-allowed":t("Speech recognition is blocked here. Try a regular browser window.","Reconocimiento bloqueado. Prueba otra ventana del navegador."),
        "audio-capture":t("No mic available. Check your sound input.","No hay micro disponible. Revisa la entrada de sonido."),
        "network":t("Speech service unavailable. Try another browser or dictate below.","Servicio de voz no disponible. Prueba otro navegador o dicta abajo."),
        "no-speech":t("Nothing heard. Try speaking closer.","No te oí. Acércate al micro.")
      };
      mic.textContent=label;
      error.textContent=messages[code]||t("Speech unavailable. Type or dictate below.","Voz no disponible. Escribe o dicta abajo.");
      root.querySelector("details").open=true;
    }
    var error=document.createElement("div");
    error.setAttribute("role","alert");note.after(error);
    function start(id){
      if(run||!SR)return;
      error.textContent="";
      try{
        var sr=new SR(),r=run={sr:sr,id:id,text:""};
        sr.lang=es?"es-ES":"en-US";sr.continuous=true;sr.interimResults=false;
        sr.onresult=function(e){
          if(run!==r)return;
          r.text=Array.from(e.results).filter(function(x){return x.isFinal!==false;}).map(function(x){return x[0].transcript;}).join(" ");
        };
        sr.onstart=function(){if(run===r&&!r.released)mic.textContent=t("● Listening…","● Escuchando…");};
        sr.onerror=function(e){if(run===r)fail(e.error);};
        sr.onend=function(){if(run!==r)return;r.ended=true;if(!r.text.trim())return fail("no-speech");if(r.released)send(r.text);else mic.textContent=t("Mic stopped · Release","Micro apagado · Suelta");};
        mic.textContent=t("Starting mic…","Activando micro…");
        r.timer=setTimeout(cancel,30000);sr.start();
      }catch(e){fail(e.name==="NotAllowedError"?"not-allowed":e.name);}
    }
    function release(id){
      var r=run;if(!r||id!==r.id||r.released)return;
      r.released=true;
      if(r.ended)return send(r.text);
      mic.textContent=t("Finishing…","Procesando…");
      clearTimeout(r.timer);r.timer=setTimeout(cancel,5000);
      try{r.sr.stop();}catch(e){cancel();}
    }
    mic.addEventListener("pointerdown",function(e){
      if(e.button!==0||run)return;
      e.preventDefault();
      if(mic.setPointerCapture)mic.setPointerCapture(e.pointerId);
      start(e.pointerId);
    });
    mic.addEventListener("pointerup",function(e){
      var b=mic.getBoundingClientRect();
      if(b.width && (e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))cancel();
      else release(e.pointerId);
    });
    mic.addEventListener("pointercancel",cancel);
    mic.onlostpointercapture=function(){if(run&&!run.released)cancel();};
    mic.oncontextmenu=function(e){e.preventDefault();};
    root.onkeydown=root.onkeyup=function(e){
      e.stopPropagation();
      if(e.key==="Escape")cancel();
      if(e.target===mic && (e.key===" "||e.key==="Enter")){
        e.preventDefault();if(e.type==="keyup")release("key");else if(!e.repeat)start("key");
      }
    };
    form.onsubmit=function(e){e.preventDefault();send(input.value);};
    window.addEventListener("blur",cancel);
    document.addEventListener("visibilitychange",cancel);
    return function(){
      cancel();window.removeEventListener("blur",cancel);document.removeEventListener("visibilitychange",cancel);
      root.onkeydown=root.onkeyup=null;root.replaceChildren();
    };
  }
  return {mount:mount};
})();
