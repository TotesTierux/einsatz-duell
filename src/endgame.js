/* ============================ ENDGAME: REVIERKAMPF · ASSERVATENKAMMER ============================
   Turf  – Revierkampf um die Stadt: 12 Viertel, jede Woche (Mo–So) sind 3 davon umkämpft.
           Jedes Duell bringt der gespielten Seite Punkte für das gewählte Viertel.
           Server (Realtime Database): turf/w/{Wochen-Montag}/{Viertel}/{polizei|verbrecher} = Zähler (.sv increment).
           Wer am Sonntag vorne liegt, hält das Viertel, bis es 4 Wochen später wieder umkämpft ist.
           Belohnung in der Folgewoche für alle, die mitgekämpft haben (Bonus, wenn die eigene Seite die Woche gewinnt).
   Vault – Asservatenkammer: überzählige Exemplare (mehr als 3) zu Beweismitteln zerlegen,
           mit Beweismitteln fehlende Karten gezielt herstellen und Sammel-Serien abschließen.
   Gespeichert in Player.endgame = {bm, scrapped:{id:n}, sets:{key:true}, turf:{pick, mine, claimed, day, dayPts}}
   ============================================================================================= */
const DISTRICTS = [
  {id:"hafen",   name:"Hafen",              icon:"⚓"},
  {id:"altstadt",name:"Altstadt",           icon:"🏰"},
  {id:"bahnhof", name:"Bahnhofsviertel",    icon:"🚉"},
  {id:"villen",  name:"Villenviertel",      icon:"🏡"},
  {id:"industrie",name:"Industriegebiet",   icon:"🏭"},
  {id:"meile",   name:"Einkaufsmeile",      icon:"🛍️"},
  {id:"park",    name:"Stadtpark",          icon:"🌳"},
  {id:"uni",     name:"Uni-Viertel",        icon:"🎓"},
  {id:"flughafen",name:"Flughafen",         icon:"✈️"},
  {id:"stadion", name:"Stadion",            icon:"🏟️"},
  {id:"rathaus", name:"Rathausplatz",       icon:"🏛️"},
  {id:"garten",  name:"Kleingartenkolonie", icon:"🌻"},
];
const TURF_EPOCH = Date.UTC(2026,0,5);                       // ein Montag – Bezugspunkt der Wochenrotation
const TURF_PTS = {ki:[2,1], story:[3,1], secret:[4,1], online:[5,2]};   // [Sieg, Niederlage]
const TURF_DAY_CAP = 60, TURF_MIN = 10;                      // Punkte pro Tag (Obergrenze) · Mindestbeitrag für die Wochenbelohnung
const TURF_REWARD = {win:{coins:800, bm:60, pack:"prem"}, join:{coins:250, bm:20}};

function endgameData(){
  const e=Player.endgame=Player.endgame||{};
  if(!(e.bm>=0)) e.bm=0; e.scrapped=e.scrapped||{}; e.sets=e.sets||{};
  const t=e.turf=e.turf||{}; t.pick=t.pick||{}; t.mine=t.mine||{}; t.claimed=t.claimed||{};
  return e;
}

const Turf = {
  cache:{}, loaded:false, err:null, _loading:null,
  /* ---------- Wochen ---------- */
  weekStart(d=new Date()){ const x=new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; },
  week(d){ return todayISO(this.weekStart(d)); },
  weekAgo(n){ const d=this.weekStart(); d.setDate(d.getDate()-7*n); return todayISO(d); },
  idx(key){ return Math.round((Date.parse(key+"T00:00:00Z")-TURF_EPOCH)/(7*864e5)); },
  contested(key){ const s=((this.idx(key)*3)%12+12)%12; return [0,1,2].map(i=>DISTRICTS[(s+i)%12].id); },
  dist(id){ return DISTRICTS.find(d=>d.id===id); },
  pick(){ const t=endgameData().turf, w=this.week(), c=this.contested(w); return c.includes(t.pick[w])?t.pick[w]:c[0]; },
  setPick(id){ const t=endgameData().turf; t.pick={[this.week()]:id}; Player.save(); this.render(); toast(`${this.dist(id).icon} Deine Duelle zählen jetzt für: ${this.dist(id).name}`); },
  winner(sc){ const p=(sc&&sc.polizei)||0, v=(sc&&sc.verbrecher)||0; return p>v?"polizei":v>p?"verbrecher":null; },

  /* ---------- nach jedem Duell (aus Rewards.result) ---------- */
  onResult(mode, won){
    const pts=TURF_PTS[mode]; if(!pts) return;
    const side=Rewards.side(), t=endgameData().turf, day=todayISO();
    if(t.day!==day){ t.day=day; t.dayPts=0; }
    const n=Math.min(won?pts[0]:pts[1], TURF_DAY_CAP-t.dayPts); if(n<=0) return;
    t.dayPts+=n;
    const w=this.week(), d=this.pick(), m=t.mine[w]=t.mine[w]||{};
    m[side]=(m[side]||0)+n;
    Object.keys(t.mine).sort().slice(0,-6).forEach(k=>delete t.mine[k]);       // nur die letzten Wochen behalten
    const sc=(this.cache[w]=this.cache[w]||{})[d]=(this.cache[w][d]||{}); sc[side]=(sc[side]||0)+n;   // sofort lokal anzeigen
    const Q=Store.get("turfQueue",[]); Q.push({w,d,side,n}); Store.set("turfQueue",Q.slice(-200));
    Player.save();
    setTimeout(()=>toast(`${this.dist(d).icon} Revierkampf: +${n} Punkt${n>1?"e":""} für ${side==="polizei"?"die Polizei":"die Unterwelt"} im ${this.dist(d).name}`),3200);
    this.send();
  },
  /* Punkte an den Server schicken (gesammelt, je Schreibvorgang höchstens 10 – so erlauben es die Regeln) */
  async send(){
    if(!Cloud.enabled()||this._sending) return; this._sending=true;
    try{
      while(true){
        const Q=Store.get("turfQueue",[]); if(!Q.length) break;
        const h=Q[0]; let n=0, k=0;
        while(k<Q.length && Q[k].w===h.w && Q[k].d===h.d && Q[k].side===h.side && n+Q[k].n<=10){ n+=Q[k].n; k++; }
        if(!k){ k=1; n=Math.min(10,h.n); }
        await Cloud.req(`turf/w/${h.w}/${h.d}`,"PATCH",{[h.side]:{".sv":{increment:n}}});
        Store.set("turfQueue",Store.get("turfQueue",[]).slice(k));
      }
      this.err=null;
    }catch(e){ this.err=e.message; console.warn("Revierkampf:",e.message); }
    finally{ this._sending=false; }
  },
  /* Ergebnisse laden: diese Woche + die letzten 4 (daraus ergibt sich, wem jedes Viertel gehört) */
  async load(force){
    if(this._loading) return this._loading;
    this._loading=(async()=>{
      const old=Store.get("turfCache",{}), keys=[0,1,2,3,4].map(n=>this.weekAgo(n));
      await this.send();
      if(!Cloud.enabled()){ this.err="offline"; }
      else await Promise.all(keys.map(async(k,i)=>{
        if(i>1 && old[k] && !force){ this.cache[k]=old[k]; return; }     // ältere Wochen sind abgeschlossen
        try{ this.cache[k]=(await Cloud.req(`turf/w/${k}`))||{}; this.err=null; }
        catch(e){ this.err=e.message; if(old[k]) this.cache[k]=old[k]; }
      }));
      const keep={}; keys.forEach(k=>{ if(this.cache[k]) keep[k]=this.cache[k]; }); Store.set("turfCache",keep);
      this.loaded=true; this._loading=null;
    })();
    return this._loading;
  },
  /* Besitzer jedes Viertels: Sieger der letzten abgeschlossenen Woche, in der es umkämpft war */
  owners(){
    const o={};
    for(let n=1;n<=4;n++){ const k=this.weekAgo(n), r=this.cache[k]; if(!r) continue;
      this.contested(k).forEach(d=>{ if(!(d in o)) o[d]=this.winner(r[d]); }); }
    return o;
  },
  /* ---------- Wochenbelohnung für die Vorwoche ---------- */
  rewardFor(key){
    const t=endgameData().turf, m=t.mine[key]; if(!m||t.claimed[key]) return null;
    const r=this.cache[key]; if(!r) return null;
    let best=null;
    ["polizei","verbrecher"].forEach(s=>{ if((m[s]||0)<TURF_MIN) return;
      const won=this.contested(key).filter(d=>this.winner(r[d])===s).length, win=won>=2;
      if(!best || (win && !best.win)) best={side:s, won, win, pts:m[s]}; });
    return best;
  },
  pending(){ const k=this.weekAgo(1); return !!this.rewardFor(k); },
  claim(){
    const key=this.weekAgo(1), b=this.rewardFor(key); if(!b) return;
    const t=endgameData().turf, R=b.win?TURF_REWARD.win:TURF_REWARD.join;
    t.claimed[key]=true; Object.keys(t.claimed).sort().slice(0,-8).forEach(k=>delete t.claimed[k]);
    endgameData().bm+=R.bm; Prog.reward(b.side, R.coins, 0);
    if(R.pack) setTimeout(()=>Rewards.givePack(R.pack, b.side==="polizei"?"Dank des Präsidiums:":"Anteil an der Beute:"),900);
    banner(b.win?(b.side==="polizei"?"STADT GESICHERT!":"STADT ÜBERNOMMEN!"):"DANKE FÜR DEN EINSATZ!");
    toast(`+🗄️ ${R.bm} Beweismittel`); Player.save(); this.render(); UI.badges();
  },
  left(){ return Quests.left("weekly"); },

  /* ---------- Bildschirm ---------- */
  async open(){ this.render(); await this.load(); this.render(); UI.badges(); },
  render(){
    if(UI.current!=="turf") return;
    const el=$("turfMain"), w=this.week(), con=this.contested(w), own=this.owners(), cur=this.cache[w]||{}, pick=this.pick();
    const mine=endgameData().turf.mine[w]||{}, side=Rewards.side(), pol=side==="polizei";
    const held={polizei:0,verbrecher:0}; DISTRICTS.forEach(d=>{ if(own[d.id]) held[own[d.id]]++; });
    const last=this.weekAgo(1), lr=this.cache[last], rw=this.rewardFor(last);
    const lastWon={polizei:0,verbrecher:0}; if(lr) this.contested(last).forEach(d=>{ const s=this.winner(lr[d]); if(s) lastWon[s]++; });
    const tile=d=>{ const c=con.includes(d.id), o=own[d.id], sc=cur[d.id]||{}, p=sc.polizei||0, v=sc.verbrecher||0, tot=p+v;
      return `<div class="tt ${o?"o-"+o:"o-none"} ${c?"hot":""} ${c&&d.id===pick?"pick":""}" ${c?`data-d="${d.id}"`:""}>
        <div class="ti">${d.icon}</div><b>${esc(d.name)}</b>
        <small>${o?(o==="polizei"?"👮 Polizei":"🦹 Unterwelt"):"neutral"}</small>
        ${c?`<div class="tbar"><i style="width:${tot?Math.round(p/tot*100):50}%"></i></div><small class="tsc">👮 ${p.toLocaleString("de-DE")} : ${v.toLocaleString("de-DE")} 🦹</small>`:""}
        ${c&&d.id===pick?`<span class="tme">DEIN EINSATZ</span>`:""}</div>`; };
    el.innerHTML=`
      ${rw?`<div class="qbonus ready">🏆 <b>Vorwoche: ${rw.win?(rw.side==="polizei"?"Die Polizei hat gewonnen":"Die Unterwelt hat gewonnen"):"Danke fürs Mitkämpfen"}</b> (${rw.pts} Punkte von dir)<br>
        ${(rw.win?TURF_REWARD.win:TURF_REWARD.join).coins} 🪙 + 🗄️ ${(rw.win?TURF_REWARD.win:TURF_REWARD.join).bm} Beweismittel${rw.win?" + 🏅 Ermittlerakte Gold":""}
        <button class="small red" id="turfClaim">Abholen</button></div>`:""}
      <div class="panel turfhead">
        <div><b>🗺️ Kampf um die Stadt</b> <small class="muted">· Runde endet in ${this.left()}</small></div>
        <div class="turfscore"><span class="tp">👮 ${held.polizei}</span><span class="muted">Viertel</span><span class="tv">${held.verbrecher} 🦹</span></div>
        <small class="muted">Diese Woche umkämpft: ${con.map(id=>this.dist(id).icon+" "+this.dist(id).name).join(", ")}. Tippe ein umkämpftes Viertel an, um dort zu kämpfen.</small>
      </div>
      <div class="turfmap">${DISTRICTS.map(tile).join("")}</div>
      <div class="panel">
        <b>Dein Beitrag diese Woche</b><br>👮 ${mine.polizei||0} Punkte · 🦹 ${mine.verbrecher||0} Punkte
        <small class="muted"> (heute ${endgameData().turf.day===todayISO()?endgameData().turf.dayPts:0}/${TURF_DAY_CAP})</small>
        <div class="qbar"><i style="width:${Math.min(100,Math.round(Math.max(mine.polizei||0,mine.verbrecher||0)/TURF_MIN*100))}%"></i><span>${Math.max(mine.polizei||0,mine.verbrecher||0)} / ${TURF_MIN} für die Wochenbelohnung</span></div>
        <small class="muted">Punkte pro Duell: Sieg gegen KI 2 · Story-Sieg 3 · Geheimakte 4 · Online-Sieg 5 · Niederlage 1 (online 2). Es zählt die Seite, die du spielst.
        Gewinnt deine Seite mindestens 2 der 3 Viertel, gibt es ${TURF_REWARD.win.coins} 🪙, 🗄️ ${TURF_REWARD.win.bm} und eine Ermittlerakte Gold – sonst ${TURF_REWARD.join.coins} 🪙 und 🗄️ ${TURF_REWARD.join.bm}.</small>
      </div>
      ${lr?`<p class="muted" style="font-size:13px">Vorwoche: 👮 ${lastWon.polizei} : ${lastWon.verbrecher} 🦹 umkämpfte Viertel gewonnen.</p>`:""}
      ${this.err?`<p class="muted" style="font-size:13px">⚠️ ${this.err==="offline"?"Kein Server – deine Punkte werden gespeichert und später nachgereicht.":/401|403/.test(this.err)?"Der Server nimmt noch keine Revierkampf-Punkte an (Regeln für „turf“ fehlen). Deine Punkte werden gespeichert und später nachgereicht.":"Keine Verbindung zum Server – deine Punkte werden später nachgereicht."}</p>`:""}
      <div class="row" style="justify-content:center;gap:8px;margin-top:8px">
        <button class="${pol?"blue":"red"}" onclick="UI.startDuel()">⚔️ Jetzt kämpfen</button>
        <button class="ghost small" onclick="Turf.load(true).then(()=>Turf.render())">🔄</button></div>`;
    el.querySelectorAll("[data-d]").forEach(t=>t.onclick=()=>this.setPick(t.dataset.d));
    const cb=$("turfClaim"); if(cb) cb.onclick=()=>this.claim();
  },
};

/* ============================ ASSERVATENKAMMER ============================ */
const SCRAP_BM = {N:5, R:15, SR:40, UR:100, CE:300};
const PRINT_BM = {C:1, R:1.5, SP:2, SE:3, GH:5, LG:8};
const CRAFT_BM = {N:40, R:120, SR:400, UR:1200};
const VAULT_KEEP = 3;
const SET_REWARD = {week:{coins:400, bm:40}, role:{coins:1000, bm:100, pack:"prem"}, law:{coins:1000, bm:100, pack:"prem"}, all:{coins:5000, bm:300, pack:"cel"}};

const Vault = {
  bm(){ return endgameData().bm; },
  keep(c){ return c&&c.rarity==="CE"?1:VAULT_KEEP; },
  spare(id){ const c=DB.byId(id); return c?Math.max(0,Player.has(id)-this.keep(c)):0; },
  scrapped(id){ return (endgameData().scrapped[id])||0; },
  /* zuerst die gewöhnlichsten Exemplare, die angezeigte Stufe zuletzt */
  scrapOrder(id){ const show=Player.display(id); return [...PRINTS.filter(x=>x.k!==show), ...PRINTS.filter(x=>x.k===show)].map(x=>x.k); },
  valueOf(id,n){ const c=DB.byId(id); if(!c) return 0; const p=clone(Player.printsOf(id)); let v=0, left=n;
    for(const k of this.scrapOrder(id)){ while(left>0 && p[k]>0){ p[k]--; left--; v+=SCRAP_BM[c.rarity]*(PRINT_BM[k]||1); } }
    return Math.round(v); },
  scrap(id,n){
    const c=DB.byId(id); n=Math.min(n,this.spare(id)); if(!c||n<=0) return 0;
    let v=0, left=n;
    for(const k of this.scrapOrder(id)){ while(left>0 && (Player.printsOf(id)[k]||0)>0){ if(!Player.remove(id,k,1)) break; left--; v+=SCRAP_BM[c.rarity]*(PRINT_BM[k]||1); } if(!left) break; }
    const done=n-left, e=endgameData(); if(!done) return 0;
    e.scrapped[id]=(e.scrapped[id]||0)+done; e.bm+=Math.round(v);
    Deck.prune&&Deck.prune(); Deck.save(); Player.save();
    return Math.round(v);
  },
  async scrapOne(id,all){
    const c=DB.byId(id), n=all?this.spare(id):1, v=this.valueOf(id,n);
    if(!await UI.ask(`${n} überzählige${n>1?"":"s"} Exemplar${n>1?"e":""} von „${c.name}“ in die Asservatenkammer geben? Du bekommst 🗄️ ${v} Beweismittel. ${VAULT_KEEP>1&&c.rarity!=="CE"?`${VAULT_KEEP} Exemplare bleiben dir fürs Deck.`:""} Deine Kartenstufe bleibt erhalten.`)) return setTimeout(()=>UI.cardInfo(id),50);
    const got=this.scrap(id,n); if(!got) return toast("Zerlegen nicht möglich");
    banner("ASSERVIERT!"); toast(`+🗄️ ${got} Beweismittel`); UI.refreshCards(); this.render(); setTimeout(()=>UI.cardInfo(id),400);
  },
  /* alle überzähligen N- und R-Karten auf einmal */
  bulkList(){ return DB.cards.filter(c=>(c.rarity==="N"||c.rarity==="R") && this.spare(c.id)>0); },
  async scrapBulk(){
    const L=this.bulkList(); if(!L.length) return toast("Keine überzähligen N- oder R-Karten");
    const n=L.reduce((s,c)=>s+this.spare(c.id),0), v=L.reduce((s,c)=>s+this.valueOf(c.id,this.spare(c.id)),0);
    if(!await UI.ask(`${n} überzählige N- und R-Exemplare (${L.length} Karten) zerlegen? Von jeder Karte bleiben ${VAULT_KEEP} Exemplare. Du bekommst 🗄️ ${v} Beweismittel. Achtung: Diese Exemplare fehlen dann fürs Training.`)) return;
    let got=0; L.forEach(c=>got+=this.scrap(c.id,this.spare(c.id)));
    banner("ASSERVIERT!"); toast(`+🗄️ ${got} Beweismittel`); this.render();
  },
  craftable(c){ return !!(c && CRAFT_BM[c.rarity] && !c.akte && !(c.release && c.release>todayISO())); },
  cost(c){ return CRAFT_BM[c.rarity]; },
  async craft(id){
    const c=DB.byId(id); if(!this.craftable(c)) return toast("Diese Karte kann nicht hergestellt werden");
    const k=this.cost(c), e=endgameData(); if(e.bm<k) return toast(`Dir fehlen 🗄️ ${k-e.bm} Beweismittel`);
    if(!await UI.ask(`„${c.name}“ für 🗄️ ${k} Beweismittel aus der Asservatenkammer holen?`)) return setTimeout(()=>UI.cardInfo(id),50);
    e.bm-=k; Player.add(id,1,"C"); Player.save();
    banner("SICHERGESTELLT!"); UI.refreshCards(); this.render(); setTimeout(()=>UI.cardInfo(id),400);
  },
  /* ---------- Sammel-Serien ---------- */
  pool(){ return DB.cards.filter(c=>!c.akte && c.rarity!=="CE"); },
  sets(){
    const P=this.pool(), S=[];
    const fmt=r=>new Date(r+"T00:00:00").toLocaleDateString("de-DE",{day:"numeric",month:"long",year:"numeric"});
    [...new Set(P.filter(c=>c.release).map(c=>c.release))].sort().reverse().forEach(r=>
      S.push({key:"w:"+r, kind:"week", icon:"🗓️", name:`Neuerscheinungen vom ${fmt(r)}`, cards:P.filter(c=>c.release===r)}));
    Object.keys(ROLES).forEach(f=>Object.entries(ROLES[f]).forEach(([k,[nm,ic]])=>
      S.push({key:"r:"+f+":"+k, kind:"role", icon:ic, name:`${f==="polizei"?"Polizei":"Unterwelt"}: ${nm}`, cards:P.filter(c=>c.faction===f&&isChar(c)&&c.attr===k)})));
    Object.entries(LAWS).forEach(([k,[nm]])=>S.push({key:"l:"+k, kind:"law", icon:LAWS[k][2], name:k==="Trick"?"Alle Gaunertricks":`Alle ${nm}-Maßnahmen`, cards:P.filter(c=>!isChar(c)&&c.law===k)}));
    S.push({key:"all", kind:"all", icon:"🏆", name:"Die komplette Sammlung", cards:P});
    return S.filter(s=>s.cards.length);
  },
  have(s){ return s.cards.filter(c=>Player.has(c.id)||this.scrapped(c.id)).length; },
  done(s){ return this.have(s)>=s.cards.length; },
  claimable(){ const e=endgameData(); return this.sets().filter(s=>this.done(s)&&!e.sets[s.key]).length; },
  claimSet(key){
    const s=this.sets().find(x=>x.key===key), e=endgameData(); if(!s||!this.done(s)||e.sets[key]) return;
    const R=SET_REWARD[s.kind]; e.sets[key]=true; e.bm+=R.bm; Prog.reward(Rewards.side(), R.coins, 0);
    if(R.pack) setTimeout(()=>Rewards.givePack(R.pack,"Serie komplett:"),900);
    banner("SERIE KOMPLETT!"); toast(`+🗄️ ${R.bm} Beweismittel`); Player.save(); this.render(); UI.badges();
  },
  open:{},
  render(){
    if(UI.current!=="vault") return;
    const el=$("vaultMain"), e=endgameData(), sets=this.sets(), bulk=this.bulkList();
    const bulkN=bulk.reduce((s,c)=>s+this.spare(c.id),0), bulkV=bulk.reduce((s,c)=>s+this.valueOf(c.id,this.spare(c.id)),0);
    const row=s=>{ const h=this.have(s), n=s.cards.length, ok=h>=n, got=e.sets[s.key], R=SET_REWARD[s.kind], openRow=this.open[s.key];
      const miss=s.cards.filter(c=>!Player.has(c.id)&&!this.scrapped(c.id));
      return `<div class="qrow ${got?"done":ok?"ready":""}"><div class="qt"><b>${s.icon} ${esc(s.name)}</b>
        <div class="qbar"><i style="width:${Math.round(h/n*100)}%"></i><span>${h} / ${n}</span></div>
        <small>🪙 ${R.coins} · 🗄️ ${R.bm}${R.pack?` · ${PACKS.find(p=>p.id===R.pack).icon} ${PACKS.find(p=>p.id===R.pack).name}`:""}</small>
        ${openRow&&miss.length?`<div class="vmiss">${miss.slice(0,40).map(c=>`<span data-c="${c.id}" class="${this.craftable(c)&&e.bm>=this.cost(c)?"can":""}">${esc((c.art&&c.art.emoji)||"")} ${esc(c.name)} <i>🗄️ ${this.craftable(c)?this.cost(c):"–"}</i></span>`).join("")}${miss.length>40?`<span>… und ${miss.length-40} weitere</span>`:""}</div>`:""}</div>
        ${got?`<span class="qok">✅</span>`:ok?`<button class="small green" data-set="${s.key}">Abholen</button>`:`<button class="small ghost" data-open="${s.key}">${openRow?"▲":"Fehlt ▼"}</button>`}</div>`; };
    const groups=[["🏆 Großes Ziel",sets.filter(s=>s.kind==="all")],["🗓️ Wochen-Serien",sets.filter(s=>s.kind==="week")],["👥 Einheiten & Banden",sets.filter(s=>s.kind==="role")],["⚖️ Maßnahmen & Tricks",sets.filter(s=>s.kind==="law")]];
    el.innerHTML=`
      <div class="panel vaulthead"><div class="vbm">🗄️ ${e.bm.toLocaleString("de-DE")}</div><div><b>Beweismittel</b><br>
        <small class="muted">Überzählige Exemplare (ab dem ${VAULT_KEEP+1}.) zerlegen und damit fehlende Karten gezielt herstellen. Einzelne Karten zerlegst oder stellst du in der 📚 Sammlung her (Karte antippen).</small></div></div>
      <div class="panel"><b>Zerlegen gibt:</b> N ${SCRAP_BM.N} · R ${SCRAP_BM.R} · SR ${SCRAP_BM.SR} · UR ${SCRAP_BM.UR} (seltenere Druckstufen bis ×8)<br>
        <b>Herstellen kostet:</b> N ${CRAFT_BM.N} · R ${CRAFT_BM.R} · SR ${CRAFT_BM.SR} · UR ${CRAFT_BM.UR} <small class="muted">(Celestial- und Geheimakten-Karten nicht)</small>
        <div class="row" style="margin-top:8px"><button class="small ${bulkN?"blue":"ghost"}" id="vBulk" ${bulkN?"":"disabled"}>🧹 ${bulkN} überzählige N/R zerlegen (+🗄️ ${bulkV})</button></div></div>
      ${groups.map(([t,L])=>L.length?`<h3 class="qh">${t}</h3>${L.map(row).join("")}`:"").join("")}`;
    el.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>this.claimSet(b.dataset.set));
    el.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>{ this.open[b.dataset.open]=!this.open[b.dataset.open]; this.render(); });
    el.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>UI.cardInfo(b.dataset.c));
    const vb=$("vBulk"); if(vb) vb.onclick=()=>this.scrapBulk();
  },
};
setTimeout(()=>{ try{ Turf.send(); Turf.load().then(()=>UI.badges()).catch(()=>{}); }catch(e){} },4000);
