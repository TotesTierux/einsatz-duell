/* =====================================================================
   EINSATZ-DUELL v0.3 – Polizei gegen Verbrecher
   Aufbau: Daten → Speicher → Spieler/Sammlung → Karten-HTML → UI → Admin →
           Story-Editor → Deck → Shop → Story → Duell → KI → Start
   ===================================================================== */

/* ============================ DATEN ============================ */
const FACTIONS = {polizei:["Polizei","👮"], verbrecher:["Verbrecher","🦹"]};
const OTHER = {polizei:"verbrecher", verbrecher:"polizei"};
const TYPES   = {monster:"Charakter", fusion:"Fusion", spell:"Maßnahme", trap:"Reaktion"};
const RARITY  = {N:"Normal", R:"Rar", SR:"Super", UR:"Ultra", CE:"Celestial"};
const RANK    = {N:0, R:1, SR:2, UR:3, CE:4};
const ROLES = {
  polizei:    {streife:["Streife","🚓"], kripo:["Kripo","🕵️"], sek:["SEK","🪖"], verkehr:["Verkehr","🚦"], hunde:["Diensthunde","🐕"], bepo:["Bereitschaft","🛡️"]},
  verbrecher: {dieb:["Dieb","👜"], betrug:["Betrüger","🎭"], bande:["Bande","👥"], hehler:["Hehler","📦"], raub:["Räuber","💰"], drogen:["Dealer","💊"]},
};
const LAWS = {
  StPO:  ["StPO","Strafverfolgung (repressiv)","⚖️"],
  SOG:   ["SOG","Gefahrenabwehr (präventiv)","🛑"],
  Trick: ["Trick","Gaunertrick","🃏"],
};
const LAWS_BY_FACTION = {polizei:["StPO","SOG"], verbrecher:["Trick"]};
const isChar = c => c && (c.type==="monster" || c.type==="fusion");
const roleName = (f,k) => k==="any" ? "beliebig" : (ROLES[f][k]?ROLES[f][k][0]:k);

// Effekt-Bibliothek: types = für welche Kartentypen; {v} = Wert; ai = Hinweis für die KI
// Gruppen: Beim Ausspielen (summon_*), Dauerhaft (passiv), Kampf (battle_*), Ausscheiden, Zugbeginn (turn_*), Maßnahmen, Reaktionen
const CH = ["monster","fusion"];
const EFFECTS = {
  // ---------- Charaktere: ohne / beim Ausspielen ----------
  none:              {types:CH, group:"Charakter", label:"Kein Effekt",                         text:"", val:false},
  summon_burn:       {types:CH, group:"Beim Ausspielen", label:"Schaden",                       text:"Beim Ausspielen: Gegner verliert {v} LP.", val:true},
  summon_heal:       {types:CH, group:"Beim Ausspielen", label:"LP erhalten",                   text:"Beim Ausspielen: Du erhältst {v} LP.", val:true},
  summon_draw:       {types:CH, group:"Beim Ausspielen", label:"Karten ziehen",                 text:"Beim Ausspielen: Ziehe {v} Karte(n).", val:true},
  summon_weaken:     {types:CH, group:"Beim Ausspielen", label:"Stärksten Gegner schwächen",    text:"Beim Ausspielen: Der stärkste offene gegnerische Charakter verliert {v} ATK.", val:true},
  summon_destroy_st: {types:CH, group:"Beim Ausspielen", label:"Verdeckte Karte entfernen",     text:"Beim Ausspielen: Entferne eine verdeckte Karte des Gegners.", val:false},
  summon_destroy_weak:{types:CH, group:"Beim Ausspielen", label:"Schwächsten Gegner ausschalten", text:"Beim Ausspielen: Der schwächste offene gegnerische Charakter scheidet aus, wenn seine ATK niedriger ist.", val:false},
  summon_bounce:     {types:CH, group:"Beim Ausspielen", label:"Stärksten Gegner verweisen",    text:"Beim Ausspielen: Der stärkste offene gegnerische Charakter muss zurück auf die Hand.", val:false},
  summon_boost_all:  {types:CH, group:"Beim Ausspielen", label:"Team verstärken",               text:"Beim Ausspielen: Alle anderen eigenen Charaktere erhalten {v} ATK.", val:true},
  summon_revive:     {types:CH, group:"Beim Ausspielen", label:"Kollegen zurückholen",          text:"Beim Ausspielen: Hole deinen stärksten ausgeschiedenen Charakter auf die Hand.", val:false},
  summon_discard:    {types:CH, group:"Beim Ausspielen", label:"Handkarte abnehmen",            text:"Beim Ausspielen: Der Gegner legt {v} zufällige Handkarte(n) ab.", val:true},
  summon_mill:       {types:CH, group:"Beim Ausspielen", label:"Deck lichten",                  text:"Beim Ausspielen: Der Gegner legt die obersten {v} Karten seines Decks ab.", val:true},
  summon_flip_all:   {types:CH, group:"Beim Ausspielen", label:"Alles aufdecken",               text:"Beim Ausspielen: Alle verdeckten gegnerischen Charaktere werden aufgedeckt.", val:false},
  summon_lock:       {types:CH, group:"Beim Ausspielen", label:"Stärksten Gegner festhalten",   text:"Beim Ausspielen: Der stärkste offene gegnerische Charakter kann im nächsten Zug nicht angreifen.", val:false},
  summon_steal:      {types:CH, group:"Beim Ausspielen", label:"Gegner überlaufen lassen",      text:"Beim Ausspielen: Übernimm den schwächsten offenen gegnerischen Charakter (höchstens {v} ATK).", val:true},
  // ---------- Charaktere: dauerhaft ----------
  pierce:            {types:CH, group:"Dauerhaft", label:"Durchschlag",                        text:"Besiegt er einen Charakter in VER, verliert der Gegner die Differenz als LP.", val:false},
  double_attack:     {types:CH, group:"Dauerhaft", label:"Doppelangriff",                      text:"Kann zweimal pro Zug angreifen.", val:false},
  direct:            {types:CH, group:"Dauerhaft", label:"Schleichweg (Direktangriff)",        text:"Kann den Gegner immer direkt angreifen – auch wenn er Charaktere hat.", val:false},
  guard:             {types:CH, group:"Dauerhaft", label:"Deckung",                            text:"Solange er offen auf dem Feld ist, muss der Gegner zuerst ihn angreifen.", val:false},
  immune:            {types:CH, group:"Dauerhaft", label:"Immunität",                          text:"Kann nicht durch Maßnahmen, Tricks oder Reaktionen ausgeschaltet, geschwächt oder entfernt werden.", val:false},
  // ---------- Charaktere: Kampf / Ausscheiden / Zugbeginn ----------
  battle_heal:       {types:CH, group:"Im Kampf", label:"Sieg: LP erhalten",                   text:"Besiegt er einen Charakter, erhältst du {v} LP.", val:true},
  battle_burn:       {types:CH, group:"Im Kampf", label:"Sieg: Extra-Schaden",                 text:"Besiegt er einen Charakter, verliert der Gegner zusätzlich {v} LP.", val:true},
  battle_draw:       {types:CH, group:"Im Kampf", label:"Sieg: Karte ziehen",                  text:"Besiegt er einen Charakter, ziehe 1 Karte.", val:false},
  survivor:          {types:CH, group:"Beim Ausscheiden", label:"Entwischt",                   text:"Wird er im Kampf besiegt, kehrt er auf die Hand zurück, statt auszuscheiden.", val:false},
  revenge:           {types:CH, group:"Beim Ausscheiden", label:"Letzter Funkspruch (Schaden)", text:"Scheidet er aus, verliert der Gegner {v} LP.", val:true},
  last_draw:         {types:CH, group:"Beim Ausscheiden", label:"Akte weitergeben (Ziehen)",   text:"Scheidet er aus, ziehst du 1 Karte.", val:false},
  growth:            {types:CH, group:"Zugbeginn", label:"Erfahrung sammeln",                  text:"Zu Beginn jedes eigenen Zuges erhält er {v} ATK.", val:true},
  turn_heal:         {types:CH, group:"Zugbeginn", label:"Ruhe bewahren (LP)",                 text:"Zu Beginn jedes eigenen Zuges erhältst du {v} LP.", val:true},
  turn_burn:         {types:CH, group:"Zugbeginn", label:"Dauerdruck (Schaden)",               text:"Zu Beginn jedes eigenen Zuges verliert der Gegner {v} LP.", val:true},
  // ---------- Maßnahmen / Tricks ----------
  heal:          {types:["spell"], group:"Maßnahme", label:"LP erhalten",                    text:"Du erhältst {v} LP.", val:true},
  burn:          {types:["spell"], group:"Maßnahme", label:"Gegner verliert LP",             text:"Dein Gegner verliert {v} LP.", val:true},
  draw:          {types:["spell"], group:"Maßnahme", label:"Karten ziehen",                  text:"Ziehe {v} Karte(n).", val:true},
  boost:         {types:["spell"], group:"Maßnahme", label:"ATK verstärken (1)",             text:"Ein eigener Charakter erhält dauerhaft {v} ATK.", val:true},
  boost_all:     {types:["spell"], group:"Maßnahme", label:"ATK verstärken (alle)",          text:"Alle eigenen Charaktere erhalten {v} ATK.", val:true},
  weaken:        {types:["spell"], group:"Maßnahme", label:"Gegner schwächen (1)",           text:"Der stärkste offene gegnerische Charakter verliert {v} ATK.", val:true},
  weaken_all:    {types:["spell"], group:"Maßnahme", label:"Gegner schwächen (alle)",        text:"Alle gegnerischen Charaktere verlieren {v} ATK.", val:true},
  destroy_best:  {types:["spell"], group:"Maßnahme", label:"Stärksten Gegner ausschalten",   text:"Der offene gegnerische Charakter mit der höchsten ATK scheidet aus.", val:false},
  destroy_weak:  {types:["spell"], group:"Maßnahme", label:"Schwächsten Gegner ausschalten", text:"Der offene gegnerische Charakter mit der niedrigsten ATK scheidet aus.", val:false},
  destroy_level: {types:["spell"], group:"Maßnahme", label:"Razzia (bis Stufe X)",           text:"Alle gegnerischen Charaktere bis Stufe {v} scheiden aus.", val:true},
  destroy_st:    {types:["spell"], group:"Maßnahme", label:"Verdeckte Karte entfernen",      text:"Entferne eine verdeckte Maßnahme/Reaktion des Gegners.", val:false},
  destroy_all_st:{types:["spell"], group:"Maßnahme", label:"Alle verdeckten Karten entfernen", text:"Entferne alle verdeckten Karten des Gegners.", val:false},
  destroy_all:   {types:["spell"], group:"Maßnahme", label:"Alle Charaktere ausschalten",    text:"Alle Charaktere auf dem Spielfeld scheiden aus.", val:false},
  bounce:        {types:["spell"], group:"Maßnahme", label:"Gegner vom Feld verweisen",      text:"Der stärkste offene gegnerische Charakter muss das Feld verlassen (zurück auf die Hand).", val:false},
  steal:         {types:["spell"], group:"Maßnahme", label:"Gegner übernehmen",              text:"Übernimm den schwächsten offenen gegnerischen Charakter (höchstens {v} ATK).", val:true},
  lock_all:      {types:["spell"], group:"Maßnahme", label:"Alle festhalten",                text:"Gegnerische Charaktere können im nächsten Zug nicht angreifen.", val:false},
  def_mode:      {types:["spell"], group:"Maßnahme", label:"Hände hoch! (alle in VER)",      text:"Alle gegnerischen Charaktere werden offen in Verteidigungsposition gezwungen.", val:false},
  reset_atk:     {types:["spell"], group:"Maßnahme", label:"Lage beruhigen (ATK zurücksetzen)", text:"Alle Charaktere auf dem Feld erhalten ihre ursprüngliche ATK zurück.", val:false},
  discard:       {types:["spell"], group:"Maßnahme", label:"Handkarten abnehmen",            text:"Der Gegner legt {v} zufällige Handkarte(n) ab.", val:true},
  mill:          {types:["spell"], group:"Maßnahme", label:"Deck lichten",                   text:"Der Gegner legt die obersten {v} Karten seines Decks ab.", val:true},
  heal_per_monster:{types:["spell"], group:"Maßnahme", label:"LP je eigenem Charakter",      text:"Du erhältst {v} LP für jeden eigenen Charakter auf dem Feld.", val:true},
  burn_per_monster:{types:["spell"], group:"Maßnahme", label:"Schaden je eigenem Charakter",  text:"Der Gegner verliert {v} LP für jeden deiner Charaktere auf dem Feld.", val:true},
  search_monster:{types:["spell"], group:"Maßnahme", label:"Charakter suchen",               text:"Nimm den stärksten Charakter bis Stufe 4 aus deinem Deck auf die Hand.", val:false},
  search_spell:  {types:["spell"], group:"Maßnahme", label:"Maßnahme suchen",                text:"Nimm eine zufällige Maßnahme aus deinem Deck auf die Hand.", val:false},
  extra_summon:  {types:["spell"], group:"Maßnahme", label:"Zusätzlicher Einsatz",           text:"Du darfst in diesem Zug einen weiteren Charakter ausspielen.", val:false},
  revive:        {types:["spell"], group:"Maßnahme", label:"Zurückholen (Hand)",             text:"Hole deinen stärksten ausgeschiedenen Charakter zurück auf die Hand.", val:false},
  revive_field:  {types:["spell"], group:"Maßnahme", label:"Zurückholen (aufs Feld)",        text:"Dein stärkster ausgeschiedener Charakter kehrt sofort aufs Feld zurück.", val:false},
  scapegoat:     {types:["spell"], group:"Maßnahme", label:"Sündenbock",                     text:"Dein schwächster Charakter scheidet aus – der Gegner verliert LP in Höhe seiner ATK.", val:false},
  fusion:        {types:["spell"], group:"Maßnahme", label:"Fusion",                         text:"Bilde eine Fusion aus Charakteren auf deiner Hand oder deinem Feld.", val:false},
  // ---------- Reaktionen (lösen bei gegnerischem Angriff aus) ----------
  negate:        {types:["trap"], group:"Reaktion", label:"Angriff abwehren",               text:"Wenn der Gegner angreift: Der Angriff wird abgewehrt.", val:false},
  mirror:        {types:["trap"], group:"Reaktion", label:"Angreifer ausschalten",          text:"Wenn der Gegner angreift: Der Angreifer scheidet aus.", val:false},
  counter_burn:  {types:["trap"], group:"Reaktion", label:"Abwehren + Schaden",             text:"Wenn der Gegner angreift: Angriff abwehren, Gegner verliert {v} LP.", val:true},
  trap_weaken:   {types:["trap"], group:"Reaktion", label:"Angreifer schwächen",            text:"Wenn der Gegner angreift: Der Angreifer verliert {v} ATK.", val:true},
  trap_weaken_all:{types:["trap"], group:"Reaktion", label:"Alle Angreifer schwächen",      text:"Wenn der Gegner angreift: Alle gegnerischen Charaktere verlieren {v} ATK.", val:true},
  trap_destroy_all_atk:{types:["trap"], group:"Reaktion", label:"Großzugriff",              text:"Wenn der Gegner angreift: Alle gegnerischen Charaktere in ATK-Position scheiden aus.", val:false},
  trap_bounce:   {types:["trap"], group:"Reaktion", label:"Angreifer zurückschicken",       text:"Wenn der Gegner angreift: Der Angreifer muss zurück auf die Hand.", val:false},
  trap_heal:     {types:["trap"], group:"Reaktion", label:"Abwehren + LP",                  text:"Wenn der Gegner angreift: Angriff abwehren, du erhältst {v} LP.", val:true},
  trap_steal:    {types:["trap"], group:"Reaktion", label:"Angreifer übernehmen",           text:"Wenn der Gegner angreift: Übernimm den Angreifer.", val:false},
  trap_lock:     {types:["trap"], group:"Reaktion", label:"Abwehren + festhalten",          text:"Wenn der Gegner angreift: Angriff abwehren, gegnerische Charaktere können bis zu seinem nächsten Zug nicht angreifen.", val:false},
  trap_draw:     {types:["trap"], group:"Reaktion", label:"Abwehren + ziehen",              text:"Wenn der Gegner angreift: Angriff abwehren, ziehe {v} Karte(n).", val:true},
  // ---------- Neue Effekte (Erweiterung 2) ----------
  summon_vest:   {types:CH, group:"Beim Ausspielen", label:"Schutzweste",            text:"Beim Ausspielen: Dein stärkster Charakter übersteht das nächste Ausscheiden (einmalig).", val:false},
  summon_copy_atk:{types:CH, group:"Beim Ausspielen", label:"Profiling",             text:"Beim Ausspielen: Übernimmt die ATK des stärksten gegnerischen Charakters, wenn sie höher ist.", val:false},
  summon_team_draw:{types:CH, group:"Beim Ausspielen", label:"Teamgeist",            text:"Beim Ausspielen: Ziehe 1 Karte für jeden anderen eigenen Charakter derselben Art (max. {v}).", val:true},
  lifelink:      {types:CH, group:"Im Kampf",        label:"Vermögensabschöpfung",   text:"Kampfschaden, den er dem Gegner zufügt, erhältst du als LP.", val:false},
  hand_burn:     {types:CH, group:"Zugbeginn",       label:"Bußgeld",                text:"Zu Beginn jedes eigenen Zuges verliert der Gegner {v} LP pro Handkarte.", val:true},
  death_discard: {types:CH, group:"Beim Ausscheiden",label:"Kronzeuge",              text:"Scheidet er aus, legt der Gegner 1 zufällige Handkarte ab.", val:false},
  discard_best:  {types:["spell"], group:"Maßnahme", label:"Durchsuchung",           text:"Der Gegner legt seine stärkste Handkarte ab.", val:false},
  extra_attack:  {types:["spell"], group:"Maßnahme", label:"Überstunden",            text:"Dein stärkster Charakter, der schon angegriffen hat, darf noch einmal angreifen.", val:false},
  recover_spell: {types:["spell"], group:"Maßnahme", label:"Beweismittel sichern",   text:"Nimm die zuletzt abgelegte Maßnahme aus deinem Ablagestapel auf die Hand.", val:false},
  percent_burn:  {types:["spell"], group:"Maßnahme", label:"Steuerprüfung",          text:"Der Gegner verliert {v} % seiner aktuellen LP.", val:true},
  trap_ambush:   {types:["trap"],  group:"Reaktion", label:"Hinterhalt",             text:"Wenn der Gegner angreift: Dein stärkster Charakter stellt den Angreifer – wer weniger ATK hat, scheidet aus.", val:false},
  trap_freeze:   {types:["trap"],  group:"Reaktion", label:"Fahrzeugsperre",         text:"Wenn der Gegner angreift: Angriff abwehren, der Angreifer verliert {v} ATK und greift 2 Züge nicht an.", val:true},
  // ---------- Celestial: einzigartige Effekte (nur auf Celestial-Karten) ----------
  cel_sun:          {types:CH, group:"Celestial", label:"✨ Gute Moral",       text:"Zugbeginn: Du erhältst 300 LP, alle eigenen Charaktere +100 ATK.", val:false},
  cel_supernova:    {types:CH, group:"Celestial", label:"✨ Großfahndung",         text:"Beim Ausspielen: Alle Gegner mit weniger ATK scheiden aus.", val:false},
  cel_constellation:{types:CH, group:"Celestial", label:"✨ Alarmierung",         text:"Alarmierung: Deine 2 stärksten ausgeschiedenen Kollegen kehren in VER zurück.", val:false},
  cel_guardian:     {types:CH, group:"Celestial", label:"✨ Erste Hilfe",       text:"Solange er auf dem Feld ist, erhältst du nur halben Kampfschaden.", val:false},
  cel_gravity:      {types:CH, group:"Celestial", label:"✨ Personenschutz",       text:"Schützt sein Team: muss zuerst angegriffen werden, Angreifer −500 ATK.", val:false},
  cel_comet:        {types:CH, group:"Celestial", label:"✨ Verfolgungsjagd",  text:"Beim Ausspielen: Gegner verliert LP = halbe ATK dieser Karte.", val:false},
  cel_starshield:   {types:CH, group:"Celestial", label:"✨ Ballistischer Schild",     text:"Scheidet im Kampf nie aus (der Kampfschaden zählt trotzdem).", val:false},
  cel_blackhole:    {types:CH, group:"Celestial", label:"✨ Bandenkrieg",    text:"Beim Ausspielen: Alle anderen Charaktere scheiden aus, je +300 ATK.", val:false},
  cel_eclipse:      {types:CH, group:"Celestial", label:"✨ Bestechung",        text:"Beim Ausspielen: Übernimm den stärksten offenen gegnerischen Charakter.", val:false},
  cel_meteor:       {types:CH, group:"Celestial", label:"✨ Sprengfallen", text:"Zugbeginn: Eine Sprengfalle trifft einen Gegner: −400 ATK, bei 0 scheidet er aus.", val:false},
  cel_orbit:        {types:CH, group:"Celestial", label:"✨ Ausbruch",        text:"Scheidet er aus, kehrt er im nächsten Zug zurück (1× pro Duell).", val:false},
  cel_timeloop:     {types:CH, group:"Celestial", label:"✨ Einbruchsserie",      text:"Besiegt er einen Charakter, darf er noch einmal angreifen.", val:false},
  cel_nebula:       {types:CH, group:"Celestial", label:"✨ Untergetaucht",      text:"Nicht angreifbar, solange du einen anderen Charakter hast.", val:false},
  cel_heaven_raid:  {types:["spell"], group:"Celestial", label:"✨ Großrazzia", text:"Alle Gegner scheiden aus. Du kannst in diesem Zug nicht mehr angreifen.", val:false},
  cel_starmap:      {types:["spell"], group:"Celestial", label:"✨ Lagebild",   text:"Ziehe Karten, bis du 6 Karten auf der Hand hast.", val:false},
  cel_event_horizon:{types:["spell"], group:"Celestial", label:"✨ Aktenvernichtung", text:"Gegner legt alle Handkarten ab und zieht 1 weniger nach.", val:false},
  cel_shooting_star:{types:["spell"], group:"Celestial", label:"✨ Taschenzug",  text:"Nimm 2 zufällige Handkarten des Gegners auf deine Hand.", val:false},
  cel_lp_swap:      {types:["spell"], group:"Celestial", label:"✨ Identitätstausch", text:"Nur wenn du weniger LP hast: Tausche die LP mit dem Gegner.", val:false},
  cel_moon_mirror:  {types:["trap"], group:"Celestial", label:"✨ Notwehr",     text:"Bei Angriff: Angreifer scheidet aus, Gegner verliert LP = seine ATK.", val:false},
  cel_wormhole:     {types:["trap"], group:"Celestial", label:"✨ Fluchttunnel",        text:"Bei Angriff: Angreifer zurück ins gegnerische Deck. Ziehe 1 Karte.", val:false},
};
const EMOJIS = ["👮","👮‍♀️","🕵️","🕵️‍♀️","💂","🪖","🚓","🚔","🚨","🐕","🦮","🛡️","🔦","📻","🚦","🏍️","🚁","🦹","🦹‍♀️","🥷","🎭","💰","💎","👜","📦","💊","🔫","🗝️","🧤","🏃","🚗","⛓️","⚖️","📜","🔍","📋","🗂️","🚫","🛑","📸","🔒","🏚️"];

/* ============================ STORY (Standard) ============================ */
const STORY_DEFAULT = {
  polizei: {title:"Akte Phantom", desc:"Du startest als Polizeianwärter(in) und kommst einem geheimnisvollen Drahtzieher auf die Spur.", chapters:[
    {id:"p1", title:"Erster Tag auf Streife", reward:150,
     opp:{name:"Taschendieb Toni", emoji:"👜", lp:3000, maxLevel:3, maxRarity:"N"},
     intro:"PHM Otto|👮|Willkommen auf der Wache, Anwärter! Heute fährst du deine erste Streife mit mir.\nPHM Otto|👮|Funkspruch: Taschendiebstahl am Hauptbahnhof. Blaulicht an!\nTaschendieb Toni|👜|Hä? Bullen?! Mich kriegt ihr nie!",
     outro:"Taschendieb Toni|👜|Okay, okay … ich geb die Geldbörse ja zurück.\nPHM Otto|👮|Saubere Arbeit! Aber Toni hat da was von einem „Phantom“ gemurmelt …"},
    {id:"p2", title:"Der Hehlerladen", reward:200,
     opp:{name:"Hehlerin Rosi", emoji:"📦", lp:4000, maxLevel:4, maxRarity:"N"},
     intro:"KK Mara|🕵️‍♀️|Die Beute von Toni taucht in einem Laden in der Altstadt auf.\nKK Mara|🕵️‍♀️|Wir sehen uns dort mal genauer um – mit Durchsuchungsbeschluss.\nHehlerin Rosi|📦|Alles ehrlich gekauft, Herr Wachtmeister! Wirklich!",
     outro:"Hehlerin Rosi|📦|Na gut … die Ware kam von einem Einbrecher. Sie nennen ihn Kralle.\nKK Mara|🕵️‍♀️|Dann wird die Nachtschicht spannend."},
    {id:"p3", title:"Nachtschicht", reward:200,
     opp:{name:"Einbrecher Kralle", emoji:"🥷", lp:4000, maxLevel:4, maxRarity:"R"},
     intro:"Leitstelle|📻|Stiller Alarm im Juweliergeschäft am Marktplatz!\nPHM Otto|👮|Das ist er. Diensthund Rex, such!\nEinbrecher Kralle|🥷|Ihr seid zu spät – ich bin schon über alle Dächer!",
     outro:"Einbrecher Kralle|🥷|Ich hab nur geliefert! Die Aufträge kommen vom Phantom – per Wegwerfhandy.\nKK Mara|🕵️‍♀️|Dann brauchen wir eine TKÜ. Ich rede mit der Staatsanwaltschaft."},
    {id:"p4", title:"Ärger im Viertel", reward:250,
     opp:{name:"Straßendealer Ede", emoji:"💊", lp:4000, maxLevel:5, maxRarity:"R"},
     intro:"KOB Willi|🏘️|Die Anwohner beschweren sich: Im Park wird gedealt – seit das Phantom da ist.\nStraßendealer Ede|💊|Das ist mein Revier. Verschwindet!",
     outro:"Straßendealer Ede|💊|Der Stoff kommt über Vitos Bande. Mehr sag ich nicht ohne Anwalt!\nPHM Otto|👮|Das reicht uns. Auf zur Bande."},
    {id:"p5", title:"Die Bande von Vito", reward:300,
     opp:{name:"Bandenchef Vito", emoji:"🦹", lp:4500, maxLevel:6, maxRarity:"SR"},
     intro:"KHK Brandt|🕵️|Vitos Bande hat sich in der alten Lagerhalle verschanzt.\nKHK Brandt|🕵️|Die Bereitschaftspolizei sperrt ab. Du gehst mit rein.\nBandenchef Vito|🦹|Hier drin gelten meine Regeln!",
     outro:"Bandenchef Vito|🦹|Ihr seid zu spät … der große Bankjob läuft schon.\nKHK Brandt|🕵️|Alle Kräfte zur Stadtsparkasse!"},
    {id:"p6", title:"Banküberfall!", reward:400,
     opp:{name:"Bankräuber-Duo", emoji:"💰", lp:5000, maxLevel:7, maxRarity:"SR"},
     intro:"Leitstelle|📻|Banküberfall mit Geiselnahme! SEK ist alarmiert.\nVerhandlungsgruppe|📞|Wir halten sie hin. Du sicherst den Hinterausgang.\nBankräuber-Duo|💰|Keiner rührt sich! Der Fluchtwagen steht bereit!",
     outro:"Bankräuber-Duo|💰|Das Phantom hat uns reingelegt! Es wollte nur die Polizei ablenken …\nKHK Brandt|🕵️|Ablenken? Wovon? … Das Präsidium!"},
    {id:"p7", title:"Showdown: Das Phantom", reward:800,
     opp:{name:"Das Phantom", emoji:"🦹‍♀️", lp:6000, maxLevel:12, maxRarity:"UR"},
     intro:"Das Phantom|🦹‍♀️|Bravo, kleine Polizistin, kleiner Polizist. Ihr habt meine Spur gefunden.\nDas Phantom|🦹‍♀️|Aber niemand hat mich je gefasst. Niemand!\nPolizeipräsidentin Dr. Wolf|🎖️|Dann wird es Zeit. Alle Einheiten: Zugriff!",
     outro:"Das Phantom|🦹‍♀️|Unmöglich … gefasst … von einer Streifenkraft …\nPolizeipräsidentin Dr. Wolf|🎖️|Akte Phantom: geschlossen. Gratulation – du hast dir deine Sterne verdient!"},
  ]},
  verbrecher: {title:"Der große Coup", desc:"Du bist neu in der Unterwelt und willst den ganz großen Coup landen – ohne geschnappt zu werden.", chapters:[
    {id:"v1", title:"Kleine Fische", reward:150,
     opp:{name:"Verkehrspolizist Uwe", emoji:"🚦", lp:3000, maxLevel:3, maxRarity:"N"},
     intro:"Hehlerin Rosi|📦|Du willst ins Geschäft? Dann zeig erst mal, dass du schnell bist.\nHehlerin Rosi|📦|Bring den „geliehenen“ Wagen zu mir. Aber Vorsicht – Kontrolle an der Kreuzung!\nVerkehrspolizist Uwe|🚦|Allgemeine Verkehrskontrolle! Führerschein und Fahrzeugpapiere, bitte.",
     outro:"Hehlerin Rosi|📦|Nicht schlecht, Frischling. Vito will dich kennenlernen."},
    {id:"v2", title:"Die Kommissarin", reward:200,
     opp:{name:"Polizeikommissarin Lea", emoji:"👮‍♀️", lp:4000, maxLevel:4, maxRarity:"N"},
     intro:"Bandenchef Vito|🦹|Rosi sagt, du bist gut. Beweis es: Hol die Ware aus dem Schließfach.\nPolizeikommissarin Lea|👮‍♀️|Moment mal – was machen Sie da so spät am Bahnhof?",
     outro:"Bandenchef Vito|🦹|Du bist dabei. Willkommen in der Familie."},
    {id:"v3", title:"Die Hundestaffel", reward:250,
     opp:{name:"Diensthundeführer Krause", emoji:"🦮", lp:4000, maxLevel:4, maxRarity:"R"},
     intro:"Fluchtfahrer Turbo|🏎️|Mist, die Polizei hat das Lager umstellt – mit Hunden!\nDiensthundeführer Krause|🦮|Polizei! Bleiben Sie stehen, oder ich schicke den Hund!",
     outro:"Fluchtfahrer Turbo|🏎️|Rein in den Wagen! Ab durch den Tunnel!"},
    {id:"v4", title:"Der Ermittler", reward:300,
     opp:{name:"KHK Brandt", emoji:"🕵️", lp:4500, maxLevel:5, maxRarity:"R"},
     intro:"KHK Brandt|🕵️|Ich weiß, dass du für Vito arbeitest. Und ich krieg dich.\nTeurer Anwalt|⚖️|Mein Mandant sagt nichts. Gar nichts.",
     outro:"Das Phantom|🦹‍♀️|Beeindruckend. Ich habe einen Auftrag für dich – den größten von allen."},
    {id:"v5", title:"Großeinsatz", reward:400,
     opp:{name:"Einsatzleiter Kühn", emoji:"🎖️", lp:5000, maxLevel:7, maxRarity:"SR"},
     intro:"Das Phantom|🦹‍♀️|Die halbe Stadtpolizei sucht uns. Wir müssen durch die Absperrung.\nEinsatzleiter Kühn|🎖️|Alle Abschnitte: Die Zielperson ist im Sperrbereich. Niemand kommt durch!",
     outro:"Das Phantom|🦹‍♀️|Wir sind durch. Jetzt fehlt nur noch eines: das Präsidium."},
    {id:"v6", title:"Der große Coup", reward:800,
     opp:{name:"Polizeipräsidentin Dr. Wolf", emoji:"🎖️", lp:6000, maxLevel:12, maxRarity:"UR"},
     intro:"Polizeipräsidentin Dr. Wolf|🎖️|Du hast es weit gebracht. Aber hier endet deine Reise.\nDas Phantom|🦹‍♀️|Jetzt oder nie – der große Coup!",
     outro:"Das Phantom|🦹‍♀️|Geschafft! Du bist eine Legende der Unterwelt.\nHehlerin Rosi|📦|Und ich hab immer gesagt, aus dir wird mal was."},
  ]},
};

/* Weitere Kampagnen mit höherem Schwierigkeitsgrad (★★ / ★★★).
   side = gespielte Seite, diff = Schwierigkeit, unlock = Kampagne, die vorher geschafft sein muss.
   opp.minLevel = Gegner spielt keine schwachen Charaktere, opp.skills = Talente des Gegners (wie in der Laufbahn). */
Object.assign(STORY_DEFAULT.polizei,{side:"polizei",diff:1});
Object.assign(STORY_DEFAULT.verbrecher,{side:"verbrecher",diff:1});
Object.assign(STORY_DEFAULT, {
  nachtfalke: {side:"polizei", diff:2, unlock:"polizei", title:"Operation Nachtfalke",
   desc:"Eine Einbrecherbande räumt nachts Villen, Museen und Juweliere leer. Die Spur führt zu einem Meisterdieb, den noch nie jemand gesehen hat.", chapters:[
    {id:"n1", title:"Einbruchsserie", reward:400,
     opp:{name:"Fassadenkletterin Katze", emoji:"🐈‍⬛", lp:5000, minLevel:3, maxLevel:6, maxRarity:"R", skills:{atk:1,lp:1}},
     intro:"KHK Brandt|🕵️|Fünf Einbrüche in einer Woche – immer im dritten Stock, immer ohne Spuren.\nSpurensicherer Lutz|🧤|Doch, eine Spur: schwarze Katzenhaare am Fensterbrett.\nFassadenkletterin Katze|🐈‍⬛|Miau. Ihr kommt die Fassade nie im Leben hoch.",
     outro:"Fassadenkletterin Katze|🐈‍⬛|Ich klettere nur. Die Beute holt jemand vom Pfandhaus ab.\nKHK Brandt|🕵️|Dann besuchen wir das Pfandhaus."},
    {id:"n2", title:"Das Pfandhaus", reward:450,
     opp:{name:"Pfandleiher Zwielicht", emoji:"🏚️", lp:5500, minLevel:3, maxLevel:7, maxRarity:"SR", skills:{atk:1,lp:2}},
     intro:"KK Mara|🕵️‍♀️|Im Schaufenster liegt die Uhr aus der Villa am See. Mit Gravur.\nPfandleiher Zwielicht|🏚️|Die hat mir ein freundlicher Herr gebracht. Name? Hab ich vergessen.",
     outro:"Pfandleiher Zwielicht|🏚️|Der Herr wollte noch ein Gemälde loswerden. Ein echtes. Aus dem Museum.\nKK Mara|🕵️‍♀️|Das Stadtmuseum! Heute ist Nacht der offenen Tür …"},
    {id:"n3", title:"Kunstraub im Museum", reward:500,
     opp:{name:"Kunstdieb Rembrandt-Rudi", emoji:"🖼️", lp:6000, minLevel:4, maxLevel:8, maxRarity:"SR", skills:{atk:2,lp:2}},
     intro:"Museumsdirektorin|🏛️|Die Mona-Lisa-Kopie ist weg! Also … die Kopie der Kopie!\nKunstdieb Rembrandt-Rudi|🖼️|Kunst gehört allen. Vor allem mir.",
     outro:"Kunstdieb Rembrandt-Rudi|🖼️|Das Bild war nur zur Übung. Der echte Coup ist der Tresor der Privatbank.\nKHK Brandt|🕵️|Alle Kräfte zur Privatbank – leise!"},
    {id:"n4", title:"Der Tresor im Keller", reward:550,
     opp:{name:"Tresorknacker Ohr", emoji:"🔐", lp:6500, minLevel:4, maxLevel:9, maxRarity:"SR", skills:{atk:2,lp:3,eff:1}},
     intro:"Sprengstoffentschärfer Jansen|🧰|Am Tresor klebt was. Alle zurück!\nTresorknacker Ohr|🔐|Psst! Ich höre gerade das letzte Klicken. Stört mich nicht.",
     outro:"Tresorknacker Ohr|🔐|Der Tresor war leer. Monsieur Blanc war schneller.\nKK Mara|🕵️‍♀️|Der Juwelendieb aus Paris? Der ist hier?"},
    {id:"n5", title:"Der Gentleman-Dieb", reward:600,
     opp:{name:"Juwelendieb Monsieur Blanc", emoji:"💎", lp:7000, minLevel:5, maxLevel:10, maxRarity:"UR", skills:{atk:3,lp:3,eff:1}},
     intro:"Juwelendieb Monsieur Blanc|💎|Bonsoir! Ein Diamant pro Abend – das ist mein Motto.\nZielfahnder Kowalski|🎯|Und meins: Jeder wird gefunden.",
     outro:"Juwelendieb Monsieur Blanc|💎|Isch bin nur ein Bote. Der Chef heißt Schatten – und er ist schon im Präsidium!\nPolizeipräsidentin Dr. Wolf|🎖️|In meinem Präsidium? Das wollen wir sehen."},
    {id:"n6", title:"Showdown: Meisterdieb Schatten", reward:1000,
     opp:{name:"Meisterdieb Schatten", emoji:"🌑", lp:8000, minLevel:5, maxLevel:12, maxRarity:"UR", skills:{atk:3,lp:4,eff:2,hand:1}},
     intro:"Meisterdieb Schatten|🌑|Ihr sucht mich seit Wochen. Ich stand die ganze Zeit neben euch.\nKHK Brandt|🕵️|Der neue Hausmeister?!\nMeisterdieb Schatten|🌑|Licht aus – und weg bin ich!",
     outro:"Meisterdieb Schatten|🌑|Gefasst … im Licht einer Taschenlampe. Wie unwürdig.\nPolizeipräsidentin Dr. Wolf|🎖️|Operation Nachtfalke: erfolgreich beendet. Hervorragende Arbeit!"},
  ]},
  syndikat: {side:"polizei", diff:3, unlock:"nachtfalke", title:"Das Syndikat",
   desc:"Drogen, Geldwäsche, Schmuggel – hinter allem steckt ein Syndikat. Die schwerste Ermittlung deiner Laufbahn.", chapters:[
    {id:"s1", title:"Der Kurier", reward:600,
     opp:{name:"Kurier Schnell", emoji:"🛵", lp:6500, minLevel:4, maxLevel:8, maxRarity:"SR", skills:{atk:3,lp:3,eff:1}},
     intro:"Rauschgiftfahnder Can|💊|Dieser Roller liefert keine Pizza. Ich wette mein Mittagessen.\nKurier Schnell|🛵|Lieferung in 10 Minuten oder gratis! Tschüss!",
     outro:"Kurier Schnell|🛵|Ich fahr nur. Die Ware kommt aus einem Labor im Industriegebiet.\nRauschgiftfahnder Can|💊|Dann machen wir einen Hausbesuch."},
    {id:"s2", title:"Das Labor", reward:650,
     opp:{name:"Laborkoch Professor", emoji:"🧪", lp:7000, minLevel:5, maxLevel:9, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"SEK-Teamführer Brenner|🪖|Zugriff in drei … zwei …\nLaborkoch Professor|🧪|Vorsicht mit dem Glas! Das ist … äh … Limonade!",
     outro:"Laborkoch Professor|🧪|Bezahlt werde ich über eine Reinigung. Sehr … saubere Leute.\nWirtschaftskriminalist Dr. Faber|📊|Geldwäsche. Mein Lieblingsthema!"},
    {id:"s3", title:"Saubere Geschäfte", reward:700,
     opp:{name:"Geldwäscherin Saubermann", emoji:"🧼", lp:7500, minLevel:5, maxLevel:10, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"Wirtschaftskriminalist Dr. Faber|📊|Diese Reinigung macht 3 Millionen Umsatz. Mit einem Bügeleisen.\nGeldwäscherin Saubermann|🧼|Wir sind eben sehr fleißig!",
     outro:"Geldwäscherin Saubermann|🧼|Das Bargeld kommt per Schiff. Heute Nacht, Hafenbecken 4.\nWasserschutzpolizist Fiete|🚤|Endlich mal ein Einsatz auf dem Wasser!"},
    {id:"s4", title:"Hafen bei Nacht", reward:750,
     opp:{name:"Schmuggler Kapitän Nebel", emoji:"🚢", lp:8000, minLevel:5, maxLevel:11, maxRarity:"UR", skills:{atk:4,lp:4,eff:2}},
     intro:"Schmuggler Kapitän Nebel|🚢|Nebel zieht auf. Mein Lieblingswetter.\nPolizeihubschrauber Libelle|🚁|Wärmebildkamera an. Wir sehen dich trotzdem.",
     outro:"Schmuggler Kapitän Nebel|🚢|Die Ladung gehört Narbe. Und Narbe gehört dem Paten.\nKHK Brandt|🕵️|Jetzt wird es ernst."},
    {id:"s5", title:"Der Unterboss", reward:800,
     opp:{name:"Unterboss Narbe", emoji:"😠", lp:8500, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:4,lp:5,eff:2,hand:1}},
     intro:"Unterboss Narbe|😠|Ihr seid mutig, hier aufzutauchen. Oder dumm.\nBereitschaftspolizist Malte|🛡️|Die Halle ist umstellt. Beides.",
     outro:"Unterboss Narbe|😠|Der Pate wird euch das nie verzeihen.\nKK Mara|🕵️‍♀️|Der Pate soll lieber an seine Verteidigung denken."},
    {id:"s6", title:"Der Pate", reward:900,
     opp:{name:"Pate Don Corvo", emoji:"🐦‍⬛", lp:9000, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:5,lp:5,eff:3,hand:1}},
     intro:"Pate Don Corvo|🐦‍⬛|Setzt euch. Wein? Nein? Schade. Dann eben ein Angebot …\nPolizeipräsidentin Dr. Wolf|🎖️|Wir nehmen keine Angebote an. Nur Festnahmen.",
     outro:"Pate Don Corvo|🐦‍⬛|Ihr glaubt, ich bin der Kopf? Der Kopf sitzt in Übersee: El Jefe.\nZielfahnder Kowalski|🎯|Er landet morgen früh. Ich weiß sogar, welcher Sitzplatz."},
    {id:"s7", title:"Finale: El Jefe", reward:1500,
     opp:{name:"Drogenbaron El Jefe", emoji:"💼", lp:10000, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:5,lp:5,eff:3,hand:1,second:1}},
     intro:"Drogenbaron El Jefe|💼|Ich habe Anwälte, Inseln und einen Hubschrauber. Und ihr?\nSEK-Teamführer Brenner|🪖|Wir haben einen Haftbefehl. Zugriff!",
     outro:"Drogenbaron El Jefe|💼|Mein Imperium … zerschlagen von einer Streifenkraft …\nPolizeipräsidentin Dr. Wolf|🎖️|Das Syndikat ist Geschichte. Du bist ab heute eine Legende der Polizei!"},
  ]},
  ausbruch: {side:"verbrecher", diff:2, unlock:"verbrecher", title:"Ausbruch aus Block C",
   desc:"Nach dem großen Coup hat es dich doch erwischt. Jetzt sitzt du in Block C – aber nicht mehr lange.", chapters:[
    {id:"a1", title:"Zellenkontrolle", reward:400,
     opp:{name:"Wachhabender Peters", emoji:"☕", lp:5000, minLevel:3, maxLevel:6, maxRarity:"R", skills:{atk:1,lp:1}},
     intro:"Ausbrecherkönig Houdini-Harry|⛓️‍💥|Neu hier? Ich bin Harry. 14 Ausbrüche. Willst du der 15. sein?\nWachhabender Peters|☕|Zellenkontrolle! Was ist das für ein Löffel unter deinem Kopfkissen?",
     outro:"Ausbrecherkönig Houdini-Harry|⛓️‍💥|Gut gemacht. Der Löffel bleibt. Jetzt graben wir."},
    {id:"a2", title:"Hundestaffel am Zaun", reward:450,
     opp:{name:"Schutzhund Bella", emoji:"🐕‍🦺", lp:5500, minLevel:3, maxLevel:7, maxRarity:"SR", skills:{atk:1,lp:2}},
     intro:"Ausbrecherkönig Houdini-Harry|⛓️‍💥|Der Tunnel endet am Zaun. Und am Zaun wartet … ein Hund.\nSchutzhund Bella|🐕‍🦺|GRRRR. WUFF!",
     outro:"Ausbrecherkönig Houdini-Harry|⛓️‍💥|Wurst wirkt immer. Lauf! Turbo wartet mit dem Wagen."},
    {id:"a3", title:"Die Straßensperre", reward:500,
     opp:{name:"Autobahnpolizei Lars", emoji:"🚔", lp:6000, minLevel:4, maxLevel:8, maxRarity:"SR", skills:{atk:2,lp:2}},
     intro:"Fluchtfahrer Turbo|🏎️|Festhalten! Da vorne ist eine Sperre!\nAutobahnpolizei Lars|🚔|Fahrzeug anhalten! Motor aus!",
     outro:"Fluchtfahrer Turbo|🏎️|Durch! Aber die haben einen Zielfahnder auf uns angesetzt."},
    {id:"a4", title:"Der Zielfahnder", reward:550,
     opp:{name:"Zielfahnder Kowalski", emoji:"🎯", lp:6500, minLevel:4, maxLevel:9, maxRarity:"SR", skills:{atk:2,lp:3,eff:1}},
     intro:"Zielfahnder Kowalski|🎯|Du hast dich in einer Gartenlaube versteckt. Mit Gartenzwergen. Ernsthaft?\nHehlerin Rosi|📦|Ich hab dir gesagt, nimm das Ferienhaus!",
     outro:"Hehlerin Rosi|📦|Ein Boot wartet am Fluss. Aber die Polizei hat jetzt Hubschrauber in der Luft."},
    {id:"a5", title:"Von oben gesehen", reward:600,
     opp:{name:"Polizeihubschrauberstaffel", emoji:"🚁", lp:7000, minLevel:5, maxLevel:10, maxRarity:"UR", skills:{atk:3,lp:3,eff:1}},
     intro:"Polizeihubschrauberstaffel|🚁|Zielperson am Ufer gesichtet. Bleiben Sie stehen!\nSchmuggler Kapitän Nebel|🚢|Spring an Bord – ich mach Nebel!",
     outro:"Schmuggler Kapitän Nebel|🚢|Wir sind fast an der Grenze. Aber da wartet das SEK."},
    {id:"a6", title:"Finale: Die letzte Grenze", reward:1000,
     opp:{name:"SEK-Teamführer Brenner", emoji:"🪖", lp:8000, minLevel:5, maxLevel:12, maxRarity:"UR", skills:{atk:3,lp:4,eff:2,hand:1}},
     intro:"SEK-Teamführer Brenner|🪖|Hier ist Endstation. Hände hoch!\nAusbrecherkönig Houdini-Harry|⛓️‍💥|Endstation? Für uns gibt es nur Zwischenstopps!",
     outro:"Ausbrecherkönig Houdini-Harry|⛓️‍💥|Frei! Ausbruch Nummer 15 – und deiner war der beste.\nHehlerin Rosi|📦|In der Unterwelt erzählt man sich schon von dir."},
  ]},
  krone: {side:"verbrecher", diff:3, unlock:"ausbruch", title:"Krone der Unterwelt",
   desc:"Du willst die ganze Stadt. Dafür musst du die besten Ermittler des Landes ausschalten – einen nach dem anderen.", chapters:[
    {id:"k1", title:"Digitale Spuren", reward:600,
     opp:{name:"IT-Forensikerin Pia", emoji:"💻", lp:6500, minLevel:4, maxLevel:8, maxRarity:"SR", skills:{atk:3,lp:3,eff:1}},
     intro:"Darknet-Händler Null|🕸️|Die Forensik hat unsere Server gefunden. Lösch alles!\nIT-Forensikerin Pia|💻|Zu spät. Ich hab schon eine Kopie. Und eine Kopie der Kopie.",
     outro:"Darknet-Händler Null|🕸️|Server sauber. Aber in der Bande sitzt ein Spitzel …"},
    {id:"k2", title:"Der Maulwurf", reward:650,
     opp:{name:"Verdeckter Ermittler „Fuchs“", emoji:"🥸", lp:7000, minLevel:5, maxLevel:9, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"Pate Don Corvo|🐦‍⬛|Einer von uns trägt einen falschen Schnurrbart. Finde ihn.\nVerdeckter Ermittler „Fuchs“|🥸|Ich? Ich bin doch nur … äh … Klaus. Euer Klaus.",
     outro:"Pate Don Corvo|🐦‍⬛|Der Fuchs ist enttarnt. Aber jetzt kommt die Profilerin."},
    {id:"k3", title:"Die Profilerin", reward:700,
     opp:{name:"Fallanalytikerin Dr. Klee", emoji:"🧠", lp:7500, minLevel:5, maxLevel:10, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"Fallanalytikerin Dr. Klee|🧠|Ich weiß, was du als Nächstes tust. Du tippst gleich auf „Weiter“.\nHochstapler Graf Zocker|🎩|Unheimlich. Mach sie fertig!",
     outro:"Hochstapler Graf Zocker|🎩|Das hat sie nicht kommen sehen. Aber das MEK hängt uns an den Fersen."},
    {id:"k4", title:"Unsichtbare Beschatter", reward:750,
     opp:{name:"MEK-Observant", emoji:"🕶️", lp:8000, minLevel:5, maxLevel:11, maxRarity:"UR", skills:{atk:4,lp:4,eff:2}},
     intro:"MEK-Observant|🕶️|Zielperson betritt die Bäckerei. Kauft … drei Berliner.\nFluchtfahrer Turbo|🏎️|Der Typ im grauen Auto steht da seit gestern!",
     outro:"Fluchtfahrer Turbo|🏎️|Abgehängt! Aber jetzt schicken sie die Elite."},
    {id:"k5", title:"Die Elite", reward:800,
     opp:{name:"GSG-Spezialkraft", emoji:"🪂", lp:8500, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:4,lp:5,eff:2,hand:1}},
     intro:"GSG-Spezialkraft|🪂|Wir kommen von oben, von unten und von der Seite.\nRockerboss Eisenfaust|🏍️|Dann kommen wir von überall!",
     outro:"Rockerboss Eisenfaust|🏍️|Die Elite ist weg. Es bleibt nur noch die Kriminaldirektion."},
    {id:"k6", title:"Die Kriminaldirektorin", reward:900,
     opp:{name:"Kriminaldirektorin Neumann", emoji:"🏛️", lp:9000, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:5,lp:5,eff:3,hand:1}},
     intro:"Kriminaldirektorin Neumann|🏛️|Ich habe 30 Jahre auf diesen Moment gewartet.\nHehlerkönigin Baronin|👑|Und wir haben 30 Anwälte.",
     outro:"Hehlerkönigin Baronin|👑|Nur noch eine Person steht zwischen dir und der Krone."},
    {id:"k7", title:"Finale: Die Krone", reward:1500,
     opp:{name:"Polizeipräsidentin Dr. Wolf", emoji:"🎖️", lp:10000, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:5,lp:5,eff:3,hand:1,second:1}},
     intro:"Polizeipräsidentin Dr. Wolf|🎖️|Wir kennen uns. Damals bist du mir entwischt. Heute nicht.\nDas Phantom|🦹‍♀️|Jetzt zeigst du, wer die Stadt regiert!",
     outro:"Polizeipräsidentin Dr. Wolf|🎖️|Diesmal hast du gewonnen … aber wir sehen uns wieder.\nDas Phantom|🦹‍♀️|Die Krone der Unterwelt gehört dir. Lang lebe der neue Boss!"},
  ]},
});

/* Monatliche Story-Missionen: erscheinen automatisch am 1. des Monats (release) */
Object.assign(STORY_DEFAULT, {
  m2612: {side:"polizei", diff:2, release:"2026-12-01", title:"Operation Lametta",
   desc:"Dezember-Mission: Auf dem Weihnachtsmarkt verschwinden Geldbörsen, Geschenke und sogar der Weihnachtsbaum. Hinter allem steckt eine Bande in roten Mänteln.", chapters:[
    {id:"md1", title:"Glühwein und lange Finger", reward:450,
     opp:{name:"Taschendiebin Elfie", emoji:"🧝", lp:5000, minLevel:2, maxLevel:6, maxRarity:"R", skills:{atk:1,lp:1}},
     intro:"Weihnachtsmarkt-Streife Holger|🎄|Drei Geldbörsen in zehn Minuten. Und alle Opfer erinnern sich nur an … spitze Ohren.\nTaschendiebin Elfie|🧝|Frohe Weihnachten! Danke für die Spende!",
     outro:"Taschendiebin Elfie|🧝|Ich arbeite nur für den Weihnachtsmann! Den falschen …\nWeihnachtsmarkt-Streife Holger|🎄|Ho-ho-hoffentlich finden wir ihn schnell."},
    {id:"md2", title:"Der falsche Weihnachtsmann", reward:500,
     opp:{name:"Falscher Weihnachtsmann", emoji:"🤶", lp:5500, minLevel:3, maxLevel:7, maxRarity:"SR", skills:{atk:1,lp:2}},
     intro:"Falscher Weihnachtsmann|🤶|Warst du dieses Jahr auch brav? Dann gib mir dein Portemonnaie.\nTaschendieb-Fahnderin Ines|🧤|Der Bart ist aus Watte. Und die Geschenke sind aus fremden Taschen.",
     outro:"Falscher Weihnachtsmann|🤶|Die Beute ist längst beim Glühwein-Dealer. Der verkauft sie unter dem Tresen.\nKK Mara|🕵️‍♀️|Ab zum Glühweinstand!"},
    {id:"md3", title:"Hinter dem Tresen", reward:550,
     opp:{name:"Glühwein-Dealer Gerd", emoji:"🥃", lp:6000, minLevel:3, maxLevel:8, maxRarity:"SR", skills:{atk:2,lp:2}},
     intro:"Glühwein-Dealer Gerd|🥃|Einmal Glühwein mit Schuss? Oder lieber … mit Geschenk?\nDiensthund Krümel|🐶|Wuff! *schnüffelt am Tresen*",
     outro:"Glühwein-Dealer Gerd|🥃|Der Chef sitzt im Lagerhaus am Hafen. Dort steht auch der geklaute Weihnachtsbaum.\nKHK Brandt|🕵️|Einen ganzen Baum? Die haben Nerven."},
    {id:"md4", title:"Das Geschenkelager", reward:600,
     opp:{name:"Hehlerin Rosi", emoji:"📦", lp:6500, minLevel:4, maxLevel:9, maxRarity:"SR", skills:{atk:2,lp:3,eff:1}},
     intro:"Hehlerin Rosi|📦|Hier ist alles ordentlich eingepackt. Mit Schleife. Und ohne Kassenbon.\nEinsatzleiterin Brenner-Voss|📋|Lagerhalle umstellt. Zugriff!",
     outro:"Hehlerin Rosi|📦|Der Grinch hat alles geplant! Er will Weihnachten für die ganze Stadt stehlen!\nPolizeipräsidentin Dr. Wolf|🎖️|Nicht in meiner Stadt."},
    {id:"md5", title:"Finale: Der Grinch der Unterwelt", reward:900,
     opp:{name:"Der Grinch der Unterwelt", emoji:"💚", lp:8000, minLevel:5, maxLevel:12, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"Der Grinch der Unterwelt|💚|Lichterketten, Geschenke, Plätzchen – ich nehme ALLES!\nWeihnachtsmarkt-Streife Holger|🎄|Und wir nehmen dich mit. Festnahme!",
     outro:"Der Grinch der Unterwelt|💚|Mein Herz … es wächst … drei Nummern …\nPolizeipräsidentin Dr. Wolf|🎖️|Operation Lametta erfolgreich. Frohe Weihnachten, alle zusammen!"},
  ]},
  m2701: {side:"verbrecher", diff:2, release:"2027-01-01", title:"Der Neujahrs-Coup",
   desc:"Januar-Mission: In der Silvesternacht ist die ganze Stadt abgelenkt. Der perfekte Moment für den größten Coup des Jahres.", chapters:[
    {id:"mj1", title:"Böller und Ablenkung", reward:450,
     opp:{name:"Streifenpolizist Kai", emoji:"👮", lp:5000, minLevel:2, maxLevel:6, maxRarity:"R", skills:{atk:1,lp:1}},
     intro:"Das Phantom|🦹‍♀️|Um Mitternacht schaut jeder in den Himmel. Nur wir schauen auf die Bank.\nStreifenpolizist Kai|👮|Moment mal – warum zünden Sie Raketen VOR der Bank?",
     outro:"Das Phantom|🦹‍♀️|Ablenkung gelungen. Jetzt brauchen wir den Tresorplan."},
    {id:"mj2", title:"Der Bauplan", reward:500,
     opp:{name:"IT-Forensikerin Pia", emoji:"💻", lp:5500, minLevel:3, maxLevel:7, maxRarity:"SR", skills:{atk:1,lp:2}},
     intro:"Darknet-Händler Null|🕸️|Ich hab den Plan. Aber die Forensik verfolgt meine Spuren.\nIT-Forensikerin Pia|💻|Eure VPN-Verbindung ist so löchrig wie ein Sieb.",
     outro:"Darknet-Händler Null|🕸️|Plan gesichert. Der Tresor öffnet sich nur um 0:00 Uhr – Zeitschloss."},
    {id:"mj3", title:"Die Straßensperre", reward:550,
     opp:{name:"Autobahnpolizei-Kommandant Hagen", emoji:"🛣️", lp:6000, minLevel:3, maxLevel:8, maxRarity:"SR", skills:{atk:2,lp:2}},
     intro:"Raser Kevin|🚗|Die Polizei sperrt alle Brücken. Festhalten!\nAutobahnpolizei-Kommandant Hagen|🛣️|Heute Nacht kommt hier niemand durch.",
     outro:"Raser Kevin|🚗|Durch! Noch zehn Minuten bis Mitternacht!"},
    {id:"mj4", title:"Zehn Minuten bis Mitternacht", reward:600,
     opp:{name:"Zielfahnder Kowalski", emoji:"🎯", lp:6500, minLevel:4, maxLevel:9, maxRarity:"SR", skills:{atk:2,lp:3,eff:1}},
     intro:"Zielfahnder Kowalski|🎯|Ich wusste, dass ihr heute zuschlagt. Ich habe Silvester abgesagt.\nTresorknacker Ohr|🔐|Psst! Ich höre das Zeitschloss ticken …",
     outro:"Tresorknacker Ohr|🔐|Drei … zwei … eins … der Tresor ist offen!"},
    {id:"mj5", title:"Finale: Prosit Neujahr", reward:900,
     opp:{name:"SEK-Teamführer Brenner", emoji:"🪖", lp:8000, minLevel:5, maxLevel:12, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"SEK-Teamführer Brenner|🪖|Frohes neues Jahr. Sie sind festgenommen.\nDas Phantom|🦹‍♀️|Das Jahr fängt ja gut an. Für uns!",
     outro:"Das Phantom|🦹‍♀️|Der Neujahrs-Coup ist gelungen. Was für ein Feuerwerk!\nHehlerin Rosi|📦|Die Unterwelt feiert dich – gutes neues Jahr, Boss!"},
  ]},
  m2702: {side:"polizei", diff:3, release:"2027-02-01", title:"Karneval der Masken",
   desc:"Februar-Mission: Im Karnevalstrubel tragen alle Masken – auch eine Diebesbande, die es auf die Kronjuwelen der Stadt abgesehen hat.", chapters:[
    {id:"mf1", title:"Alaaf und Helau", reward:600,
     opp:{name:"Maskierter Räuber", emoji:"🎭", lp:6500, minLevel:4, maxLevel:8, maxRarity:"SR", skills:{atk:3,lp:3,eff:1}},
     intro:"Streifenführerin Kowalczyk|🦺|Zehntausend Menschen, alle verkleidet. Wie sollen wir da einen Dieb finden?\nMaskierter Räuber|🎭|Gar nicht! Helau!",
     outro:"Maskierter Räuber|🎭|Ich bin nur einer von vielen. Die Bande trägt goldene Masken."},
    {id:"mf2", title:"Der Prunkwagen", reward:650,
     opp:{name:"Steuerberater Schlitzohr", emoji:"🧾", lp:7000, minLevel:5, maxLevel:9, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"Profilerin Dr. Sandmann|🧠|Der Prunkwagen ist zu schwer für Konfetti. Da ist etwas anderes drin.\nSteuerberater Schlitzohr|🧾|Nur Kamelle! Und ein paar … abgesetzte Ausgaben.",
     outro:"Steuerberater Schlitzohr|🧾|Die Bande trifft sich im Rathauskeller. Die Kronjuwelen liegen direkt darüber."},
    {id:"mf3", title:"Im Rathauskeller", reward:700,
     opp:{name:"Clan-Anwalt Dr. Brecht", emoji:"⚖️", lp:7500, minLevel:5, maxLevel:10, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"Clan-Anwalt Dr. Brecht|⚖️|Meine Mandanten feiern nur Karneval. Haben Sie einen Durchsuchungsbeschluss?\nKK Mara|🕵️‍♀️|Zufällig ja. Hier, mit Konfetti.",
     outro:"Clan-Anwalt Dr. Brecht|⚖️|Ohne meinen Mandanten Inkasso-Ede sage ich gar nichts mehr."},
    {id:"mf4", title:"Die goldene Maske", reward:800,
     opp:{name:"Inkasso-Ede", emoji:"💰", lp:8500, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:4,lp:5,eff:2,hand:1}},
     intro:"Inkasso-Ede|💰|Die Kronjuwelen sind meine Bezahlung. Die Stadt schuldet mir noch was.\nZivilfahnder Mertens|🕶️|Du schuldest uns eine Erklärung.",
     outro:"Inkasso-Ede|💰|Die Prinzessin … sie ist der Kopf der Bande!\nKHK Brandt|🕵️|Die Karnevalsprinzessin?!"},
    {id:"mf5", title:"Finale: Die Karnevalsprinzessin", reward:1300,
     opp:{name:"Karnevalsprinzessin Diamanta", emoji:"👸", lp:10000, minLevel:6, maxLevel:12, maxRarity:"UR", skills:{atk:5,lp:5,eff:3,hand:1,second:1}},
     intro:"Karnevalsprinzessin Diamanta|👸|Jedes Jahr winke ich vom Wagen. Dieses Jahr winke ich mit den Kronjuwelen!\nPolizeipräsidentin Dr. Wolf|🎖️|Aschermittwoch kommt früher als gedacht.",
     outro:"Karnevalsprinzessin Diamanta|👸|Meine Krone … meine Juwelen … mein Karneval …\nPolizeipräsidentin Dr. Wolf|🎖️|Fall gelöst. Und jetzt: Kamelle für alle!"},
  ]},
  m2703: {side:"verbrecher", diff:2, release:"2027-03-01", title:"Die geklaute Stunde",
   desc:"März-Mission: Frühlingsanfang und Zeitumstellung! In der Nacht, in der alle Uhren vorgestellt werden, will die Uhrenbande die verlorene Stunde stehlen – und mit ihr den Schlüssel zur Rathausuhr.", chapters:[
    {id:"mz1", title:"Frühjahrsputz", reward:450,
     opp:{name:"Streifenpolizist Kai", emoji:"👮", lp:5000, minLevel:2, maxLevel:6, maxRarity:"R", skills:{atk:1,lp:1}},
     intro:"Uhrmacher Tick|⏰|Alle putzen ihre Fenster. Keiner merkt, dass wir die Uhren abschrauben.\nStreifenpolizist Kai|👮|Moment! Warum tragen Sie zwölf Kuckucksuhren unter dem Mantel?",
     outro:"Uhrmacher Tick|⏰|Puh, entkommen! Jetzt brauchen wir nur noch den Zeitplan der Rathausuhr."},
    {id:"mz2", title:"Der Zeitplan", reward:500,
     opp:{name:"IT-Forensikerin Pia", emoji:"💻", lp:5500, minLevel:3, maxLevel:7, maxRarity:"SR", skills:{atk:1,lp:2}},
     intro:"Darknet-Händler Null|🕸️|Die Funkuhr-Daten sind verschlüsselt. Und die Forensik liest mit.\nIT-Forensikerin Pia|💻|Wer um 2:00 Uhr Dateien klaut, hinterlässt Zeitstempel. Pech gehabt.",
     outro:"Darknet-Händler Null|🕸️|Daten geknackt! Um 2:00 Uhr springt die Rathausuhr auf 3:00 Uhr. Genau eine Stunde gehört dann niemandem."},
    {id:"mz3", title:"Frühlingsgefühle im Park", reward:550,
     opp:{name:"Diensthund Krümel", emoji:"🐶", lp:6000, minLevel:3, maxLevel:8, maxRarity:"SR", skills:{atk:2,lp:2}},
     intro:"Raser Kevin|🚗|Abkürzung durch den Stadtpark! Da blüht schon alles.\nDiensthund Krümel|🐶|Wuff! *ignoriert die Krokusse, schnüffelt an der Beute*",
     outro:"Raser Kevin|🚗|Wir haben ihn mit einem Wurstbrötchen abgelenkt. Ab zum Rathaus!"},
    {id:"mz4", title:"Kurz vor zwei", reward:600,
     opp:{name:"KK Mara", emoji:"🕵️‍♀️", lp:6500, minLevel:4, maxLevel:9, maxRarity:"SR", skills:{atk:2,lp:3,eff:1}},
     intro:"KK Mara|🕵️‍♀️|Ich habe meinen Wecker extra gestellt. Auf die richtige Zeit.\nTresorknacker Ohr|🔐|Psst! Ich höre das Uhrwerk schon klicken …",
     outro:"Tresorknacker Ohr|🔐|Turm offen! Noch eine Minute bis zur Zeitumstellung!"},
    {id:"mz5", title:"Finale: Die Stunde, die es nicht gibt", reward:900,
     opp:{name:"KHK Brandt", emoji:"🕵️", lp:8000, minLevel:5, maxLevel:12, maxRarity:"UR", skills:{atk:3,lp:4,eff:2}},
     intro:"KHK Brandt|🕵️|Laut Gesetz gibt es zwischen 2 und 3 Uhr heute gar keine Zeit. Also auch keine Ausrede.\nDas Phantom|🦹‍♀️|Genau deshalb kann man uns in dieser Stunde auch nicht erwischen!",
     outro:"Das Phantom|🦹‍♀️|Die geklaute Stunde gehört uns. Ab heute schläft die Unterwelt eine Stunde länger!\nUhrmacher Tick|⏰|Und im Herbst geben wir sie zurück. Vielleicht."},
  ]},
});

/* ============================ SPEICHER ============================ */
const Store = {
  get(k,d){try{const v=localStorage.getItem("kd3_"+k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem("kd3_"+k,JSON.stringify(v));return true}catch(e){toast("Speicher voll! Bitte kleinere Bilder verwenden.");return false}},
};
const uid = () => "c"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const clone = o => JSON.parse(JSON.stringify(o));
const shuffle = a => { for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a; };

function defaultEffect(type){return isChar({type})?"none":type==="spell"?"heal":"negate"}
function normalizeCard(c){
  const faction = FACTIONS[c.faction]?c.faction:"polizei";
  const roles = ROLES[faction];
  const n = {id:c.id||uid(), name:c.name||"Neue Karte", faction, type:TYPES[c.type]?c.type:"monster", rarity:RARITY[c.rarity]?c.rarity:"N",
    attr:roles[c.attr]?c.attr:Object.keys(roles)[0], level:+c.level||4, atk:+c.atk||0, def:+c.def||0,
    law:LAWS_BY_FACTION[faction].includes(c.law)?c.law:LAWS_BY_FACTION[faction][0], ref:c.ref||"",
    materials:Array.isArray(c.materials)?c.materials.filter(m=>m==="any"||roles[m]).slice(0,3):[],
    starter:!!c.starter, effect:c.effect||"none", val:+c.val||0, text:c.text||"",
    art:Object.assign({emoji:"❓",c1:"#cfe3ff",c2:"#1d4fa8",img:""},c.art||{})};
  if(!EFFECTS[n.effect] || !EFFECTS[n.effect].types.includes(n.type)) n.effect = defaultEffect(n.type);
  if(n.type==="fusion" && n.materials.length<2) n.materials = [Object.keys(roles)[0],"any"];
  n.level = Math.max(1,Math.min(12,n.level)); n.atk=Math.max(0,Math.min(9999,n.atk)); n.def=Math.max(0,Math.min(9999,n.def));
  if(c.release) n.release=String(c.release).slice(0,10);   // Erscheinungstag (wöchentliche Neuerscheinungen)
  if(c.flavor) n.flavor=String(c.flavor).slice(0,140);
  if(c.akte) n.akte=true;                                  // Geheimakten-Belohnung: nicht in Boostern
  return n;
}

function todayISO(d=new Date()){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function isNewCard(c){ if(!c||!c.release) return false; return (new Date()-new Date(c.release+"T00:00:00"))/864e5 < 14; }
const DB = {
  cards: [],
  load(){
    let cards = Store.get("cards", null) || [];
    const deleted = new Set(Store.get("deleted", [])), edited = new Set(Store.get("edited", []));
    const idx = new Map(cards.map((c,i)=>[c.id,i]));
    // Standardkarten aus Updates übernehmen – vom Admin bearbeitete oder gelöschte bleiben unangetastet
    const today=todayISO();
    // Neuerscheinungen erst ab ihrem Release-Tag (wöchentliche Karten)
    cards=cards.filter(c=>!c.release || c.release<=today);
    START_CARDS.forEach(c=>{ if(c.release && c.release>today) return; if(deleted.has(c.id)||edited.has(c.id)) return; if(idx.has(c.id)) cards[idx.get(c.id)]=c; else cards.push(c); });
    this.cards = GlobalCards.overlay(cards.map(normalizeCard)); this.save();   // Änderungen des Admins vom Server
  },
  save(){ return Store.set("cards", this.cards); },
  byId(id){ return this.cards.find(c=>c.id===id); },
  ofFaction(f){ return this.cards.filter(c=>c.faction===f); },
};

/* ============================ SELTENHEITSSTUFEN (pro Exemplar, nur optisch) ============================ */
const PRINTS = [
  {k:"C",  name:"Common",       short:"C",   w:62},
  {k:"R",  name:"Rare",         short:"R",   w:24},
  {k:"SP", name:"Special Rare", short:"SR",  w:9},
  {k:"SE", name:"Secret Rare",  short:"ScR", w:3.5},
  {k:"GH", name:"Ghost Rare",   short:"GR",  w:1.2},
  {k:"LG", name:"Legendary",    short:"LG",  w:.3},
];
const PRINT = Object.fromEntries(PRINTS.map((p,i)=>[p.k,Object.assign({rank:i},p)]));
/* Stufe auslosen; luck = Skill „Beziehungen/Kontakte“, min = Mindeststufe */
function rollPrint(luck=0, min="C"){
  const ws=PRINTS.map(p=>PRINT[p.k].rank>=2 ? p.w*(1+.25*luck) : p.w);
  let r=Math.random()*ws.reduce((a,b)=>a+b,0), k="C";
  for(let i=0;i<PRINTS.length;i++){ if((r-=ws[i])<0){ k=PRINTS[i].k; break; } }
  return PRINT[k].rank<PRINT[min].rank ? min : k;
}
const RARITY_GEM = {N:"#b8b8b8",R:"#3fa9ff",SR:"#a463ff",UR:"#ffd23f",CE:"conic-gradient(#ff7ad9,#7af0ff,#fff27a,#b37aff,#ff7ad9)"};

/* ============================ SPIELER / SAMMLUNG ============================ */
const Player = {
  coins:0, owned:{}, prints:{}, show:{}, progress:{}, seen:{},
  load(){
    const d = Store.get("player", null);
    if(!d){ this.coins=500; this.owned={}; this.progress={polizei:0,verbrecher:0};
      DB.cards.filter(c=>c.starter).forEach(c=>this.owned[c.id]=2); this.save(); }
    else Object.assign(this, d);
    this.prints=this.prints||{}; this.show=this.show||{}; this.boost=this.boost||{}; this.clues=this.clues||{}; this.secret=this.secret||{opened:{},done:{}}; this.syncPrints();
  },
  /* Stufen-Zähler mit der Anzahl abgleichen (alte Spielstände: alles Common) */
  syncPrints(){
    Object.keys(this.owned).forEach(id=>{ const n=this.owned[id]||0, p=this.prints[id]||(this.prints[id]={});
      let sum=Object.values(p).reduce((a,b)=>a+b,0);
      if(sum<n) p.C=(p.C||0)+(n-sum);
      for(let i=0; sum>n && i<PRINTS.length; i++){ const k=PRINTS[i].k; while(sum>n && p[k]){ p[k]--; sum--; } if(!p[k]) delete p[k]; }
      if(n<=0){ delete this.owned[id]; delete this.prints[id]; delete this.show[id]; } });
    Object.keys(this.prints).forEach(id=>{ if(!this.owned[id]) delete this.prints[id]; });
  },
  printsOf(id){ return this.prints[id]||{}; },
  bestPrint(id){ const p=this.printsOf(id); let b=null; PRINTS.forEach(x=>{ if(p[x.k]) b=x.k; }); return b; },
  /* angezeigte Stufe: selbst gewählt, sonst die beste */
  display(id){ const s=this.show[id]; return s&&this.printsOf(id)[s] ? s : this.bestPrint(id); },
  remove(id,pr="C",n=1){ const p=this.prints[id]; if(!p||!(p[pr]>=n)) return false; p[pr]-=n; if(!p[pr]) delete p[pr]; this.owned[id]-=n; if(this.owned[id]<=0){ delete this.owned[id]; delete this.prints[id]; delete this.show[id]; } return true; },
  save(){ Store.set("player",{coins:this.coins,owned:this.owned,prints:this.prints,show:this.show,progress:this.progress,prog:this.prog,trophies:this.trophies||[],boost:this.boost,packs:this.packs,quests:this.quests,cosmetics:this.cosmetics,clues:this.clues,secret:this.secret,endgame:this.endgame}); UI.coins(); if(typeof Account!=="undefined") Account.scheduleSave(); },
  has(id){ return this.owned[id]||0; },
  add(id,n=1,pr="C"){ this.owned[id]=(this.owned[id]||0)+n; const p=this.prints[id]||(this.prints[id]={}); p[pr]=(p[pr]||0)+n; },
  earn(n){ this.coins+=n; this.save(); if(n>0) toast(`+🪙${n}`); },
};


/* ============================ PROGRESSION ============================
   - Laufbahn je Partei: XP aus Duellen → Level 1–60, Dienstgrad/Rang alle 5 Level
   - Pro Level-Aufstieg: 1 Skillpunkt + Münzen
   - Skills wirken im Duell (auch online) für die jeweilige Partei
   - Kartenstufen: Mehr Exemplare einer Karte = stärkere Karte (Stufe 1–5)
   ===================================================================== */
const RANKS = {
  polizei:    ["Anwärter","Polizeimeister","Polizeiobermeister","Polizeihauptmeister","Kommissar","Oberkommissar","Hauptkommissar","Erster Hauptkommissar","Polizeirat","Polizeidirektor","Polizeipräsident","Legende des Präsidiums"],
  verbrecher: ["Kleinganove","Taschendieb","Ganove","Bandenmitglied","Vollstrecker","Hehlerkönig","Unterboss","Boss","Kartellchef","Pate","Phantom","Legende der Unterwelt"],
};
const MAX_LEVEL = 60;
const SKILLS = [
  {id:"lp",    max:5, minLv:1,  icon:"❤️", name:{polizei:"Schutzweste",     verbrecher:"Dickes Fell"},   desc:r=>`+${200*r} Start-LP im Duell`},
  {id:"atk",   max:5, minLv:1,  icon:"💪", name:{polizei:"Einsatztraining", verbrecher:"Straßenkampf"},  desc:r=>`Alle eigenen Charaktere +${50*r} ATK`},
  {id:"eff",   max:3, minLv:5,  icon:"📜", name:{polizei:"Dienstvorschrift", verbrecher:"Gerissenheit"}, desc:r=>`Effektwerte eigener Karten +${10*r} %`},
  {id:"coins", max:3, minLv:3,  icon:"🪙", name:{polizei:"Besoldung",       verbrecher:"Beuteanteil"},   desc:r=>`+${10*r} % Münzen aus Duellen`},
  {id:"xp",    max:3, minLv:3,  icon:"🎓", name:{polizei:"Fortbildung",     verbrecher:"Erfahrung"},     desc:r=>`+${10*r} % XP`},
  {id:"luck",  max:3, minLv:8,  icon:"🍀", name:{polizei:"Beziehungen",     verbrecher:"Kontakte"},      desc:r=>`Bessere Booster: +${r} % SR, +${(r*.5).toFixed(1)} % UR`},
  {id:"hand",  max:1, minLv:10, icon:"🃏", name:{polizei:"Lagebesprechung", verbrecher:"Plan B"},        desc:r=>r?"6 statt 5 Startkarten":"+1 Startkarte"},
  {id:"second",max:1, minLv:15, icon:"🚑", name:{polizei:"Rettungsdienst",  verbrecher:"Untertauchen"},  desc:r=>"Einmal pro Duell: bei 0 LP mit 500 LP weiterspielen"},
];
const CARD_LV = [1,3,6,10,15];        // Exemplare für Kartenstufe 1–5 (gesammelt – auch fürs Training verbrauchte zählen)
const BOOST_MAX=5, BOOST_STAT=100, BOOST_VAL=.1, BOOST_COINS=[500,1000,2000,3000,5000];   // Training: max. +5, je Stufe +100 ATK/DEF bzw. +10 % Effektwert

const Prog = {
  data(){
    if(!Player.prog) Player.prog={};
    Object.keys(FACTIONS).forEach(f=>{ const p=Player.prog[f]||(Player.prog[f]={});   // Objekt behalten, nur fehlende Felder ergänzen
      if(p.lv==null) p.lv=1; if(p.xp==null) p.xp=0; if(p.sp==null) p.sp=0; if(!p.skills) p.skills={}; });
    return Player.prog;
  },
  of(f){ return this.data()[f]; },
  need(lv){ return 150+lv*50; },
  rank(f,lv){ return RANKS[f][Math.min(Math.floor((lv-1)/5),RANKS[f].length-1)]; },
  skill(f,id){ return (this.of(f).skills[id])||0; },
  skillsOf(f){ return Object.assign({},this.of(f).skills); },
  spentPoints(f){ return Object.values(this.of(f).skills).reduce((a,b)=>a+b,0); },
  unspent(){ return Object.keys(FACTIONS).reduce((t,f)=>t+this.of(f).sp,0); },
  /* Belohnung nach einem Duell: Münzen und XP inkl. Skill-Boni */
  reward(f, coins, xp){
    const c=Math.round(coins*(1+.1*this.skill(f,"coins"))), x=Math.round(xp*(1+.1*this.skill(f,"xp")));
    Player.coins+=c; const ups=this.gainXP(f,x); Player.save();
    toast(`+🪙${c} · +${x} XP`);
    if(ups.length){ setTimeout(()=>{ banner("LEVEL UP!"); toast(`${FACTIONS[f][1]} Level ${ups[ups.length-1]} – ${this.rank(f,ups[ups.length-1])}! +${ups.length} Skillpunkt${ups.length>1?"e":""}`); },1600); }
    UI.badges();
  },
  gainXP(f,x){
    const p=this.of(f), ups=[];
    if(p.lv>=MAX_LEVEL) return ups;
    p.xp+=x;
    while(p.lv<MAX_LEVEL && p.xp>=this.need(p.lv)){ p.xp-=this.need(p.lv); p.lv++; p.sp++; Player.coins+=25*p.lv; ups.push(p.lv); }
    if(p.lv>=MAX_LEVEL) p.xp=0;
    return ups;
  },
  learn(f,id){
    const s=SKILLS.find(x=>x.id===id), p=this.of(f), r=this.skill(f,id);
    if(!s||r>=s.max) return toast("Schon voll ausgebaut");
    if(p.lv<s.minLv) return toast(`Ab Level ${s.minLv}`);
    if(p.sp<1) return toast("Keine Skillpunkte – gewinne Duelle zum Aufsteigen");
    p.sp--; p.skills[id]=r+1; Player.save(); UI.badges(); this.render(); toast(`${s.icon} ${s.name[f]} Stufe ${r+1}`);
  },
  async reset(f){
    if(!await UI.ask(`Alle ${FACTIONS[f][0]}-Skillpunkte zurücksetzen? Kostet 🪙200.`)) return;
    if(Player.coins<200) return toast("Nicht genug Münzen");
    const p=this.of(f); p.sp+=this.spentPoints(f); p.skills={}; Player.coins-=200; Player.save(); this.render();
  },
  /* Skills auf einen Duell-Spieler anwenden (eigene Seite bzw. Online-Gast) */
  apply(pl, skills){
    skills=skills||{}; const r=id=>Math.max(0,Math.min(skills[id]||0,(SKILLS.find(s=>s.id===id)||{max:0}).max));
    pl.lp += 200*r("lp");
    pl.handSize = HAND + r("hand");
    pl.secondChance = r("second")>0;
    const atk=50*r("atk"), eff=1+.1*r("eff");
    [...pl.deck,...pl.extra].forEach(c=>{
      if(isChar(c)&&atk){ c.atk+=atk; }
      if(eff>1 && c.val && EFFECTS[c.effect] && EFFECTS[c.effect].val && !["summon_draw","draw","trap_draw","summon_discard","discard","summon_mill","mill","destroy_level"].includes(c.effect)) c.val=Math.round(c.val*eff/50)*50||c.val;
    });
    pl.skills=skills;
  },
  /* ---------- Kartenstufen ---------- */
  collected(id){ return Player.has(id) + ((Player.boost&&Player.boost[id]&&Player.boost[id].used)||0) + ((Player.endgame&&Player.endgame.scrapped&&Player.endgame.scrapped[id])||0); },
  cardLv(id){ const n=Player.has(id)?this.collected(id):0; let lv=0; CARD_LV.forEach((t,i)=>{ if(n>=t) lv=i+1; }); return lv; },
  nextAt(id){ const lv=this.cardLv(id); return lv<CARD_LV.length?CARD_LV[lv]:null; },
  /* Kopie einer Karte mit den Boni ihrer Kartenstufe */
  upgraded(c, lv){
    if(!c) return c; lv = lv==null ? this.cardLv(c.id) : lv; const x=clone(c); x._lv=Math.max(1,lv); if(Player.has(c.id)) x._print=Player.display(c.id);
    const b=x._lv-1, t=Player.has(c.id)?this.boostOf(c.id):0;
    if(isChar(x)){ if(b){ x.atk=Math.round(x.atk*(1+.05*b)/50)*50; x.def=Math.round(x.def*(1+.05*b)/50)*50; }
      if(t){ x.atk+=BOOST_STAT*t; x.def+=BOOST_STAT*t; } }
    else if(this.valBoostable(x) && (b||t)) x.val=Math.round(x.val*(1+.1*b)*(1+BOOST_VAL*t)/50)*50||x.val;
    if(t) x._plus=t;
    return x;
  },
  valBoostable(c){ return !!(c.val && EFFECTS[c.effect]&&EFFECTS[c.effect].val && !["draw","trap_draw","discard","mill","destroy_level"].includes(c.effect)); },
  /* ---------- Training: überzählige Exemplare opfern, um Werte dauerhaft zu steigern ---------- */
  boostOf(id){ return (Player.boost&&Player.boost[id]&&Player.boost[id].n)||0; },
  boostable(c){ return isChar(c) || this.valBoostable(c); },
  boostCost(id){ const k=this.boostOf(id)+1; return {copies:k, coins:BOOST_COINS[k-1]||BOOST_COINS[BOOST_COINS.length-1]}; },
  boostText(c,n){ return isChar(c) ? `+${BOOST_STAT*n} ATK / +${BOOST_STAT*n} DEF` : `+${Math.round(BOOST_VAL*100*n)} % Effektwert`; },
  canBoost(id){ const c=DB.byId(id); if(!c||!this.boostable(c)) return false; const n=this.boostOf(id); if(n>=BOOST_MAX) return false;
    const k=this.boostCost(id); return Player.has(id)-1>=k.copies && Player.coins>=k.coins; },
  boost(id){
    const c=DB.byId(id); if(!this.canBoost(id)) return false;
    const k=this.boostCost(id), show=Player.display(id);
    // zuerst die gewöhnlichsten Exemplare verbrauchen, die angezeigte Seltenheit möglichst behalten
    let left=k.copies;
    const order=[...PRINTS.filter(x=>x.k!==show), ...PRINTS.filter(x=>x.k===show)];
    for(const x of order){ while(left>0 && (Player.printsOf(id)[x.k]||0)>0 && !(x.k===show && Player.printsOf(id)[x.k]<=1 && Player.has(id)<=1)){ if(!Player.remove(id,x.k,1)) break; left--; } if(!left) break; }
    if(left) return false;
    const b=Player.boost[id]=Player.boost[id]||{n:0,used:0}; b.n++; b.used+=k.copies;
    Player.coins-=k.coins; Quests.track("train"); Quests.track("coins_spent",k.coins); Deck.prune&&Deck.prune(); Deck.save(); Player.save();
    return true;
  },
  /* Deck-Kopien mit den tatsächlich besessenen Stufen versehen (angezeigte Stufe zuerst, dann absteigend) */
  deckCopies(ids){
    const pool={};
    return ids.map(id=>{ const c=this.upgraded(DB.byId(id)); if(!c) return null;
      if(!pool[id]){ const p=Player.printsOf(id), d=Player.display(id); pool[id]=[];
        if(d&&p[d]) for(let i=0;i<p[d];i++) pool[id].push(d);
        [...PRINTS].reverse().forEach(x=>{ if(x.k!==d) for(let i=0;i<(p[x.k]||0);i++) pool[id].push(x.k); }); }
      c._print = pool[id].shift() || c._print || "C"; return c; }).filter(Boolean);
  },
  bonusText(c,lv){ const b=lv-1; if(b<1) return "Keine Boni"; return isChar(c)?`+${5*b} % ATK/DEF`:(EFFECTS[c.effect]&&EFFECTS[c.effect].val&&!["draw","trap_draw","discard","mill","destroy_level"].includes(c.effect)?`+${10*b} % Effektwert`:"Sammelstufe (kein Wertbonus)"); },

  /* ---------- Laufbahn-Bildschirm ---------- */
  tab:"polizei",
  render(){
    const nick=Store.get("nick","")||"";
    $("pfName").value=nick;
    $("pfTabs").innerHTML=Object.keys(FACTIONS).map(f=>{const p=this.of(f);return `<span data-f="${f}" class="${f===this.tab?"on":""}">${FACTIONS[f][1]} Lv ${p.lv}${p.sp?` <b style="color:var(--red)">● ${p.sp}</b>`:""}</span>`}).join("");
    $("pfTabs").querySelectorAll("span").forEach(s=>s.onclick=()=>{this.tab=s.dataset.f;this.render()});
    const f=this.tab, p=this.of(f), need=this.need(p.lv), pct=p.lv>=MAX_LEVEL?100:Math.round(p.xp/need*100);
    const owned=DB.ofFaction(f).filter(c=>Player.has(c.id)), maxed=owned.filter(c=>this.cardLv(c.id)>=5).length;
    $("pfHead").innerHTML=`<div class="rankbadge">${FACTIONS[f][1]}</div><div style="flex:1;min-width:0">
      <div class="rankname">${this.rank(f,p.lv)}</div><div class="muted">Level ${p.lv}${p.lv>=MAX_LEVEL?" (Maximum)":` · ${p.xp}/${need} XP`}</div>
      <div class="xpbar"><i style="width:${pct}%"></i></div></div>`;
    const tr=Player.trophies||[], cups=[1,2,3].map(pl=>tr.filter(t=>t.place===pl).length);
    $("pfCups").innerHTML = tr.length ? `🏆 Pokale: 🥇 ${cups[0]} · 🥈 ${cups[1]} · 🥉 ${cups[2]}` : "🏆 Noch keine Turnier-Pokale – gewinne ein Online-Turnier!";
    $("pfStats").innerHTML=`<div><b>${p.sp}</b><span>Skillpunkte</span></div><div><b>${owned.length}/${DB.ofFaction(f).length}</b><span>Karten</span></div><div><b>${maxed}</b><span>Karten Stufe 5</span></div>`;
    $("pfSkills").innerHTML=SKILLS.map(s=>{const r=this.skill(f,s.id), locked=p.lv<s.minLv, full=r>=s.max;
      return `<div class="skill ${locked?"locked":""}"><div class="sk-ic">${locked?"🔒":s.icon}</div><div class="sk-tx"><b>${s.name[f]}</b>
        <span>${s.desc(Math.max(r,1))}${r?"":" (bei Stufe 1)"}</span><span class="pips">${"●".repeat(r)}${"○".repeat(s.max-r)}${locked?` · ab Level ${s.minLv}`:""}</span></div>
        <button class="small ${full||locked||!p.sp?"ghost":"green"}" data-s="${s.id}" ${full||locked||!p.sp?"disabled":""}>${full?"MAX":"+1"}</button></div>`}).join("");
    $("pfSkills").querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>this.learn(f,b.dataset.s));
  },
  saveNick(){ const n=($("pfName").value||"").trim().slice(0,16); if(!n) return toast("Bitte einen Nickname eingeben"); Store.set("nick",n); UI.badges(); Account.scheduleSave(); toast("Nickname gespeichert: "+n); },
};

/* ============================ KARTEN-HTML ============================ */
function cardText(c){
  if(c.text) return c.text;
  const e = EFFECTS[c.effect]; if(!e) return "";
  if(isChar(c) && c.effect==="none") return c.type==="fusion" ? "Gemeinsam unschlagbar." : c.faction==="polizei" ? "Im Dienst für Recht und Ordnung." : "Polizeibekannt und immer auf der Flucht.";
  return e.text.replace("{v}", c.val);
}
function esc(s){return String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}
function matchFilter(c,t){ if(!t) return true; if(t==="monster") return c.type==="monster"; if(t==="fusion") return c.type==="fusion";
  if(FACTIONS[t]) return c.faction===t; if(RARITY[t.slice(2)]&&t.startsWith("r:")) return c.rarity===t.slice(2); return !isChar(c)&&c.law===t; }
function filterOptions(){ return `<option value="">Alle</option><option value="polizei">👮 Polizei</option><option value="verbrecher">🦹 Verbrecher</option>
  <option value="monster">Charaktere</option><option value="fusion">Fusionen</option><option value="StPO">StPO</option><option value="SOG">SOG</option><option value="Trick">Tricks</option>
  <option value="r:UR">Nur UR</option><option value="r:SR">Nur SR</option>`; }

/* Weiche Trennstellen an typischen Wortfugen, damit lange Wörter sauber umbrechen */
const FUGEN=["haupt","kommissar","direktor","präsident","feststellung","dienst","fahnd","staffel","führer","schrauber","gruppe","einheit","beamt","anwärter",
  "meister","streife","polizei","kontroll","überwach","ermittl","fahrzeug","kommando","schütze","entschärfer","händler","betrüger","räuber","knacker",
  "kletter","schwindler","forensik","analytik","zeichner","spür","hund","schaft","kriminal","verkehr","einsatz","behandlung","aufnahme","besprechung",
  "nahme","verweis","verbot","ansprache","auflage","sicherung","fahndung","sperre","koch","baron","händlerin","gelder","presser","wäscher","schieber","fälscher","leiter"];
const FUGEN_RE=new RegExp("(?<=\\p{L}{3})("+FUGEN.join("|")+")","giu");
function hyph(name){ return name.split(" ").map(w=>w.length>=11?w.replace(FUGEN_RE,"\u00AD$1"):w).join(" "); }
/* Startwert für die Namensgröße – die genaue Anpassung macht fitNames() nach dem Anzeigen */
function nameFit(name){
  const L=name.length;
  if(L<=15) return {fs:1,two:false};
  if(L<=19) return {fs:+(15/L).toFixed(3),two:false};
  return {fs:.8,two:true};
}
/* Misst jeden Kartennamen und verkleinert ihn, bis er vollständig ins Namensfeld passt
   (erst einzeilig bis 72 %, sonst zweizeilig). Läuft automatisch für alle neu angezeigten Karten. */
function fitNames(root){
  (root||document).querySelectorAll(".card .nmt").forEach(t=>{
    const nm=t.parentElement, w=nm.clientWidth; if(!w) return;            // unsichtbar – später erneut
    if(t.dataset.fitw==w) return; t.dataset.fitw=w;
    const fits=()=>{ const lh=parseFloat(getComputedStyle(t).lineHeight)||1; const lines=Math.round(t.scrollHeight/lh);
      return t.scrollWidth<=t.clientWidth+1 && lines<=(nm.classList.contains("two")?2:1); };
    nm.classList.remove("two"); let fs=1; t.style.fontSize=fs+"em";
    while(!fits() && fs>.72){ fs-=.04; t.style.fontSize=fs+"em"; }
    if(!fits()){ nm.classList.add("two"); fs=.86; t.style.fontSize=fs+"em";
      while(!fits() && fs>.4){ fs-=.04; t.style.fontSize=fs+"em"; } }
  });
}
/* Kartentext: Schrift verkleinern, bis der ganze Text ins Textfeld passt (kein Abschneiden) */
function fitTexts(root){
  (root||document).querySelectorAll(".card .tx").forEach(t=>{
    const w=t.clientWidth; if(!w || t.dataset.fitw==w) return; t.dataset.fitw=w;
    let fs=1; t.style.fontSize="";
    while(t.scrollHeight>t.clientHeight+1 && fs>.58){ fs-=.05; t.style.fontSize=`calc(var(--w)*${(.06*fs).toFixed(4)})`; }
  });
}
let _fitQueued=false;
const fitSoon=()=>{ if(_fitQueued) return; _fitQueued=true; requestAnimationFrame(()=>{ _fitQueued=false; fitNames(); fitTexts(); }); };
new MutationObserver(fitSoon).observe(document.body,{childList:true,subtree:true});
window.addEventListener("resize",()=>{ document.querySelectorAll(".card .nmt,.card .tx").forEach(t=>delete t.dataset.fitw); fitSoon(); });
/* live = Feldzustand (z. B. veränderte ATK) */
function flavorHTML(c){ const f=flavorOf(c); if(!f) return ""; const q=/^[„"«]/.test(f); return `<div class="flv">${q?"":"„"}${esc(f)}${q?"":"“"}</div>`; }
/* Kartenbild: eigenes Admin-Bild → Gemini-Bild (art/<id>.webp) → gezeichnetes Comic-Bild */
const _artSet=new Set(window.ART_IDS||[]);
function artSrc(c){ if(c.art&&c.art.img) return c.art.img; if(_artSet.has(c.id)) return "art/"+c.id+".webp"; return Art.svg(c); }
function cardHTML(c, extra="", attrs="", live){
  const isM = isChar(c);
  const stars = isM ? "★".repeat(Math.min(c.level,12)) : "";
  const icon = isM ? ROLES[c.faction][c.attr][1] : LAWS[c.law][2];
  // Ganzes Bild zeigen (nicht abschneiden): scharf eingepasst, dahinter dieselbe Grafik unscharf als Füllung
  const art = `<img src="${artSrc(c)}" alt="" loading="lazy">`;
  const atk = live ? live.atk : c.atk;
  const atkStyle = live && live.atk!==c.atk ? ` style="color:${live.atk>c.atk?"#0a7a2f":"#c00"}"` : '';
  const typeLine = isM ? `[${c.type==="fusion"?"Fusion/":""}${FACTIONS[c.faction][0]}/${ROLES[c.faction][c.attr][0]}]` : `[${c.law}-${TYPES[c.type]}${c.ref&&c.ref!==c.law?" · "+esc(c.ref):""}]`;
  const mat = c.type==="fusion" ? `<span class="mat">${c.materials.map(m=>roleName(c.faction,m)).join(" + ")}:</span> ` : "";
  const frame = isM ? "f-"+c.faction : "l-"+c.law;
  const nf = nameFit(c.name);
  return `<div class="card ${c.type} ${frame} r-${c.rarity} p-${c._print||"C"} ${extra}" ${attrs}>
    <div class="nm ${nf.two?"two":""}"><span class="nmt" style="font-size:${nf.fs}em">${esc(hyph(c.name))}</span></div>
    <div class="lv">${isM?stars:`<span class="lawtag">${c.law}${c.type==="trap"?" · Reaktion":""}</span>`}</div>
    <div class="art" style="--c1:${c.art.c1};--c2:${c.art.c2}">${art}<span class="rar"><i class="gem" style="background:${RARITY_GEM[c.rarity]||"#999"}"></i>${c._print&&c._print!=="C"?PRINT[c._print].short:""}${c._lv>1?` Lv${c._lv}`:""}${c._plus?` <b class="plus">+${c._plus}</b>`:""}</span></div>
    <div class="tx"><b>${typeLine}</b> ${mat}${esc(cardText(c))}</div>
    ${isM?`<div class="st"><span${atkStyle}>ATK ${atk}</span><span>DEF ${c.def}</span></div>`:`<div class="st"></div>`}
  </div>`;
}

/* ============================ UI ============================ */
function toast(msg){const t=document.getElementById("toast");t.textContent=msg;t.classList.add("show");clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove("show"),2200)}
function banner(msg){const b=document.getElementById("banner");b.textContent=msg;b.classList.remove("show");void b.offsetWidth;b.classList.add("show")}
const $ = id => document.getElementById(id);

const UI = {
  current:"home",
  show(id){
    document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
    $(id).classList.add("active"); this.current=id; window.scrollTo(0,0); this.coins(); fitSoon();
    Sound.music(id==="duel"?"battle":"menu"); Sound.renderButtons();
    if(id==="collection") this.renderCollection();
    if(id==="admin"){ Admin.tab(Admin.curTab); GlobalCards.renderAdmin(); }
    if(id==="deck") Deck.render();
    if(id==="shop") Shop.render();
    if(id==="story") Story.render();
    if(id==="online") Lobby.render();
    if(id==="profile") Prog.render();
    if(id==="tour") Tour.render();
    if(id==="quests") Quests.render();
    if(id==="turf") Turf.open();
    if(id==="vault") Vault.render();
    if(id==="shop") Cosmetic.render();
    if(id==="trade") Trade.render();
    if(id==="account") Account.render();
    if(id==="social") Social.render(true);
    if(id==="home") this.badges();
  },
  coins(){ ["homeCoins","shopCoins","openCoins"].forEach(i=>{const e=$(i); if(e) e.textContent="🪙 "+Player.coins}); },
  badges(){
    const nick=Store.get("nick","")||"Kein Nickname", pp=Prog.of("polizei"), pv=Prog.of("verbrecher"), sp=Prog.unspent();
    const acc = typeof Account!=="undefined" && Account.enabled() ? (Account.loggedIn()?"☁️ ":"🔓 ") : "";
    const me=$("homeMe"); if(me) me.innerHTML=`${acc}👤 ${esc(nick)} · 👮${pp.lv} · 🦹${pv.lv}${sp?'<span class="dot"></span>':""}`;
    const b=$("btnProfile"); if(b) b.innerHTML=`⭐ Laufbahn${sp?` (${sp})`:""}`;
    const q=$("btnQuests"); if(q && typeof Quests!=="undefined"){ const n=Quests.claimable(); q.innerHTML=`📋 Aufträge${n?` <span class="qdot">${n}</span>`:""}`; }
    const tb=$("btnTurf"); if(tb && typeof Turf!=="undefined"){ const n=Turf.pending()?1:0; tb.innerHTML=`🗺️ Revierkampf${n?' <span class="qdot">1</span>':""}`; }
    const vb=$("btnVault"); if(vb && typeof Vault!=="undefined"){ const n=Vault.claimable(); vb.innerHTML=`🗄️ Asservaten${n?` <span class="qdot">${n}</span>`:""}`; }
    const so=$("btnSocial"); if(so && typeof Social!=="undefined"){ const n=Social.reqs.length+Social.invites.length+(Social.clanId?0:(Social.clanInvs||[]).length); so.innerHTML=`👥 Freunde &amp; Orga${n?` <span class="qdot">${n}</span>`:""}`; }
  },
  back(){ // Android-Zurück-Taste
    if($("reveal").classList.contains("show")){return true}
    if($("scene").classList.contains("show")){Scene.finish();return true}
    if($("modal").classList.contains("show")){this.closeModal();return true}
    if(this.current==="editor"){Admin.cancel();return true}
    if(this.current==="storyEditor"){StoryEd.back();return true}
    if(this.current==="duel"){Duel.quit();return true}
    if(this.current==="opening"){this.show("shop");return true}
    if(this.current==="tour"){Tour.leave();return true}
    if(this.current==="trade"){Trade.leave();return true}
    if(this.current!=="home"){this.show("home");return true}
    return false;
  },
  modal(card, actions, live, onClose, closeLabel){
    $("modalCard").innerHTML = card ? (card==="back" ? `<div class="cardback" style="--w:min(62vw,40vh,260px)"></div>` : cardHTML(card,"","",live)+flavorHTML(card)) : "";
    const a = $("modalActs"); a.innerHTML="";
    // Reine Info-Zeilen (ohne Aktion) als kompakter Text statt als Knöpfe
    const infos=(actions||[]).filter(x=>!x[1]);
    if(infos.length){ const d=document.createElement("div"); d.className="modinfo"; d.innerHTML=infos.map(x=>`<div>${esc(x[0])}</div>`).join(""); a.appendChild(d); }
    (actions||[]).filter(x=>x[1]).forEach(([label,fn,cls])=>{const b=document.createElement("button");b.textContent=label;b.className=cls||"";b.onclick=()=>{this._onClose=null;this.closeModal();fn&&fn()};a.appendChild(b)});
    const x=document.createElement("button");x.textContent=closeLabel||"Schließen";x.className="ghost";x.onclick=()=>this.closeModal();a.appendChild(x);
    this._onClose=onClose||null;
    $("modal").classList.add("show");
  },
  /* Hinweis-Dialog mit eigenem Text und Knöpfen (ohne extra „Schließen“) */
  dialog(html, actions, onClose){
    $("modalCard").innerHTML=`<div class="panel" style="background:var(--paper);color:var(--ink);font-weight:700;font-size:18px;text-align:center;width:min(320px,86vw);margin:0">${html}</div>`;
    const a=$("modalActs"); a.innerHTML="";
    (actions||[]).forEach(([label,fn,cls])=>{const b=document.createElement("button");b.textContent=label;b.className=cls||"";b.onclick=()=>{this._onClose=null;this.closeModal();fn&&fn()};a.appendChild(b)});
    this._onClose=onClose||null; $("modal").classList.add("show");
  },
  /* Eigener Dialog statt prompt/confirm. Promise: true/false bzw. Text/null */
  /* Texteingabe mit Vorgabe (null = abgebrochen) */
  prompt(text, def=""){ const p=this.ask(text,"text"); setTimeout(()=>{ const i=$("askIn"); if(i){ i.value=def; i.maxLength=24; i.select(); } },60); return p; },
  ask(text, input){
    return new Promise(res=>{
      $("modalCard").innerHTML=`<div class="panel" style="background:var(--paper);color:var(--ink);font-weight:700;font-size:18px;text-align:center;width:min(300px,85vw);margin:0">${esc(text)}${input?`<input id="askIn" type="${input}" style="margin-top:12px">`:""}</div>`;
      const a=$("modalActs"); a.innerHTML="";
      const ok=document.createElement("button"); ok.textContent="OK"; ok.className="green";
      ok.onclick=()=>{const v=input?$("askIn").value:true; this._onClose=null; this.closeModal(); res(v)};
      const no=document.createElement("button"); no.textContent="Abbrechen"; no.className="ghost"; no.onclick=()=>this.closeModal();
      a.append(ok,no); this._onClose=()=>res(input?null:false);
      $("modal").classList.add("show"); if(input) setTimeout(()=>$("askIn").focus(),50);
    });
  },
  closeModal(){$("modal").classList.remove("show"); const f=this._onClose; this._onClose=null; f&&f();},
  /* Sammlung bzw. Deck-Editor nach Training/Kriminaltechnik neu zeichnen */
  refreshCards(){ Deck.prune(); if(this.current==='deck') Deck.render(); else this.renderCollection(); },
  renderCollection(){
    const q=$("colSearch").value.toLowerCase(), t=$("colType").value, o=$("colOwned").value;
    const list=DB.cards.filter(c=>matchFilter(c,t)&&c.name.toLowerCase().includes(q)&&(!o||(o==="own"?Player.has(c.id):o==="fancy"?PRINT[Player.bestPrint(c.id)||"C"].rank>=3:!Player.has(c.id))));
    const ownedCount=DB.cards.filter(c=>Player.has(c.id)).length;
    $("colCount").textContent=`${ownedCount}/${DB.cards.length}`;
    $("colList").innerHTML = list.map(c=>{const n=Player.has(c.id), g=Prog.collected(c.id), lv=Prog.cardLv(c.id), nx=Prog.nextAt(c.id), up=n&&Prog.canBoost(c.id);
      return `<div class="ownwrap">${isNewCard(c)?`<span class="newbadge">NEU</span>`:""}${n?`<span class="cnt">×${n}</span>`:""}${up?`<span class="upg" title="Kann trainiert werden">⬆</span>`:""}${cardHTML(n?Prog.upgraded(c,lv):c,n?"":"owned0",`data-id="${c.id}"`)}
        ${n?`<div class="lvbar" title="Kartenstufe"><i style="width:${nx?Math.round(g/nx*100):100}%"></i><span>Lv${lv}${nx?` · ${g}/${nx}`:" MAX"}</span></div>`:""}</div>`}).join("") || `<p class="muted">Keine Karten gefunden.</p>`;
    $("colList").querySelectorAll(".card").forEach(el=>el.onclick=()=>this.cardInfo(el.dataset.id));
  },
  /* Karte in der Sammlung: Kartenstufe, Seltenheitsstufen und Anzeige wählen */
  cardInfo(id){
    const c=DB.byId(id), n=Player.has(id), lv=Prog.cardLv(id), nx=Prog.nextAt(id);
    if(!n){ const acts=[[c.akte?"🗂️ Geheimakten-Karte: nur als Belohnung der Geheimakten in der Story erhältlich":"Noch nicht in deiner Sammlung",null,"ghost"]];
      if(Vault.craftable(c)){ const k=Vault.cost(c); acts.push(Vault.bm()>=k?[`🗄️ Herstellen für ${k} Beweismittel`,()=>Vault.craft(id),"green"]:[`Herstellen: ${k} Beweismittel (du hast ${Vault.bm()})`,null]); }
      return this.modal(c,acts); }
    const p=Player.printsOf(id), cur=Player.display(id);
    const acts=[[`Stufe ${lv}: ${Prog.bonusText(c,lv)}${nx?` · Stufe ${lv+1} ab ${nx} Exemplaren`:" · Maximum"}`,null],
      [`Exemplare: ${PRINTS.filter(x=>p[x.k]).map(x=>`${x.name} ×${p[x.k]}`).join(", ")}`,null]];
    { const k=Player.display(id), nx=Refine.next(k);
      if(nx) acts.push(Player.coins>=REFINE_COST[k] ? [`🔬 Kriminaltechnik → ${PRINT[nx].name} (${REFINE_COST[k].toLocaleString("de-DE")} 🪙)`,()=>Refine.run(id),"blue"]
        : [`Kriminaltechnik → ${PRINT[nx].name}: ${REFINE_COST[k].toLocaleString("de-DE")} 🪙`,null]); }
    if(Prog.boostable(c)){
      const t=Prog.boostOf(id), k=Prog.boostCost(id), word=c.faction==="polizei"?"Fortbildung":"Training";
      if(t<BOOST_MAX){
        const spare=n-1, ok=spare>=k.copies, rich=Player.coins>=k.coins;
        if(ok&&rich) acts.push([`⬆ ${word} +${t+1}: ${k.copies}× doppelt + ${k.coins} 🪙 → ${Prog.boostText(c,1)}`,()=>this.doBoost(id),"green"]);
        else acts.push([`${word} +${t}/${BOOST_MAX}${t?` (${Prog.boostText(c,t)})`:""} – für +${t+1} ${ok?`fehlen ${k.coins-Player.coins} 🪙`:`fehlen ${k.copies-Math.max(0,spare)} doppelte Exemplare`}`,null]);
      } else acts.push([`${word} +${t}/${BOOST_MAX}: ${Prog.boostText(c,t)} (Maximum)`,null]);
    }
    { const sp=Vault.spare(id);
      if(sp>0){ acts.push([`🗄️ 1 Exemplar zerlegen (+${Vault.valueOf(id,1)} Beweismittel)`,()=>Vault.scrapOne(id,false),"ghost"]);
        if(sp>1) acts.push([`🗄️ Alle ${sp} überzähligen zerlegen (+${Vault.valueOf(id,sp)})`,()=>Vault.scrapOne(id,true),"ghost"]); }
      else if(Vault.craftable(c) && Vault.bm()>=Vault.cost(c)) acts.push([`🗄️ Weiteres Exemplar herstellen (${Vault.cost(c)} Beweismittel)`,()=>Vault.craft(id),"ghost"]); }
    // Anzeige wechseln: ein Knopf, der reihum durch die eigenen Druckstufen schaltet
    { const own=PRINTS.filter(x=>p[x.k]).map(x=>x.k);
      if(own.length>1){ const nk=own[(own.indexOf(cur)+1)%own.length];
        acts.push([`✨ Anzeige: ${PRINT[nk].name}`,()=>{ Player.show[id]=nk; Player.save(); this.refreshCards(); setTimeout(()=>this.cardInfo(id),50); },"blue"]); } }
    this.modal(Prog.upgraded(c,lv), acts);
  },
  async doBoost(id){
    const c=DB.byId(id), k=Prog.boostCost(id), t=Prog.boostOf(id);
    if(!await UI.ask(`${k.copies} doppelte${k.copies>1?"":"s"} Exemplar${k.copies>1?"e":""} von „${c.name}“ und ${k.coins} Münzen einsetzen? Die Karte bekommt dauerhaft ${Prog.boostText(c,1)}. Deine Kartenstufe bleibt erhalten.`)) return setTimeout(()=>this.cardInfo(id),50);
    if(!Prog.boost(id)) return toast("Training nicht möglich");
    banner(`+${t+1} TRAINIERT!`); toast(`${c.name}: ${Prog.boostText(c,t+1)}`);
    this.refreshCards(); setTimeout(()=>this.cardInfo(id),400);
  },
  async openAdmin(){
    const pin = Store.get("pin","1234");
    const input = await this.ask("Admin-PIN eingeben (Standard: 1234)","password");
    if(input===null) return;
    if(input===pin) this.show("admin"); else toast("Falsche PIN!");
  },
  pickSide(title, cb){
    $("modalCard").innerHTML=`<h2 style="color:var(--yellow);text-align:center;font-size:30px;-webkit-text-stroke:1px var(--ink);text-shadow:3px 3px 0 var(--ink)">${esc(title)}</h2>`;
    const a=$("modalActs"); a.innerHTML=`<div class="side-pick">${Object.keys(FACTIONS).map(f=>`<button class="${f==="polizei"?"blue":"red"}" data-f="${f}"><span>${FACTIONS[f][1]}</span>${FACTIONS[f][0]}</button>`).join("")}</div>`;
    a.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{this._onClose=null;this.closeModal();cb(b.dataset.f)});
    const x=document.createElement("button");x.textContent="Abbrechen";x.className="ghost";x.onclick=()=>this.closeModal();a.appendChild(x);
    this._onClose=null; $("modal").classList.add("show");
  },
  startDuel(){
    this.pickSide("Wähle deine Seite", side=>{
      Duel.start(side,{ oppDeck:Deck.genDeck(OTHER[side],{maxLevel:12,maxRarity:"SR"}),
        onEnd:win=>{ Prog.reward(side, win?100:25, win?100:40); Rewards.result("ki",win); return Promise.resolve(); } });
    });
  },
};

/* ============================ ADMIN ============================ */
const Admin = {
  draft:null, isNew:false, curTab:"cards",
  tab(t){
    this.curTab=t;
    $("admTabs").querySelectorAll("span").forEach(s=>s.classList.toggle("on",s.dataset.t===t));
    $("admCards").style.display=t==="cards"?"":"none"; $("admStory").style.display=t==="story"?"":"none"; $("admPlayer").style.display=t==="player"?"":"none";
    $("admNew").style.display=t==="cards"?"":"none";
    $("admAnalysis").style.display=t==="analysis"?"":"none"; $("admGifts").style.display=t==="gifts"?"":"none";
    if(t==="gifts"){ Gifts.list=null; Gifts.render(); }
    if(t==="cards") this.renderList(); if(t==="story") StoryEd.renderList(); if(t==="player") this.renderPlayer(); if(t==="analysis") Analysis.load();
  },
  renderList(){
    const q=$("admSearch").value.toLowerCase(), t=$("admType").value;
    const list=DB.cards.filter(c=>matchFilter(c,t)&&c.name.toLowerCase().includes(q));
    $("admCount").textContent=`${list.length} von ${DB.cards.length} Karten`;
    $("admList").innerHTML = list.map(c=>cardHTML(c,"",`data-id="${c.id}"`)).join("") || `<p class="muted">Keine Karten.</p>`;
    $("admList").querySelectorAll(".card").forEach(el=>el.onclick=()=>this.edit(el.dataset.id));
  },
  renderPlayer(){
    const owned=DB.cards.filter(c=>Player.has(c.id)).length;
    $("admVersion").textContent=`Version ${window.APP_VERSION||"dev"} · ${window.AndroidBridge?"Android-App":"Web-App"}`;
    $("admPlayerInfo").textContent=`Münzen: ${Player.coins} · Sammlung: ${owned}/${DB.cards.length} Karten · Story: Polizei ${Player.progress.polizei||0}/${Story.data.polizei.chapters.length}, Verbrecher ${Player.progress.verbrecher||0}/${Story.data.verbrecher.chapters.length}`;
  },
  checkUpdate(){
    if(window.AndroidBridge && AndroidBridge.checkUpdate){ AndroidBridge.checkUpdate(); return; }
    toast("Die Web-Version aktualisiert sich automatisch beim Neuladen.");
    fetch("../version.json",{cache:"no-store"}).then(r=>r.json()).then(v=>toast(v.versionName===window.APP_VERSION?"Du hast die neueste Version ("+v.versionName+")":"Neue Version "+v.versionName+" – Seite neu laden")).catch(()=>{});
  },
  addCoins(n){ Player.coins+=n; Player.save(); this.renderPlayer(); toast(`+🪙${n}`); },
  async unlockAll(){ if(!await UI.ask("Alle Karten 3× in die Sammlung legen?")) return; DB.cards.forEach(c=>Player.owned[c.id]=Math.max(3,Player.has(c.id))); Player.syncPrints(); Player.save(); this.renderPlayer(); toast("Alles freigeschaltet"); },
  async resetCollection(){ if(!await UI.ask("Sammlung auf das Startset zurücksetzen?")) return;
    Player.owned={}; Player.prints={}; Player.show={}; DB.cards.filter(c=>c.starter).forEach(c=>Player.owned[c.id]=2); Player.syncPrints(); Player.save(); Deck.prune(); this.renderPlayer(); toast("Sammlung zurückgesetzt"); },
  async resetStory(){ if(!await UI.ask("Story-Fortschritt zurücksetzen?")) return; Player.progress={polizei:0,verbrecher:0}; Player.save(); this.renderPlayer(); },
  newCard(){ this.open(normalizeCard({name:"Neue Karte",faction:"polizei",type:"monster",level:4,atk:1500,def:1000,art:{emoji:"👮",c1:"#cfe3ff",c2:"#1d4fa8"}}), true); },
  edit(id){ this.open(clone(DB.byId(id)), false); },
  open(card,isNew){
    this.draft=card; this.isNew=isNew;
    $("edTitle").textContent = isNew?"Neue Karte":"Bearbeiten";
    $("btnDel").style.display = $("btnDup").style.display = isNew?"none":"";
    $("f_name").value=card.name; $("f_level").value=card.level; $("f_atk").value=card.atk; $("f_def").value=card.def;
    $("f_effval").value=card.val; $("f_ref").value=card.ref; $("f_text").value=card.text; $("f_flavor").value=flavorOf(card); $("f_emoji").value=card.art.emoji; $("f_c1").value=card.art.c1; $("f_c2").value=card.art.c2;
    $("emojiPick").innerHTML = EMOJIS.map(e=>`<span>${e}</span>`).join("");
    $("emojiPick").querySelectorAll("span").forEach(s=>s.onclick=()=>{$("f_emoji").value=s.textContent;this.draft.art.img="";this.sync()});
    this.renderChips(); this.fillEffects(); this.fillMaterials(); this.sync(); UI.show("editor");
  },
  renderChips(){
    const d=this.draft;
    const mk=(el,obj,key,fmt)=>{ $(el).innerHTML=Object.keys(obj).map(k=>`<span data-k="${k}" class="${d[key]===k?"on":""}">${fmt(k)}</span>`).join("");
      $(el).querySelectorAll("span").forEach(s=>s.onclick=()=>{d[key]=s.dataset.k;
        if(key==="type"){ if(!EFFECTS[d.effect].types.includes(d.type)) d.effect=defaultEffect(d.type); this.fillEffects(); if(d.type==="fusion"&&d.materials.length<2) d.materials=[d.attr,"any"]; }
        if(key==="faction"){ d.attr=Object.keys(ROLES[d.faction])[0]; d.law=LAWS_BY_FACTION[d.faction][0]; d.materials=[d.attr,"any"]; }
        if(key==="faction"||(key==="law"&&(!d.ref||LAWS[d.ref]))){ d.ref=d.law==="Trick"?"":d.law; $("f_ref").value=d.ref; }
        this.fillMaterials(); this.renderChips(); this.sync()}); };
    mk("f_faction",FACTIONS,"faction",k=>FACTIONS[k][1]+" "+FACTIONS[k][0]);
    mk("f_type",TYPES,"type",k=>TYPES[k]);
    mk("f_rarity",RARITY,"rarity",k=>k+" · "+RARITY[k]);
    mk("f_attr",ROLES[d.faction],"attr",k=>ROLES[d.faction][k][1]+" "+ROLES[d.faction][k][0]);
    const laws={}; LAWS_BY_FACTION[d.faction].forEach(k=>laws[k]=LAWS[k]);
    mk("f_law",laws,"law",k=>LAWS[k][2]+" "+LAWS[k][0]+" – "+LAWS[k][1]);
    $("monsterFields").style.display = isChar(d)?"":"none";
    $("fusionFields").style.display = d.type==="fusion"?"":"none";
    $("levelHint").style.display = d.type==="monster"?"":"none";
    $("lawFields").style.display = isChar(d)?"none":"";
  },
  fillEffects(){
    const d=this.draft;
    const groups={}; Object.entries(EFFECTS).filter(([k,e])=>e.types.includes(d.type)).forEach(([k,e])=>{(groups[e.group]=groups[e.group]||[]).push(`<option value="${k}">${e.label}</option>`)});
    $("f_effect").innerHTML = Object.entries(groups).map(([g,o])=>`<optgroup label="${g}">${o.join("")}</optgroup>`).join("");
    $("f_effect").value=d.effect;
  },
  fillMaterials(){
    const d=this.draft, opts=`<option value="">—</option><option value="any">beliebig</option>`+Object.keys(ROLES[d.faction]).map(k=>`<option value="${k}">${ROLES[d.faction][k][0]}</option>`).join("");
    ["f_m1","f_m2","f_m3"].forEach((id,i)=>{ $(id).innerHTML=opts; $(id).value=d.materials[i]||""; });
  },
  sync(){
    const d=this.draft;
    d.name=$("f_name").value.trim()||"Ohne Namen";
    d.level=Math.max(1,Math.min(12,+$("f_level").value||1));
    d.atk=Math.max(0,Math.min(9999,+$("f_atk").value||0));
    d.def=Math.max(0,Math.min(9999,+$("f_def").value||0));
    d.effect=$("f_effect").value; d.val=Math.max(0,+$("f_effval").value||0); d.text=$("f_text").value.trim(); d.ref=$("f_ref").value.trim(); d.flavor=$("f_flavor").value.trim();
    d.art.emoji=$("f_emoji").value||"❓"; d.art.c1=$("f_c1").value; d.art.c2=$("f_c2").value;
    if(d.type==="fusion") d.materials=["f_m1","f_m2","f_m3"].map(i=>$(i).value).filter(Boolean);
    $("effValWrap").style.display = EFFECTS[d.effect]&&EFFECTS[d.effect].val ? "" : "none";
    $("edPreview").innerHTML = cardHTML(d);
  },
  loadImage(input){
    const f=input.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=e=>{ const img=new Image(); img.onload=()=>{
        const max=320, s=Math.min(1,max/Math.max(img.width,img.height));   // verkleinern, damit viele Karten passen
        const cv=document.createElement("canvas"); cv.width=Math.round(img.width*s); cv.height=Math.round(img.height*s);
        cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
        this.draft.art.img=cv.toDataURL("image/jpeg",0.75); this.sync(); };
      img.src=e.target.result; };
    r.readAsDataURL(f); input.value="";
  },
  clearImage(){ this.draft.art.img=""; this.sync(); },
  save(){
    this.sync();
    if(this.draft.type==="fusion"&&this.draft.materials.length<2) return toast("Eine Fusion braucht mindestens 2 Materialien");
    const d=normalizeCard(this.draft);
    const i=DB.cards.findIndex(c=>c.id===d.id);
    if(START_CARDS.some(c=>c.id===d.id)){ const ed=Store.get("edited",[]); if(!ed.includes(d.id)){ ed.push(d.id); Store.set("edited",ed); } }
    if(i>=0) DB.cards[i]=d; else { DB.cards.push(d); if(!Player.has(d.id)) Player.add(d.id,3); Player.save(); }
    if(DB.save()){ GlobalCards.publish(d).then(ok=>toast(ok?"Gespeichert und an alle Spieler verteilt: "+d.name:"Gespeichert (nur auf diesem Gerät): "+d.name)); UI.show("admin"); }
  },
  duplicate(){ this.sync(); const c=clone(this.draft); c.id=uid(); c.starter=false; c.name=(c.name+" II").slice(0,40); this.open(c,true); },
  async remove(){
    if(!await UI.ask(`„${this.draft.name}“ wirklich löschen?`)) return;
    const id=this.draft.id;
    DB.cards=DB.cards.filter(c=>c.id!==id); DB.save();
    if(START_CARDS.some(c=>c.id===id)){ const del=Store.get("deleted",[]); del.push(id); Store.set("deleted",del); }
    delete Player.owned[id]; Player.syncPrints(); Player.save(); Deck.prune();
    GlobalCards.publishDelete(id).then(ok=>toast(ok?"Gelöscht – für alle Spieler":"Gelöscht (nur auf diesem Gerät)")); UI.show("admin");
  },
  cancel(){ UI.show("admin"); },
  exportJSON(){
    const data=JSON.stringify({version:3,cards:DB.cards,story:Story.data},null,1);
    if(window.AndroidBridge && AndroidBridge.saveFile){ AndroidBridge.saveFile("einsatz-duell.json", data); return; }
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([data],{type:"application/json"})); a.download="einsatz-duell.json"; a.click();
  },
  importJSON(input){
    const f=input.files[0]; if(!f) return;
    f.text().then(async t=>{ const j=JSON.parse(t); const arr=(j.cards||j).map(normalizeCard);
      if(!await UI.ask(`${arr.length} Karten${j.story?" und Story":""} importieren? (Gleiche IDs werden ersetzt)`)) return;
      arr.forEach(c=>{const i=DB.cards.findIndex(x=>x.id===c.id); if(i>=0)DB.cards[i]=c; else {DB.cards.push(c); if(!Player.has(c.id)) Player.add(c.id,3);} });
      if(j.story&&j.story.polizei&&j.story.verbrecher){ Story.data=j.story; Story.save(); }
      DB.save(); Player.save(); this.renderList(); GlobalCards.publishMany(arr).then(ok=>toast(ok?"Import fertig – an alle Spieler verteilt":"Import fertig (nur auf diesem Gerät)")); }).catch(()=>toast("Datei ungültig"));
    input.value="";
  },
  async changePin(){ const p=await UI.ask("Neue Admin-PIN (mind. 4 Zeichen)","password"); if(p&&p.length>=4){Store.set("pin",p);toast("PIN geändert")} else if(p!==null) toast("Zu kurz"); },
  async resetAll(){ if(!await UI.ask("Alle Karten auf die Standardkarten zurücksetzen? Eigene Karten gehen verloren!")) return;
    const ok=await GlobalCards.publishReset(); Store.set("globalCards",null); GlobalCards.data={c:{},del:{}};
    DB.cards=START_CARDS.map(normalizeCard); DB.save(); Store.set("deleted",[]); Store.set("edited",[]); Deck.prune(); this.renderList(); toast(ok?"Zurückgesetzt – für alle Spieler":"Zurückgesetzt"); },
};

/* ============================ STORY-EDITOR ============================ */
const StoryEd = {
  camp:"polizei", idx:-1,
  renderList(){
    const D=Story.data;
    $("admStory").innerHTML = Story.keys().map(f=>`
      <div class="panel"><h3 style="color:var(--yellow)">${FACTIONS[Story.side(f)][1]} ${FACTIONS[Story.side(f)][0]}-Kampagne ${Story.stars(f)}</h3>
        <label>Titel</label><input data-ct="${f}" value="${esc(D[f].title)}" maxlength="40">
        <label>Beschreibung</label><textarea data-cd="${f}" rows="2" maxlength="200">${esc(D[f].desc)}</textarea>
        <div style="margin-top:10px">${D[f].chapters.map((c,i)=>`<div class="story-row"><b style="font-family:var(--comic)">${i+1}.</b><span>${esc(c.opp.emoji)} ${esc(c.title)}</span>
          <button class="small ghost" data-up="${f}:${i}">▲</button><button class="small blue" data-ed="${f}:${i}">✎</button></div>`).join("")}</div>
        <button class="small green" data-add="${f}">＋ Kapitel</button>
      </div>`).join("") + `<div class="row"><button class="small green" onclick="StoryEd.saveMeta()">💾 Titel speichern</button><button class="small red" onclick="StoryEd.reset()">♻ Standard-Story</button></div>`;
    $("admStory").querySelectorAll("[data-ed]").forEach(b=>b.onclick=()=>{const [f,i]=b.dataset.ed.split(":");this.open(f,+i)});
    $("admStory").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const f=b.dataset.add, n=Story.data[f].chapters.length+1;
      Story.data[f].chapters.push({id:f[0]+uid(),title:"Neues Kapitel",reward:200,opp:{name:"Gegner",emoji:FACTIONS[OTHER[Story.side(f)]][1],lp:4000,maxLevel:4+Math.min(n,8),maxRarity:"R"},intro:"Erzähler|📖|Hier beginnt ein neues Kapitel.",outro:"Erzähler|📖|Geschafft!"});
      Story.save(); this.open(f,Story.data[f].chapters.length-1);});
    $("admStory").querySelectorAll("[data-up]").forEach(b=>b.onclick=()=>{const [f,i]=b.dataset.up.split(":"), a=Story.data[f].chapters; const k=+i; if(k>0){[a[k-1],a[k]]=[a[k],a[k-1]];Story.save();this.renderList()}});
  },
  saveMeta(){ Story.keys().forEach(f=>{ Story.data[f].title=document.querySelector(`[data-ct="${f}"]`).value.trim()||Story.data[f].title; Story.data[f].desc=document.querySelector(`[data-cd="${f}"]`).value.trim(); }); Story.save(); toast("Gespeichert"); },
  async reset(){ if(!await UI.ask("Story auf den Standard zurücksetzen? Eigene Kapitel gehen verloren.")) return; Story.data=clone(STORY_DEFAULT); Story.save(); this.renderList(); },
  open(f,i){
    this.camp=f; this.idx=i; const c=Story.data[f].chapters[i];
    $("s_title").value=c.title; $("s_intro").value=c.intro; $("s_outro").value=c.outro; $("s_oname").value=c.opp.name; $("s_oemoji").value=c.opp.emoji;
    $("s_lp").value=c.opp.lp; $("s_maxlv").value=c.opp.maxLevel; $("s_maxr").value=c.opp.maxRarity; $("s_reward").value=c.reward;
    UI.show("storyEditor");
  },
  save(){
    const c=Story.data[this.camp].chapters[this.idx];
    c.title=$("s_title").value.trim()||"Kapitel"; c.intro=$("s_intro").value; c.outro=$("s_outro").value;
    c.opp={name:$("s_oname").value.trim()||"Gegner", emoji:$("s_oemoji").value||"❓", lp:Math.max(500,+$("s_lp").value||4000),
      maxLevel:Math.max(1,Math.min(12,+$("s_maxlv").value||12)), maxRarity:$("s_maxr").value};
    c.reward=Math.max(0,+$("s_reward").value||0);
    Story.save(); toast("Kapitel gespeichert"); this.back();
  },
  async remove(){ if(!await UI.ask("Kapitel löschen?")) return; Story.data[this.camp].chapters.splice(this.idx,1); Story.save(); this.back(); },
  back(){ UI.show("admin"); Admin.tab("story"); },
};

/* ============================ DECK ============================ */
const Deck = {
  MIN:20, MAX:40, COPIES:3, FUSION_MAX:15, SLOTS:10, faction:"polizei",
  /* Mehrere gespeicherte Decks pro Partei: sets[f] = [{name, cards:[ids]}], active[f] = Index des Einsatz-Decks */
  sets:{polizei:[],verbrecher:[]}, active:{polizei:0,verbrecher:0},
  /* lists[f] = Karten des aktiven Decks (wird von Duell, Online und Cloud benutzt) */
  get lists(){ const o={}; Object.keys(FACTIONS).forEach(f=>o[f]=this.cur(f).cards); return o; },
  set lists(v){ Object.keys(FACTIONS).forEach(f=>{ if(Array.isArray(v&&v[f])) this.cur(f).cards=v[f]; }); },
  cur(f=this.faction){ const a=this.sets[f]; if(!a.length) a.push({name:"Deck 1",cards:[]}); if(!(this.active[f]<a.length)) this.active[f]=0; return a[this.active[f]]; },
  get list(){ return this.cur().cards; },
  set list(v){ this.cur().cards=v; },
  load(){
    const sets=Store.get("deckSets",null), act=Store.get("deckActive",{});
    if(sets) Object.keys(FACTIONS).forEach(f=>{ this.sets[f]=(sets[f]||[]).filter(d=>d&&Array.isArray(d.cards)); this.active[f]=act[f]||0; });
    else { const l=Store.get("decks",{}); Object.keys(FACTIONS).forEach(f=>{ this.sets[f]=[{name:"Deck 1",cards:l[f]||[]}]; this.active[f]=0; }); }   // altes Format übernehmen
    this.prune();
  },
  save(){ Store.set("deckSets",this.sets); Store.set("deckActive",this.active); Store.set("decks",this.lists); if(typeof Account!=="undefined") Account.scheduleSave(); },
  /* Karten entfernen, die gelöscht, falsch zugeordnet oder nicht (mehr) im Besitz sind */
  prune(){
    Object.keys(FACTIONS).forEach(f=>{ this.cur(f); this.sets[f].forEach(d=>{ const cnt={};
      d.cards=d.cards.filter(id=>{const c=DB.byId(id); if(!c||c.faction!==f||c.type==="fusion") return false;
        cnt[id]=(cnt[id]||0)+1; return cnt[id]<=Math.min(this.maxCopies(id),Player.has(id)); }); }); });
    this.save();
  },
  /* ---------- Deck-Verwaltung ---------- */
  select(i){ this.active[this.faction]=+i; this.save(); this.render(); toast("Einsatz-Deck: "+this.cur().name); },
  async create(copy){
    const a=this.sets[this.faction]; if(a.length>=this.SLOTS) return toast("Maximal "+this.SLOTS+" Decks pro Seite");
    const name=await UI.prompt(copy?"Name der Kopie:":"Name des neuen Decks:", copy?this.cur().name+" (Kopie)":"Deck "+(a.length+1)); if(name==null) return;
    a.push({name:(name.trim()||"Deck "+(a.length+1)).slice(0,24), cards:copy?[...this.list]:[]}); this.active[this.faction]=a.length-1; this.save(); this.render();
  },
  async rename(){ const n=await UI.prompt("Neuer Name:", this.cur().name); if(n==null||!n.trim()) return; this.cur().name=n.trim().slice(0,24); this.save(); this.render(); },
  async remove(){
    const a=this.sets[this.faction]; if(a.length<=1) return toast("Das letzte Deck kann nicht gelöscht werden – leere es stattdessen");
    if(!await UI.ask(`Deck „${this.cur().name}“ löschen?`)) return;
    a.splice(this.active[this.faction],1); this.active[this.faction]=0; this.save(); this.render();
  },
  maxCopies(id){ const c=DB.byId(id); return c&&c.rarity==="CE"?1:this.COPIES; },   // Celestial: einzigartig, nur 1× pro Deck
  limit(id){ return Math.min(this.maxCopies(id), Player.has(id)); },
  count(id){ return this.list.filter(x=>x===id).length; },
  add(id){ if(this.list.length>=this.MAX) return toast("Deck ist voll (40)"); if(this.count(id)>=this.limit(id)) return toast(this.maxCopies(id)===1?"Celestial-Karten sind einzigartig: nur 1× pro Deck":Player.has(id)<3?"Du besitzt nicht mehr Kopien":"Max. 3 Kopien"); this.list.push(id); this.save(); this.render(); },
  sub(id){ const i=this.list.indexOf(id); if(i>=0){this.list.splice(i,1);this.save();this.render()} },
  clear(){ this.list=[]; this.save(); this.render(); },
  auto(){ this.list=this.autoOwned(this.faction); this.view="deck"; this.save(); this.render(); toast("Deck automatisch gebaut"); },
  /* Bestes Deck aus der eigenen Sammlung */
  autoOwned(f){
    const pool=[]; DB.ofFaction(f).filter(c=>c.type!=="fusion").forEach(c=>{ for(let i=0;i<this.limit(c.id);i++) pool.push(c); });
    const score=c=> isChar(c) ? c.atk+c.def/4+(c.effect!=="none"?300:0) : 1500+RANK[c.rarity]*300;
    const by=(arr)=>arr.sort((a,b)=>score(b)-score(a));
    const low=by(pool.filter(c=>c.type==="monster"&&c.level<=4)), mid=by(pool.filter(c=>c.type==="monster"&&c.level>=5&&c.level<=6)), high=by(pool.filter(c=>c.type==="monster"&&c.level>=7));
    const hasFus=this.fusionDeck(f).length>0;
    const acts=by(pool.filter(c=>!isChar(c)&&(hasFus||c.effect!=="fusion")));
    // Mischung: 13 niedrige, 3 mittlere, 2 hohe Charaktere, 12 Maßnahmen/Reaktionen
    const out=[...low.slice(0,13), ...mid.slice(0,3), ...high.slice(0,2), ...acts.slice(0,12)];
    const rest=[...low.slice(13), ...acts.slice(12), ...mid.slice(3)];
    while(out.length<30 && rest.length) out.push(rest.shift());
    return out.slice(0,30).map(c=>c.id);
  },
  /* Fusionsdeck: alle besessenen Fusionen dieser Partei (max. 15) */
  fusionDeck(f){ const out=[]; DB.ofFaction(f).filter(c=>c.type==="fusion").forEach(c=>{for(let i=0;i<this.limit(c.id);i++) out.push(c.id)}); return out.slice(0,this.FUSION_MAX); },
  /* Deck für KI-Gegner aus allen Karten der Partei */
  genDeck(f,{maxLevel=12,minLevel=1,maxRarity="UR",size=30}={}){
    const ok=c=>RANK[c.rarity]<=RANK[maxRarity] && (!isChar(c)||(c.level<=maxLevel&&(c.type==="fusion"||c.level>=minLevel)));
    const cards=DB.ofFaction(f).filter(ok);
    const fus=cards.filter(c=>c.type==="fusion"), chars=cards.filter(c=>c.type==="monster"), acts=cards.filter(c=>!isChar(c)&&(fus.length||c.effect!=="fusion"));
    const out=[], pick=(pool,n)=>{ let g=0; while(n>0&&pool.length&&g++<4000){const c=pool[Math.floor(Math.random()*pool.length)]; if(out.filter(x=>x===c.id).length<this.maxCopies(c.id)){out.push(c.id);n--}} };
    pick(chars,Math.round(size*.6)); pick(acts,size-out.length); pick(chars,size-out.length);
    return {main:out, extra:shuffle(fus.map(c=>c.id)).slice(0,8)};
  },
  validFor(f){ const l=this.lists[f]; return l.length>=this.MIN && l.length<=this.MAX; },
  valid(){ return this.validFor(this.faction); },
  /* ---------- Bildschirm ----------
     Ansichten: "deck" = kompakte Liste des aktuellen Decks (nach Art gruppiert)
                "add"  = eigene Karten zum Hinzufügen (filtern & sortieren)
                "fus"  = Fusionsdeck (automatisch gefüllt, nur ansehen) */
  view:null,
  setView(v){ this.view=v; window.scrollTo(0,0); this.render(); },
  help(){ UI.dialog(`ℹ️ So funktioniert dein Deck<br><small style="font-weight:400;text-align:left;display:block;margin-top:8px">
    ⭐ markiert das Deck, das du ins Duell nimmst – tippe ein anderes an, um zu wechseln.<br>
    • ${this.MIN}–${this.MAX} Karten, höchstens ${this.COPIES} Kopien pro Karte (nur so viele, wie du besitzt), Celestial-Karten 1×.<br>
    • Das Fusionsdeck (max. ${this.FUSION_MAX}) wird automatisch aus deinen Fusionen gefüllt.<br>
    • Karte antippen: Details, Training und Kriminaltechnik.</small>`,[["Alles klar",null,"green"]]); },
  menu(){ const d=this.cur(), many=this.sets[this.faction].length>1;
    UI.dialog(`⚙️ „${esc(d.name)}“`,[["✏️ Umbenennen",()=>this.rename(),"blue"],["📄 Kopieren",()=>this.create(true),"blue"],
      ["🧹 Leeren",async()=>{ if(this.list.length && !await UI.ask(`Alle ${this.list.length} Karten aus „${d.name}“ entfernen?`)) return; this.clear(); },""],
      ...(many?[["🗑 Löschen",()=>this.remove(),"red"]]:[]),["Abbrechen",null,"ghost"]]); },
  sortFn(k){
    const lv=c=>isChar(c)?c.level:0, tp=c=>({monster:0,fusion:0,spell:1,trap:2})[c.type];
    return {lv:(a,b)=>tp(a)-tp(b)||lv(a)-lv(b)||b.atk-a.atk||a.name.localeCompare(b.name,"de"),
            atk:(a,b)=>(isChar(b)?b.atk:-1)-(isChar(a)?a.atk:-1)||a.name.localeCompare(b.name,"de"),
            name:(a,b)=>a.name.localeCompare(b.name,"de"),
            rar:(a,b)=>RANK[b.rarity]-RANK[a.rarity]||a.name.localeCompare(b.name,"de"),
            new:(a,b)=>(b.release||"").localeCompare(a.release||"")||a.name.localeCompare(b.name,"de")}[k]||((a,b)=>0); },
  filterOpts(){ const f=this.faction, R=ROLES[f];
    return [["","Alle Arten"],["char","👤 Charaktere"],["low","★1–4"],["high","★5 und mehr"],["spell","📜 Maßnahmen"],["trap","🪤 Reaktionen"],["out","Noch nicht im Deck"],["up","⬆ Verbesserbar"],
      ...Object.entries(R).map(([k,[n,ic]])=>["r:"+k,`${ic} ${n}`])]; },
  match(c,f){ if(!f) return true;
    if(f==="char") return isChar(c); if(f==="low") return isChar(c)&&c.level<=4; if(f==="high") return isChar(c)&&c.level>=5;
    if(f==="spell"||f==="trap") return c.type===f; if(f==="out") return !this.count(c.id); if(f==="up") return Prog.canBoost(c.id);
    if(f.startsWith("r:")) return isChar(c)&&c.attr===f.slice(2); return true; },
  rowHTML(c,n){
    const e=EFFECTS[c.effect], sub=isChar(c)?`★${c.level} · ATK ${c.atk} · ${roleName(c.faction,c.attr)}`:`${c.law} · ${e?e.label:TYPES[c.type]}`;
    return `<div class="dkrow" data-id="${c.id}"><span class="dkart" style="--c1:${c.art.c1};--c2:${c.art.c2}"><img src="${artSrc(c)}" alt="" loading="lazy"><i class="gem" style="background:${RARITY_GEM[c.rarity]||"#999"}"></i></span>
      <span class="dkname"><b>${esc(c.name)}</b><small>${esc(sub)}</small></span>
      ${c.type==="fusion"?`<span class="dkn">×${n}</span>`:`<button class="small red dkb" data-sub="${c.id}" aria-label="Eine entfernen">−</button><span class="dkn">${n}<small>/${this.limit(c.id)}</small></span><button class="small green dkb" data-add="${c.id}" ${n>=this.limit(c.id)||this.list.length>=this.MAX?"disabled":""} aria-label="Eine hinzufügen">＋</button>`}</div>`; },
  render(){
    const F=this.faction;
    $("deckFaction").innerHTML=Object.keys(FACTIONS).map(f=>`<span data-f="${f}" class="${f===F?"on":""}">${FACTIONS[f][1]} ${FACTIONS[f][0]} (${this.lists[f].length})</span>`).join("");
    $("deckFaction").querySelectorAll("span").forEach(s=>s.onclick=()=>{ this.faction=s.dataset.f; this.view=null; $("deckFilter").value=""; this.render(); });
    const a=this.sets[F]; this.cur();
    $("deckSlots").innerHTML=a.map((d,i)=>{ const ok=d.cards.length>=this.MIN&&d.cards.length<=this.MAX;
      return `<span data-i="${i}" class="${i===this.active[F]?"on":""}">${i===this.active[F]?"⭐ ":""}${esc(d.name)} <small style="color:${ok?"var(--green)":"var(--red)"}">${d.cards.length}</small></span>`; }).join("")
      + (a.length<this.SLOTS?`<span data-new="1">＋ Neu</span>`:"");
    $("deckSlots").querySelectorAll("[data-i]").forEach(s=>s.onclick=()=>this.select(s.dataset.i));
    $("deckSlots").querySelectorAll("[data-new]").forEach(s=>s.onclick=()=>this.create(false));
    $("deckCount").textContent=`${this.list.length}/${this.MAX}`;
    $("deckCount").style.color = this.valid()?"var(--green)":"var(--red)";
    // Kennzahlen + Stufenkurve
    const L=this.list.map(id=>DB.byId(id)).filter(Boolean), ch=L.filter(isChar), ok=this.valid();
    const low=ch.filter(c=>c.level<=4).length, mid=ch.filter(c=>c.level>=5&&c.level<=6).length, hi=ch.filter(c=>c.level>=7).length;
    const nSp=L.filter(c=>c.type==="spell").length, nTr=L.filter(c=>c.type==="trap").length, mx=Math.max(1,low,mid,hi);
    const bar=(n,l)=>`<span class="dkc"><b>${n}</b><i style="height:${Math.max(2,Math.round(n/mx*22))}px"></i><small>${l}</small></span>`;
    let tip=""; if(L.length<this.MIN) tip=`noch ${this.MIN-L.length} Karten bis spielbereit`; else if(ch.length<L.length*.4) tip="wenig Charaktere – du stehst oft ohne Verteidiger da"; else if(low<ch.length*.5) tip="viele hohe Stufen – schwer früh auszuspielen";
    $("deckStats").innerHTML=`<div class="dks"><b class="${ok?"ok":"bad"}">🃏 ${L.length}/${this.MAX}</b><span>👤 <b>${ch.length}</b></span><span>📜 <b>${nSp}</b></span><span>🪤 <b>${nTr}</b></span></div>
      <div class="dkcurve" title="Stufen der Charaktere">${bar(low,"★1–4")}${bar(mid,"★5–6")}${bar(hi,"★7+")}</div>${tip?`<small class="dktip ${L.length<this.MIN?"bad":""}">${tip}</small>`:""}`;
    // Ansicht
    const fd=this.fusionDeck(F); if(!this.view) this.view=this.list.length?"deck":"add";
    const V=this.view;
    $("deckView").innerHTML=[["deck",`📋 Im Deck (${this.list.length})`],["add","＋ Karten"],["fus",`🧩 Fusionen (${fd.length})`]].map(([k,l])=>`<span data-v="${k}" class="${k===V?"on":""}">${l}</span>`).join("");
    $("deckView").querySelectorAll("[data-v]").forEach(s=>s.onclick=()=>this.setView(s.dataset.v));
    const fsel=$("deckFilter"), fv=fsel.value, opts=this.filterOpts();
    fsel.innerHTML=opts.map(([k,l])=>`<option value="${k}">${l}</option>`).join(""); fsel.value=opts.some(o=>o[0]===fv)?fv:"";
    $("deckTools").style.display=V==="fus"?"none":"";
    const q=$("deckSearch").value.toLowerCase().trim(), flt=fsel.value, srt=this.sortFn($("deckSort").value);
    const el=$("deckList");
    if(V==="deck"){
      el.className="decklistc";
      const ids=[...new Set(this.list)].map(id=>DB.byId(id)).filter(c=>c&&c.name.toLowerCase().includes(q)&&this.match(c,flt)).sort(srt);
      const grp=[["👤 Charaktere",ids.filter(isChar)],["📜 Maßnahmen",ids.filter(c=>c.type==="spell")],["🪤 Reaktionen",ids.filter(c=>c.type==="trap")]];
      el.innerHTML = !this.list.length ? `<div class="panel dkempty">Dieses Deck ist noch leer.<div class="row" style="margin-top:8px;justify-content:center"><button class="small green" onclick="Deck.setView('add')">＋ Karten hinzufügen</button><button class="small blue" onclick="Deck.auto()">🎲 Automatisch</button></div></div>`
        : grp.filter(g=>g[1].length).map(([t,cs])=>`<h4 class="dkh">${t} <small>${cs.reduce((s,c)=>s+this.count(c.id),0)}</small></h4>${cs.map(c=>this.rowHTML(c,this.count(c.id))).join("")}`).join("") || `<p class="muted">Keine passenden Karten im Deck.</p>`;
    } else if(V==="fus"){
      el.className="decklistc";
      const cs=[...new Set(fd)].map(id=>DB.byId(id)).filter(Boolean).sort(this.sortFn("lv"));
      el.innerHTML=`<p class="muted" style="font-size:13px">Fusionen kommen automatisch ins Fusionsdeck (max. ${this.FUSION_MAX}). Du rufst sie im Duell mit einer Fusions-Karte aus deinen Materialien herbei.</p>`
        + (cs.map(c=>this.rowHTML(c,fd.filter(x=>x===c.id).length)).join("") || `<p class="muted">Noch keine Fusionen – im Shop gibt es die Fusions-Akte!</p>`);
    } else {
      el.className="cardlist";
      const list=DB.ofFaction(F).filter(c=>c.type!=="fusion"&&Player.has(c.id)&&c.name.toLowerCase().includes(q)&&this.match(c,flt)).sort(srt);
      el.innerHTML=list.map(c=>{ const n=this.count(c.id), lim=this.limit(c.id), full=n>=lim;
        return `<div class="deckitem ownwrap ${n?"indeck":""}">${Prog.canBoost(c.id)?`<span class="upg" title="Kann trainiert werden">⬆</span>`:""}${isNewCard(c)?`<span class="newbadge">NEU</span>`:""}${cardHTML(Prog.upgraded(c),"",`data-id="${c.id}"`)}
          <div class="ctrl dkctl"><button class="small red dkb" data-sub="${c.id}" ${n?"":"disabled"} aria-label="Eine entfernen">−</button><span class="dkn">${n}<small>/${lim}</small></span><button class="small green dkb" data-add="${c.id}" ${full||this.list.length>=this.MAX?"disabled":""} aria-label="Eine hinzufügen">＋</button></div></div>`; }).join("")
        || `<p class="muted">Keine passenden Karten in deiner Sammlung.</p>`;
    }
    el.querySelectorAll("[data-add]").forEach(b=>b.onclick=e=>{ e.stopPropagation(); this.add(b.dataset.add); });
    el.querySelectorAll("[data-sub]").forEach(b=>b.onclick=e=>{ e.stopPropagation(); this.sub(b.dataset.sub); });
    el.querySelectorAll(".dkrow").forEach(r=>r.onclick=()=>UI.cardInfo(r.dataset.id));
    el.querySelectorAll(".card").forEach(c=>c.onclick=()=>UI.cardInfo(c.dataset.id));
  },
};

/* ============================ SHOP / BOOSTER ============================ */
const PACKS = [
  {id:"pol",  name:"Streifen-Booster",   icon:"🚓", faction:"polizei",    price:100, size:5, p1:"#3fa9ff", p2:"#173f8a", desc:"5 Polizei-Karten: Charaktere, StPO & SOG"},
  {id:"ver",  name:"Unterwelt-Booster",  icon:"🦹", faction:"verbrecher", price:100, size:5, p1:"#ff5a5a", p2:"#3a0a0a", desc:"5 Verbrecher-Karten: Charaktere & Tricks"},
  {id:"mix",  name:"Großeinsatz-Booster",icon:"🚨", faction:null,         price:150, size:7, p1:"#ffd23f", p2:"#c2410c", desc:"7 Karten beider Parteien"},
  {id:"fus",  name:"Fusions-Akte",       icon:"🧩", faction:null,         price:300, size:4, fusion:true, p1:"#a463ff", p2:"#2c0a57", desc:"1 garantierte Fusion + 3 Karten (R oder besser)"},
  {id:"cel",  name:"Himmelsakte",        icon:"🌌", faction:null,         price:2500, size:3, celestial:true, p1:"#7af0ff", p2:"#2a0c57", desc:"1 garantierte Celestial-Karte + 2 Karten (SR oder besser)"},
  {id:"prem", name:"Ermittlerakte Gold", icon:"🏅", faction:null,         price:450, size:5, premium:true, p1:"#ffe28a", p2:"#7a5a00", desc:"5 Karten, mindestens 1× SR oder UR"},
];
const Shop = {
  last:null, pulled:[], revealed:[],
  render(){
    const free=Player.packs||{};
    $("shopPacks").innerHTML=PACKS.map(p=>`<div class="pack" style="--p1:${p.p1};--p2:${p.p2}"><div class="pi">${p.icon}</div><h3>${p.name}</h3><p>${p.desc}</p>
      ${free[p.id]?`<button class="green" data-free="${p.id}">🎁 Gratis öffnen (×${free[p.id]})</button>`:""}
      <button class="${Player.coins>=p.price?"":"ghost"}" data-p="${p.id}">🪙 ${p.price}</button></div>`).join("");
    $("shopPacks").querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>this.buy(b.dataset.p));
    $("shopPacks").querySelectorAll("[data-free]").forEach(b=>b.onclick=()=>this.buy(b.dataset.free,true));
  },
  rollRarity(min="N", fac){
    const luck = fac ? Prog.skill(fac,"luck") : Math.max(Prog.skill("polizei","luck"),Prog.skill("verbrecher","luck"));
    const ur=2+luck*.5, sr=ur+8+luck;
    const r=Math.random()*100; let rar = r<ur?"UR":r<sr?"SR":r<sr+20?"R":"N";
    if(Math.random()*100 < .4+luck*.05) rar="CE";                 // Celestial: sehr selten
    return RANK[rar]<RANK[min]?min:rar;
  },
  pickCard(pool, rar){
    for(let k=RANK[rar];k>=0;k--){ const r=Object.keys(RANK).find(x=>RANK[x]===k); const p=pool.filter(c=>c.rarity===r); if(p.length) return p[Math.floor(Math.random()*p.length)]; }
    return pool[Math.floor(Math.random()*pool.length)];
  },
  buy(id, free){
    const p=PACKS.find(x=>x.id===id); if(!p) return;
    if(free && !((Player.packs||{})[id]>0)) free=false;
    if(!free && Player.coins<p.price) return toast("Nicht genug Münzen – gewinne Duelle!");
    const pool=DB.cards.filter(c=>(!p.faction||c.faction===p.faction) && !c.akte);
    if(!pool.length) return toast("Keine Karten für diesen Booster");
    Sound.play("coin");
    if(free){ Player.packs[id]--; if(!Player.packs[id]) delete Player.packs[id]; }
    else { Player.coins-=p.price; Quests.track("coins_spent",p.price); }
    Quests.track("booster");
    const out=[];
    if(p.fusion){ const fp=pool.filter(c=>c.type==="fusion"); out.push(this.pickCard(fp.length?fp:pool,this.rollRarity("R"))); }
    if(p.celestial){ const cp=pool.filter(c=>c.rarity==="CE"); if(cp.length) out.push(cp[Math.floor(Math.random()*cp.length)]); }
    while(out.length<p.size){
      const i=out.length, last=i===p.size-1;
      let min = p.fusion?"R":p.celestial?"SR":"N";
      if(last && !out.some(c=>RANK[c.rarity]>=1)) min="R";          // mind. 1× R
      if(last && p.premium && !out.some(c=>RANK[c.rarity]>=2)) min="SR";
      out.push(this.pickCard(pool.filter(c=>!p.fusion||c.type!=="fusion"), this.rollRarity(min,p.faction)));
    }
    const luck = p.faction ? Prog.skill(p.faction,"luck") : Math.max(Prog.skill("polizei","luck"),Prog.skill("verbrecher","luck"));
    const prs = out.map(()=>rollPrint(luck));
    if(p.premium && !prs.some(k=>PRINT[k].rank>=2)) prs[prs.length-1]=rollPrint(luck,"SP");   // Gold-Akte: mind. 1× Special Rare
    this.pulled=out.map((c,i)=>{ const x=clone(c); x._print=prs[i]; return {c:x, isNew:!Player.has(c.id), newPrint:Player.has(c.id)&&!Player.printsOf(c.id)[prs[i]]&&PRINT[prs[i]].rank>PRINT[Player.bestPrint(c.id)||"C"].rank}; });
    out.forEach((c,i)=>Player.add(c.id,1,prs[i])); Player.save();
    this.last=id; this.revealed=out.map(()=>false);
    $("openTitle").textContent=p.icon+" "+p.name; $("btnAgain").textContent=`Nochmal (🪙${p.price})`;
    UI.show("opening"); this.renderOpen();
  },
  renderOpen(){
    $("openCards").innerHTML=this.pulled.map((x,i)=>this.revealed[i]
      ? `<div class="ownwrap">${x.isNew?'<span class="new">NEU!</span>':x.newPrint?'<span class="new">NEUE STUFE!</span>':""}${cardHTML(x.c,"flip",`data-i="${i}"`)}<div class="prname pn-${x.c._print}">${PRINT[x.c._print].name}</div></div>`
      : `<div class="cardback" data-i="${i}"></div>`).join("");
    $("openCards").querySelectorAll("[data-i]").forEach(el=>el.onclick=()=>{const i=+el.dataset.i;
      if(!this.revealed[i]){ this.revealed[i]=true; const pr=this.pulled[i].c._print; if(PRINT[pr].rank>=2) banner(PRINT[pr].name.toUpperCase()+"!");
        Sound.play(this.pulled[i].c.rarity==="CE"?"celestial":PRINT[pr].rank>=2||RANK[this.pulled[i].c.rarity]>=2?"rare":"reveal"); this.renderOpen(); }
      else UI.modal(this.pulled[i].c); });
  },
  revealAll(){ this.revealed=this.revealed.map(()=>true); this.renderOpen(); },
};

/* ============================ STORY ============================ */
const Story = {
  data:null, camp:"polizei",
  load(){
    this.data=Store.get("story",null)||clone(STORY_DEFAULT);
    // neue Standard-Kampagnen ergänzen, alte Spielstände bekommen Seite/Schwierigkeit
    Object.keys(STORY_DEFAULT).forEach(k=>{ const D=STORY_DEFAULT[k];
      if(!this.data[k]) this.data[k]=clone(D);
      else ["side","diff","unlock","release"].forEach(x=>{ if(this.data[k][x]==null && D[x]!=null) this.data[k][x]=D[x]; }); });
  },
  save(){ Store.set("story",this.data); },
  keys(){ const t=todayISO(); return Object.keys(this.data).filter(k=>!this.data[k].release || this.data[k].release<=t); },
  upcoming(){ const t=todayISO(); return Object.keys(this.data).filter(k=>this.data[k].release && this.data[k].release>t).sort((a,b)=>this.data[a].release<this.data[b].release?-1:1)[0]; },
  side(k){ return (this.data[k]&&this.data[k].side) || (FACTIONS[k]?k:"polizei"); },
  done(k){ const C=this.data[k]; return !!C && (Player.progress[k]||0)>=C.chapters.length && C.chapters.length>0; },
  locked(k){ const u=this.data[k]&&this.data[k].unlock; return !!u && this.data[u] && !this.done(u); },
  stars(k){ return "★".repeat((this.data[k]&&this.data[k].diff)||1); },
  render(){
    if(this.camp!=="__secret" && (!this.data[this.camp] || !this.keys().includes(this.camp))) this.camp="polizei";
    const ct=Clues.total();
    $("storyTabs").innerHTML=`<span data-f="__secret" class="${this.camp==="__secret"?"on":""} secret">🗂️ Geheimakten <small>🔍${ct}</small></span>`+
      this.keys().map(k=>`<span data-f="${k}" class="${k===this.camp?"on":""} ${this.locked(k)?"lk":""}">${FACTIONS[this.side(k)][1]} ${esc(this.data[k].title)} <small>${this.stars(k)}${this.locked(k)?" 🔒":this.done(k)?" ✅":""}</small></span>`).join("");
    const up=this.upcoming(); if(up){ const d=new Date(this.data[up].release+"T00:00:00");
      $("storyTabs").innerHTML+=`<span class="lk soon" title="erscheint bald">🔜 Neue Mission ab ${d.toLocaleDateString("de-DE",{day:"numeric",month:"long"})}</span>`; }
    $("storyTabs").querySelectorAll("span[data-f]").forEach(s=>s.onclick=()=>{this.camp=s.dataset.f;this.render()});
    if(this.camp==="__secret") return Secret.render();
    const k=this.camp, C=this.data[k], prog=Player.progress[k]||0, lock=this.locked(k);
    const diff=["","Normal","Schwer","Sehr schwer"][C.diff||1]||"Extrem";
    $("storyDesc").innerHTML=`<b>Schwierigkeit: ${this.stars(k)} ${diff}</b><br>${esc(C.desc)}`+
      (lock?`<br><b style="color:var(--red)">🔒 Schließe zuerst „${esc(this.data[C.unlock].title)}“ ab.</b>`:"");
    $("storyList").innerHTML=C.chapters.map((c,i)=>{const done=i<prog, open=!lock&&i<=prog;
      return `<div class="chapter ${open?"":"locked"}"><div class="ce">${open?esc(c.opp.emoji):"🔒"}</div><div class="ct"><b>${i+1}. ${esc(c.title)}</b>
        <span class="muted">${open?`Gegner: ${esc(c.opp.name)} · ${c.opp.lp} LP · ${done?"✅ geschafft":"Belohnung 🪙"+c.reward}`:"Noch gesperrt"}</span></div>
        ${open?`<button class="small ${done?"ghost":"red"}" data-c="${i}">${done?"Nochmal":"Start"}</button>`:""}</div>`}).join("")
      || `<p class="muted">Noch keine Kapitel – im Admin-Bereich unter „Story“ anlegen.</p>`;
    $("storyList").querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>this.play(this.camp,+b.dataset.c));
  },
  parse(txt){ return (txt||"").split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{const p=l.split("|"); return p.length>=3?{who:p[0].trim(),emoji:p[1].trim(),text:p.slice(2).join("|").trim()}:{who:"",emoji:"💬",text:l}}); },
  play(k,i){
    const C=this.data[k], c=C.chapters[i], f=this.side(k), hard=(C.diff||1)>1;
    Scene.play(`Kapitel ${i+1}: ${c.title}`, this.parse(c.intro), f, ()=>{
      const deck=Deck.genDeck(OTHER[f],{maxLevel:c.opp.maxLevel,minLevel:c.opp.minLevel||1,maxRarity:c.opp.maxRarity});
      Duel.start(f,{oppName:c.opp.name, oppEmoji:c.opp.emoji, oppLP:c.opp.lp, oppDeck:deck, oppSkills:c.opp.skills,
        onEnd:win=>new Promise(res=>{
          Rewards.result("story",win,{hard});
          if(!win){ Prog.reward(f,hard?40:25,hard?60:40); return res(); }
          const first=i>=(Player.progress[k]||0);
          if(first){ Player.progress[k]=i+1; }
          const xp=(150+25*i)*(C.diff||1);
          Prog.reward(f, first?c.reward:50*(C.diff||1), first?xp:60*(C.diff||1));
          const last=first && i===C.chapters.length-1;
          const next=last && this.keys().find(x=>this.data[x].unlock===k);
          const lines=this.parse(c.outro); if(next) lines.push({who:"",emoji:"🔓",text:`Neue Kampagne freigeschaltet: „${this.data[next].title}“ ${this.stars(next)}`});
          Scene.play(first?"Kapitel geschafft!":"Wieder gewonnen!", lines, f, ()=>{ res(); if(next) this.camp=next; UI.show("story"); });
        })});
    });
  },
};
const Scene = {
  lines:[], i:0, done:null,
  play(title, lines, faction, done){
    this.lines=lines; this.i=0; this.done=done;
    $("scTitle").textContent=title;
    $("scene").style.setProperty("--s1", faction==="polizei"?"#3fa9ff":"#ff5a5a");
    $("scene").style.setProperty("--s2", faction==="polizei"?"#0d1d4a":"#2a0606");
    if(!lines.length) return this.finish();
    $("scene").classList.add("show"); this.draw();
  },
  draw(){ const l=this.lines[this.i]; $("scAvatar").textContent=l.emoji||"💬"; $("scWho").textContent=l.who||"…"; $("scWho").style.display=l.who?"":"none";
    $("scText").textContent=l.text; $("scNext").textContent=this.i<this.lines.length-1?"Weiter ▶":"Los geht's! ▶"; },
  next(){ if(this.i<this.lines.length-1){this.i++;this.draw()} else this.finish(); },
  finish(){ $("scene").classList.remove("show"); const d=this.done; this.done=null; d&&d(); },
};

/* ============================ DUELL-ENGINE ============================
   Spielfeld: 3 Charakter-Zonen + 3 Maßnahmen/Reaktions-Zonen pro Spieler
   Charakter auf dem Feld: {card, pos:"atk"|"def", faceDown, atk, attacks, attacked, changed, lockedUntil}
   ===================================================================== */
const START_LP=4000, HAND=5, ZONES=3;
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const REDUCED = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Angriffs-Animation je Rolle: Ausruf, Partikel, Blitzfarben */
const ATTACK_FX = {
  streife:{word:"HALT, POLIZEI!", parts:["🚨","💙","❤️"],  flash:["#2b6cd6","#ff2b2b"]},
  kripo:  {word:"ERWISCHT!",      parts:["🔍","🗂️","❗"],  flash:["#e8d9a8","#5a4a2e"]},
  sek:    {word:"ZUGRIFF!",       parts:["💥","⚡","💨"],   flash:["#ffffff","#151a22"]},
  verkehr:{word:"STOPP!",         parts:["🚦","🛑","📸"],   flash:["#ffd23f","#ff3b3b"]},
  hunde:  {word:"WUFF! FASS!",    parts:["🐾","🐾","🦴"],   flash:["#ffb347","#9a5b1e"]},
  bepo:   {word:"VORRÜCKEN!",     parts:["🛡️","💦","📢"],   flash:["#3fa9ff","#203a6b"]},
  dieb:   {word:"SCHNAPP!",       parts:["👜","💨","💎"],   flash:["#2a0a3a","#8a1c1c"]},
  betrug: {word:"REINGELEGT!",    parts:["🎭","💸","❓"],   flash:["#ff8fd8","#6b1a5b"]},
  bande:  {word:"KLATSCH!",       parts:["👊","💢","💥"],   flash:["#ff3b3b","#2a0a0a"]},
  hehler: {word:"WEG DAMIT!",     parts:["📦","💰","🕸️"],   flash:["#c9a26b","#5a3410"]},
  raub:   {word:"ÜBERFALL!",      parts:["💰","💥","💸"],   flash:["#ffd23f","#7a1010"]},
  drogen: {word:"PUFF!",          parts:["💨","🌫️","💊"],   flash:["#7dff8a","#2a5a1a"]},
};

function makePlayer(name, deckIds, extraIds, lp){
  const get = x => typeof x==="string" ? DB.byId(x) : x;
  const deck = shuffle(deckIds.map(get).filter(Boolean).map(clone));
  const extra = (extraIds||[]).map(get).filter(Boolean).map(clone);
  return {name, lp:lp||START_LP, deck, extra, hand:[], grave:[], mz:Array(ZONES).fill(null), st:Array(ZONES).fill(null), summoned:false};
}

const Duel = {
  P:null, AI:null, history:[], turn:0, online:false, host:false, client:false, waiting:false, active:null, busy:false, over:false, ready:false, opts:{},
  mode:null,       // null | {type:"attack",from} | {type:"tribute",handIdx,need,picked:[],pos} | {type:"boost",handIdx}
  start(side, opts={}){
    this.side=side; this.opts=opts; Store.set("lastSide",side); this.spectate=false;
    const other = OTHER[side];
    if(!DB.ofFaction(other).length) return toast("Die Gegenpartei hat keine Karten");
    let myDeck = Deck.validFor(side) ? Deck.lists[side] : Deck.autoOwned(side);
    if(myDeck.length<10){ toast("Zu wenige eigene Karten – Leihdeck wird benutzt"); myDeck=Deck.genDeck(side,{maxRarity:"R"}).main; }
    else if(!Deck.validFor(side)) toast("Kein gültiges Deck – automatisches Deck aus deiner Sammlung");
    const od = opts.oppDeck || Deck.genDeck(other,{});
    const on = opts.online;   // {myName, guestName, guestDeck, guestExtra}
    this.online=!!on; this.host=!!on; this.client=false; this.waiting=false; this.matchConn=on?Net.conn:null;
    this.P = opts.pDeck ? makePlayer("KI-Polizei", opts.pDeck.main, opts.pDeck.extra)
           : makePlayer(on?on.myName:(Store.get("nick","")||"Du"), Prog.deckCopies(myDeck), Prog.deckCopies(Deck.fusionDeck(side)));
    if(!on && !opts.pDeck) this.P.name="Du";
    this.autoP=!!opts.autoP; this.realP=this.P;
    this.AI = on ? makePlayer(on.guestName, on.guestDeck, on.guestExtra) : makePlayer(opts.oppName||FACTIONS[other][0], od.main, od.extra, opts.oppLP);
    if(!opts.pDeck) Prog.apply(this.P, Prog.skillsOf(side));
    this.AI.handSize=HAND; if(on) Prog.apply(this.AI, on.guestSkills); else if(opts.oppSkills) Prog.apply(this.AI, opts.oppSkills);
    // jede Kartenkopie bekommt einen eindeutigen Schlüssel (für die Online-Übertragung)
    [[this.P,"h"],[this.AI,"g"]].forEach(([pl,pre])=>[...pl.deck,...pl.extra].forEach((c,i)=>c._k=pre+i));
    CardStats.begin(this); this._killer=null; this.gid=(this.gid||0)+1; this.turn=0; this.over=false; this.mode=null; this.busy=false; this.ready=false; this.history=[]; this._ann=null;
    $("reveal").classList.remove("show"); $("fx").innerHTML="";
    for(let i=0;i<Math.max(this.P.handSize||HAND,this.AI.handSize||HAND);i++){ if(i<(this.P.handSize||HAND)) this.draw(this.P,true); if(i<(this.AI.handSize||HAND)) this.draw(this.AI,true); }
    $("oppWho").textContent=`${opts.oppEmoji||FACTIONS[other][1]} ${this.AI.name}`;
    $("myWho").textContent=`${FACTIONS[side][1]} ${on?this.P.name:"Du"} – ${FACTIONS[side][0]}`;
    if(on) Net.sendStart();
    UI.show("duel");
    this.log(side==="polizei"?"Einsatz beginnt – schnappt die Verbrecher!":"Die Polizei ist dir auf den Fersen!"); banner("EINSATZ!");
    this.active = Math.random()<.5 ? this.P : this.AI;
    setTimeout(()=>this.beginTurn(), 900);
    clearInterval(this._wd); this._wd=setInterval(()=>this.watchdog(),3000); this._stuck=0;
  },
  /* Sicherheitsnetz: Hängt ein Zug (z. B. „Zug beenden“ bleibt ausgegraut), wird er nach einigen Sekunden freigegeben */
  watchdog(){
    if(this.spectate) return;
    if(UI.current!=="duel" || this.over){ if(this.over||UI.current!=="duel") clearInterval(this._wd); return; }
    const overlay=$("reveal").classList.contains("show")||$("modal").classList.contains("show")||$("scene").classList.contains("show");
    if(overlay){ this._stuck=0; return; }
    if(this._revealDone){ this._revealDone(); }                 // unsichtbare, offene Ansage auflösen
    const mine=this.active===this.P, idle=Date.now()-(this._lastRender||0);
    if(mine && !this.myTurn()){ this._stuck=(this._stuck||0)+1; } else this._stuck=0;
    if(mine && this._stuck>=3){                                // 9 s gesperrt ohne offenes Fenster
      console.warn("Watchdog: Zug freigegeben"); this._stuck=0; this.busy=false; this.waiting=false; this.ready=true; this._ann=null; this.render();
    } else if(!mine && !this.online && idle>15000){            // KI-Zug hängt
      console.warn("Watchdog: KI-Zug beendet"); this.busy=false; this._ann=null; this.endTurn(true);
    }
  },
  opp(p){ return p===this.P?this.AI:this.P; },
  me(p,du,er){ return p===this.P&&!this.online?du:`${p.name} ${er}`; },
  who(p){ return p===this.P&&!this.online?"Du":p.name; },
  bn(text){ banner(text); if(this.host) Net.send({t:"fx",k:"banner",text}); },
  log(msg, who){
    who = who || (this.active===this.AI?"opp":"me");
    $("log").textContent=msg; this.history.push({t:Math.ceil(this.turn/2)||1, who, msg}); if(this.history.length>250) this.history.shift();
    if(this.host) Net.send({t:"log", msg, who: who==="opp"?"me":"opp"});
  },
  showHistory(){
    $("modalCard").innerHTML=`<h2 style="color:var(--yellow);text-align:center;margin-bottom:8px">Einsatzprotokoll</h2><div class="histlist">${
      this.history.slice().reverse().map(h=>`<div><span class="t">Zug ${h.t} ${h.who==="opp"?"🤖":"😎"}</span>${esc(h.msg)}</div>`).join("")||"Noch nichts passiert."}</div>`;
    $("modalActs").innerHTML=""; const x=document.createElement("button");x.textContent="Schließen";x.className="ghost";x.onclick=()=>UI.closeModal();$("modalActs").appendChild(x);
    UI._onClose=null; $("modal").classList.add("show");
  },

  /* ---------- Ansage: gegnerische Karte groß zeigen – schließt nur per Tipp ---------- */
  announce(p, card, head, result){
    if(this.host && p===this.P && !this.over){ Net.send({t:"ann", c:card._k, head, result}); return this._ann||Promise.resolve(); }
    if(p!==this.AI || this.over) return this._ann||Promise.resolve();
    if(this.host){ this.showReveal(card, head, result); return Promise.resolve(); }   // Gast soll nicht warten, bis der Gastgeber „Verstanden“ tippt
    return this.showReveal(card, head, result);
  },
  showReveal(card, head, result){
    const prev=this._ann||Promise.resolve();
    this._ann = prev.then(()=>new Promise(res=>{
      if(this.over) return res();
      const tag = isChar(card) ? `${card.type==="fusion"?"Fusion · ":""}${ROLES[card.faction][card.attr][0]} · ★${card.level} · ATK ${card.atk} / DEF ${card.def}`
                               : `${LAWS[card.law][2]} ${card.law}${card.ref&&card.ref!==card.law?" · "+card.ref:""} · ${card.law==="Trick"?TYPES[card.type]:LAWS[card.law][1]}`;
      const eff = EFFECTS[card.effect];
      $("rvCard").innerHTML=cardHTML(card)+flavorHTML(card);
      $("rvHead").textContent=head; $("rvTag").textContent=tag;
      $("rvEff").textContent = eff && card.effect!=="none" ? `${eff.group}: ${eff.label}` : "";
      $("rvEff").style.display = eff && card.effect!=="none" ? "" : "none";
      $("rvText").textContent= isChar(card)&&card.effect==="none" ? "Kein besonderer Effekt." : cardText(card);
      $("rvRes").textContent=result||""; $("rvRes").style.display=result?"":"none";
      $("reveal").classList.add("show");
      this._revealDone=()=>{ $("reveal").classList.remove("show"); this._revealDone=null; res(); };
    }));
    return this._ann;
  },
  closeReveal(){ this._revealDone&&this._revealDone(); },
  idle(){ return this._ann||Promise.resolve(); },

  draw(p, silent){
    if(!p.deck.length){ if(!silent){ this.log(`${this.me(p,"Du kannst","kann")} nicht mehr ziehen!`); this.win(this.opp(p)); } return false; }
    p.hand.push(p.deck.pop()); return true;
  },
  damage(p, n, src){
    if(n<=0||this.over) return; if(p===this.AI) Quests.track("damage",Math.min(n,p.lp)); p.lp=Math.max(0,p.lp-n); Sound.play("damage");
    const el = p===this.P?$("myLP"):$("oppLP"); el.parentElement.classList.remove("shake"); void el.offsetWidth; el.parentElement.classList.add("shake");
    this.floatText(el, `−${n}`, "#ff3b3b");
    this.log(`${this.me(p,"Du verlierst","verliert")} ${n} LP${src?" ("+src+")":""}`);
    if(p.lp<=0 && p.secondChance){ p.secondChance=false; p.lp=500; this.bn(p.skills&&p.skills.second?"ZWEITE CHANCE!":"ZWEITE CHANCE!"); this.log(`${p.name}: Zweite Chance – weiter mit 500 LP!`); return; }
    if(p.lp<=0) this.win(this.opp(p));
  },
  heal(p,n){ if(n<=0) return; p.lp+=n; Sound.play("heal"); this.floatText(p===this.P?$("myLP"):$("oppLP"), `+${n}`, "#3ddc84"); this.log(`${this.me(p,"Du erhältst","erhält")} ${n} LP`); },
  win(p){
    if(this.over) return; this.over=true; this.render(); this.closeReveal();
    if(this.host) Net.send({t:"end", w: p===this.P?"h":"g"});
    if(this.liveMid){ this._loser = p===this.P?"g":"h"; Spectate._lastPub=0; Spectate.publish(); setTimeout(()=>{ this.liveMid=null; },3000); }
    const won = p===(this.realP||this.P);
    CardStats.finish(this, won);
    setTimeout(()=>Sound.play(won?"win":"lose"),300);
    setTimeout(()=>{ banner(won?(this.side==="polizei"?"FALL GELÖST!":"ENTKOMMEN!"):(this.side==="polizei"?"ENTKOMMEN…":"GESCHNAPPT!"));
      setTimeout(async()=>{
        const onEnd=this.opts.onEnd; this.opts.onEnd=null;
        if(onEnd) await onEnd(won);
        if(UI.current!=="duel") return;
        if(this.online && Tour.active()) return UI.modal(null,[["🏆 Zum Turnier",()=>{Net.endDuelConn(Duel.matchConn||null);UI.show("tour")},"red"]]);
        if(this.online) return Rematch.offer();
        const again = this.opts.oppName ? ["📖 Zur Story",()=>UI.show("story"),"red"] : ["Nochmal",()=>UI.startDuel(),"red"];
        UI.modal(null,[again,["Hauptmenü",()=>UI.show("home"),"blue"]]);
      },1300); },300);
  },
  async beginTurn(){
    if(this.over) return;
    this.turn++; const p=this.active, o=this.opp(p); p.summoned=false;
    p.mz.forEach(m=>{ if(m){ m.attacked=false; m.attacks=0; m.changed=false; } });
    if(this.turn>1) this.draw(p);
    if(this.over) return;
    // Zugbeginn-Effekte
    // Umlaufbahn: zurück aufs Feld
    if(p.orbitBack&&p.orbitBack.length){ p.orbitBack=p.orbitBack.filter(c=>{ if(this.freeZone(p.mz)<0) return true; this.place(p,c,"atk"); const m=p.mz.find(x=>x&&x.card===c); if(m) m.faceDown=false; this.bn("AUSBRUCH!"); this.log(`${c.name} ist ausgebrochen und zurück im Spiel!`); return false; }); }
    p.mz.forEach(m=>{ if(!m||m.faceDown) return; const c=m.card;
      if(c.effect==="growth"){ m.atk+=c.val; this.log(`${c.name} sammelt Erfahrung: +${c.val} ATK`); }
      if(c.effect==="turn_heal") this.heal(p,c.val);
      if(c.effect==="turn_burn") this.damage(o,c.val,c.name);
      if(c.effect==="hand_burn" && o.hand.length) this.damage(o,c.val*o.hand.length,c.name);
      if(c.effect==="cel_sun"){ this.heal(p,300); p.mz.forEach(x=>x&&(x.atk+=100)); this.log(`${c.name}: Gute Moral auf der Wache – alle eigenen Charaktere +100 ATK`); }
      if(c.effect==="cel_meteor"){ const t=o.mz.map((x,i)=>x&&!this.isImmune(x)?i:-1).filter(i=>i>=0); if(t.length){ const z=t[Math.floor(Math.random()*t.length)], x=o.mz[z];
        x.atk=Math.max(0,x.atk-400); this.log(`Sprengfalle! ${x.card.name} −400 ATK`); if(x.atk<=0) this.destroy(o,z); } } });
    if(this.over) return;
    $("phaseLbl").textContent = p===this.P ? `Dein Zug ${Math.ceil(this.turn/2)}` : `${this.AI.name} am Zug`;
    banner(p===this.P?"DEIN ZUG!":"GEGNER!"); Sound.play("turn");
    this.mode=null; this.ready=true; this.render();
    if(p===this.AI && this.host) return;   // Gast ist am Zug – Aktionen kommen über Net
    if(p===this.P && this.autoP){ const gid=this.gid; this.busy=true; await sleep(300); if(gid!==this.gid) return; try{ await AI.playAs(p); }catch(e){ console.error(e); } await this.idle(); this.busy=false; if(!this.over) this.endTurn(true); return; }
    if(p===this.AI){ const gid=this.gid, turn=this.turn; this.busy=true; await sleep(1100);
      if(gid!==this.gid) return; try{ await AI.play(); }catch(e){ console.error(e); } await this.idle();
      if(gid!==this.gid || this.turn!==turn || this.active!==p) return;   // Duell neu gestartet oder Zug schon beendet
      this.busy=false; if(!this.over) this.endTurn(true); }
  },
  endTurn(fromAI){
    if(this.spectate) return;
    if(!fromAI && this.active===this.P && !this.over && !this.myTurn()){
      const overlay=$("reveal").classList.contains("show")||$("modal").classList.contains("show");
      const stuckFor=Date.now()-(this._blockSince||Date.now());
      if(!overlay && stuckFor>2500){ console.warn("Zug beenden: Sperre aufgehoben"); this.busy=false; this.waiting=false; this.ready=true; this._ann=null; }
      else { toast("Einen Moment – die letzte Aktion läuft noch"); return; }
    }
    if(this.client){ if(this.myTurn()) this.sendAct("endTurn",[]); return; }
    if(this.over) return;
    if(!fromAI && (this.active!==this.P || this.busy)) return;
    this.mode=null; this.ready=false; this.active=this.opp(this.active); this.render();
    setTimeout(()=>this.beginTurn(), 400);
  },
  canBattle(){ return this.turn>1; },
  tributesNeeded(c){ return c.type==="fusion"?0:c.rarity==="CE"?1:c.level>=7?2:c.level>=5?1:0; },   // Celestial: immer nur 1 Ablösung
  freeZone(arr){ return arr.findIndex(x=>!x); },
  monsterCount(p){ return p.mz.filter(Boolean).length; },
  setCount(p){ return p.st.filter(Boolean).length; },
  strongest(p){ let best=-1,bi=-1; p.mz.forEach((m,i)=>{ if(m&&m.atk>best){best=m.atk;bi=i} }); return bi; },
  isImmune(m){ return m && !m.faceDown && m.card.effect==="immune"; },
  /* Ziel für Effekte gegen den Gegner (Immunität beachten, verdeckte Charaktere ausgenommen): kind = "strong" | "weak" */
  target(o, kind){
    let bi=-1, bv=null;
    // Verdeckte Charaktere sind unbekannt – „stärkster/schwächster“ zählt nur offen liegende Karten
    o.mz.forEach((m,i)=>{ if(!m||m.faceDown||this.isImmune(m)) return; if(bv===null||(kind==="weak"?m.atk<bv:m.atk>bv)){bv=m.atk;bi=i} });
    return bi;
  },
  maxAttacks(m){ return m.card.effect==="double_attack"&&!m.faceDown?2:1; },
  /* Regel: Wer in diesem Zug aufs Feld kommt (ausgespielt, beschworen, Fusion, zurückgeholt), greift erst ab dem nächsten eigenen Zug an */
  canAttack(m){ return m && m.pos==="atk" && !m.attacked && !(m.lockedUntil>=this.turn) && m.summonedTurn!==this.turn && this.canBattle(); },
  /* Gültige Angriffsziele: Deckung zwingt den Angriff auf sich */
  validTargets(o){
    const guards=o.mz.map((m,i)=>m&&!m.faceDown&&(m.card.effect==="guard"||m.card.effect==="cel_gravity")?i:-1).filter(i=>i>=0);
    const all=guards.length ? guards : o.mz.map((m,i)=>m?i:-1).filter(i=>i>=0);
    // Nebelgestalt: nicht angreifbar, solange ein anderer Charakter da ist
    const nb=all.filter(i=>!(o.mz[i]&&!o.mz[i].faceDown&&o.mz[i].card.effect==="cel_nebula"&&this.monsterCount(o)>1));
    return nb.length?nb:all;
  },
  /* Kampfschaden (Schutzengel halbiert) */
  battleDamage(p,n,src){ if(p.mz.some(m=>m&&!m.faceDown&&m.card.effect==="cel_guardian")){ n=Math.ceil(n/2); this.log("Erste Hilfe: Kampfschaden halbiert"); }
    const before=p.lp; this.damage(p,n,src);
    const k=this._lifelink; if(k && k.p!==p && before>p.lp){ this.heal(k.p,before-p.lp); this.log(`Vermögensabschöpfung: +${before-p.lp} LP`); } },
  canDirect(p, a){ const o=this.opp(p); return !this.monsterCount(o) || (a && a.card.effect==="direct" && !a.faceDown); },

  /* ---------- Feld-Hilfen ---------- */
  place(p, c, pos){
    const z=this.freeZone(p.mz); if(z<0) return -1;
    p.mz[z]={card:c,pos,faceDown:pos==="def",atk:c.atk,attacks:0,attacked:false,changed:true,lockedUntil:0,summonedTurn:this.turn};
    return z;
  },
  takeControl(from, z, to){
    const fz=this.freeZone(to.mz), m=from.mz[z];
    if(fz<0||!m) return false;
    from.mz[z]=null; m.faceDown=false; m.changed=true; m.attacked=true; to.mz[fz]=m;
    this.log(`${m.card.name} läuft über zu ${to===this.P?"dir":to.name}!`); return true;
  },
  removeSet(o){ const i=o.st.findIndex(Boolean); if(i<0) return false; const s=o.st[i]; o.st[i]=null; o.grave.push(s.card); this.log(`${s.card.name} wurde entfernt!`); return true; },
  discard(o,n){ for(let k=0;k<n&&o.hand.length;k++){ const c=o.hand.splice(Math.floor(Math.random()*o.hand.length),1)[0]; o.grave.push(c); this.log(`${this.me(o,"Du verlierst","verliert")} die Handkarte ${c.name}`); } },
  mill(o,n){ const k=Math.min(n,o.deck.length); for(let i=0;i<k;i++) o.grave.push(o.deck.pop()); this.log(`${this.me(o,"Du legst","legt")} ${k} Karte(n) vom Deck ab`); },
  bounceM(o,z){ const m=o.mz[z]; if(!m) return; o.mz[z]=null; if(m.card.type==="fusion") o.extra.push(m.card); else o.hand.push(m.card); this.log(`${m.card.name} muss das Feld verlassen!`); },
  /* Ausscheiden – cause: "battle" | "effect" */
  destroy(p,z,cause="effect"){
    const m=p.mz[z]; if(!m) return;
    if(cause==="battle" && m.card.effect==="cel_starshield" && !m.faceDown){ this.log(`${m.card.name}: Ballistischer Schild – bleibt im Einsatz!`); return; }
    if(m.vest){ m.vest=false; this.log(`${m.card.name}: Die Schutzweste hat gehalten!`); this.bn("SCHUTZWESTE!"); return; }
    CardStats.kill(this, p, this._killer);
    this.fxPoof(p,z);
    p.mz[z]=null; if(p===this.AI) Quests.track("destroy");
    if(m.card.effect==="cel_orbit" && !m.card._orbitUsed){ m.card._orbitUsed=true; (p.orbitBack=p.orbitBack||[]).push(m.card); this.log(`${m.card.name} wird abgeführt … plant aber schon den Ausbruch!`); return; }
    if(cause==="battle" && m.card.effect==="survivor" && !m.faceDown){ p.hand.push(m.card); this.log(`${m.card.name} entwischt – zurück auf die Hand!`); return; }
    p.grave.push(m.card); this.log(`${m.card.name} scheidet aus!`);
    if(m.card.effect==="revenge") this.damage(this.opp(p), m.card.val, m.card.name);
    if(m.card.effect==="last_draw") this.draw(p);
    if(m.card.effect==="death_discard") this.discard(this.opp(p),1);
  },

  /* ---------- Effekte von Charakteren beim Ausspielen ---------- */
  monsterEffect(p,c){
    const v=c.val, o=this.opp(p); this._killer=c;
    switch(c.effect){
      case "summon_burn": this.damage(o,v,c.name); break;
      case "summon_heal": this.heal(p,v); break;
      case "summon_draw": for(let i=0;i<v;i++) this.draw(p); break;
      case "summon_weaken": { const z=this.target(o,"strong"); if(z>=0){ o.mz[z].atk=Math.max(0,o.mz[z].atk-v); this.log(`${o.mz[z].card.name} −${v} ATK`); } break; }
      case "summon_destroy_st": this.removeSet(o); break;
      case "summon_destroy_weak": { const z=this.target(o,"weak"); if(z>=0 && o.mz[z].atk<c.atk) this.destroy(o,z); break; }
      case "summon_bounce": { const z=this.target(o,"strong"); if(z>=0) this.bounceM(o,z); break; }
      case "summon_boost_all": p.mz.forEach(m=>{ if(m&&m.card!==c) m.atk+=v; }); this.log(`Alle anderen eigenen Charaktere +${v} ATK`); break;
      case "summon_revive": { const ms=p.grave.filter(x=>x.type==="monster").sort((a,b)=>b.atk-a.atk)[0]; if(ms){ p.grave.splice(p.grave.indexOf(ms),1); p.hand.push(ms); this.log(`${ms.name} kehrt auf die Hand zurück`); } break; }
      case "summon_discard": this.discard(o,v||1); break;
      case "summon_mill": this.mill(o,v||1); break;
      case "summon_flip_all": o.mz.forEach(m=>{ if(m&&m.faceDown){ m.faceDown=false; } }); this.log("Alle verdeckten Charaktere werden aufgedeckt!"); break;
      case "summon_lock": { const z=this.target(o,"strong"); if(z>=0){ o.mz[z].lockedUntil=this.turn+1; this.log(`${o.mz[z].card.name} wird festgehalten!`); } break; }
      case "summon_steal": { const z=this.target(o,"weak"); if(z>=0 && (!v||o.mz[z].atk<=v)) this.takeControl(o,z,p); else this.log("Niemand lässt sich überreden …"); break; }
      case "summon_vest": { const ms=p.mz.filter(Boolean).sort((a,b)=>b.atk-a.atk); if(ms[0]){ ms[0].vest=true; this.log(`${ms[0].card.name} trägt jetzt eine Schutzweste`); } break; }
      case "summon_copy_atk": { const me=p.mz.find(m=>m&&m.card===c), top=o.mz.filter(m=>m&&!m.faceDown).sort((a,b)=>b.atk-a.atk)[0];
        if(me&&top&&top.atk>me.atk){ me.atk=top.atk; this.log(`${c.name} analysiert ${top.card.name}: ATK ${top.atk}`); } break; }
      case "summon_team_draw": { const n=Math.min(v||2, p.mz.filter(m=>m&&m.card!==c&&m.card.attr===c.attr).length); for(let i=0;i<n;i++) this.draw(p); if(n) this.log(`Teamgeist: ${this.me(p,"du ziehst","zieht")} ${n} Karte(n)`); break; }
      // Celestial
      case "cel_supernova": { const me=p.mz.find(m=>m&&m.card===c), a=me?me.atk:c.atk; this.bn("GROSSFAHNDUNG!");
        o.mz.forEach((m,i)=>{ if(m&&!this.isImmune(m)&&m.atk<a) this.destroy(o,i); }); break; }
      case "cel_blackhole": { const me=p.mz.find(m=>m&&m.card===c); let n=0; this.bn("BANDENKRIEG!");
        [p,o].forEach(pl=>pl.mz.forEach((m,i)=>{ if(m&&m!==me&&!this.isImmune(m)){ this.destroy(pl,i); n++; } }));
        if(me&&n){ me.atk+=300*n; this.log(`${c.name} gewinnt den Bandenkrieg gegen ${n} Charakter(e): +${300*n} ATK`); } break; }
      case "cel_eclipse": { const z=this.target(o,"strong"); if(z>=0){ this.bn("BESTECHUNG!"); this.takeControl(o,z,p); } break; }
      case "cel_constellation": { const ms=p.grave.filter(x=>x.type==="monster").sort((a,b)=>b.atk-a.atk).slice(0,2);
        ms.forEach(x=>{ if(this.freeZone(p.mz)<0) return; p.grave.splice(p.grave.indexOf(x),1); this.place(p,x,"def"); const m=p.mz.find(y=>y&&y.card===x); if(m) m.faceDown=false; this.log(`Alarmierung: ${x.name} rückt wieder an!`); }); break; }
      case "cel_comet": { const me=p.mz.find(m=>m&&m.card===c); this.bn("VERFOLGUNGSJAGD!"); this.damage(o,Math.round((me?me.atk:c.atk)/2),c.name); break; }
    }
  },
  /* Effekt nach Ansage auslösen (bei der KI erst, wenn du die Ansage weggetippt hast) */
  triggerSummon(p,c,head,extra){
    if(p===this.AI){ const prev=this.announce(p,c,head,extra); this._ann=prev.then(()=>{ if(!this.over){ this.monsterEffect(p,c); this.render(); } }); }
    else { this.announce(p,c,head,extra); this.monsterEffect(p,c); }
  },
  sendAct(fn,args){ Net.send({t:"act",fn,a:args}); this.waiting=true; this.mode=null; this.render(); return true; },
  summon(p, handIdx, pos, tributes=[]){
    if(this.client) return this.sendAct("summon",[handIdx,pos,tributes]);
    const c=p.hand[handIdx]; if(!c||c.type!=="monster"||p.summoned) return false;
    if(tributes.length<this.tributesNeeded(c)) return false;
    tributes.forEach(z=>{ if(p.mz[z]){ p.grave.push(p.mz[z].card); p.mz[z]=null; } });
    if(this.freeZone(p.mz)<0) return false;
    p.hand.splice(handIdx,1); p.summoned=true; this.place(p,c,pos);
    if(p===this.P){ Quests.track("summon"); if(c.rarity==="CE") Quests.track("celestial"); }
    CardStats.play(this,p,c);
    Sound.play(c.rarity==="CE"&&pos==="atk"?"celestial":pos==="atk"?"summon":"set");
    if(pos==="atk"){ this.log(`${this.me(p,"Du schickst","schickt")} ${c.name} ins Feld!`);
      this.triggerSummon(p,c,`${p.name} schickt einen Charakter ins Feld!`, tributes.length?`Dafür räumen ${tributes.length} Charakter(e) das Feld.`:""); }
    else this.log(`${this.me(p,"Du setzt","setzt")} einen Charakter verdeckt.`);
    this.render(); return true;
  },
  changePos(p,z){
    if(this.client) return this.sendAct("changePos",[z]);
    const m=p.mz[z]; if(!m||m.changed||m.attacks) return;
    const wasDown=m.faceDown; m.pos = m.pos==="atk"?"def":"atk"; m.changed=true;
    this.log(`${m.card.name} wechselt in ${m.pos==="atk"?"Angriffs":"Verteidigungs"}position`);
    if(m.pos==="atk" && wasDown){ m.faceDown=false; this.triggerSummon(p,m.card,`${p.name} deckt einen Charakter auf!`); }
    this.render();
  },
  setST(p, handIdx){
    if(this.client) return this.sendAct("setST",[handIdx]);
    const z=this.freeZone(p.st); if(z<0) return false;
    const c=p.hand.splice(handIdx,1)[0]; p.st[z]={card:c,faceDown:true};
    this.log(`${this.me(p,"Du setzt","setzt")} eine Karte verdeckt.`); this.render(); return true;
  },

  /* ----- Fusion ----- */
  fusionOptions(p){
    const pool=[ ...p.hand.map((c,i)=>c.type==="monster"?{c,src:"hand",i,atk:c.atk}:null).filter(Boolean),
                 ...p.mz.map((m,i)=>m?{c:m.card,src:"field",i,atk:m.atk}:null).filter(Boolean) ];
    const seen=new Set(), out=[];
    p.extra.forEach((f,ei)=>{
      if(seen.has(f.id)) return; seen.add(f.id);
      const used=[]; let ok=true;
      const mats=[...f.materials].sort((a,b)=>(a==="any")-(b==="any"));   // spezifische Rollen zuerst
      for(const m of mats){
        const cand=pool.filter(x=>!used.includes(x)&&(m==="any"||x.c.attr===m)).sort((a,b)=>a.atk-b.atk)[0];
        if(!cand){ok=false;break} used.push(cand);
      }
      if(!ok) return;
      if(!used.some(u=>u.src==="field") && this.freeZone(p.mz)<0) return;
      out.push({fusion:f, ei, mats:used});
    });
    return out;
  },
  doFusion(p, opt){
    if(p===this.P) Quests.track("fusion");
    // Materialien über die Karte selbst finden (Positionen können sich verschoben haben)
    opt.mats.forEach(m=>{
      if(m.src==="field"){ const z=p.mz.findIndex(x=>x&&x.card===m.c); if(z>=0){ p.grave.push(p.mz[z].card); p.mz[z]=null; } }
      else { const h=p.hand.indexOf(m.c); if(h>=0) p.grave.push(p.hand.splice(h,1)[0]); }
    });
    const ei=p.extra.findIndex(c=>c.id===opt.fusion.id); const f=p.extra.splice(ei,1)[0];
    this.place(p,f,"atk"); this.bn("FUSION!");
    this.log(`${this.me(p,"Du bildest","bildet")} ${f.name}!`);
    this.triggerSummon(p,f,`${p.name} bildet eine Fusion!`,`Material: ${opt.mats.map(m=>m.c.name).join(" + ")}`);
  },
  pickFusion(opts){
    return new Promise(res=>{
      $("modalCard").innerHTML=`<h2 style="color:var(--yellow);text-align:center;margin-bottom:8px">Fusion wählen</h2><div class="fusion-pick">${opts.map((o,k)=>`<div class="opt">${cardHTML(o.fusion)}
        <button class="small red" data-k="${k}">Fusion: ${o.mats.map(m=>esc(m.c.name.split(" ").slice(-1)[0])).join(" + ")}</button></div>`).join("")}</div>`;
      $("modalActs").innerHTML="";
      const x=document.createElement("button");x.textContent="Abbrechen";x.className="ghost";x.onclick=()=>UI.closeModal();$("modalActs").appendChild(x);
      $("modalCard").querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{UI._onClose=null;UI.closeModal();res(opts[+b.dataset.k])});
      UI._onClose=()=>res(null); $("modal").classList.add("show");
    });
  },

  /* ----- Maßnahmen / Tricks ----- */
  canActivate(p,c){
    const o=this.opp(p), gm=p.grave.some(x=>x.type==="monster");
    switch(c.effect){
      case "boost": case "boost_all": case "heal_per_monster": case "burn_per_monster": case "scapegoat": return this.monsterCount(p)>0;
      case "destroy_best": case "weaken": case "bounce": case "destroy_weak": return this.target(o,"strong")>=0;
      case "steal": { const z=this.target(o,"weak"); return z>=0 && this.freeZone(p.mz)>=0 && (!c.val||o.mz[z].atk<=c.val); }
      case "weaken_all": case "lock_all": case "def_mode": return this.monsterCount(o)>0;
      case "destroy_level": return o.mz.some(m=>m&&!this.isImmune(m)&&m.card.level<=c.val);
      case "destroy_st": case "destroy_all_st": return this.setCount(o)>0;
      case "revive": return gm;
      case "revive_field": return gm && this.freeZone(p.mz)>=0;
      case "fusion": return this.fusionOptions(p).length>0;
      case "destroy_all": return this.monsterCount(o)+this.monsterCount(p)>0;
      case "discard": return o.hand.length>0;
      case "mill": return o.deck.length>0;
      case "search_monster": return p.deck.some(x=>x.type==="monster"&&x.level<=4);
      case "search_spell": return p.deck.some(x=>x.type==="spell");
      case "extra_summon": return p.summoned;
      case "reset_atk": return [...p.mz,...o.mz].some(m=>m&&m.atk!==m.card.atk);
      case "cel_heaven_raid": return o.mz.some(m=>m&&!this.isImmune(m));
      case "discard_best": return o.hand.length>0;
      case "extra_attack": return p.mz.some(m=>m&&m.attacked&&m.pos==="atk"&&!(m.lockedUntil>=this.turn)) && this.canBattle();
      case "recover_spell": return p.grave.some(x=>x.type==="spell"&&x!==c&&x.effect!=="recover_spell");
      case "percent_burn": return o.lp>0;
      case "cel_starmap": return p.hand.length-1<6 && p.deck.length>0;
      case "cel_event_horizon": case "cel_shooting_star": return o.hand.length>0;
      case "cel_lp_swap": return p.lp<o.lp;
    }
    return true;
  },
  /* Vorschau-Text für die Ansage */
  spellPreview(p,c,targetZ){
    const o=this.opp(p), nm=z=>z>=0&&o.mz[z]?(o.mz[z].faceDown?"dein verdeckter Charakter":o.mz[z].card.name):"";
    const s=nm(this.target(o,"strong")), w=nm(this.target(o,"weak")), n=this.monsterCount(p);
    return ({destroy_best:`Ziel: ${s}`, destroy_weak:`Ziel: ${w}`, weaken:`Ziel: ${s} (−${c.val} ATK)`, bounce:`Ziel: ${s} muss zurück auf deine Hand`,
      steal:`${w} läuft zum Gegner über!`, boost:p.mz[targetZ]?`${p.mz[targetZ].card.name} +${c.val} ATK`:"", destroy_st:"Eine deiner verdeckten Karten wird entfernt!",
      destroy_all_st:"Alle deine verdeckten Karten werden entfernt!", burn:`Du verlierst ${c.val} LP`, heal:`${p.name} erhält ${c.val} LP`,
      discard:`Du verlierst ${c.val} Handkarte(n)`, mill:`Du legst ${c.val} Karte(n) vom Deck ab`, lock_all:"Deine Charaktere können im nächsten Zug nicht angreifen",
      def_mode:"Alle deine Charaktere müssen in Verteidigung", burn_per_monster:`Du verlierst ${c.val*n} LP`, heal_per_monster:`${p.name} erhält ${c.val*n} LP`,
      destroy_level:`Alle deine Charaktere bis Stufe ${c.val} scheiden aus`, weaken_all:`Alle deine Charaktere −${c.val} ATK`, boost_all:`Alle gegnerischen Charaktere +${c.val} ATK`,
      destroy_all:"Alle Charaktere auf dem Feld scheiden aus!", reset_atk:"Alle Werte werden zurückgesetzt",
      cel_heaven_raid:"Alle deine Charaktere scheiden aus!", cel_starmap:`${p.name} füllt die Hand auf 6 Karten auf`, cel_event_horizon:"Du legst alle Handkarten ab!",
      cel_shooting_star:"2 deiner Handkarten werden gestohlen!", cel_lp_swap:`Die LP werden getauscht: ${p.lp} ↔ ${o.lp}`})[c.effect]||"";
  },
  async activateSpell(p, handIdx, targetZ, fusionOpt){
    const c=p.hand[handIdx]; if(!c||c.type!=="spell") return false;
    if(this.client){
      let fid=null;
      if(c.effect==="fusion"){ const o=await this.pickFusion(this.fusionOptions(p)); if(!o) return false; fid=o.fusion.id; }
      return this.sendAct("activateSpell",[handIdx, targetZ==null?null:targetZ, fid]);
    }
    const o=this.opp(p), v=c.val;
    if(!this.canActivate(p,c)){ if(p===this.P) toast("Kein passendes Ziel!"); return false; }
    if(c.effect==="boost" && (targetZ==null||!p.mz[targetZ])) return false;
    if(c.effect==="fusion"){
      if(!fusionOpt){ const opts=this.fusionOptions(p); fusionOpt = p===this.P ? await this.pickFusion(opts) : opts[0]; }
      if(!fusionOpt) return false;
    }
    p.hand.splice(p.hand.indexOf(c),1); p.grave.push(c);
    if(p===this.P){ Quests.track("spell"); if(c.rarity==="CE") Quests.track("celestial"); }
    this._killer=c; CardStats.play(this,p,c);
    await this.announce(p,c,`${p.name} setzt ${c.law==="Trick"?"einen Trick":"eine "+c.law+"-Maßnahme"} ein!`,this.spellPreview(p,c,targetZ));
    if(this.over) return false;
    this.bn(c.law==="Trick"?c.name+"!":c.law+"!"); this.fxStamp(c); Sound.play(c.rarity==="CE"?"celestial":c.law==="Trick"?"trick":"stamp");
    this.log(`${this.who(p)}: ${c.name}${c.ref&&c.ref!==c.law?" ("+c.ref+")":""}`);
    const n=this.monsterCount(p);
    switch(c.effect){
      case "heal": this.heal(p,v); break;
      case "burn": this.damage(o,v,c.name); break;
      case "draw": for(let i=0;i<v;i++) this.draw(p); break;
      case "boost": p.mz[targetZ].atk+=v; this.log(`${p.mz[targetZ].card.name} +${v} ATK`); break;
      case "boost_all": p.mz.forEach(m=>m&&(m.atk+=v)); this.log(`Alle eigenen Charaktere +${v} ATK`); break;
      case "weaken": { const m=o.mz[this.target(o,"strong")]; m.atk=Math.max(0,m.atk-v); this.log(`${m.card.name} −${v} ATK`); break; }
      case "weaken_all": o.mz.forEach(m=>m&&!this.isImmune(m)&&(m.atk=Math.max(0,m.atk-v))); this.log(`Gegnerische Charaktere −${v} ATK`); break;
      case "destroy_best": this.destroy(o,this.target(o,"strong")); break;
      case "destroy_weak": this.destroy(o,this.target(o,"weak")); break;
      case "destroy_level": o.mz.forEach((m,i)=>{ if(m&&!this.isImmune(m)&&m.card.level<=v) this.destroy(o,i); }); break;
      case "destroy_st": this.removeSet(o); break;
      case "destroy_all_st": while(this.removeSet(o)); break;
      case "destroy_all": [this.P,this.AI].forEach(pl=>pl.mz.forEach((m,i)=>m&&!this.isImmune(m)&&this.destroy(pl,i))); break;
      case "bounce": this.bounceM(o,this.target(o,"strong")); break;
      case "steal": this.takeControl(o,this.target(o,"weak"),p); break;
      case "lock_all": o.mz.forEach(m=>m&&(m.lockedUntil=this.turn+1)); this.log("Gegnerische Charaktere werden festgehalten!"); break;
      case "def_mode": o.mz.forEach(m=>{ if(m&&!this.isImmune(m)){ m.pos="def"; m.faceDown=false; } }); this.log("Hände hoch! Alle gegnerischen Charaktere in Verteidigung."); break;
      case "reset_atk": [...p.mz,...o.mz].forEach(m=>m&&(m.atk=m.card.atk)); this.log("Lage beruhigt – alle Werte zurückgesetzt."); break;
      case "discard": this.discard(o,v||1); break;
      case "mill": this.mill(o,v||1); break;
      case "heal_per_monster": this.heal(p,v*n); break;
      case "burn_per_monster": this.damage(o,v*n,c.name); break;
      case "search_monster": { const m=p.deck.filter(x=>x.type==="monster"&&x.level<=4).sort((a,b)=>b.atk-a.atk)[0]; p.deck.splice(p.deck.indexOf(m),1); p.hand.push(m); this.log(`${this.me(p,"Du findest","findet")} ${p===this.P?m.name:"einen Charakter"}`); break; }
      case "search_spell": { const ss=p.deck.filter(x=>x.type==="spell"); const m=ss[Math.floor(Math.random()*ss.length)]; p.deck.splice(p.deck.indexOf(m),1); p.hand.push(m); this.log(`${this.me(p,"Du findest","findet")} ${p===this.P?m.name:"eine Maßnahme"}`); break; }
      case "extra_summon": p.summoned=false; this.log(`${this.me(p,"Du darfst","darf")} noch einen Charakter ausspielen`); break;
      case "revive": { const ms=p.grave.filter(x=>x.type==="monster").sort((a,b)=>b.atk-a.atk)[0]; p.grave.splice(p.grave.indexOf(ms),1); p.hand.push(ms); this.log(`${ms.name} ist zurück auf der Hand!`); break; }
      case "revive_field": { const ms=p.grave.filter(x=>x.type==="monster").sort((a,b)=>b.atk-a.atk)[0]; p.grave.splice(p.grave.indexOf(ms),1); this.place(p,ms,"atk"); this.log(`${ms.name} ist zurück im Einsatz!`); break; }
      case "scapegoat": { let wi=-1,wv=1e9; p.mz.forEach((m,i)=>{ if(m&&m.atk<wv){wv=m.atk;wi=i} }); this.destroy(p,wi); this.damage(o,wv,c.name); break; }
      case "fusion": this.doFusion(p,fusionOpt); break;
      case "discard_best": { const val=x=>x.type==="monster"||x.type==="fusion"?x.atk+x.level*100:RANK[x.rarity]*600+800;
        const i=o.hand.reduce((bi,x,j,a)=>val(x)>val(a[bi])?j:bi,0); const x=o.hand.splice(i,1)[0]; o.grave.push(x); this.log(`Durchsuchung: ${x.name} wird sichergestellt!`); break; }
      case "extra_attack": { const m=p.mz.filter(m=>m&&m.attacked&&m.pos==="atk").sort((a,b)=>b.atk-a.atk)[0]; if(m){ m.attacked=false; m.attacks=Math.max(0,m.attacks-1); this.log(`Überstunden: ${m.card.name} darf noch einmal angreifen!`); } break; }
      case "recover_spell": { for(let i=p.grave.length-1;i>=0;i--){ const x=p.grave[i]; if(x.type==="spell"&&x!==c&&x.effect!=="recover_spell"){ p.grave.splice(i,1); p.hand.push(x); this.log(`Beweismittel gesichert: ${x.name} zurück auf die Hand`); break; } } break; }
      case "percent_burn": this.damage(o,Math.max(100,Math.round(o.lp*(v||25)/100/50)*50),c.name); break;
      // Celestial
      case "cel_heaven_raid": o.mz.forEach((m,i)=>{ if(m&&!this.isImmune(m)) this.destroy(o,i); }); p.mz.forEach(m=>m&&(m.lockedUntil=this.turn)); this.log("Großrazzia! Deine Charaktere greifen in diesem Zug nicht mehr an."); break;
      case "cel_starmap": { let k=0; while(p.hand.length<6 && p.deck.length){ this.draw(p); k++; } this.log(`${this.me(p,"Du ziehst","zieht")} ${k} Karte(n)`); break; }
      case "cel_event_horizon": { const n=o.hand.length; o.grave.push(...o.hand.splice(0)); for(let i=0;i<Math.max(0,n-1);i++) this.draw(o,true); this.log(`Aktenvernichtung: ${this.me(o,"Du verlierst","verliert")} ${n} Handkarten und ${this.me(o,"ziehst","zieht")} ${Math.max(0,n-1)} nach`); break; }
      case "cel_shooting_star": { let k=0; for(;k<2&&o.hand.length;k++){ const x=o.hand.splice(Math.floor(Math.random()*o.hand.length),1)[0]; p.hand.push(x); } this.log(`Taschenzug: ${k} Handkarte(n) gestohlen!`); break; }
      case "cel_lp_swap": { const a=p.lp; p.lp=o.lp; o.lp=a; this.floatText($("myLP"),"⇄","#ffd23f"); this.floatText($("oppLP"),"⇄","#ffd23f"); this.log(`Identitätstausch! Die LP werden getauscht (${p.lp} / ${o.lp})`); if(o.lp<=0) this.win(p); break; }
    }
    this.render(); return true;
  },

  /* ----- Reaktionen des Verteidigers. true = Angriff gestoppt ----- */
  async checkTrap(attacker, fromZ){
    const d=this.opp(attacker);
    const traps=d.st.map((s,i)=>s&&s.card.type==="trap"?i:-1).filter(i=>i>=0);
    if(!traps.length||this.over) return false;
    let ti=-1;
    if(d===this.P && !this.autoP){
      for(const i of traps){
        const att=attacker.mz[fromZ]; if(!att) return false;
        const use = await new Promise(res=>UI.modal(d.st[i].card,[[`Reaktion gegen ${att.card.name} einsetzen`,()=>res(true),"red"]],null,()=>res(false),"Nicht einsetzen"));
        if(use){ ti=i; break; }
      }
      if(ti<0) return false;
    } else if(this.host){
      const r = await Net.ask("trap",{traps:traps.map(i=>d.st[i].card._k), att:attacker.mz[fromZ]?attacker.mz[fromZ].card.name:"?"});
      ti = r>=0 && r<traps.length ? traps[r] : -1;
    } else ti=AI.pickTrap(traps, attacker.mz[fromZ], d);
    if(ti<0) return false;
    const t=d.st[ti].card; d.st[ti]=null; d.grave.push(t); Sound.play("alarm"); this._killer=t; CardStats.play(this,d,t);
    const a=attacker.mz[fromZ];
    await this.announce(d,t,`${d.name} reagiert auf deinen Angriff!`,`Gegen: ${a?a.card.name:"deinen Angreifer"}`);
    if(this.over) return true;
    this.bn(t.law==="Trick"?t.name+"!":t.law+"!"); this.fxStamp(t);
    this.log(`${this.me(d,"Du setzt","setzt")} ${t.name} ein!`); await sleep(600);
    const imm=this.isImmune(a);
    switch(t.effect){
      case "trap_weaken": if(a&&!imm){ a.atk=Math.max(0,a.atk-t.val); this.log(`${a.card.name} −${t.val} ATK`); } this.render(); return false;
      case "trap_weaken_all": attacker.mz.forEach(m=>m&&!this.isImmune(m)&&(m.atk=Math.max(0,m.atk-t.val))); this.log(`Alle Angreifer −${t.val} ATK`); this.render(); return false;
      case "negate": this.log("Angriff abgewehrt!"); break;
      case "mirror": if(!imm) this.destroy(attacker,fromZ); else this.log("Immun – Angriff nur abgewehrt!"); break;
      case "counter_burn": this.log("Angriff abgewehrt!"); this.damage(attacker,t.val,t.name); break;
      case "trap_destroy_all_atk": attacker.mz.forEach((m,i)=>{ if(m&&m.pos==="atk"&&!this.isImmune(m)) this.destroy(attacker,i); }); break;
      case "trap_bounce": if(!imm) this.bounceM(attacker,fromZ); break;
      case "trap_heal": this.log("Angriff abgewehrt!"); this.heal(d,t.val); break;
      case "trap_steal": if(imm||!this.takeControl(attacker,fromZ,d)) { if(!imm) this.destroy(attacker,fromZ); } break;
      case "trap_lock": attacker.mz.forEach(m=>m&&(m.lockedUntil=this.turn+2)); this.log("Angriff abgewehrt – alle Angreifer festgehalten!"); break;
      case "trap_draw": this.log("Angriff abgewehrt!"); for(let i=0;i<(t.val||1);i++) this.draw(d); break;
      case "trap_ambush": { const ds=d.mz.map((m,i)=>m?{m,i}:null).filter(Boolean).sort((x,y)=>y.m.atk-x.m.atk)[0];
        if(!a||!ds){ this.log("Hinterhalt ins Leere – Angriff abgewehrt"); break; }
        this.log(`Hinterhalt! ${ds.m.card.name} (${ds.m.atk}) stellt ${a.card.name} (${a.atk})`);
        if(ds.m.atk>a.atk && !imm){ this._killer=ds.m.card; this.destroy(attacker,fromZ); } else if(ds.m.atk<a.atk){ this._killer=a.card; this.destroy(d,ds.i); } else { if(!imm) this.destroy(attacker,fromZ); this.destroy(d,ds.i); } break; }
      case "trap_freeze": this.log("Fahrzeugsperre! Angriff abgewehrt"); if(a&&!imm){ a.atk=Math.max(0,a.atk-(t.val||500)); a.lockedUntil=this.turn+3; } break;
      case "cel_moon_mirror": if(a&&!imm){ const atk=a.atk; this.destroy(attacker,fromZ); this.damage(attacker,atk,t.name); } else this.log("Immun – Angriff nur abgewehrt!"); break;
      case "cel_wormhole": if(a&&!imm){ attacker.mz[fromZ]=null; this.fxPoof(attacker,fromZ); if(a.card.type==="fusion") attacker.extra.push(a.card); else attacker.deck.splice(Math.floor(Math.random()*(attacker.deck.length+1)),0,a.card);
          this.log(`${a.card.name} verschwindet im Fluchttunnel!`); } else this.log("Immun – Angriff nur abgewehrt!"); this.draw(d); break;
    }
    if(attacker.mz[fromZ]===a && a){ a.attacks++; a.attacked = a.attacks>=this.maxAttacks(a); }
    this.render(); return true;
  },
  async attack(p, fromZ, toZ){ // toZ=null => direkt
    const a=p.mz[fromZ], o=this.opp(p);
    if(this.client){ if(this.canAttack(a) && (toZ!=null || this.canDirect(p,a))) this.sendAct("attack",[fromZ,toZ]); return; }
    if(this.over||!this.canAttack(a)) return;
    if(toZ==null && !this.canDirect(p,a)) return;
    if(toZ!=null && !this.validTargets(o).includes(toZ)) { if(p===this.P) toast("Ein Charakter mit Deckung schützt die anderen!"); return; }
    this.busy=true;
    try{
      if(await this.checkTrap(p,fromZ)) return;
      if(!p.mz[fromZ]||p.mz[fromZ]!==a) return;
      a.attacks++; a.attacked = a.attacks>=this.maxAttacks(a);
      await this.fxAttack(p,fromZ,toZ);
      this._lifelink = a.card.effect==="lifelink" ? {p} : null; this._killer=a.card;
      if(toZ==null){ if(p===this.P) Quests.track("direct"); this.battleDamage(o,a.atk,a.card.name); return; }
      const d=o.mz[toZ]; if(!d) return;
      if(d.faceDown){ d.faceDown=false; this.log(`${d.card.name} wird aufgedeckt!`); this.render(); await sleep(600); }
      let won=false;
      if(d.pos==="atk"){
        if(a.atk>d.atk){ this.destroy(o,toZ,"battle"); this.battleDamage(o,a.atk-d.atk,a.card.name); won=o.mz[toZ]!==d; }
        else if(a.atk<d.atk){ this._killer=d.card; this._lifelink = d.card.effect==="lifelink" ? {p:o} : null; this.destroy(p,fromZ,"battle"); this.battleDamage(p,d.atk-a.atk,d.card.name); }
        else { this.destroy(o,toZ,"battle"); this.destroy(p,fromZ,"battle"); this.log("Beide scheiden aus!"); }
      } else {
        const df=d.card.def;
        if(a.atk>df){ this.destroy(o,toZ,"battle"); won=!o.mz[toZ]||o.mz[toZ]!==d; if(a.card.effect==="pierce") this.battleDamage(o,a.atk-df,"Durchschlag"); }
        else if(a.atk<df){ this.battleDamage(p,df-a.atk,"Verteidigung"); }
        else this.log("Kein Schaden.");
      }
      if(won && p.mz[fromZ]===a){
        if(a.card.effect==="battle_heal") this.heal(p,a.card.val);
        if(a.card.effect==="battle_burn") this.damage(o,a.card.val,a.card.name);
        if(a.card.effect==="battle_draw"){ this.draw(p); this.log(`${a.card.name}: ${this.me(p,"du ziehst","zieht")} 1 Karte`); }
        if(a.card.effect==="cel_timeloop" && a.loopTurn!==this.turn){ a.loopTurn=this.turn; a.attacks=Math.max(0,a.attacks-1); a.attacked=false; this.bn("EINBRUCHSSERIE!"); this.log(`${a.card.name} darf noch einmal angreifen!`); }
      }
      if(d.card.effect==="cel_gravity" && p.mz[fromZ]===a && !d.faceDown){ a.atk=Math.max(0,a.atk-500); this.log(`Personenschutz: ${a.card.name} −500 ATK`); }
    } finally { this.busy = this.active===this.AI && !this.over && !this.host; this.render(); }   // erst freigeben, dann zeichnen (sonst bleibt „Zug beenden“ grau)
  },

  /* ---------- Animationen ---------- */
  zoneEl(p,z){ const el=(p===this.P?$("myMZ"):$("oppMZ")); return el&&el.children[z]; },
  async fxAttack(p, fromZ, toZ){
    Sound.play("attack"); setTimeout(()=>Sound.play("hit"),380);
    if(this.host) Net.send({t:"fx",k:"atk",s:p===this.P?"h":"g",from:fromZ,to:toZ});
    const src=this.zoneEl(p,fromZ), a=p.mz[fromZ];
    const dst = toZ==null ? (p===this.P?$("oppLP"):$("myLP")).parentElement : this.zoneEl(this.opp(p),toZ);
    if(!src||!dst||!a) return;
    const fx=ATTACK_FX[a.card.attr]||ATTACK_FX.streife;
    const r1=src.getBoundingClientRect(), r2=dst.getBoundingClientRect();
    const dx=(r2.left+r2.width/2)-(r1.left+r1.width/2), dy=(r2.top+r2.height/2)-(r1.top+r1.height/2);
    const ghost=src.cloneNode(true); ghost.className="fx-ghost";
    Object.assign(ghost.style,{left:r1.left+"px",top:r1.top+"px",width:r1.width+"px",height:r1.height+"px"});
    $("fx").appendChild(ghost);
    if(REDUCED()){ ghost.remove(); this.fxImpact(r2,fx,a.card); await sleep(500); return; }
    const anim=ghost.animate([
      {transform:"translate(0,0) scale(1) rotate(0)"},
      {transform:`translate(${-dx*.08}px,${-dy*.08}px) scale(1.12) rotate(${dx>0?-6:6}deg)`, offset:.25},
      {transform:`translate(${dx*.85}px,${dy*.85}px) scale(1.25) rotate(${dx>0?8:-8}deg)`, offset:.55},
      {transform:"translate(0,0) scale(1) rotate(0)"}
    ],{duration:820,easing:"cubic-bezier(.3,.7,.3,1)"});
    setTimeout(()=>this.fxImpact(r2,fx,a.card),450);
    await anim.finished.catch(()=>{}); ghost.remove(); await sleep(350);
  },
  fxImpact(r, fx, card){
    const cx=r.left+r.width/2, cy=r.top+r.height/2, layer=$("fx");
    // Blitzlicht in den Farben der Rolle (z. B. Blaulicht)
    const fl=document.createElement("div"); fl.className="fx-flash"; layer.appendChild(fl);
    if(!REDUCED()) fl.animate([{background:fx.flash[0],opacity:.55},{background:fx.flash[1],opacity:.45},{background:fx.flash[0],opacity:.35},{opacity:0}],{duration:520}).finished.then(()=>fl.remove()); else fl.remove();
    // Comic-Ausruf
    const w=document.createElement("div"); w.className="fx-word"; w.textContent=fx.word; w.style.left=cx+"px"; w.style.top=cy+"px"; layer.appendChild(w);
    w.animate([{transform:"translate(-50%,-50%) scale(.2) rotate(-12deg)",opacity:0},{transform:"translate(-50%,-50%) scale(1.15) rotate(-6deg)",opacity:1,offset:.25},
      {transform:"translate(-50%,-60%) scale(1) rotate(-6deg)",opacity:1,offset:.75},{transform:"translate(-50%,-80%) scale(.9) rotate(-6deg)",opacity:0}],{duration:REDUCED()?600:1000}).finished.then(()=>w.remove());
    // Partikel: Rollen-Symbole + Emoji der Karte
    if(REDUCED()) return;
    const parts=[...fx.parts,...fx.parts,card.art.emoji||"💥","💥"];
    parts.forEach((e,i)=>{ const s=document.createElement("div"); s.className="fx-part"; s.textContent=e; s.style.left=cx+"px"; s.style.top=cy+"px"; layer.appendChild(s);
      const ang=(i/parts.length)*Math.PI*2+Math.random()*.5, dist=60+Math.random()*70;
      s.animate([{transform:"translate(-50%,-50%) scale(.4)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(ang)*dist}px),calc(-50% + ${Math.sin(ang)*dist}px)) scale(1.2) rotate(${Math.random()*80-40}deg)`,opacity:0}],
        {duration:700+Math.random()*300,easing:"cubic-bezier(.2,.8,.3,1)"}).finished.then(()=>s.remove()); });
    const field=$("duel"); field.classList.remove("shake"); void field.offsetWidth; field.classList.add("shake");
  },
  fxPoof(p,z){
    Sound.play("boom");
    if(this.host) Net.send({t:"fx",k:"poof",s:p===this.P?"h":"g",z});
    const el=this.zoneEl(p,z); if(!el||UI.current!=="duel") return;
    const r=el.getBoundingClientRect(), s=document.createElement("div"); s.className="fx-part"; s.textContent="💨";
    s.style.left=(r.left+r.width/2)+"px"; s.style.top=(r.top+r.height/2)+"px"; s.style.fontSize="54px"; $("fx").appendChild(s);
    s.animate([{transform:"translate(-50%,-50%) scale(.5)",opacity:1},{transform:"translate(-50%,-70%) scale(1.8)",opacity:0}],{duration:REDUCED()?300:700}).finished.then(()=>s.remove());
  },
  fxStamp(c){
    if(this.host) Net.send({t:"fx",k:"stamp",c:c._k});
    if(UI.current!=="duel"||REDUCED()) return;
    const s=document.createElement("div"); s.className="fx-stamp "+(c.law||""); s.textContent=c.ref&&c.ref!==c.law?c.ref:(c.law==="Trick"?"TRICK!":c.law); $("fx").appendChild(s);
    s.animate([{transform:"translate(-50%,-50%) scale(2.6) rotate(-14deg)",opacity:0},{transform:"translate(-50%,-50%) scale(1) rotate(-8deg)",opacity:.95,offset:.25},
      {transform:"translate(-50%,-50%) scale(1) rotate(-8deg)",opacity:.95,offset:.8},{opacity:0,transform:"translate(-50%,-50%) scale(1) rotate(-8deg)"}],{duration:1100}).finished.then(()=>s.remove());
  },
  floatText(el, txt, color){
    if(!el||UI.current!=="duel") return;
    const r=el.getBoundingClientRect(), s=document.createElement("div"); s.className="fx-num"; s.textContent=txt; s.style.color=color;
    s.style.left=(r.left+r.width/2)+"px"; s.style.top=(r.top)+"px"; $("fx").appendChild(s);
    s.animate([{transform:"translate(-50%,0)",opacity:1},{transform:"translate(-50%,-40px)",opacity:0}],{duration:1200}).finished.then(()=>s.remove());
  },

  /* ---------- Spieler-Interaktion ---------- */
  myTurn(){ return !this.spectate && this.active===this.P && this.ready && !this.busy && !this.over && !(this.client && this.waiting); },
  tapHand(i){
    if(this.spectate) return;
    const c=this.P.hand[i]; if(!c) return;
    if(!this.myTurn()) return UI.modal(c);
    this.mode=null; this.render();
    const acts=[]; const P=this.P;
    if(c.type==="monster"){
      const need=this.tributesNeeded(c), have=this.monsterCount(P), free=this.freeZone(P.mz)>=0;
      if(P.summoned) acts.push(["Diesen Zug schon einen Charakter gespielt",null,"ghost"]);
      else if(need>have) acts.push([`Braucht ${need} Ablösung(en) auf dem Feld`,null,"ghost"]);
      else if(need===0){
        if(free){ acts.push(["⚔️ Ins Feld schicken (ATK)",()=>this.summon(P,i,"atk"),"red"]); acts.push(["🛡️ Verdeckt setzen (DEF)",()=>this.summon(P,i,"def"),"blue"]); }
        else acts.push(["Keine freie Zone",null,"ghost"]);
      } else {
        acts.push([`⚔️ Ablösen & ins Feld (${need})`,()=>this.startTribute(i,need,"atk"),"red"]);
        acts.push([`🛡️ Ablösen & verdeckt (${need})`,()=>this.startTribute(i,need,"def"),"blue"]);
      }
    } else if(c.type==="spell"){
      if(!this.canActivate(P,c)) acts.push([c.effect==="fusion"?"Keine passenden Fusions-Materialien":"Gerade kein passendes Ziel",null,"ghost"]);
      else if(c.effect==="boost") acts.push(["⚖️ Maßnahme – Ziel wählen",()=>{this.mode={type:"boost",handIdx:i};this.log("Wähle deinen Charakter");this.render()},"green"]);
      else acts.push([c.effect==="fusion"?"🧩 Fusion durchführen":"⚖️ Maßnahme durchführen",()=>this.activateSpell(P,i),"green"]);
    } else {
      if(this.freeZone(P.st)>=0) acts.push(["⚠️ Reaktion verdeckt setzen",()=>this.setST(P,i),"blue"]); else acts.push(["Keine freie Zone",null,"ghost"]);
    }
    UI.modal(c,acts.filter(a=>a[1]).length?acts.filter(a=>a[1]):acts);
  },
  startTribute(handIdx,need,pos){ this.mode={type:"tribute",handIdx,need,picked:[],pos}; this.log(`Wähle ${need} Charakter(e) zur Ablösung`); this.render(); },
  tapMyMonster(z){
    const m=this.P.mz[z]; if(!m) return;
    const mode=this.mode;
    if(mode&&mode.type==="tribute"){
      const k=mode.picked.indexOf(z); if(k>=0) mode.picked.splice(k,1); else mode.picked.push(z);
      if(mode.picked.length>=mode.need){ const ok=this.summon(this.P,mode.handIdx,mode.pos,mode.picked); this.mode=null; if(!ok) toast("Hat nicht geklappt"); }
      this.render(); return;
    }
    if(mode&&mode.type==="boost"){ this.mode=null; this.activateSpell(this.P,mode.handIdx,z); return; }
    if(!this.myTurn()) return UI.modal(m.card,[],m);
    const acts=[];
    if(this.canAttack(m)) acts.push([`💥 Angreifen${m.card.effect==="double_attack"?` (${2-m.attacks}×)`:""}`,()=>{this.mode={type:"attack",from:z};this.log(this.canDirect(this.P,m)&&this.monsterCount(this.AI)?"Ziel wählen – oder Direktangriff!":"Wähle ein Ziel");this.render()},"red"]);
    if(!m.changed && !m.attacks) acts.push([m.pos==="atk"?"🛡️ In Verteidigung":"⚔️ In Angriff",()=>this.changePos(this.P,z),"blue"]);
    if(m.lockedUntil>=this.turn) acts.push(["⛓️ Festgehalten – kann nicht angreifen",null,"ghost"]);
    else if(m.summonedTurn===this.turn && m.pos==="atk") acts.push(["💤 Gerade eingesetzt – greift ab der nächsten Runde an",null,"ghost"]);
    else if(!this.canBattle() && m.pos==="atk") acts.push(["Im ersten Zug kein Angriff",null,"ghost"]);
    UI.modal(m.card,acts.filter(a=>a[1]).length?acts.filter(a=>a[1]):acts,m);
  },
  tapOppMonster(z){
    const m=this.AI.mz[z]; if(!m) return;
    if(this.mode&&this.mode.type==="attack"){ const from=this.mode.from; this.mode=null; this.attack(this.P,from,z); return; }
    if(m.faceDown) UI.modal("back"); else UI.modal(m.card,[],m);
  },
  directAttack(){ if(this.mode&&this.mode.type==="attack"){ const f=this.mode.from; this.mode=null; this.attack(this.P,f,null); } },
  tapMyST(z){ const s=this.P.st[z]; if(s) UI.modal(s.card,[["Wird automatisch bei einem Angriff angeboten",null,"ghost"]]); },
  async quit(){ if(this.spectate) return Spectate.leave();
    if(this.over||await UI.ask("Einsatz abbrechen? (zählt als Niederlage)")){
    if(this.online && !this.over) Net.send({t:"quit"});
    const inTour = this.online && Tour.active();
    if(inTour && !this.over) Tour.duelEnded(false, 0, 1);
    this.over=true; this.opts.onEnd=null; this.closeReveal();
    if(inTour){ Net.endDuelConn(this.matchConn||null); UI.show("tour"); } else { if(this.online) Net.close(); UI.show("home"); } } },

  /* ---------- Rendering ---------- */
  renderMZ(p, el, mine){
    const mode=this.mode, vt = mode&&mode.type==="attack"&&!mine ? this.validTargets(p) : [];
    el.innerHTML = p.mz.map((m,i)=>{
      let cls="zone";
      if(vt.includes(i)) cls+=" target";
      if(mode&&mode.type==="tribute"&&mine&&m) cls+= mode.picked.includes(i)?" sel":" tribute";
      if(mode&&mode.type==="boost"&&mine&&m) cls+=" tribute";
      if(mode&&mode.type==="attack"&&mine&&mode.from===i) cls+=" sel";
      let inner="";
      if(m){ const pc=(m.pos==="def"?"def":"")+(m.attacked?" used":"");
        inner = m.faceDown ? `<div class="cardback ${pc}"></div>` : cardHTML(m.card,pc,"",m);
        const badges=[]; if(!m.faceDown){ if(m.card.effect==="guard") badges.push("🛡️"); if(m.card.effect==="immune") badges.push("✨"); if(m.card.effect==="double_attack") badges.push("⚔️²"); if(m.card.effect==="direct") badges.push("🎯"); }
        if(m.lockedUntil>=this.turn) badges.push("⛓️"); else if(m.summonedTurn===this.turn) badges.push("💤");
        if(badges.length) inner+=`<span class="zbadge">${badges.join("")}</span>`; }
      return `<div class="${cls}" data-z="${i}">${inner}</div>`;
    }).join("");
    el.querySelectorAll(".zone").forEach(z=>z.onclick=()=> mine?this.tapMyMonster(+z.dataset.z):this.tapOppMonster(+z.dataset.z));
  },
  renderST(p, el, mine){
    el.innerHTML = p.st.map((s,i)=>`<div class="zone st" data-z="${i}">${s?(mine?cardHTML(s.card):`<div class="cardback"></div>`):""}</div>`).join("");
    if(mine) el.querySelectorAll(".zone").forEach(z=>z.onclick=()=>this.tapMyST(+z.dataset.z));
  },
  render(){
    this._lastRender=Date.now();
    if(this.P&&this.AI) Sound.setIntense(UI.current==="duel" && Math.min(this.P.lp,this.AI.lp)<=1000);
    const P=this.P, A=this.AI; if(!P) return;
    if(this.host) Net.queueState();
    $("myLP").textContent=P.lp; $("oppLP").textContent=A.lp;
    $("myPile").textContent=`Deck ${P.deck.length} · Fusion ${P.extra.length} · Raus ${P.grave.length}`;
    $("oppPile").textContent=`Deck ${A.deck.length} · Fusion ${A.extra.length} · Raus ${A.grave.length}`;
    $("oppHand").innerHTML=A.hand.map(()=>`<div class="cardback"></div>`).join("");
    this.renderST(A,$("oppST"),false); this.renderMZ(A,$("oppMZ"),false);
    this.renderMZ(P,$("myMZ"),true); this.renderST(P,$("myST"),true);
    const my=this.myTurn();
    $("myHand").style.setProperty("--n",Math.max(1,P.hand.length)); $("oppHand")&&$("oppHand").style.setProperty("--n",Math.max(1,this.AI.hand.length));
    $("myHand").innerHTML=P.hand.map((c,i)=>{
      let playable=false;
      if(my){ if(c.type==="monster") playable=!P.summoned&&this.tributesNeeded(c)<=this.monsterCount(P)&&(this.tributesNeeded(c)>0||this.freeZone(P.mz)>=0);
        else if(c.type==="spell") playable=this.canActivate(P,c); else playable=this.freeZone(P.st)>=0; }
      return cardHTML(c,playable?"playable":"",`data-i="${i}"`);
    }).join("");
    $("myHand").querySelectorAll(".card").forEach(el=>el.onclick=()=>this.tapHand(+el.dataset.i));
    const am = this.mode&&this.mode.type==="attack" ? P.mz[this.mode.from] : null;
    $("btnDirect").classList.toggle("show", !!(am && this.canDirect(P,am)));
    const myTurnNow = !this.spectate && this.active===this.P && !this.over;
    if(myTurnNow && !my){ if(!this._blockSince) this._blockSince=Date.now(); } else this._blockSince=0;
    $("btnEnd").disabled=!myTurnNow; $("btnEnd").classList.toggle("wait", myTurnNow && !my);
    $("btnEnd").style.visibility=this.spectate?"hidden":"";
    if(this.spectate) $("myHand").innerHTML=P.hand.map(()=>`<div class="cardback"></div>`).join("");
  },
};

/* ============================ KI ============================ */
const AI = {
  pickTrap(traps, a, me=Duel.AI){
    const D=Duel;
    if(!a) return traps[0];
    // starke Angreifer lieber ausschalten/übernehmen, schwache nur abwehren
    const prio = a.atk>=2000 ? ["cel_moon_mirror","cel_wormhole","trap_ambush","trap_freeze","trap_steal","mirror","trap_destroy_all_atk","trap_bounce","trap_lock","counter_burn","trap_weaken","trap_weaken_all","negate","trap_heal","trap_draw"]
                             : ["trap_destroy_all_atk","cel_wormhole","cel_moon_mirror","trap_freeze","trap_ambush","counter_burn","trap_draw","trap_heal","trap_weaken","negate","trap_lock","trap_weaken_all","mirror","trap_bounce","trap_steal"];
    traps.sort((x,y)=>prio.indexOf(me.st[x].card.effect)-prio.indexOf(me.st[y].card.effect));
    return traps[0];
  },
  wantSpell(c){
    const D=Duel, me=D.AI, op=D.P, mc=D.monsterCount(me), oc=D.monsterCount(op);
    switch(c.effect){
      case "heal": return me.lp<=START_LP-c.val/2;
      case "heal_per_monster": return me.lp<START_LP && mc>=1;
      case "burn": case "draw": case "destroy_st": case "destroy_all_st": case "revive": case "revive_field": case "discard": case "mill":
      case "search_monster": case "search_spell": case "steal": case "destroy_best": case "destroy_weak": case "bounce": case "weaken": case "destroy_level": return true;
      case "weaken_all": case "lock_all": return oc>=1;
      case "def_mode": return oc>=1 && mc>=1;
      case "boost_all": return mc>=2||(mc>=1&&me.lp<op.lp);
      case "burn_per_monster": return mc>=1;
      case "destroy_all": return oc>mc;
      case "scapegoat": { const w=Math.min(...me.mz.filter(Boolean).map(m=>m.atk)); return w>=op.lp || (mc>=2 && w>=1200); }
      case "reset_atk": { const s=pl=>pl.mz.reduce((t,m)=>t+(m?m.atk-m.card.atk:0),0); return s(op)>s(me); }
      case "boost": return mc>=1;
      case "extra_summon": return false;   // wird nach dem Ausspielen gesondert genutzt
      case "cel_heaven_raid": return oc>=1;
      case "discard_best": return op.hand.length>=2;
      case "extra_attack": return me.mz.some(m=>m&&m.attacked&&m.atk>1500);
      case "recover_spell": return true;
      case "percent_burn": return op.lp>=2000;
      case "cel_starmap": return me.hand.length<=4;
      case "cel_event_horizon": return op.hand.length>=3;
      case "cel_shooting_star": return true;
      case "cel_lp_swap": return op.lp-me.lp>=1500;
    }
    return false;
  },
  async summonBest(){
    const D=Duel, me=D.AI, op=D.P;
    if(me.summoned) return false;
    let best=-1, bi=-1;
    me.hand.forEach((c,i)=>{ if(c.type!=="monster") return; const need=D.tributesNeeded(c);
      if(need>D.monsterCount(me)) return; if(need===0&&D.freeZone(me.mz)<0) return;
      if(need>0){ const weakest=me.mz.filter(Boolean).map(m=>m.atk).sort((a,b)=>a-b).slice(0,need).reduce((a,b)=>a+b,0); if(c.atk<=weakest) return; }
      const score=c.atk+(c.effect!=="none"?200:0);
      if(score>best){best=score;bi=i} });
    if(bi<0) return false;
    const c=me.hand[bi], need=D.tributesNeeded(c);
    const trib=me.mz.map((m,z)=>m?[m.atk,z]:null).filter(Boolean).sort((a,b)=>a[0]-b[0]).slice(0,need).map(x=>x[1]);
    const strongestOpp=Math.max(0,...op.mz.filter(Boolean).map(m=>m.faceDown?1500:(m.pos==="atk"?m.atk:0)));
    const pos = c.atk>=strongestOpp || c.def<c.atk || c.effect.startsWith("summon_") ? "atk" : "def";
    D.summon(me,bi,pos,trib); await D.idle(); await sleep(600);
    return true;
  },
  /* KI für eine beliebige Seite spielen lassen (Simulation KI gegen KI) */
  async playAs(p){ const D=Duel; if(p===D.AI) return this.play(); [D.P,D.AI]=[D.AI,D.P]; try{ await this.play(); } finally { [D.P,D.AI]=[D.AI,D.P]; } },
  async play(){
    const D=Duel, me=D.AI, op=D.P;
    // 1) Fusion, wenn lohnend
    for(let i=me.hand.length-1;i>=0;i--){
      const c=me.hand[i]; if(!c||c.effect!=="fusion") continue;
      const opts=D.fusionOptions(me).filter(o=>o.fusion.atk>Math.max(...o.mats.map(m=>m.atk)));
      if(opts.length){ opts.sort((a,b)=>b.fusion.atk-a.fusion.atk); await D.activateSpell(me,i,null,opts[0]); await D.idle(); await sleep(500); break; }
    }
    // 2) Maßnahmen/Tricks
    for(let i=me.hand.length-1;i>=0;i--){
      if(D.over) return; const c=me.hand[i]; if(!c||c.type!=="spell"||c.effect==="fusion") continue;
      if(!D.canActivate(me,c) || !this.wantSpell(c)) continue;
      const target = c.effect==="boost" ? D.strongest(me) : null;
      await D.activateSpell(me,i,target); await D.idle(); await sleep(500);
      i=Math.min(i,me.hand.length);
    }
    // 3) Reaktionen setzen
    for(let i=me.hand.length-1;i>=0;i--){ if(me.hand[i]&&me.hand[i].type==="trap" && D.freeZone(me.st)>=0){ D.setST(me,i); await sleep(400); } }
    // 4) Charakter ausspielen (+ evtl. zusätzlicher Einsatz)
    if(D.over) return;
    await this.summonBest();
    const ex=me.hand.findIndex(c=>c.effect==="extra_summon");
    if(ex>=0 && me.summoned && me.hand.some(c=>c.type==="monster"&&D.tributesNeeded(c)===0) && D.freeZone(me.mz)>=0){
      await D.activateSpell(me,ex); await D.idle(); await this.summonBest();
    }
    // 5) Angreifen
    if(!D.canBattle()) return;
    for(let z=0;z<ZONES;z++){
      for(let rep=0;rep<2;rep++){
        if(D.over) return; const a=me.mz[z]; if(!D.canAttack(a)) break;
        if(D.canDirect(me,a) && (!D.monsterCount(op) || a.card.effect==="direct")){ await D.attack(me,z,null); await sleep(700); continue; }
        let tgt=-1, tv=-1;
        D.validTargets(op).forEach(i=>{ const m=op.mz[i]; const val=m.faceDown?null:(m.pos==="atk"?m.atk:m.card.def);
          if(val===null){ if(a.atk>=1800 && tgt<0) tgt=i; return; }
          if(a.atk>val && val>tv){tv=val;tgt=i} });
        if(tgt<0) break;
        await D.attack(me,z,tgt); await sleep(700);
      }
    }
  },
};

/* ============================ ONLINE-MODUS ============================
   Peer-to-Peer über PeerJS (WebRTC). Kein eigener Server nötig: Der kostenlose
   PeerJS-Vermittlungsserver hilft nur beim Verbindungsaufbau, danach laufen die Daten
   direkt zwischen den Geräten.
   Gastgeber (host) rechnet das komplette Duell; der Gast (client) schickt nur seine
   Aktionen und bekommt nach jeder Änderung den neuen Spielstand.
   ===================================================================== */
const HIDDEN = {id:"?",_k:null,name:"Verdeckt",faction:"polizei",type:"monster",attr:"streife",level:1,atk:0,def:0,effect:"none",val:0,rarity:"N",
  law:"StPO",ref:"",materials:[],text:"",art:{emoji:"❓",c1:"#ccc",c2:"#555",img:""}};
const ONLINE_WIN=150, ONLINE_LOSS=30;

const Net = {
  peer:null, conn:null, role:null, code:"", table:{}, pend:{}, rid:0, actQ:Promise.resolve(), _sq:false, closing:false,
  cfg(){ return Object.assign({debug:0}, Store.get("peercfg",{})); },   // für Tests: eigener PeerServer
  pid(code){ return "einsatzduell-"+code.toLowerCase(); },
  newCode(){ const A="ABCDEFGHJKMNPQRSTUVWXYZ23456789"; return Array.from({length:5},()=>A[Math.floor(Math.random()*A.length)]).join(""); },
  available(){ return typeof Peer!=="undefined"; },
  /* Eigene Peer-Verbindung zum Vermittlungsserver öffnen (id = Raumcode für Gastgeber, sonst zufällig) */
  openPeer(id, onOpen, onFail){
    try{ this.peer&&this.peer.destroy(); }catch(e){}
    this.closing=false; let opened=false;
    const p=new Peer(id||undefined, this.cfg()); this.peer=p;
    p.on("open",()=>{ opened=true; onOpen&&onOpen(p); });
    p.on("connection",c=>this.route(c));
    p.on("disconnected",()=>{ if(!this.closing){ try{ p.reconnect(); }catch(e){} } });
    p.on("error",e=>{
      if(!opened){ onFail&&onFail(e); return; }
      if(e.type==="peer-unavailable" && Tour.expect && Tour.expect.role==="client") return Tour.matchFailed();
      if(e.type==="peer-unavailable" && this.role==="client" && !Tour.active()) return Lobby.error("Raum "+this.code+" nicht gefunden. Code prüfen – ist der Gastgeber noch in der Lobby?");
      if(!Tour.active()) Lobby.error(e); else console.warn("Peer:",e.type);
    });
  },
  /* Eingehende Verbindungen verteilen: Turnier-Match, Turnier-Beitritt oder normales Duell */
  route(c){
    const k=c.metadata&&c.metadata.kind;
    if(k==="match") return this.acceptMatch(c);
    if(Tour.hosting) return Tour.addMember(c);
    if(this.role==="tradehost") return Trade.accept(c);
    if(this.role==="host") return this.acceptDuel(c);
    try{ c.close(); }catch(e){}
  },
  reject(c,t){ c.on("open",()=>{ try{ c.send({t}); }catch(e){} setTimeout(()=>{ try{c.close()}catch(e){} },500); }); },
  acceptDuel(c){
    if(this.conn) return this.reject(c,"busy");
    this.conn=c;
    c.on("open",()=>{ this.wire(c); this.send({t:"welcome",name:this.name,side:this.side,v:window.APP_VERSION||"dev"}); Lobby.status("Gegner verbunden – Duell startet …"); });
  },
  acceptMatch(c){
    const e=Tour.expect;
    if(!e || e.role!=="host" || !c.metadata || c.metadata.mid!==e.mid || this.conn) return this.reject(c,"busy");
    this.conn=c; this.role="host"; this.side=e.hostSide; this.name=Tour.myName();
    c.on("open",()=>{ this.wire(c); this.send({t:"welcome",name:this.name,side:this.side,v:window.APP_VERSION||"dev",mid:e.mid}); });
  },
  async host(side,name){
    this.close(); this.role="host"; this.side=side; this.name=name; this.code=this.newCode();
    Lobby.status("Raum wird erstellt …");
    // bevorzugt über den Server – funktioniert auch mit mobilen Daten (direkte Verbindungen scheitern dort oft)
    if(Cloud.enabled()){
      try{ const code=await Cloud.createRoom({type:"duel",host:name,side}); if(this.role!=="host") return;
        this.code=code; Cloud.open(code,"org"); Cloud.mode="duel"; Lobby.showCode(code); return; }
      catch(e){ console.warn("Cloud:",e); if(this.role!=="host") return; toast("Server nicht erreichbar – versuche direkte Verbindung"); }
    }
    this.openPeer(this.pid(this.code), ()=>Lobby.showCode(this.code), e=>{ if(e.type==="unavailable-id") return this.host(side,name); Lobby.error(e); });
  },
  join(code,name){
    this.close(); this.role="client"; this.name=name; this.code=code.toUpperCase();
    Lobby.status("Verbinde mit Raum "+this.code+" …");
    this.openPeer(null, p=>{ const c=p.connect(this.pid(this.code),{reliable:true,metadata:{kind:"join"}}); this.conn=c; c.on("open",()=>this.wire(c)); }, e=>Lobby.error(e));
  },
  /* Duell- oder Tausch-Raum über den Server betreten */
  joinCloud(code,name,meta){
    this.close(); this.role="client"; this.name=name; this.code=code;
    const me="g"+Math.random().toString(36).slice(2,10), c=new MailConn("org");
    Cloud.open(code,me); Cloud.hubConn=c; Cloud.last.org=Date.now(); this.conn=c; c.on("open",()=>this.wire(c));
    c.send({t:"t_join"});
    Lobby.status(`Verbinde mit ${meta.host||"Gastgeber"} …`);
    setTimeout(()=>{ if(this.conn===c && !Duel.online && !Trade.active && this.role==="client"){ Lobby.error("Der Raum antwortet nicht. Ist der Gastgeber noch in der Lobby?"); } },20000);
  },
  /* Turnier: direkte Verbindung zum Match-Gegner aufbauen */
  connectMatch(peerId, mid){
    if(!this.peer) return Tour.matchFailed();
    this.role="client"; this.name=Tour.myName();
    const c=this.peer.connect(peerId,{reliable:true,metadata:{kind:"match",mid}}); this.conn=c; c.on("open",()=>this.wire(c));
  },
  wire(c){ c=c||this.conn; c.on("data",m=>{ try{ this.onData(m,c); }catch(e){ console.error(e); } }); c.on("close",()=>this.onConnClose(c)); },
  send(m){ try{ if(this.conn&&this.conn.open) this.conn.send(m); }catch(e){ console.error(e); } },
  sendTo(c,m){ try{ if(c&&c.open) c.send(m); }catch(e){ console.error(e); } },
  ask(kind,data){ return new Promise(res=>{ const id=++this.rid; this.pend[id]=res; this.send({t:"ask",id,kind,data}); }); },
  /* nur die Duell-Verbindung beenden (Turnier-Verbindung bleibt bestehen) */
  /* Verbindung eines beendeten Duells schließen – nur genau diese (im Turnier kann schon das nächste Match laufen) */
  endDuelConn(only){
    const c = only!==undefined ? only : this.conn; if(!c) return;
    if(c===this.conn){ this.conn=null; this.pend={}; }
    if(c===Tour.vc) Tour.vc=null;
    try{ c.close(); }catch(e){}
  },
  close(){ this.closing=true; Cloud.close(); try{ this.conn&&this.conn.close(); }catch(e){} try{ Trade.conn&&Trade.conn.close(); }catch(e){} Tour.reset(); Trade.reset(); try{ this.peer&&this.peer.destroy(); }catch(e){} this.conn=null; this.peer=null; this.pend={}; },
  onConnClose(c){
    if(this.closing) return;
    if(Tour.hub===c) return Tour.onHubClose();
    if(c._tid) return Tour.onMemberClose(c);
    if(c._trade) return Trade.onClose();
    if(c!==this.conn) return;
    this.conn=null;
    if(UI.current==="duel" && Duel.online && !Duel.over){ toast("Verbindung zum Gegner verloren"); Duel.opponentLeft(); }
    else if(UI.current==="duel" && Duel.online && Duel.over) Rematch.onOpp(false);
    else if(UI.current==="online") Lobby.error("Verbindung getrennt");
  },
  onClose(){ this.onConnClose(this.conn); },
  queueState(){ if(this._sq) return; this._sq=true; Promise.resolve().then(()=>{ this._sq=false; this.send({t:"state",s:Duel.snap()}); if(Duel.liveMid) Spectate.publish(); }); },
  sendStart(){
    const table={}; [Duel.P,Duel.AI].forEach(pl=>[...pl.deck,...pl.extra,...pl.hand].forEach(c=>table[c._k]=c));
    this.send({t:"start", table, hostName:Duel.P.name, guestName:Duel.AI.name, hostSide:Duel.side});
    Duel.liveMid = Tour.vc && Tour.expect ? Tour.expect.mid : null; Spectate.publishStart();
  },
  onData(m,c){
    if(m && typeof m.t==="string" && m.t.startsWith("t_")) return Tour.onData(m,c);
    if(m && typeof m.t==="string" && m.t.startsWith("tr_")) return Trade.onData(m,c);
    switch(m.t){
      // ---- beim Gast ----
      case "welcome": {
        if(this.role!=="client" && this.role!=="join") { console.warn("welcome ignoriert (Rolle "+this.role+")"); break; }
        if(m.v && window.APP_VERSION && m.v!==window.APP_VERSION) toast(`Andere Spielversion beim Gegner (${m.v}) – am besten beide aktualisieren`);
        const side=OTHER[m.side];
        const deckIds = Deck.validFor(side) ? Deck.lists[side] : Deck.autoOwned(side);
        const deck = deckIds.length>=10 ? Prog.deckCopies(deckIds) : Deck.genDeck(side,{maxRarity:"R"}).main.map(id=>Prog.upgraded(DB.byId(id))).filter(Boolean);
        const extra = Prog.deckCopies(Deck.fusionDeck(side));
        this.send({t:"join", name:this.name, deck, extra, skills:Prog.skillsOf(side), v:window.APP_VERSION||"dev"});
        Lobby.status(`Verbunden mit ${m.name} – Duell startet …`);
        break; }
      case "busy": Lobby.error("Dieser Raum ist schon voll."); break;
      case "start": Duel.startClient(m); break;
      case "state": Duel.applyState(m.s); break;
      case "ack": Duel.waiting=false; Duel.render(); break;
      case "log": Duel.history.push({t:Math.ceil(Duel.turn/2)||1, who:m.who, msg:m.msg}); $("log").textContent=m.msg; break;
      case "ann": { const c=this.table[m.c]; if(c) Duel.showReveal(c,m.head,m.result); break; }
      case "fx": Duel.clientFx(m); break;
      case "ask": Duel.clientAsk(m); break;
      case "end": Duel.endClient(m.w==="g"); break;
      // ---- beim Gastgeber ----
      case "join": {
        if(this.role!=="host") { console.warn("join ignoriert (Rolle "+this.role+")"); break; }
        if(Tour.active() && UI.current==="duel" && Duel.online && !Duel.over) break;   // Match läuft schon
        if(m.v && window.APP_VERSION && m.v!==window.APP_VERSION) toast(`Andere Spielversion beim Gegner (${m.v}) – am besten beide aktualisieren`);
        Duel.start(this.side,{ online:{myName:this.name, guestName:m.name||"Gast", guestDeck:m.deck, guestExtra:m.extra, guestSkills:m.skills||{}},
          onEnd:win=>{ Prog.reward(Duel.side, win?ONLINE_WIN:ONLINE_LOSS, win?150:60); Rewards.result("online",win); Tour.duelEnded(win, Duel.P.lp, Duel.AI.lp); return Promise.resolve(); } });
        break; }
      case "act": this.actQ=this.actQ.then(()=>this.runAct(m)).catch(e=>console.error(e)).then(()=>{ this.queueState(); this.send({t:"ack"}); }); break;
      case "reply": { const f=this.pend[m.id]; delete this.pend[m.id]; f&&f(m.val); break; }
      // ---- beide ----
      case "quit": if(UI.current==="duel" && !Duel.over){ toast("Der Gegner hat aufgegeben"); Duel.opponentLeft(); } break;
      case "rematch": Rematch.onOpp(true); break;
      case "rematch_no": Rematch.onOpp(false); break;
    }
  },
  /* Aktion des Gastes beim Gastgeber ausführen (nur wenn der Gast wirklich am Zug ist) */
  async runAct(m){
    const D=Duel, G=D.AI;
    if(!D.host || D.over || D.active!==G || !D.ready) return;
    const a=m.a||[];
    switch(m.fn){
      case "summon": D.summon(G,a[0],a[1],a[2]||[]); break;
      case "setST": D.setST(G,a[0]); break;
      case "changePos": D.changePos(G,a[0]); break;
      case "activateSpell": { let opt; if(a[2]) opt=D.fusionOptions(G).find(o=>o.fusion.id===a[2]); if(a[2]&&!opt) break;
        await D.activateSpell(G,a[0],a[1],opt); break; }
      case "attack": await D.attack(G,a[0],a[1]); break;
      case "endTurn": await D.idle(); D.endTurn(true); break;
    }
    await D.idle();
  },
};

/* ============================ TURNIER ============================
   Ein Turnier-Raum (Gastgeber = Zentrale) mit bis zu 8 Spielern.
   Formate: K.-o.-System ("ko") oder Jeder gegen jeden ("rr").
   Die Zentrale verteilt die Paarungen; die beiden Spieler eines Matches verbinden
   sich direkt miteinander (Peer-to-Peer) und spielen ein normales Online-Duell.
   Das Ergebnis meldet jeder Spieler an die Zentrale (doppelte Meldungen werden ignoriert).
   ===================================================================== */
const TOUR_MAX=8;
/* Virtuelle Verbindung: Duell-Nachrichten laufen über die Turnier-Zentrale statt direkt */
class RelayConn {
  constructor(mid){ this.mid=mid; this.open=true; this.peer="relay"; this._h={data:[],close:[]}; }
  on(ev,fn){ (this._h[ev]=this._h[ev]||[]).push(fn); if(ev==="open") setTimeout(fn,0); }
  emit(ev,arg){ (this._h[ev]||[]).forEach(f=>{ try{ f(arg); }catch(e){ console.error(e); } }); }
  send(m){ if(this.open) Tour.relaySend(this.mid,m,this.opp); }
  close(){ if(!this.open) return; this.open=false; this.emit("close"); }
}

/* ============================ CLOUD-SERVER (Firebase Realtime Database) ============================
   Turniere laufen über den Server statt über die Handys: Jeder Spieler hat im Raum ein
   Postfach rooms/{CODE}/box/{id}. Nachrichten werden gebündelt per POST abgelegt und per
   Server-Sent-Events (EventSource) sofort empfangen. Match-Nachrichten gehen direkt ins
   Postfach des Gegners – die Zentrale wird dafür nicht mehr gebraucht, alle Matches laufen parallel.
   ================================================================================================= */
class MailConn {
  constructor(to){ this.to=to; this.open=true; this.peer="cloud:"+to; this._h={}; }
  on(ev,fn){ (this._h[ev]=this._h[ev]||[]).push(fn); if(ev==="open") setTimeout(()=>{ if(this.open) fn(); },0); }
  emit(ev,arg){ (this._h[ev]||[]).forEach(f=>{ try{ f(arg); }catch(e){ console.error(e); } }); }
  send(m){ if(this.open) Cloud.send(this.to,m); }
  close(){ if(!this.open) return; this.open=false; this.emit("close"); }
}
const CLOUD_TIMEOUT=150000;   // so lange ohne Lebenszeichen, dann gilt ein Spieler als getrennt
const Cloud = {
  room:null, me:null, es:null, seen:{}, del:{}, q:{}, busy:{}, last:{}, hubConn:null, _hb:null, _tick:0, _delT:null, _gen:0,
  cfg(){ return Store.get("rtdbcfg",null); },                       // für Tests: eigener Server
  url(){ const c=this.cfg(); return (c&&c.url) || (FIREBASE&&FIREBASE.databaseURL) || ""; },
  enabled(){ return !!this.url() && typeof fetch!=="undefined" && typeof EventSource!=="undefined"; },
  /* Zugangs-Token: eingeloggtes Konto, sonst anonyme Anmeldung (für Spieler ohne Konto) */
  async token(){
    const c=this.cfg(); if(c&&c.token) return c.token;
    if(Account.user){ try{ return await Account.token(); }catch(e){} }
    let a=Store.get("anon",null), j=null;
    if(a && Date.now()<a.exp) return a.idToken;
    if(a && a.refreshToken){ try{ const r=await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:"grant_type=refresh_token&refresh_token="+encodeURIComponent(a.refreshToken)}); j=await r.json(); if(!r.ok) j=null; }catch(e){ j=null; } }
    if(!j){ const r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE.apiKey}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({returnSecureToken:true})});
      j=await r.json().catch(()=>({})); if(!r.ok) throw new Error((j.error&&j.error.message)||"AUTH"); }
    a={uid:j.localId||j.user_id, idToken:j.idToken||j.id_token, refreshToken:j.refreshToken||j.refresh_token, exp:Date.now()+((+(j.expiresIn||j.expires_in)||3600)-120)*1000};
    Store.set("anon",a); return a.idToken;
  },
  /* eigene Nutzer-ID (Konto oder anonym) – nach token() verfügbar */
  async uid(){ await this.token(); const c=this.cfg(); if(c&&c.uid) return c.uid; if(Account.user&&Account.user.uid) return Account.user.uid; const a=Store.get("anon",null); return a&&a.uid; },
  async req(path,method="GET",body,query=""){
    const t=await this.token();
    const r=await fetch(`${this.url()}/${path}.json?auth=${encodeURIComponent(t)}${query}`,{method, headers:body!==undefined?{"Content-Type":"application/json"}:{}, body:body!==undefined?JSON.stringify(body):undefined});
    if(!r.ok) throw new Error("DB_"+r.status);
    return r.json();
  },
  /* Neuen Raum anlegen (freien Code suchen), alte verwaiste Räume nebenbei aufräumen */
  async createRoom(meta){
    this.cleanup().catch(()=>{});
    for(let i=0;i<6;i++){
      const code=Net.newCode();
      if(await this.req(`rooms/${code}/meta`)) continue;
      await this.req(`rooms/${code}/meta`,"PUT",Object.assign({},meta,{created:{".sv":"timestamp"},alive:{".sv":"timestamp"}}));
      return code;
    }
    throw new Error("NO_CODE");
  },
  async cleanup(){
    const keys=Object.keys(await this.req("rooms","GET",undefined,"&shallow=true")||{}).slice(0,25);
    for(const k of keys){ const alive=await this.req(`rooms/${k}/meta/alive`); if(!alive || Date.now()-alive>6*3600e3) await this.req(`rooms/${k}`,"DELETE"); }
  },
  /* Eigenes Postfach öffnen */
  open(room,me){
    this.close(true);
    Object.assign(this,{room,me,seen:{},del:{},q:{},busy:{},last:{},hubConn:null,_tick:Date.now(),mode:null,peers:{}});
    this.listen();
    this._hb=setInterval(()=>this.beat(),20000);
  },
  async listen(){
    const gen=++this._gen, room=this.room, me=this.me;
    let t; try{ t=await this.token(); }catch(e){ console.warn("Cloud-Token:",e); }
    if(gen!==this._gen||this.room!==room) return;
    if(!t){ setTimeout(()=>{ if(gen===this._gen) this.listen(); },3000); return; }
    try{ this.es&&this.es.close(); }catch(e){}
    const es=new EventSource(`${this.url()}/rooms/${room}/box/${me}.json?auth=${encodeURIComponent(t)}`); this.es=es;
    const on=e=>{ try{ this.onEvent(e.type,JSON.parse(e.data)); }catch(err){ console.error(err); } };
    es.addEventListener("put",on); es.addEventListener("patch",on);
    const again=()=>{ try{ es.close(); }catch(e){} if(gen===this._gen) setTimeout(()=>{ if(gen===this._gen) this.listen(); },1500); };
    es.addEventListener("auth_revoked",again); es.addEventListener("cancel",again);
    es.onerror=()=>{ if(es.readyState===2) again(); };
  },
  onEvent(type,d){
    if(!d||!d.data) return;
    let items=[];
    if(d.path==="/") items=Object.entries(d.data);
    else { const parts=d.path.split("/").filter(Boolean); if(parts.length===1) items=[[parts[0],d.data]]; }
    items.filter(([k,v])=>v&&!this.seen[k]).sort((a,b)=>a[0]<b[0]?-1:1).forEach(([k,v])=>{
      this.seen[k]=1; this.del[k]=null;
      let list=[]; try{ list=JSON.parse(v.d)||[]; }catch(e){}
      list.forEach(m=>{ try{ this.dispatch(v.f,m); }catch(e){ console.error(e); } });
    });
    if(!this._delT) this._delT=setTimeout(()=>this.flushDel(),2500);
  },
  flushDel(){
    this._delT=null; const d=this.del; this.del={};
    if(this.room && Object.keys(d).length) this.req(`rooms/${this.room}/box/${this.me}`,"PATCH",d).catch(()=>{});
  },
  /* Nachrichten an einen Empfänger in Reihenfolge und gebündelt verschicken */
  send(to,m){
    if(!this.room) return;
    const key=this.room+"/"+to; (this.q[key]=this.q[key]||[]).push(m); this.pump(this.room,to,this.me);
  },
  async pump(room,to,me){
    const key=room+"/"+to; if(this.busy[key]) return; this.busy[key]=true;
    try{
      while(this.q[key]&&this.q[key].length){
        const batch=this.q[key].splice(0);
        for(let tries=0;;tries++){
          try{ await this.req(`rooms/${room}/box/${to}`,"POST",{f:me,d:JSON.stringify(batch)}); break; }
          catch(e){ if(tries>=4){ console.warn("Cloud-Senden fehlgeschlagen",e); break; } await new Promise(r=>setTimeout(r,800*(tries+1))); }
        }
      }
    } finally { this.busy[key]=false; }
  },
  /* Eingehende Nachricht an die passende (virtuelle) Verbindung geben */
  dispatch(from,m){
    if(!m||typeof m.t!=="string") return;
    this.last[from]=Date.now();
    if(m.t==="t_ping") return;
    if(Tour.hosting){
      let c=Tour.conns[from];
      if(!c && m.t==="t_join"){ c=new MailConn(from); return Tour.addMember(c,from,!!m.spec); }
      if(!c) return;
      if(m.t==="t_bye") return c.close();
      return c.emit("data",m);
    }
    // Duell- oder Tausch-Raum: Gastgeber nimmt Gäste über ihr Postfach an
    if(this.me==="org" && (this.mode==="duel"||this.mode==="trade")){
      let c=this.peers[from];
      if(!c && m.t==="t_join"){ c=new MailConn(from); this.peers[from]=c; this.last[from]=Date.now();
        c.on("close",()=>{ if(this.peers[from]===c) delete this.peers[from]; });
        return this.mode==="duel" ? Net.acceptDuel(c) : Trade.accept(c); }
      if(!c) return; if(m.t==="t_bye") return c.close(); return c.emit("data",m);
    }
    if(from==="org"){ const c=this.hubConn; if(!c) return; if(m.t==="t_bye") return c.close(); return c.emit("data",m); }
    if(m.t==="t_relay") Tour.onData(m,null);            // direkt vom Match-Gegner
  },
  /* Lebenszeichen senden und Verbindungsabbrüche erkennen */
  beat(){
    if(!this.room) return;
    const now=Date.now(), gap=now-this._tick; this._tick=now;
    if(gap>60000) Object.keys(this.last).forEach(k=>this.last[k]=now);     // App war im Hintergrund – nicht gleich rauswerfen
    if(Tour.hosting){
      this.req(`rooms/${this.room}/meta`,"PATCH",{alive:{".sv":"timestamp"},status:Tour.status}).catch(()=>{});
      Object.entries(Tour.conns).forEach(([id,c])=>{ if(!(c instanceof MailConn)) return; c.send({t:"t_ping"});
        if(now-(this.last[id]||now)>CLOUD_TIMEOUT) c.close(); });
    } else if(this.me==="org" && this.peers){
      this.req(`rooms/${this.room}/meta`,"PATCH",{alive:{".sv":"timestamp"}}).catch(()=>{});
      Object.entries(this.peers).forEach(([id,c])=>{ c.send({t:"t_ping"}); if(now-(this.last[id]||now)>CLOUD_TIMEOUT) c.close(); });
    } else if(this.hubConn){
      this.hubConn.send({t:"t_ping"});
      if(now-(this.last.org||now)>CLOUD_TIMEOUT) this.hubConn.close();
    }
  },
  close(silent){
    clearInterval(this._hb); this._hb=null; this._gen++;
    try{ this.es&&this.es.close(); }catch(e){} this.es=null;
    const room=this.room; if(!room) return;
    if(!silent){
      if(Tour.hosting){ Object.values(Tour.conns).forEach(c=>{ if(c instanceof MailConn) this.send(c.to,{t:"t_bye"}); });
        setTimeout(()=>this.req(`rooms/${room}`,"DELETE").catch(()=>{}), 20000); }
      else if(this.me==="org" && this.mode){ Object.keys(this.peers||{}).forEach(id=>this.send(id,{t:"t_bye"}));
        setTimeout(()=>this.req(`rooms/${room}`,"DELETE").catch(()=>{}), 15000); }
      else if(this.hubConn) this.send("org",{t:"t_bye"});
    }
    if(this._delT){ clearTimeout(this._delT); this.flushDel(); }
    this.room=null; this.hubConn=null;
  },
};
const TOUR_PRIZE = {1:{coins:500,xp:400,cup:"🥇"}, 2:{coins:250,xp:200,cup:"🥈"}, 3:{coins:120,xp:120,cup:"🥉"}};
const Tour = {
  hosting:false, member:false, hub:null, conns:{}, seq:0, myId:null,
  players:[], matches:[], format:"ko", status:"lobby", round:0, rrRounds:[], view:null, expect:null, _failT:null, finished:null,
  active(){ return this.hosting||this.member; },
  myName(){ return Store.get("nick","")||"Spieler"; },
  reset(){ clearTimeout(this._failT); this.vc=null; this._buf=[]; Object.assign(this,{spectator:false,watchers:[],hosting:false,member:false,hub:null,conns:{},seq:0,myId:null,players:[],matches:[],status:"lobby",round:0,rrRounds:[],view:null,expect:null,finished:null}); },
  isMemberConn(c){ return !!(c&&c._tid); },

  /* ---------------- Zentrale (Gastgeber) ---------------- */
  async create(format){
    const n=Lobby.name(); if(!n) return;
    Net.close(); this.reset(); this.hosting=true; this.format=format; this.myId="org";
    Net.role="tour"; Net.code=Net.newCode(); Net.name=n;
    if(Cloud.enabled()){
      Lobby.status("Turnier-Raum wird auf dem Server erstellt …");
      try{
        const code=await Cloud.createRoom({host:n,format});
        if(!this.hosting) return;
        Net.code=code; this.players=[{id:"org",name:n,side:Lobby.side,peer:"cloud",online:true}];
        Cloud.open(code,"org"); UI.show("tour"); this.broadcast(); return;
      }catch(e){ console.warn("Cloud:",e); if(!this.hosting) return; toast("Turnier-Server nicht erreichbar – Turnier läuft direkt über die Handys"); }
    }
    this.players=[{id:"org",name:n,side:Lobby.side,peer:Net.pid(Net.code),online:true}];
    Lobby.status("Turnier-Raum wird erstellt …");
    const open=()=>Net.openPeer(Net.pid(Net.code), ()=>{ UI.show("tour"); this.broadcast(); },
      e=>{ if(e.type==="unavailable-id"){ Net.code=Net.newCode(); this.players[0].peer=Net.pid(Net.code); return open(); } Lobby.error(e); this.reset(); });
    open();
  },
  addMember(c,fixedId,spec){
    if(!spec && this.status!=="lobby") return Net.reject(c,"t_started");
    if(!spec && this.players.length>=TOUR_MAX) return Net.reject(c,"t_full");
    const id=fixedId||"m"+(++this.seq); if(fixedId) Cloud.last[id]=Date.now(); c._tid=id; this.conns[id]=c;
    c.on("open",()=>{ Net.wire(c); Net.sendTo(c,{t:"t_welcome",you:id,format:this.format,host:this.players[0].name}); });
  },
  sendToPlayer(id,m){ if(id===this.myId) return this.onData(m,null); Net.sendTo(this.conns[id],m); },
  broadcast(){
    this.view=this.buildView();
    Object.values(this.conns).forEach(c=>Net.sendTo(c,{t:"t_state",v:this.view}));
    this.render();
  },
  buildView(){
    return {format:this.format, status:this.status, round:this.round, code:Net.code, host:this.players[0]&&this.players[0].name,
      players:this.players.map(p=>({id:p.id,name:p.name,side:p.side,online:p.online,w:p.w||0,l:p.l||0,lp:p.lp||0})),
      matches:this.matches.map(m=>({mid:m.mid,round:m.round,a:m.a,b:m.b,winner:m.winner||null,state:m.state})),
      ranking:this.finished, watchers:(this.watchers||[]).map(w=>w.name)};
  },
  start(){
    if(!this.hosting||this.status!=="lobby") return;
    const ps=this.players.filter(p=>p.online);
    if(ps.length<2) return toast("Mindestens 2 Spieler nötig (empfohlen 3–8)");
    this.players=ps; this.status="running"; this.round=0; this.matches=[];
    const ids=shuffle(ps.map(p=>p.id));
    if(this.format==="ko"){ let size=1; while(size<ids.length) size*=2; const slots=[...ids]; while(slots.length<size) slots.push(null);
      // Freilose gleichmäßig verteilen: Spieler auf gerade Plätze, Freilose auf ungerade
      const arr=[]; const real=slots.filter(Boolean), byes=size-real.length;
      for(let i=0;i<size/2;i++){ arr.push(real.shift()||null); arr.push(i<byes?null:(real.shift()||null)); }
      this.koRound(arr);
    } else { this.rrRounds=this.roundRobin(ids); this.nextRR(); }
  },
  roundRobin(ids){
    const a=[...ids]; if(a.length%2) a.push(null); const n=a.length, rounds=[];
    for(let r=0;r<n-1;r++){ const pairs=[]; for(let i=0;i<n/2;i++){ const x=a[i], y=a[n-1-i]; if(x&&y) pairs.push([x,y]); } rounds.push(pairs); a.splice(1,0,a.pop()); }
    return rounds;
  },
  newMatch(a,b){ const m={mid:"x"+Math.random().toString(36).slice(2,8),round:this.round,a,b,state:"wait",tries:0}; this.matches.push(m); return m; },
  koRound(parts){
    this.round++;
    for(let i=0;i<parts.length;i+=2){
      const a=parts[i], b=parts[i+1], m=this.newMatch(a,b);
      if(!a||!b){ m.state="done"; m.winner=a||b; m.bye=true; }
    }
    this.launch();
  },
  nextRR(){
    if(this.round>=this.rrRounds.length) return this.finish();
    this.round++; this.rrRounds[this.round-1].forEach(([a,b])=>this.newMatch(a,b)); this.launch();
  },
  pl(id){ return this.players.find(p=>p.id===id); },
  launch(){
    this.matches.filter(m=>m.round===this.round && m.state==="wait").forEach(m=>{
      const A=this.pl(m.a), B=this.pl(m.b);
      if(!A||!A.online) return this.result(m.mid,m.b,0);
      if(!B||!B.online) return this.result(m.mid,m.a,0);
      const [H,G] = m.tries%2 ? [B,A] : [A,B];                 // bei Verbindungsproblemen Rollen tauschen
      const hostSide = H.side!==G.side ? H.side : (Math.random()<.5?"polizei":"verbrecher");   // Münzwurf bei gleicher Seite
      m.state="play";
      this.sendToPlayer(H.id,{t:"t_match",mid:m.mid,role:"host",hostSide,oppId:G.id,oppName:G.name,myId:H.id});
      this.sendToPlayer(G.id,{t:"t_match",mid:m.mid,role:"client",hostSide,oppId:H.id,oppName:H.name,oppPeer:H.peer,myId:G.id});
    });
    this.checkRound();
    this.broadcast();
  },
  result(mid,winner,lp){
    const m=this.matches.find(x=>x.mid===mid); if(!m||m.state==="done") return;
    if(winner!==m.a&&winner!==m.b) return;
    m.state="done"; m.winner=winner; const loser=winner===m.a?m.b:m.a;
    const W=this.pl(winner), L=this.pl(loser);
    if(W){ W.w=(W.w||0)+1; W.lp=(W.lp||0)+(+lp||0); } if(L){ L.l=(L.l||0)+1; L.out = this.format==="ko" ? this.round : L.out; }
    this.checkRound(); this.broadcast();
  },
  failed(mid){
    const m=this.matches.find(x=>x.mid===mid); if(!m||m.state!=="play") return;
    m.tries++;
    if(m.tries>=3){ this.result(mid, Math.random()<.5?m.a:m.b, 0); toast("Match konnte nicht verbunden werden – Münzwurf entscheidet"); return; }
    m.state="wait"; this.launch();
  },
  checkRound(){
    const cur=this.matches.filter(m=>m.round===this.round);
    if(this.status!=="running" || !cur.length || cur.some(m=>m.state!=="done")) return;
    if(this.format==="ko"){
      const winners=cur.map(m=>m.winner).filter(Boolean);
      if(winners.length<=1) return this.finish(winners[0]);
      setTimeout(()=>this.koRound(winners),1500);
    } else setTimeout(()=>this.nextRR(),1500);
  },
  ranking(champion){
    let list;
    if(this.format==="ko"){
      const score=p=> p.id===champion ? 1e9 : (p.out||0);
      list=[...this.players].sort((a,b)=>score(b)-score(a));
      list.forEach(p=>p.place=1+list.filter(q=>score(q)>score(p)).length);
    } else {
      // Siege → direkter Vergleich unter Punktgleichen → übrige LP
      const h2h=p=>this.matches.filter(m=>m.state==="done"&&m.winner===p.id&&!m.bye).filter(m=>{ const o=m.a===p.id?m.b:m.a, op=this.pl(o); return op&&(op.w||0)===(p.w||0); }).length;
      const score=p=>(p.w||0)*1e9+h2h(p)*1e6+(p.lp||0);
      list=[...this.players].sort((a,b)=>score(b)-score(a));
      list.forEach(p=>p.place=1+list.filter(q=>score(q)>score(p)).length);
    }
    return list.map(p=>({id:p.id,name:p.name,side:p.side,place:p.place,w:p.w||0,l:p.l||0}));
  },
  finish(champion){
    if(this.status==="done") return;
    this.status="done"; this.finished=this.ranking(champion);
    this.broadcast();
    Object.values(this.conns).forEach(c=>Net.sendTo(c,{t:"t_end",ranking:this.finished,format:this.format,n:this.players.length}));
    this.onData({t:"t_end",ranking:this.finished,format:this.format,n:this.players.length},null);
  },
  onMemberClose(c){
    const id=c._tid; delete this.conns[id];
    const p=this.pl(id);
    if((this.watchers||[]).some(w=>w.id===id)){ this.watchers=this.watchers.filter(w=>w.id!==id); delete this.conns[id]; this.broadcast(); return; }
    if(this.status==="lobby"){ this.players=this.players.filter(x=>x.id!==id); }
    else if(p){ p.online=false;
      this.matches.filter(m=>m.state!=="done"&&(m.a===id||m.b===id)).forEach(m=>{ if(m.state==="play") this.relayDeliver(m.mid,id,{t:"quit"}); this.result(m.mid, m.a===id?m.b:m.a, 0); }); }
    if(p) toast(`${p.name} hat das Turnier verlassen`);
    this.broadcast();
  },

  /* ---------------- Teilnehmer (auch die Zentrale spielt mit) ---------------- */
  /* Beitritt über den Server: gibt false zurück, wenn es keinen Turnier-Raum mit diesem Code gibt */
  async tryJoinCloud(code,name,spec){
    this._joinSpec=!!spec;
    if(!Cloud.enabled()) return false;
    let meta=null; try{ meta=await Cloud.req(`rooms/${code}/meta`); }catch(e){ console.warn("Cloud:",e); return false; }
    if(!meta) return false;
    if(meta.type==="duel"||meta.type==="trade"){
      if(spec){ Lobby.error("Zuschauen geht nur bei Turnieren."); return true; }
      Net.joinCloud(code,name,meta); return true; }
    Net.close(); this.reset(); Net.role="tourjoin"; Net.code=code; Net.name=name;
    const me="m"+Math.random().toString(36).slice(2,10), hub=new MailConn("org");
    Cloud.open(code,me); Cloud.hubConn=hub; Cloud.last.org=Date.now(); Net.wire(hub);
    hub.send({t:"t_join",spec:!!spec});
    Lobby.status(`Verbinde mit dem Turnier von ${meta.host||"Gastgeber"} …`);
    setTimeout(()=>{ if(Cloud.hubConn===hub && !this.member && Net.role==="tourjoin"){ Cloud.close(true); Lobby.error("Der Turnier-Raum antwortet nicht. Ist der Gastgeber noch online?"); } },20000);
    return true;
  },
  becomeMember(c,m){
    const spec=!!this._joinSpec; this.reset(); this.member=true; this.spectator=spec; this.hub=c; this.myId=m.you; this.format=m.format;
    Net.conn=null; Net.role="tourmember";
    Net.sendTo(c,{t:"t_hello",name:this.myName(),side:Lobby.side,v:window.APP_VERSION||"dev",spec});
    UI.show("tour"); toast((spec?"👁 Du schaust beim Turnier von ":"Turnier-Raum von ")+m.host+(spec?" zu":" beigetreten"));
  },
  onHubClose(){
    if(!this.member) return;
    const done=this.view&&this.view.status==="done";
    this.member=false; this.hub=null;
    if(!done){ toast("Die Verbindung zum Turnier wurde getrennt"); if(UI.current==="tour") this.render(); }
  },
  onMatch(m){
    clearTimeout(this._failT); if(Spectate.mid) Spectate.stop();
    this.expect=m; this.myId=m.myId||this.myId;
    // Duell-Verbindung über die Zentrale aufbauen (funktioniert immer, wenn man im Turnier-Raum ist)
    try{ Net.conn && Net.conn!==this.vc && Net.endDuelConn(); }catch(e){}
    const vc=new RelayConn(m.mid); vc.opp=m.oppId; this.vc=vc; Net.conn=vc; Net.pend={}; Net.name=this.myName();
    Net.role = m.role==="host" ? "host" : "client"; if(m.role==="host") Net.side=m.hostSide;
    Net.wire(vc);
    if(m.role==="host") setTimeout(()=>{ if(this.vc===vc) Net.send({t:"welcome",name:Net.name,side:m.hostSide,v:window.APP_VERSION||"dev",mid:m.mid}); },400);
    (this._buf||[]).filter(x=>x.mid===m.mid).forEach(x=>vc.emit("data",x.m)); this._buf=[];
    const sideTxt = m.role==="host" ? FACTIONS[m.hostSide][0] : FACTIONS[OTHER[m.hostSide]][0];
    if(UI.current!=="duel"){ UI.show("tour"); }
    banner("MATCH!"); toast(`Dein Match: gegen ${m.oppName} – du spielst ${sideTxt}`);
    this.render();
    // kommt das Duell nicht zustande, der Zentrale melden
    this._failT=setTimeout(()=>{ if(this.expect===m && UI.current!=="duel") this.matchFailed(); }, 30000);
  },
  matchFailed(){
    const m=this.expect; if(!m) return; this.expect=null; clearTimeout(this._failT);
    Net.endDuelConn();
    this.report({t:"t_fail",mid:m.mid}); toast("Verbindung zum Gegner fehlgeschlagen – neuer Versuch …");
  },
  duelEnded(won, myLP, oppLP){
    const m=this.expect; if(!m) return; this.expect=null; clearTimeout(this._failT);
    this.report({t:"t_result",mid:m.mid,winner:won?m.myId:m.oppId,lp:won?myLP:oppLP});
  },
  report(msg){ if(this.hosting) this.onData(msg,null); else Net.sendTo(this.hub,msg); },
  /* ---- Relais ---- */
  relaySend(mid,m,opp){
    if(this.hosting) return this.relayDeliver(mid,this.myId,m);
    if(Cloud.room && opp) return Cloud.send(opp,{t:"t_relay",mid,m});        // Server: direkt ins Postfach des Gegners
    Net.sendTo(this.hub,{t:"t_relay",mid,m});
  },
  relayDeliver(mid,from,m){                // nur Zentrale: Nachricht an den anderen Match-Spieler weiterreichen
    const x=this.matches.find(q=>q.mid===mid); if(!x) return;
    const to = from===x.a ? x.b : x.a;
    if(to===this.myId) return this.relayIn(mid,m);
    Net.sendTo(this.conns[to],{t:"t_relay",mid,m});
  },
  relayIn(mid,m){
    if(this.vc && this.vc.mid===mid && this.vc.open) return this.vc.emit("data",m);
    (this._buf=this._buf||[]).push({mid,m}); if(this._buf.length>50) this._buf.shift();
  },

  onData(m,c){
    switch(m.t){
      // --- Teilnehmer ---
      case "t_welcome": this.becomeMember(c,m); break;
      case "t_full": Cloud.close(true); Lobby.error("Dieser Turnier-Raum ist voll (max. 8)."); break;
      case "t_started": Cloud.close(true); Lobby.error("Dieses Turnier hat schon begonnen."); break;
      case "t_state": this.view=m.v; this.format=m.v.format; if(UI.current==="tour") this.render(); break;
      case "t_match": this.onMatch(m); break;
      case "t_end": this.onEnd(m); break;
      // --- Zentrale ---
      case "t_hello": { if(!this.hosting||!c) break; const id=c._tid; if(this.pl(id)) break;
        if(m.spec){ this.watchers=(this.watchers||[]).filter(x=>x.id!==id); this.watchers.push({id,name:(m.name||"Zuschauer").slice(0,16)}); toast(`👁 ${m.name} schaut zu`); this.broadcast(); break; }
        this.players.push({id,name:(m.name||"Spieler").slice(0,16),side:FACTIONS[m.side]?m.side:"polizei",peer:c.peer,online:true});
        toast(`${m.name} ist dem Turnier beigetreten`); this.broadcast(); break; }
      case "t_result": if(this.hosting) this.result(m.mid,m.winner,m.lp); break;
      case "t_fail": if(this.hosting) this.failed(m.mid); break;
      case "t_relay": if(this.hosting && c && c._tid) this.relayDeliver(m.mid,c._tid,m.m); else this.relayIn(m.mid,m.m); break;
    }
  },
  onEnd(m){
    if(this._rewarded===m.ranking) return; this._rewarded=m.ranking;
    const me=m.ranking.find(r=>r.id===this.myId); if(!me) return;
    const pr=TOUR_PRIZE[me.place]||{coins:50,xp:50,cup:""};
    Prog.reward(me.side, pr.coins, pr.xp);
    if(pr.cup){ (Player.trophies=Player.trophies||[]).push({place:me.place,n:m.n,format:m.format,date:Date.now()}); Player.save(); }
    if(this.view) this.view.ranking=m.ranking, this.view.status="done";
    setTimeout(()=>{ banner(me.place===1?"TURNIERSIEG!":`PLATZ ${me.place}!`); },UI.current==="duel"?2500:300);
    if(UI.current==="tour") this.render();
  },
  async leave(){
    if(this.view&&this.view.status==="running"&&!await UI.ask(this.hosting?"Turnier beenden? Alle Spieler werden getrennt.":"Turnier verlassen? Offene Matches zählen als verloren.")) return;
    Net.close(); UI.show("online");
  },
  share(){ Lobby.share(); }, copy(){ Lobby.copyLink(); },

  /* ---------------- Anzeige ---------------- */
  render(){
    const v=this.view; if(!v) { $("tStatus").textContent="Verbinde …"; return; }
    const name=id=>{ const p=v.players.find(x=>x.id===id); return p?esc(p.name):"Freilos"; };
    const me=this.myId;
    $("tTitle").textContent = v.format==="ko"?"🏆 K.-o.-Turnier":"🏆 Jeder gegen jeden";
    const st = v.status==="lobby" ? `Warte auf Spieler (${v.players.length}/${TOUR_MAX}) …` : v.status==="running" ? `Runde ${v.round}${v.format==="rr"&&this.rrRounds.length?" von "+this.rrRounds.length:""} läuft` : "Turnier beendet";
    $("tStatus").textContent=st;
    $("tCodeBox").style.display = this.hosting && v.status==="lobby" ? "" : "none";
    $("tCode").textContent=v.code||"";
    $("tStart").style.display = this.hosting && v.status==="lobby" ? "" : "none";
    // Mein Status
    const mine = this.spectator && v.status==="running" ? "👁 Du bist Zuschauer – tippe bei einem laufenden Match auf 👁."
      : this.expect ? `⚔️ Dein Match gegen <b>${esc(this.expect.oppName)}</b> – Verbindung wird aufgebaut …`
      : v.status==="running" ? (v.matches.some(m=>m.round===v.round&&m.state!=="done"&&(m.a===me||m.b===me)) ? "⏳ Dein Match startet gleich …" : "⏳ Warte auf die anderen Matches dieser Runde …")
      : v.status==="lobby" ? (this.hosting?"Teile den Code oder Link. Starte, sobald alle da sind.":this.spectator?"👁 Du bist Zuschauer. Sobald Matches laufen, tippe auf 👁, um zuzusehen.":"Warte, bis der Gastgeber das Turnier startet …") : "";
    $("tMine").innerHTML=mine; $("tMine").style.display=mine?"":"none";
    // Spieler / Tabelle
    const rows=[...v.players];
    if(v.format==="rr") rows.sort((a,b)=>(b.w-a.w)||(b.lp-a.lp));
    $("tPlayers").innerHTML = (v.ranking ? v.ranking.map(r=>`<div class="tp ${r.id===me?"me":""}"><span class="pl">${TOUR_PRIZE[r.place]?TOUR_PRIZE[r.place].cup:r.place+"."}</span><span class="nm2">${FACTIONS[r.side][1]} ${esc(r.name)}</span><span class="sc">${r.w}:${r.l}</span></div>`)
      : rows.map((p,i)=>`<div class="tp ${p.id===me?"me":""}"><span class="pl">${v.format==="rr"&&v.status!=="lobby"?(i+1)+".":(p.online?"🟢":"⚪")}</span><span class="nm2">${FACTIONS[p.side][1]} ${esc(p.name)}${p.id==="org"?" 👑":""}</span><span class="sc">${v.status==="lobby"?"":p.w+":"+p.l}</span></div>`)).join("");
    // Matches nach Runden
    const rounds=[...new Set(v.matches.map(m=>m.round))];
    $("tMatches").innerHTML = rounds.map(r=>`<div class="tround"><b>${v.format==="ko"?this.koName(r,v):"Runde "+r}</b>${v.matches.filter(m=>m.round===r).map(m=>{
      const cls=m.state==="done"?"done":m.state==="play"?"play":"";
      const a=m.a?name(m.a):"Freilos", b=m.b?name(m.b):"Freilos";
      const canWatch = m.state==="play" && m.a!==me && m.b!==me && Cloud.room;
      return `<div class="tm ${cls} ${(m.a===me||m.b===me)?"mine":""}"><span class="${m.winner===m.a?"win":""}">${a}</span><i>${m.state==="play"?"⚔️":"vs"}</i><span class="${m.winner===m.b?"win":""}">${b}</span>${canWatch?`<button class="small ghost tw" data-watch="${m.mid}">👁</button>`:""}</div>`}).join("")}</div>`).join("") || `<p class="muted">Die Paarungen erscheinen, sobald das Turnier startet.</p>`;
    $("tMatches").querySelectorAll("[data-watch]").forEach(b=>b.onclick=()=>Spectate.watch(b.dataset.watch));
    const ws=v.watchers||[]; if(ws.length) $("tPlayers").innerHTML+=`<div class="tp"><span class="pl">👁</span><span class="nm2">Zuschauer: ${ws.map(esc).join(", ")}</span><span class="sc"></span></div>`;
  },
  koName(r,v){ const n=v.matches.filter(m=>m.round===r).length; return n===1?"Finale":n===2?"Halbfinale":n===4?"Viertelfinale":"Runde "+r; },
};

/* ============================ ZUSCHAUEN (Turnier) ============================
   Der Gastgeber eines Turnier-Matches legt den Spielstand (ohne Handkarten) laufend unter
   rooms/{CODE}/live/{MATCH} auf dem Server ab. Zuschauer lesen ihn per EventSource mit.
   ======================================================================== */
const Spectate = {
  mid:null, es:null, _t:0, _pend:null, _lastPub:0, started:false, shownOver:false,
  /* ---------- Gastgeber eines Matches: veröffentlichen ---------- */
  pubPath(){ return Duel.liveMid && Cloud.room ? `rooms/${Cloud.room}/live/${Duel.liveMid}` : null; },
  publishStart(){
    const p=this.pubPath(); if(!p) return; this._seq=0;
    const table={}; [Duel.P,Duel.AI].forEach(pl=>[...pl.deck,...pl.extra,...pl.hand,...pl.grave].forEach(c=>{ if(c&&c._k) table[c._k]=c; }));
    Cloud.req(p,"PUT",{start:{table:JSON.stringify(table),h:Duel.P.name,g:Duel.AI.name,hs:Duel.side}}).catch(()=>{});
    this._lastPub=0; this.publish();
  },
  publish(){
    const p=this.pubPath(); if(!p) return;
    const now=Date.now(), wait=Math.max(0,700-(now-this._lastPub));
    if(this._pend) return; this._pend=setTimeout(()=>{ this._pend=null; this._lastPub=Date.now();
      const path=this.pubPath(); if(!path) return;
      const body={n:++this._seq, d:JSON.stringify(Duel.snapSpec())};
      this._chain=(this._chain||Promise.resolve()).then(()=>Cloud.req(path+"/s","PUT",body)).catch(()=>{}); },wait);
  },
  /* ---------- Zuschauer ---------- */
  async watch(mid){
    if(!Cloud.room) return toast("Zuschauen geht nur bei Turnieren über den Server");
    this.stop(); this.mid=mid; this.started=false; this.shownOver=false; this._lastN=0;
    let t; try{ t=await Cloud.token(); }catch(e){ return toast("Zuschauen gerade nicht möglich"); }
    if(this.mid!==mid) return;
    const es=new EventSource(`${Cloud.url()}/rooms/${Cloud.room}/live/${mid}.json?auth=${encodeURIComponent(t)}`); this.es=es;
    const on=e=>{ try{ const d=JSON.parse(e.data); if(!d) return;
      if(d.path==="/"&&d.data){ if(d.data.start) this.onStart(d.data.start); if(d.data.s) this.onState(d.data.s); }
      else if(d.path==="/start"&&d.data) this.onStart(d.data);
      else if(d.path==="/s"&&d.data) this.onState(d.data); }catch(err){ console.error(err); } };
    es.addEventListener("put",on); es.addEventListener("patch",on);
    toast("👁 Verbinde mit dem Match …");
    setTimeout(()=>{ if(this.mid===mid && !this.started){ toast("Das Match hat noch nicht begonnen – gleich nochmal versuchen"); this.stop(); } },12000);
  },
  onStart(st){ if(this.started) return; this.started=true; Duel.startSpectate(st); },
  onState(s){ if(!this.started||!s) return; if(s.n && s.n<=(this._lastN||0)) return; this._lastN=s.n||0; try{ Duel.applySpec(JSON.parse(s.d)); }catch(e){ console.error(e); } },
  stop(){ try{ this.es&&this.es.close(); }catch(e){} this.es=null; this.mid=null; this.started=false; if(Duel.spectate){ Duel.spectate=false; Duel.over=true; } },
  leave(){ this.stop(); UI.show(Tour.active()?"tour":"online"); },
};

/* ============================ TAUSCHEN (live) ============================
   Tausch-Raum per Code/Einladungslink. Beide legen Karten (mit Seltenheitsstufe) und
   Münzen in ihr Angebot. Jede Änderung hebt die Bestätigungen auf. Erst wenn beide das
   identische Gesamtpaket bestätigt haben, führt jedes Gerät den Tausch für sich aus.
   ===================================================================== */
const Trade = {
  active:false, conn:null, host:false, oppName:"", mine:{items:[],coins:0}, theirs:{items:[],coins:0}, cards:{},
  meReady:false, themReady:false, done:false,
  reset(){ Object.assign(this,{active:false,conn:null,host:false,oppName:"",mine:{items:[],coins:0},theirs:{items:[],coins:0},cards:{},meReady:false,themReady:false,done:false}); },
  /* Gastgeber: Raum öffnen */
  create(){
    const n=Lobby.name(); if(!n) return;
    Net.close(); this.reset(); this.host=true;
    Net.role="tradehost"; Net.name=n; Net.code=Net.newCode();
    Lobby.status("Tausch-Raum wird erstellt …");
    if(Cloud.enabled()){
      Cloud.createRoom({type:"trade",host:n}).then(code=>{ if(Net.role!=="tradehost") return; Net.code=code; Cloud.open(code,"org"); Cloud.mode="trade"; this.active=true; UI.show("trade"); })
        .catch(e=>{ console.warn("Cloud:",e); if(Net.role==="tradehost"){ toast("Server nicht erreichbar – versuche direkte Verbindung"); open(); } });
    }
    const open=()=>Net.openPeer(Net.pid(Net.code), ()=>{ this.active=true; UI.show("trade"); },
      e=>{ if(e.type==="unavailable-id"){ Net.code=Net.newCode(); return open(); } Lobby.error(e); });
    if(!Cloud.enabled()) open();
  },
  accept(c){
    if(this.conn) return Net.reject(c,"busy");
    this.conn=c; c._trade=true;
    c.on("open",()=>{ Net.wire(c); Net.sendTo(c,{t:"tr_welcome",name:Net.name}); });
  },
  /* Gast: über Beitreten gelandet */
  becomeGuest(c,m){
    this.reset(); this.active=true; this.conn=c; c._trade=true; this.oppName=m.name;
    Net.conn=null; Net.role="tradeguest";
    Net.sendTo(c,{t:"tr_hello",name:Lobby.name()||"Spieler"});
    UI.show("trade"); toast("Tausch-Raum von "+m.name+" beigetreten");
  },
  onClose(){
    if(!this.active) return;
    const wasDone=this.done; this.conn=null; this.meReady=this.themReady=false;
    if(!wasDone){ toast("Tauschpartner hat den Raum verlassen"); } this.render();
  },
  send(m){ Net.sendTo(this.conn,m); },
  /* Gesamtpaket als Text – beide Seiten müssen exakt dasselbe bestätigen */
  sig(){ const f=o=>JSON.stringify([o.items.map(i=>i.id+":"+i.p+":"+i.n).sort(),o.coins]);
    return this.host ? f(this.mine)+"|"+f(this.theirs) : f(this.theirs)+"|"+f(this.mine); },
  changed(){ this.meReady=false; this.themReady=false;
    const cards={}; this.mine.items.forEach(i=>{ const c=DB.byId(i.id); if(c) cards[i.id]=c; });
    this.send({t:"tr_offer",offer:this.mine,cards}); this.render(); },
  have(id,p){ return (Player.printsOf(id)[p]||0) - this.mine.items.filter(i=>i.id===id&&i.p===p).reduce((a,i)=>a+i.n,0); },
  addItem(id,p){
    if(this.done) return;
    if(this.have(id,p)<1) return toast("Davon hast du keine weiteren Exemplare");
    if(this.mine.items.length>=12 && !this.mine.items.find(i=>i.id===id&&i.p===p)) return toast("Maximal 12 verschiedene Karten pro Tausch");
    const it=this.mine.items.find(i=>i.id===id&&i.p===p); if(it) it.n++; else this.mine.items.push({id,p,n:1});
    this.changed();
  },
  removeItem(idx){ const it=this.mine.items[idx]; if(!it) return; it.n--; if(it.n<=0) this.mine.items.splice(idx,1); this.changed(); },
  setCoins(v){ v=Math.max(0,Math.min(Player.coins,Math.floor(+v||0))); $("trCoins").value=v; if(v!==this.mine.coins){ this.mine.coins=v; this.changed(); } },
  toggleReady(){
    if(!this.conn) return toast("Noch kein Tauschpartner da");
    if(!this.mine.items.length && !this.mine.coins && !this.theirs.items.length && !this.theirs.coins) return toast("Legt zuerst etwas in eure Angebote");
    this.meReady=!this.meReady; this.send({t:"tr_ready",ready:this.meReady,sig:this.sig()}); this.render(); this.tryExecute();
  },
  tryExecute(){
    if(!(this.meReady && this.themReady && this._theirSig===this.sig()) || this.done) return;
    // eigenes Angebot prüfen
    for(const i of this.mine.items){ if((Player.printsOf(i.id)[i.p]||0)<i.n){ toast("Du besitzt nicht mehr alle angebotenen Karten"); this.meReady=false; this.send({t:"tr_ready",ready:false}); return this.render(); } }
    if(Player.coins<this.mine.coins){ toast("Nicht genug Münzen"); this.meReady=false; this.send({t:"tr_ready",ready:false}); return this.render(); }
    this.mine.items.forEach(i=>Player.remove(i.id,i.p,i.n));
    this.theirs.items.forEach(i=>{
      if(!DB.byId(i.id) && this.cards[i.id]){ DB.cards.push(normalizeCard(this.cards[i.id])); DB.save(); }   // unbekannte (selbst erstellte) Karte übernehmen
      if(DB.byId(i.id)) Player.add(i.id,i.n,PRINT[i.p]?i.p:"C");
    });
    Player.coins += this.theirs.coins - this.mine.coins;
    Player.save(); Deck.prune(); this.done=true;
    this.send({t:"tr_done"});
    banner("GETAUSCHT!"); toast(`Tausch mit ${this.oppName} abgeschlossen`);
    this.render();
  },
  onData(m,c){
    switch(m.t){
      case "tr_welcome": this.becomeGuest(c,m); break;
      case "tr_hello": this.oppName=(m.name||"Spieler").slice(0,16); toast(this.oppName+" ist im Tausch-Raum"); this.changed(); break;
      case "tr_offer": if(this.done){ this.done=false; this.mine={items:[],coins:0}; }
        this.theirs={items:(m.offer.items||[]).slice(0,12),coins:Math.max(0,+m.offer.coins||0)}; Object.assign(this.cards,m.cards||{});
        this.meReady=false; this.themReady=false; this.render(); break;
      case "tr_ready": this.themReady=!!m.ready; this._theirSig=m.sig; this.render(); this.tryExecute(); break;
      case "tr_done": break;
    }
  },
  leave(){ Net.close(); this.reset(); UI.show("online"); },
  newTrade(){ this.mine={items:[],coins:0}; this.theirs={items:[],coins:0}; this.done=false; this.meReady=this.themReady=false; if(this.conn) this.changed(); this.render(); },

  /* ---------- Anzeige ---------- */
  itemHTML(i,mine,idx){
    const c = DB.byId(i.id) || this.cards[i.id]; if(!c) return "";
    const x=clone(c); x._print=i.p;
    return `<div class="tritem">${cardHTML(x,"",`data-ti="${idx}" data-mine="${mine?1:0}"`)}<div class="trn">${i.n>1?"×"+i.n+" · ":""}${PRINT[i.p]?PRINT[i.p].name:""}</div></div>`;
  },
  render(){
    if(UI.current!=="trade") return;
    $("trCodeBox").style.display = this.host && !this.conn ? "" : "none";
    $("trCode").textContent=Net.code;
    $("trStatus").textContent = this.done ? "✅ Tausch abgeschlossen!" : !this.conn ? (this.host?"Warte auf deinen Tauschpartner …":"Verbindung getrennt") : `Tausch mit ${this.oppName}`;
    $("trOppTitle").textContent = this.oppName ? `Angebot von ${this.oppName}` : "Angebot deines Partners";
    $("trMine").innerHTML = this.mine.items.map((i,k)=>this.itemHTML(i,true,k)).join("") || `<p class="muted">Noch nichts angeboten.</p>`;
    $("trTheirs").innerHTML = this.theirs.items.map((i,k)=>this.itemHTML(i,false,k)).join("") || `<p class="muted">Noch nichts angeboten.</p>`;
    $("trMyCoins").textContent = this.mine.coins ? `+ 🪙 ${this.mine.coins}` : "";
    $("trTheirCoins").textContent = this.theirs.coins ? `+ 🪙 ${this.theirs.coins}` : "";
    $("trCoins").value=this.mine.coins; $("trCoins").max=Player.coins;
    $("trMine").querySelectorAll(".card").forEach(el=>el.onclick=()=>{ if(!this.done) this.removeItem(+el.dataset.ti); });
    $("trTheirs").querySelectorAll(".card").forEach(el=>el.onclick=()=>{ const i=this.theirs.items[+el.dataset.ti]; const c=clone(DB.byId(i.id)||this.cards[i.id]); c._print=i.p; UI.modal(c); });
    $("trReadyMe").textContent = this.meReady ? "✅ Du hast bestätigt" : "⏳ Du hast noch nicht bestätigt";
    $("trReadyThem").textContent = this.themReady ? `✅ ${this.oppName||"Partner"} hat bestätigt` : `⏳ ${this.oppName||"Partner"} hat noch nicht bestätigt`;
    $("trGo").textContent = this.meReady ? "↩ Bestätigung zurücknehmen" : "🤝 Tausch bestätigen";
    $("trGo").style.display = this.done ? "none" : "";
    $("trAgain").style.display = this.done && this.conn ? "" : "none";
    $("trAdd").disabled = this.done;
  },
  /* Karte aus der Sammlung auswählen */
  pick(){
    const own=DB.cards.filter(c=>Player.has(c.id));
    const draw=(q="")=>{
      const list=own.filter(c=>c.name.toLowerCase().includes(q.toLowerCase()));
      $("modalCard").innerHTML=`<h2 style="color:var(--yellow);text-align:center;margin-bottom:8px">Karte anbieten</h2>
        <input id="trSearch" placeholder="Suchen …" value="${esc(q)}" style="margin-bottom:8px">
        <div class="fusion-pick">${list.slice(0,60).map(c=>{ const p=Player.printsOf(c.id);
          return PRINTS.filter(x=>p[x.k]).map(x=>{ const y=Prog.upgraded(c); y._print=x.k; const left=this.have(c.id,x.k);
            return `<div class="opt">${cardHTML(y,"",`style="--w:100px"`)}<button class="small ${left>0?"green":"ghost"}" data-id="${c.id}" data-p="${x.k}" ${left>0?"":"disabled"}>${x.name} · ${left}×</button></div>`; }).join(""); }).join("")}</div>`;
      $("modalCard").querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>{ this.addItem(b.dataset.id,b.dataset.p); draw($("trSearch").value); });
      const s=$("trSearch"); s.oninput=()=>{ const v=s.value; clearTimeout(this._st); this._st=setTimeout(()=>{ draw(v); const n=$("trSearch"); n.focus(); n.setSelectionRange(v.length,v.length); },250); };
    };
    draw(); $("modalActs").innerHTML=""; const x=document.createElement("button"); x.textContent="Fertig"; x.className="ghost"; x.onclick=()=>UI.closeModal(); $("modalActs").appendChild(x);
    UI._onClose=null; $("modal").classList.add("show");
  },
};

/* ---------- Duell-Erweiterungen für den Online-Modus ---------- */
Object.assign(Duel, {
  /* Spielstand aus Sicht des Gastes (verdeckte Karten des Gastgebers bleiben geheim) */
  snap(){
    const K=c=>c._k;
    const pl=(p,own)=>({name:p.name, lp:p.lp, summoned:p.summoned,
      hand: own? p.hand.map(K) : p.hand.length,
      deck: own? p.deck.map(K).sort() : p.deck.length,
      extra: own? p.extra.map(K) : p.extra.length,
      grave: p.grave.map(K),
      mz: p.mz.map(m=>m&&{k:(m.faceDown&&!own)?null:K(m.card), pos:m.pos, faceDown:m.faceDown, atk:m.atk, attacks:m.attacks, attacked:m.attacked, changed:m.changed, lockedUntil:m.lockedUntil, summonedTurn:m.summonedTurn}),
      st: p.st.map(x=>x&&{k: own?K(x.card):null})});
    return {turn:this.turn, active:this.active===this.AI?"me":"opp", ready:this.ready, over:this.over, me:pl(this.AI,true), opp:pl(this.P,false)};
  },
  /* Spielstand für Zuschauer: keine Handkarten, verdeckte Karten bleiben verdeckt */
  snapSpec(){
    const K=c=>c._k;
    const pl=p=>({name:p.name, lp:p.lp, hand:p.hand.length, deck:p.deck.length, extra:p.extra.length, grave:p.grave.map(K),
      mz:p.mz.map(m=>m&&{k:m.faceDown?null:K(m.card), pos:m.pos, faceDown:m.faceDown, atk:m.atk}), st:p.st.map(x=>x&&{k:null})});
    return {turn:this.turn, active:this.active===this.P?"h":"g", over:this.over, win:this.over?(this.P.lp<=0||this._loser==="h"?"g":"h"):null,
      h:pl(this.P), g:pl(this.AI), log:this.history.slice(-6).map(x=>x.msg)};
  },
  startSpectate(st){
    this.online=true; this.client=true; this.host=false; this.spectate=true; this.waiting=false; this.over=false; this.mode=null; this.busy=false;
    this.side=OTHER[st.hs]; this.opts={}; this.history=[]; this._ann=null; this._lastTurn=-1; this.turn=0; this._specLog=[];
    try{ Net.table=JSON.parse(st.table); }catch(e){ Net.table={}; }
    this._specNames=st;
    $("reveal").classList.remove("show"); $("fx").innerHTML="";
    $("oppWho").textContent=`${FACTIONS[st.hs][1]} ${st.h}`;
    $("myWho").textContent=`${FACTIONS[OTHER[st.hs]][1]} ${st.g}`;
    UI.show("duel"); banner("👁 ZUSCHAUER");
    this.log(`Du schaust zu: ${st.h} gegen ${st.g}`,"opp");
  },
  applySpec(s){
    const T=Net.table, card=k=>k==null?HIDDEN:(T[k]||HIDDEN);
    const mk=d=>({name:d.name, lp:d.lp, summoned:false, hand:Array(d.hand).fill(HIDDEN), deck:Array(d.deck).fill(HIDDEN), extra:Array(d.extra).fill(HIDDEN),
      grave:d.grave.map(card), mz:d.mz.map(m=>m&&Object.assign({},m,{card:card(m.k)})), st:d.st.map(x=>x&&{faceDown:true,card:HIDDEN})});
    const oldG=this.P&&this.P.lp, oldH=this.AI&&this.AI.lp;
    this.AI=mk(s.h); this.P=mk(s.g);                       // oben: Gastgeber · unten: Gast
    this.active = s.active==="h" ? this.AI : this.P; this.ready=false; this.turn=s.turn;
    if(s.turn!==this._lastTurn){ this._lastTurn=s.turn; banner(`${this.active.name.toUpperCase().slice(0,14)}!`); }
    $("phaseLbl").textContent=`👁 ${this.active.name} am Zug`;
    (s.log||[]).forEach(l=>{ if(!this._specLog.includes(l)){ this._specLog.push(l); if(this._specLog.length>40) this._specLog.shift(); $("log").textContent=l; this.history.push({t:Math.ceil(s.turn/2)||1,who:"opp",msg:l}); } });
    if(oldG!=null && s.g.lp!==oldG) this.floatText($("myLP"),(s.g.lp<oldG?"−":"+")+Math.abs(s.g.lp-oldG),s.g.lp<oldG?"#ff3b3b":"#3ddc84");
    if(oldH!=null && s.h.lp!==oldH) this.floatText($("oppLP"),(s.h.lp<oldH?"−":"+")+Math.abs(s.h.lp-oldH),s.h.lp<oldH?"#ff3b3b":"#3ddc84");
    this.render();
    if(s.over && !Spectate.shownOver){ Spectate.shownOver=true; const w=s.win==="h"?s.h.name:s.g.name;
      setTimeout(()=>{ if(!this.spectate) return; banner(`${w.toUpperCase().slice(0,14)} GEWINNT!`); setTimeout(()=>{ if(this.spectate) UI.modal(null,[["🏆 Zurück zum Turnier",()=>Spectate.leave(),"red"]]); },1500); },500); }
  },
  startClient(m){
    this.online=true; this.client=true; this.host=false; this.spectate=false; this.waiting=false; this.over=false; this.mode=null; this.busy=false;
    this.matchConn=Net.conn; this.side=OTHER[m.hostSide]; this.opts={}; this.history=[]; this._ann=null; this._lastTurn=-1; this.turn=0;
    Net.table=m.table;
    $("reveal").classList.remove("show"); $("fx").innerHTML="";
    $("oppWho").textContent=`${FACTIONS[m.hostSide][1]} ${m.hostName}`;
    $("myWho").textContent=`${FACTIONS[this.side][1]} ${m.guestName} – ${FACTIONS[this.side][0]}`;
    UI.show("duel"); banner("ONLINE-DUELL!");
    this.log("Online-Duell gegen "+m.hostName+" beginnt!","opp");
  },
  applyState(s){
    const T=Net.table, card=k=>k==null?HIDDEN:(T[k]||HIDDEN);
    const mk=(d,own)=>({name:d.name, lp:d.lp, summoned:d.summoned,
      hand: own? d.hand.map(card) : Array(d.hand).fill(HIDDEN),
      deck: own? d.deck.map(card) : Array(d.deck).fill(HIDDEN),
      extra: own? d.extra.map(card) : Array(d.extra).fill(HIDDEN),
      grave: d.grave.map(card),
      mz: d.mz.map(m=>m&&Object.assign({},m,{card:card(m.k)})),
      st: d.st.map(x=>x&&{faceDown:true, card:card(x.k)})});
    const oldMe=this.P&&this.P.lp, oldOpp=this.AI&&this.AI.lp;
    this.P=mk(s.me,true); this.AI=mk(s.opp,false);
    this.active = s.active==="me" ? this.P : this.AI; this.ready=s.ready;
    if(s.turn!==this._lastTurn && s.ready){
      this._lastTurn=s.turn; this.turn=s.turn; this.mode=null;
      banner(s.active==="me"?"DEIN ZUG!":"GEGNER!");
      $("phaseLbl").textContent = s.active==="me" ? `Dein Zug ${Math.ceil(s.turn/2)}` : `${this.AI.name} am Zug`;
    }
    this.turn=s.turn;
    if(UI.current==="duel"){
      if(oldMe!=null && s.me.lp!==oldMe){ this.floatText($("myLP"), (s.me.lp<oldMe?"−":"+")+Math.abs(s.me.lp-oldMe), s.me.lp<oldMe?"#ff3b3b":"#3ddc84"); if(s.me.lp<oldMe) this.shakeLP($("myLP")); }
      if(oldOpp!=null && s.opp.lp!==oldOpp){ this.floatText($("oppLP"), (s.opp.lp<oldOpp?"−":"+")+Math.abs(s.opp.lp-oldOpp), s.opp.lp<oldOpp?"#ff3b3b":"#3ddc84"); if(s.opp.lp<oldOpp) this.shakeLP($("oppLP")); }
    }
    this.render();
  },
  shakeLP(el){ el.parentElement.classList.remove("shake"); void el.offsetWidth; el.parentElement.classList.add("shake"); },
  clientFx(m){
    const side = s => s==="g" ? this.P : this.AI;      // "g" = Gast = ich
    if(m.k==="atk") this.fxAttack(side(m.s), m.from, m.to);
    if(m.k==="poof") this.fxPoof(side(m.s), m.z);
    if(m.k==="stamp" && Net.table[m.c]) this.fxStamp(Net.table[m.c]);
    if(m.k==="banner") banner(m.text);
    if(m.k==="stamp") Sound.play("stamp");
  },
  /* Gastgeber fragt: Willst du eine Reaktion einsetzen? */
  async clientAsk(m){
    let val=-1;
    if(m.kind==="trap"){
      for(let i=0;i<m.data.traps.length;i++){
        const c=Net.table[m.data.traps[i]]; if(!c) continue;
        const use = await new Promise(res=>UI.modal(c,[[`Reaktion gegen ${m.data.att} einsetzen`,()=>res(true),"red"]],null,()=>res(false),"Nicht einsetzen"));
        if(use){ val=i; break; }
      }
    }
    Net.send({t:"reply", id:m.id, val});
  },
  endClient(won){
    if(this.over && this._ended) return; this.over=true; this._ended=true; this.closeReveal(); this.render();
    setTimeout(()=>{ banner(won?(this.side==="polizei"?"FALL GELÖST!":"ENTKOMMEN!"):(this.side==="polizei"?"ENTKOMMEN…":"GESCHNAPPT!"));
      setTimeout(()=>{ Prog.reward(this.side, won?ONLINE_WIN:ONLINE_LOSS, won?150:60); Rewards.result("online",won); Tour.duelEnded(won, this.P&&this.P.lp, this.AI&&this.AI.lp); if(UI.current!=="duel") return;
        if(Tour.active()) UI.modal(null,[["🏆 Zum Turnier",()=>{Net.endDuelConn(Duel.matchConn||null);UI.show("tour")},"red"]]);
        else Rematch.offer(); },1300); },300);
  },
  opponentLeft(){
    if(this.over) return;
    if(this.host){ this.win(this.P); } else { this.endClient(true); }
  },
});

/* ---------- Revanche: nach einem Online-Duell im selben Raum weiterspielen (kein neuer Code nötig) ---------- */
const Rematch = {
  me:false, opp:null,
  oppName(){ return esc((Duel.AI&&Duel.AI.name)||"Dein Gegner"); },
  offer(){
    this.me=false; if(this.opp===false) return this.gone();
    UI.dialog(`🔁 Noch eine Runde?<br><small style="font-weight:400">${this.opp?`<b>${this.oppName()}</b> möchte noch eine Runde spielen!`:`Gleicher Raum, gleicher Gegner – kein neuer Code nötig.`}</small>`,
      [["🔁 Noch eine Runde",()=>this.want(),"green"],["🌐 Online-Lobby",()=>this.leave("online"),"red"],["Hauptmenü",()=>this.leave("home"),"blue"]]);
  },
  want(){
    this.me=true; Net.send({t:"rematch"});
    if(this.opp) return this.go();
    UI.dialog(`⏳ Warte auf ${this.oppName()} …<br><small style="font-weight:400">Sobald dein Gegner auch „Noch eine Runde“ wählt, geht es los.</small>`,
      [["Abbrechen",()=>this.leave("online"),"ghost"]]);
  },
  onOpp(yes){
    if(!(Duel.online && Duel.over && !Tour.active())) return;
    this.opp=yes;
    if(!yes){ if(UI.current==="duel") this.gone(); return; }
    if(this.me) this.go(); else { toast(`${(Duel.AI&&Duel.AI.name)||"Dein Gegner"} möchte noch eine Runde!`); if($("modal").classList.contains("show")) this.offer(); }
  },
  gone(){ this.me=false; this.opp=null; UI.dialog(`👋 ${this.oppName()} hat den Raum verlassen.`, [["🌐 Online-Lobby",()=>{Net.close();UI.show("online")},"red"],["Hauptmenü",()=>{Net.close();UI.show("home")},"blue"]]); },
  go(){
    this.me=false; this.opp=null; Duel._ended=false; UI.closeModal(); toast("Revanche! Neue Runde startet …");
    // Der Gastgeber startet wie beim ersten Beitritt neu: welcome → Gast schickt Deck → Duell startet
    if(Net.role==="host") setTimeout(()=>Net.send({t:"welcome",name:Net.name,side:Net.side,v:window.APP_VERSION||"dev"}),400);
  },
  leave(to){ Net.send({t:"rematch_no"}); this.me=false; this.opp=null; setTimeout(()=>{ Net.close(); UI.show(to); },150); },
};

/* ---------- Lobby ---------- */
const Lobby = {
  side:"polizei",
  render(){
    $("onName").value = Store.get("nick","") || "";
    $("onSide").innerHTML=Object.keys(FACTIONS).map(f=>`<span data-f="${f}" class="${f===this.side?"on":""}">${FACTIONS[f][1]} ${FACTIONS[f][0]}</span>`).join("");
    $("onSide").querySelectorAll("span").forEach(s=>s.onclick=()=>{this.side=s.dataset.f;this.render()});
    $("onFmt").innerHTML=[["ko","K.-o.-System"],["rr","Jeder gegen jeden"]].map(([k,l])=>`<span data-k="${k}" class="${k===this.fmt?"on":""}">${l}</span>`).join("");
    $("onFmt").querySelectorAll("span").forEach(s=>s.onclick=()=>{this.fmt=s.dataset.k;this.render()});
    $("onCodeBox").style.display="none"; this.status(Net.available()?"":"Online-Modus nicht verfügbar (Bibliothek fehlt).");
  },
  name(){ const n=($("onName").value||"").trim().slice(0,16); if(!n){ toast("Bitte gib zuerst deinen Spielernamen ein"); $("onName").focus(); return null; } Store.set("nick",n); return n; },
  create(){ const n=this.name(); if(!n) return; Duel._ended=false; Net.host(this.side,n); },
  fmt:"ko",
  createTour(){ Duel._ended=false; Tour.create(this.fmt); },
  async join(spec){ const n=this.name(); if(!n) return; const code=($("onJoin").value||"").trim().toUpperCase(); if(code.length<5) return toast("Bitte den 5-stelligen Code eingeben"); Duel._ended=false;
    this.status("Suche Raum "+code+" …"); if(await Tour.tryJoinCloud(code,n,spec)) return;
    if(spec) return this.error("Zuschauen geht nur bei Turnieren (über den Server)."); Net.join(code,n); },
  showCode(code){ $("onCodeBox").style.display=""; $("onCode").textContent=code; this.status("Warte auf deinen Gegner … Gib ihm den Code."); },
  inviteUrl(){ return `${window.APP_SITE||"https://totestierux.github.io/einsatz-duell"}/join.html?c=${Net.code}`; },
  inviteText(){ const n=Store.get("nick","")||"Ich";
    if(Net.role==="tradehost") return `🔁 ${n} möchte Karten mit dir tauschen! Tippe zum Beitreten: ${this.inviteUrl()} (Code: ${Net.code})`;
    return Tour.hosting ? `🏆 ${n} lädt dich zu einem Einsatz-Duell-Turnier ein! Tippe zum Beitreten: ${this.inviteUrl()} (Code: ${Net.code})`
                        : `🚨 ${n} fordert dich zum Einsatz-Duell heraus! Tippe zum Beitreten: ${this.inviteUrl()} (Raumcode: ${Net.code})`; },
  async share(){
    const text=this.inviteText();
    if(window.AndroidBridge && AndroidBridge.share){ AndroidBridge.share(text); return; }
    try{ if(navigator.share){ await navigator.share({title:"Einsatz-Duell", text:`🚨 ${Store.get("nick","")||"Ich"} fordert dich zum Einsatz-Duell heraus! (Raumcode: ${Net.code})`, url:this.inviteUrl()}); return; } }catch(e){ if(e&&e.name==="AbortError") return; }
    this.copyLink();
  },
  async copyLink(){
    const url=this.inviteUrl();
    if(window.AndroidBridge && AndroidBridge.copy){ AndroidBridge.copy(url); toast("Einladungslink kopiert"); return; }
    try{ await navigator.clipboard.writeText(url); toast("Einladungslink kopiert"); }
    catch(e){ UI.modal(null,[["Link: "+url,null,"ghost"]]); }
  },
  /* Über einen Einladungslink geöffnet: Lobby mit Code öffnen und – wenn ein Nickname da ist – direkt beitreten */
  openInvite(code){
    code=String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,5); if(code.length<5) return;
    if(UI.current==="duel" && Duel.online && !Duel.over) return toast("Du bist gerade in einem Online-Duell");
    UI.show("online"); $("onJoin").value=code;
    if(Store.get("nick","")){ toast("Einladung angenommen – trete Raum "+code+" bei …"); setTimeout(()=>this.join(),300); }
    else { toast("Gib deinen Spielernamen ein und tippe auf „Beitreten“"); $("onName").focus(); }
  },
  status(t){ $("onStatus").textContent=t; },
  error(e){ const msg = typeof e==="string" ? e : ({"network":"Keine Internetverbindung zum Vermittlungsserver.","server-error":"Vermittlungsserver nicht erreichbar.","browser-incompatible":"Dieses Gerät unterstützt keine Online-Duelle (WebRTC)."}[e.type] || ("Fehler: "+(e.type||e.message||e)));
    this.status("⚠️ "+msg); toast(msg); },
  leave(){ Net.close(); UI.show("home"); },
};

/* ============================ KONTO (Firebase) ============================
   Login per E-Mail + Passwort und Cloud-Spielstand über die REST-Schnittstellen von
   Firebase Authentication und Cloud Firestore (keine große SDK nötig).
   Gespeichert wird ein Dokument users/{uid} mit Nickname + komplettem Spielstand.
   Die Firestore-Sicherheitsregeln erlauben nur dem eingeloggten Besitzer Zugriff.
   ===================================================================== */
const FIREBASE = window.FIREBASE_CONFIG || null;     // wird beim Build eingesetzt (build.py / firebase.json)

const Account = {
  user:null,        // {uid,email,idToken,refreshToken,exp}
  _saveT:null, _syncing:false,
  enabled(){ return !!(FIREBASE && FIREBASE.apiKey && FIREBASE.projectId); },
  load(){ this.user = Store.get("auth", null); },
  persist(){ Store.set("auth", this.user); },
  loggedIn(){ return !!(this.user && this.user.refreshToken); },
  errText(code){
    return ({EMAIL_EXISTS:"Diese E-Mail ist schon registriert – bitte anmelden.", EMAIL_NOT_FOUND:"Kein Konto mit dieser E-Mail gefunden.",
      INVALID_PASSWORD:"Falsches Passwort.", INVALID_LOGIN_CREDENTIALS:"E-Mail oder Passwort ist falsch.", INVALID_EMAIL:"Ungültige E-Mail-Adresse.",
      MISSING_PASSWORD:"Bitte ein Passwort eingeben.", USER_DISABLED:"Dieses Konto ist gesperrt.", TOO_MANY_ATTEMPTS_TRY_LATER:"Zu viele Versuche – bitte später erneut.",
      OPERATION_NOT_ALLOWED:"E-Mail-Login ist in Firebase noch nicht aktiviert.", PERMISSION_DENIED:"Keine Berechtigung (Firestore-Regeln prüfen).",
      NOT_FOUND:"Firestore-Datenbank existiert noch nicht.", FAILED_PRECONDITION:"Firestore-Datenbank ist noch nicht eingerichtet.",
      NETWORK:"Keine Internetverbindung."})[String(code).split(" ")[0].split(":")[0]] || ("Fehler: "+code);
  },
  async call(url, body){
    let r; try{ r = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}); }catch(e){ throw new Error("NETWORK"); }
    const j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error((j.error&&j.error.message)||("HTTP_"+r.status));
    return j;
  },
  idt(){ return "https://identitytoolkit.googleapis.com/v1/accounts:"; },
  setSession(j){
    this.user = {uid:j.localId||j.user_id, email:j.email||(this.user&&this.user.email), idToken:j.idToken||j.id_token,
      refreshToken:j.refreshToken||j.refresh_token, exp:Date.now()+((+(j.expiresIn||j.expires_in)||3600)-60)*1000};
    this.persist(); this.resetSocial();
  },
  async token(){
    if(!this.loggedIn()) throw new Error("NOT_LOGGED_IN");
    if(Date.now() < this.user.exp) return this.user.idToken;
    let r; try{ r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:`grant_type=refresh_token&refresh_token=${encodeURIComponent(this.user.refreshToken)}`}); }catch(e){ throw new Error("NETWORK"); }
    const j = await r.json().catch(()=>({}));
    if(!r.ok){ if(r.status===400){ this.user=null; this.persist(); } throw new Error((j.error&&j.error.message)||"TOKEN"); }
    this.setSession(j); return this.user.idToken;
  },
  async register(email, pw, nick){
    const j = await this.call(this.idt()+"signUp?key="+FIREBASE.apiKey, {email, password:pw, returnSecureToken:true});
    this.setSession(j); Store.set("nick", nick);
    // Konto steht – ein Fehler beim Cloud-Speichern soll den Login nicht blockieren
    try{ this._ready=true; await this.pushNow(true); return "ok"; }catch(e){ this.lastSyncError=e.message; return "nosync"; }
  },
  async login(email, pw){
    const j = await this.call(this.idt()+"signInWithPassword?key="+FIREBASE.apiKey, {email, password:pw, returnSecureToken:true});
    this.setSession(j);
    try{ return await this.pull(true); }catch(e){ this.lastSyncError=e.message; return "nosync"; }
  },
  async resetPassword(email){ await this.call(this.idt()+"sendOobCode?key="+FIREBASE.apiKey, {requestType:"PASSWORD_RESET", email}); },
  logout(){ this.user=null; this.persist(); UI.badges(); this.resetSocial(); },
  /* Anderes Konto → andere Freunde/Organisation */
  resetSocial(){ if(typeof Social==="undefined") return; Social.me=null; Social.clan=null; Social.clanId=null; Social.friends=[]; Social.reqs=[]; Social.invites=[]; Store.set("clanCache",null); setTimeout(()=>Social.start(),500); },

  /* ---------- Cloud-Spielstand ---------- */
  docUrl(){ return `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/users/${this.user.uid}`; },
  snapshot(){ return {coins:Player.coins, owned:Player.owned, prints:Player.prints, show:Player.show, progress:Player.progress, prog:Player.prog, trophies:Player.trophies||[], boost:Player.boost, packs:Player.packs, quests:Player.quests, cosmetics:Player.cosmetics, clues:Player.clues, secret:Player.secret, endgame:Player.endgame, decks:Deck.lists, deckSets:Deck.sets, deckActive:Deck.active, nick:Store.get("nick","")}; },
  /* Wie „groß“ ist ein Spielstand? (verschiedene Karten, Story-Fortschritt, Rang-XP) – zum Erkennen versehentlicher Überschreibungen */
  score(d){ if(!d) return 0; const cards=Object.keys(d.owned||{}).length, story=Object.values(d.progress||{}).reduce((a,b)=>a+(+b||0),0);
    const xp=Object.values(d.prog||{}).reduce((a,v)=>a+(+(v&&v.xp)||0),0); return cards*10+story*25+Math.floor(xp/200); },
  summary(d){ return d?`${Object.keys(d.owned||{}).length} Karten · ${(d.coins||0).toLocaleString("de-DE")} Münzen · Story ${Object.values(d.progress||{}).reduce((a,b)=>a+(+b||0),0)} Kapitel`:"–"; },
  /* Lokale Sicherungen (je Tag eine, die letzten 5) */
  localBackup(){ try{ const day=todayISO(), L=Store.get("playerBak",[]); if(L.length&&L[0].day===day){ L[0].data=this.snapshot(); L[0].t=Date.now(); }
      else L.unshift({day,t:Date.now(),data:this.snapshot()}); Store.set("playerBak",L.slice(0,5)); }catch(e){} },
  async getDoc(t){
    let r; try{ r=await fetch(this.docUrl(),{headers:{"Authorization":"Bearer "+t}}); }catch(e){ throw new Error("NETWORK"); }
    if(r.status===404) return null;
    const j=await r.json().catch(()=>({})); if(!r.ok) throw new Error((j.error&&(j.error.status||j.error.message))||("HTTP_"+r.status));
    const F=j.fields||{}, P=x=>{ try{ return x&&x.stringValue?JSON.parse(x.stringValue):null; }catch(e){ return null; } };
    return {data:P(F.data), updated:+(F.updated&&F.updated.integerValue||0), bak1:P(F.bak1), bak1At:+(F.bak1At&&F.bak1At.integerValue||0), bak2:P(F.bak2), bak2At:+(F.bak2At&&F.bak2At.integerValue||0), raw:F};
  },
  /* force: vom Spieler ausdrücklich gewollt (Sichern-Knopf, Registrierung) */
  async pushNow(force){
    if(!this.enabled()||!this.loggedIn()) return;
    if(!force && !this._ready) return this.scheduleSave();          // erst nach dem Abgleich beim Start hochladen
    const t = await this.token(), data=this.snapshot(), now=Date.now();
    const cur = await this.getDoc(t);
    // Schutz: ein deutlich kleinerer Stand überschreibt nie automatisch einen größeren (z. B. frisches Gerät, gelöschte App-Daten)
    if(!force && cur && cur.data && this.score(data) < this.score(cur.data)*0.8 - 20){ this.conflict(cur); throw new Error("CONFLICT"); }
    const fields={ nick:{stringValue:data.nick||""}, data:{stringValue:JSON.stringify(data)}, updated:{integerValue:String(now)} };
    // Tägliche Sicherung im Konto: der bisherige Stand wird bak1, der alte bak1 wird bak2
    if(cur && cur.data && todayISO(new Date(cur.bak1At||0))!==todayISO()){
      fields.bak1={stringValue:JSON.stringify(cur.data)}; fields.bak1At={integerValue:String(cur.updated||now)};
      if(cur.bak1){ fields.bak2={stringValue:JSON.stringify(cur.bak1)}; fields.bak2At={integerValue:String(cur.bak1At||0)}; }
    } else if(cur){ ["bak1","bak1At","bak2","bak2At"].forEach(k=>{ if(cur.raw[k]) fields[k]=cur.raw[k]; }); }
    let r; try{ r = await fetch(this.docUrl(),{method:"PATCH",headers:{"Content-Type":"application/json","Authorization":"Bearer "+t},body:JSON.stringify({fields})}); }catch(e){ throw new Error("NETWORK"); }
    if(!r.ok){ const j=await r.json().catch(()=>({})); throw new Error((j.error&&(j.error.status||j.error.message))||("HTTP_"+r.status)); }
    Store.set("syncedAt", now); this.localBackup();
  },
  /* Konflikt: Server-Stand ist größer als der auf diesem Gerät → Spieler entscheidet */
  conflict(cur){
    if(this._conflictShown) return; this._conflictShown=true;
    UI.dialog(`⚠️ Zwei verschiedene Spielstände<br><small style="font-weight:400">Im Konto: <b>${this.summary(cur.data)}</b><br>Auf diesem Gerät: <b>${this.summary(this.snapshot())}</b><br>Welchen möchtest du behalten?</small>`,
      [["☁️ Konto-Stand laden",async()=>{ this._conflictShown=false; await this.applyData(cur.data); Store.set("syncedAt",cur.updated); this._ready=true; toast("Spielstand vom Konto geladen"); },"green"],
       ["📱 Diesen Stand behalten",async()=>{ this._conflictShown=false; try{ await this.pushNow(true); toast("Gerätestand gespeichert"); }catch(e){ toast(this.errText(e.message)); } },"ghost"]]);
  },
  /* Spielstand vom Konto laden. Beim Login: Cloud-Stand übernehmen, falls vorhanden – sonst lokalen hochladen */
  async pull(atLogin){
    const t = await this.token();
    let r; try{ r = await fetch(this.docUrl(),{headers:{"Authorization":"Bearer "+t}}); }catch(e){ throw new Error("NETWORK"); }
    if(r.status===404){ await this.pushNow(true); return "uploaded"; }
    const j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error((j.error&&(j.error.status||j.error.message))||("HTTP_"+r.status));
    const raw = j.fields&&j.fields.data&&j.fields.data.stringValue; if(!raw) { await this.pushNow(true); return "uploaded"; }
    const d = JSON.parse(raw);
    await this.applyData(d); return "loaded";
  },
  async applyData(d){
    this.localBackup();                                     // Gerätestand vorher sichern
    Player.coins=d.coins??Player.coins; Player.owned=d.owned||Player.owned; Player.progress=d.progress||Player.progress; Player.prog=d.prog||Player.prog; Player.trophies=d.trophies||Player.trophies||[]; Player.prints=d.prints||{}; Player.show=d.show||{}; Player.boost=d.boost||Player.boost||{}; Player.packs=d.packs||Player.packs; Player.quests=d.quests||Player.quests; Player.cosmetics=d.cosmetics||Player.cosmetics; Player.clues=d.clues||Player.clues; Player.secret=d.secret||Player.secret; Player.endgame=d.endgame||Player.endgame; setTimeout(()=>Cosmetic.apply(),0); Player.syncPrints();
    if(d.deckSets){ Object.keys(FACTIONS).forEach(f=>{ if(Array.isArray(d.deckSets[f])) Deck.sets[f]=d.deckSets[f]; }); if(d.deckActive) Deck.active={...Deck.active,...d.deckActive}; Deck.prune(); }
    else if(d.decks){ Deck.lists=d.decks; Deck.prune(); }
    if(d.nick) Store.set("nick", d.nick);
    Prog.data(); Store.set("player",{coins:Player.coins,owned:Player.owned,prints:Player.prints,show:Player.show,progress:Player.progress,prog:Player.prog,trophies:Player.trophies||[],boost:Player.boost,packs:Player.packs,quests:Player.quests,cosmetics:Player.cosmetics,clues:Player.clues,secret:Player.secret,endgame:Player.endgame}); Deck.save();
    UI.coins(); UI.badges(); this._ready=true;
  },
  /* nach jeder Änderung am Spielstand: verzögert hochladen */
  scheduleSave(){
    if(!this.enabled()||!this.loggedIn()) return;
    clearTimeout(this._saveT);
    this._saveT=setTimeout(()=>this.pushNow().catch(e=>console.warn("Cloud-Speichern:",e.message)), 4000);
  },

  /* ---------- Bildschirm ---------- */
  mode:"login",
  render(){
    const on=this.enabled(), li=this.loggedIn();
    $("acOff").style.display = on?"none":"";
    $("acForm").style.display = on&&!li?"":"none";
    $("acIn").style.display = on&&li?"":"none";
    if(li){ $("acEmail").textContent=this.user.email||""; $("acNick").textContent=Store.get("nick","")||"–";
      const s=Store.get("syncedAt",0); $("acSync").textContent = s?("Zuletzt gespeichert: "+new Date(s).toLocaleString("de-DE")):"Noch nicht in der Cloud gespeichert"+(this.lastSyncError?" – "+this.errText(this.lastSyncError):""); }
    $("acTabs").querySelectorAll("span").forEach(s=>s.classList.toggle("on",s.dataset.m===this.mode));
    $("acNickRow").style.display = this.mode==="register"?"":"none";
    $("acGo").textContent = this.mode==="register"?"✅ Konto erstellen":"🔑 Anmelden";
    $("acPw2Row").style.display = this.mode==="register"?"":"none";
  },
  setMode(m){ this.mode=m; this.render(); },
  async submit(){
    const email=$("acMail").value.trim(), pw=$("acPw").value, nick=($("acNickIn").value||"").trim().slice(0,16);
    if(!email||!pw) return toast("Bitte E-Mail und Passwort eingeben");
    if(this.mode==="register"){
      if(nick.length<3) return toast("Nickname: mindestens 3 Zeichen");
      if(pw.length<6) return toast("Passwort: mindestens 6 Zeichen");
      if(pw!==$("acPw2").value) return toast("Die Passwörter stimmen nicht überein");
    }
    $("acGo").disabled=true; $("acMsg").textContent="Bitte warten …";
    try{
      let r;
      if(this.mode==="register"){ r=await this.register(email,pw,nick); toast("Willkommen, "+nick+"!"); }
      else { r=await this.login(email,pw); toast(r==="loaded"?"Angemeldet – Spielstand geladen":r==="nosync"?"Angemeldet":"Angemeldet – Spielstand gesichert"); }
      if(r==="nosync") setTimeout(()=>toast("Angemeldet, aber Cloud-Speichern klappt noch nicht: "+this.errText(this.lastSyncError)),2600);
      $("acPw").value=""; $("acPw2").value=""; $("acMsg").textContent="";
      UI.badges(); UI.show("home");
    }catch(e){ $("acMsg").textContent="⚠️ "+this.errText(e.message); }
    finally{ $("acGo").disabled=false; }
  },
  async forgot(){
    const email=$("acMail").value.trim(); if(!email) return toast("Bitte zuerst deine E-Mail eingeben");
    try{ await this.resetPassword(email); $("acMsg").textContent="📧 Wir haben dir eine E-Mail zum Zurücksetzen geschickt."; }
    catch(e){ $("acMsg").textContent="⚠️ "+this.errText(e.message); }
  },
  async syncNow(){ try{ await this.pushNow(true); this.lastSyncError=null; toast("Spielstand gesichert"); this.render(); }catch(e){ this.lastSyncError=e.message; toast(this.errText(e.message)); this.render(); } },
  async loadNow(){ if(!await UI.ask("Spielstand vom Konto laden? Der Stand auf diesem Gerät wird ersetzt.")) return;
    try{ await this.pull(); toast("Spielstand geladen"); this.render(); }catch(e){ toast(this.errText(e.message)); } },
  /* Beim Start: neuerer Stand gewinnt (anderes Gerät → laden, sonst hochladen) */
  async syncOnStart(){
    if(!this.enabled()||!this.loggedIn()) return;
    try{
      const t=await this.token(); const cur=await this.getDoc(t);
      if(!cur||!cur.data){ this._ready=true; return this.pushNow(true); }
      const local=+Store.get("syncedAt",0);
      if(cur.updated>local+1000){ await this.applyData(cur.data); Store.set("syncedAt",cur.updated); toast("Spielstand vom Konto geladen"); if(UI.current==="home") UI.badges(); }
      else { this._ready=true; await this.pushNow(); }
    }catch(e){ console.warn("Sync:",e.message); if(e.message!=="CONFLICT") setTimeout(()=>{ this._ready=true; },30000); }
  },
  /* ---------- Sicherungen wiederherstellen ---------- */
  async restoreMenu(){
    let cur=null; try{ cur=await this.getDoc(await this.token()); }catch(e){}
    const opts=[];
    if(cur&&cur.bak1) opts.push([`☁️ Konto-Sicherung ${new Date(cur.bak1At).toLocaleDateString("de-DE")}: ${this.summary(cur.bak1)}`, ()=>this.restore(cur.bak1),"blue"]);
    if(cur&&cur.bak2) opts.push([`☁️ Konto-Sicherung ${new Date(cur.bak2At).toLocaleDateString("de-DE")}: ${this.summary(cur.bak2)}`, ()=>this.restore(cur.bak2),"blue"]);
    Store.get("playerBak",[]).forEach(b=>opts.push([`📱 Gerät ${new Date(b.t).toLocaleDateString("de-DE")}: ${this.summary(b.data)}`, ()=>this.restore(b.data),"ghost"]));
    if(!opts.length) return toast("Noch keine Sicherungen vorhanden");
    UI.dialog(`🕘 Älteren Spielstand wiederherstellen<br><small style="font-weight:400">Jetzt: ${this.summary(this.snapshot())}</small>`, [...opts,["Abbrechen",null,"ghost"]]);
  },
  async restore(d){
    if(!await UI.ask(`Diesen Stand wiederherstellen?\n${this.summary(d)}\nDer aktuelle Stand wird vorher gesichert.`)) return;
    await this.applyData(d); try{ await this.pushNow(true); }catch(e){} toast("Spielstand wiederhergestellt");
  },
  async doLogout(){ if(!await UI.ask("Abmelden? Dein Spielstand bleibt im Konto gespeichert.")) return;
    try{ await this.pushNow(); }catch(e){} this.logout(); this.render(); toast("Abgemeldet"); },
  /* Konto endgültig löschen (Pflicht für den Play Store): Cloud-Spielstand + Firebase-Konto */
  async deleteAccount(){
    if(!await UI.ask("Konto endgültig löschen? Dein Cloud-Spielstand und dein Login werden unwiderruflich entfernt. Der Spielstand auf diesem Gerät bleibt erhalten.")) return;
    if(!await UI.ask("Wirklich sicher? Das kann nicht rückgängig gemacht werden.")) return;
    try{
      const t=await this.token();
      await fetch(this.docUrl(),{method:"DELETE",headers:{"Authorization":"Bearer "+t}}).catch(()=>{});
      await this.call(this.idt()+"delete?key="+FIREBASE.apiKey,{idToken:t});
      this.logout(); Store.set("syncedAt",0); this.render(); toast("Konto gelöscht");
    }catch(e){
      const m=String(e.message||"");
      toast(/CREDENTIAL_TOO_OLD|TOKEN_EXPIRED/.test(m)?"Bitte ab- und wieder anmelden, dann erneut löschen":this.errText(m));
    }
  },
};

/* ============================ START ============================ */
$("acPrivacy").href=(window.APP_SITE||"")+"/datenschutz.html";
$("colType").innerHTML=filterOptions(); $("admType").innerHTML=filterOptions();
$("admTabs").querySelectorAll("span").forEach(s=>s.onclick=()=>Admin.tab(s.dataset.t));
DB.load(); Player.load(); Story.load(); Deck.load(); UI.coins(); Account.load(); Prog.data(); UI.badges();
setTimeout(()=>CardStats.send(),4000);
setTimeout(()=>{ if(typeof Social!=="undefined") Social.start().then(()=>Gifts.claim()).then(()=>Social.loadInvites(true)).then(()=>Social.loadReqs()).then(()=>{ Social.flush(); UI.badges(); }); },2500);   // liegengebliebene Statistik-Meldungen nachschicken
/* Neuerscheinungen ankündigen (wöchentliche Karten, monatliche Story) */
setTimeout(()=>{ try{
  const seen=Store.get("seenRelease","2026-11-22"), today=todayISO();
  const fresh=DB.cards.filter(c=>c.release && c.release>seen && c.release<=today);
  const story=Story.keys().filter(k=>Story.data[k].release && Story.data[k].release>seen && Story.data[k].release<=today);
  if(!fresh.length && !story.length) return;
  Store.set("seenRelease",today);
  const btns=story.map(k=>[`📖 Neue Story-Mission: „${Story.data[k].title}“ ${Story.stars(k)}`,()=>{ UI.closeModal(); Story.camp=k; UI.show("story"); },"red"]);
  if(fresh.length) btns.push(["🛒 Zum Shop",()=>{ UI.closeModal(); UI.show("shop"); },"green"]);
  UI.modal(null,btns,null,null,"Super!");
  if(fresh.length) $("modalCard").innerHTML=`<div class="panel newlist"><b>🆕 ${fresh.length} neue Karten – ab sofort in allen Boostern</b>
    <div class="nl">${fresh.map(c=>`<span>${FACTIONS[c.faction][1]} ${esc((c.art&&c.art.emoji)||"")} ${esc(c.name)}</span>`).join("")}</div></div>`;
  banner("NEU!");
}catch(e){ console.error(e); } },1800);
// Konto: beim ersten Start anmelden/registrieren anbieten, sonst Spielstand abgleichen
if(Account.enabled()){
  Account.localBackup();                                   // Gerätestand beim Start sichern (für „Sicherungen“)
  if(Account.loggedIn()) Account.syncOnStart();
  else if(!Store.get("skipLogin",false)) setTimeout(()=>UI.show("account"),300);
}
UI.verLine=()=>{ const n=Object.keys(GlobalCards.data.c||{}).length+Object.keys(GlobalCards.data.del||{}).length; if(window.APP_STORE==="play"){ const b=$("btnUpdate"); if(b) b.style.display="none"; } $("appVer").textContent = "Version "+(window.APP_VERSION||"dev")+" · "+Object.keys(EFFECTS).length+" Effekte · Admin-Änderungen: "+n+(GlobalCards.live?" 🟢":" ⚪"); }; UI.verLine();
window.onAndroidBack = () => UI.back();
window.openInvite = code => Lobby.openInvite(code);       // von der Android-App bei Einladungslinks aufgerufen
// Web-Version: Einladung über #join-CODE
const _inv = (location.hash||"").match(/^#join-([A-Za-z0-9]{5})/);
if(_inv){ history.replaceState(null,"",location.pathname+location.search); setTimeout(()=>Lobby.openInvite(_inv[1]),700); }
