(function(){
  var box=document.getElementById("letter"),link=document.getElementById("link"),note=document.getElementById("notice");
  var token=location.hash.slice(1);
  if(token) history.replaceState(null,"",location.pathname);
  try { if(token) sessionStorage.setItem("invite",token); else token=sessionStorage.getItem("invite")||""; }catch(e){}
  if(!/^[a-f0-9]{64}\/[a-f0-9]{64}\/[a-f0-9]{48}$/.test(token)){
    link.textContent="Scan your private code · Escanea tu código privado"; return;
  }
  var es=false,online=false,state=null,hidden=false;
  function t(en,sp){return es?sp:en;}
  function el(tag,text){var n=document.createElement(tag);n.textContent=text;box.appendChild(n);return n;}
  function send(action,extra){
    if(!online || !state) return;
    if(channel.send(Object.assign({action:action,round:state.round},extra))) note.textContent=t("Sent…","Enviado…");
  }
  function button(label,fn){el("button",label).onclick=fn;}
  function answers(label,options){
    var group=el("fieldset","");
    var legend=document.createElement("legend");
    legend.textContent=label;group.appendChild(legend);
    var selected=0;
    options.forEach(function(text,index){
      var b=document.createElement("button");
      b.textContent=text;
      b.setAttribute("aria-pressed","false");
      b.onclick=function(){
        selected=selected===index+1 ? 0 : index+1;
        Array.from(group.querySelectorAll("button")).forEach(function(n,i){
          n.setAttribute("aria-pressed",String(selected===i+1));
        });
      };
      group.appendChild(b);
    });
    return function(){return selected;};
  }
  function reportForm(){
    var result=answers(t("Your last mission?","¿Tu última misión?"),[t("Done","Hecha"),t("Not yet","Aún no")]);
    var vote=answers(t("After that last turn…","Después del último turno…"),[
      state.type==="truth"?t("More truths","Más verdades"):t("More dares","Más retos"),
      state.type==="truth"?t("Try a dare","Un reto"):t("Try a truth","Una verdad")]);
    var choice=answers(state.question[0],state.question.slice(1));
    button(t("Send & open my mission","Enviar y abrir mi misión"),function(){
      send("report",{check:state.check,result:["skip","done","missed"][result()],
        vote:["skip","more","switch"][vote()],choice:choice()});
    });
    el("small",t("All optional. Your vote guides the table. Your answer shapes your mission.","Todo es opcional. Tu voto guía al grupo. Tu respuesta cambia tu misión."));
  }
  function draw(){
    if(window.PhoneAnswer) PhoneAnswer.render(state && online && !document.hidden ? state.answer : null,es,send);
    box.replaceChildren();
    if(!state || !online) return;
    link.textContent=state.name+" · "+t("Connected","En línea");
    if(!state.answer && !state.check) el("small",t("Waiting for your next truth…","Esperando tu próxima verdad…"));
    if(hidden){button(t("Open my letter","Abrir mi carta"),function(){hidden=false;draw();});return;}
    if(state.memoryCount){
      var forget=el("button",t("Forget my story clues","Olvidar mis pistas")+" · "+state.memoryCount);
      forget.onclick=function(){if(state.answer && window.PhoneAnswer) PhoneAnswer.clear();send("forget");};
    }
    if(state.voiceOnly){
      if(!state.answer) el("p",state.mission);
      button(t("Hide","Ocultar"),function(){hidden=true;draw();});
      return;
    }
    el("small",state.question?t("Report on your mission","Informa de tu misión"):t("Your secret mission","Tu misión secreta"));
    el("h1",state.missionTitle || state.title);
    el("p",state.mission || state.text);
    if(state.question) reportForm();
    else {
      el("small",t("Missions completed · ","Misiones completadas · ")+(state.completed||0));
      el("small",t("Check your phone when Lyra calls everyone.","Mira tu móvil cuando Lyra llame a todos."));
    }
    if(state.role==="offer"){
      el("h2",state.title);el("p",state.text);
      button(t("I accept","Acepto"),function(){send("accept");});
      button(t("Choose someone else","Elige a otra persona"),function(){send("decline");});
    }
    if(state.role!=="offer"){
      var actions=document.createElement("details");
      var label=document.createElement("summary");
      label.textContent=t("My next move","Mi próxima jugada");
      actions.appendChild(label);box.appendChild(actions);
      if(state.role==="note"){
        var tip=document.createElement("p");
        tip.textContent=t("If you need cover, try this instead. Make a prediction about the next turn. Tell the table only if you’re right.",
          "Si necesitas una alternativa, predice el próximo turno. Cuéntalo solo si aciertas.");
        actions.appendChild(tip);
      }
    }
    if(state.role==="direct"){
      var select=el("select","");
      select.setAttribute("aria-label",t("Next guest","Siguiente invitado"));
      select.add(new Option(t("Let Lyra choose the guest","Lyra elige al invitado"),""));
      state.guests.forEach(function(p){select.add(new Option(p.name,p.id));});
      function queue(type){send(type,{actor:select.value});}
      button(t("Truth","Verdad"),function(){queue("truth");});
      button(t("Dare","Reto"),function(){queue("dare");});
      button(t("Plot twist","Giro inesperado"),function(){queue("twist");});
      button(t("Lyra decides · clear choice","Lyra decide · cancelar"),function(){send("auto");});
      el("small",t("One choice for the next eligible turn. A new choice replaces it.","Una orden para el próximo turno disponible. Otra orden la sustituye."));
      if(state.taboo){
        el("h1",t("Choose a finale","Elige el final"));
        [t("The Revelation","La revelación"),t("The Secret Wish","El deseo secreto"),t("The Last Experiment","El último experimento")].forEach(function(title,i){
          button(title,function(){if(confirm(t("End with this challenge?","¿Terminar con este reto?"))) send("final",{ending:i});});
        });
      }
      button(t("Relinquish the role","Ceder el papel"),function(){if(confirm(t("Let Lyra choose again?","¿Que Lyra vuelva a elegir?"))) send("decline");});
      while(actions.nextSibling) actions.appendChild(actions.nextSibling);
    }
    button(t("Hide","Ocultar"),function(){hidden=true;note.textContent="";draw();});
  }
  document.addEventListener("visibilitychange",function(){if(document.hidden){hidden=true;note.textContent="";}else if(online)send("sync");draw();});
  var channel=NightChannel.open(token.slice(0,129),1,token.slice(130),function(on){
    online=on;note.textContent="";
    link.textContent=on?t("Connected","En línea"):t("Waiting for the table…","Esperando a la mesa…");
    draw();
  },function(m){
    if(m.end){document.title="Lyra · 001";channel.close();try{sessionStorage.removeItem("invite");}catch(e){}
      state=null;draw();link.textContent=t("The night has ended.","La noche ha terminado.");note.textContent="";return;}
    if(m.memoryAck && state && state.answer && state.answer.id===m.memoryAck){
      state.answer.saved=m.ok;
      if(window.PhoneAnswer) PhoneAnswer.saved(m.ok);
      note.textContent="";
      return;
    }
    if(m.shared && state && state.answer && state.answer.id===m.shared){
      state.answer=null;draw();note.textContent=t("Shared. Finish on the main screen.","Compartido. Termina en la pantalla principal.");return;
    }
    if(m.notice){note.textContent=hidden?"":m.notice;return;}
    if(!m.role) return;
    if(m.answer && (!state || !state.answer || state.answer.id!==m.answer.id)) window.scrollTo(0,0);
    state=m;document.title=m.name+" · Lyra";es=m.es;document.documentElement.lang=es?"es":"en";note.textContent="";draw();
  });
})();
