/* Dhivehi Fishing v1 — standalone fishing web app (17 Dec 2026).
   Sea logic reused from Dhivehi Weather fishing page; verdict phrases
   and fish names are kodi's approved wording, other Dhivehi is draft.
   Data: Open-Meteo forecast + marine, live in browser. No Windy,
   no Rainbow, no cameras. Alert strip reads the existing MMS gov
   feed read-only. */
"use strict";
const $=s=>document.querySelector(s);
let lang=localStorage.getItem("df-lang")||"dv";
const L=(en,dv)=>lang==="dv"?dv:en;
const N=v=>`<span class="num" dir="ltr">${v}</span>`;
const f1=v=>v==null||!isFinite(v)?"—":(Math.round(v*10)/10).toFixed(1);
const f2=v=>v==null||!isFinite(v)?"—":(Math.round(v*100)/100).toFixed(2);
const clamp=v=>Math.max(0,Math.min(100,Math.round(v)));
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function clock(iso){if(!iso)return"—";let h=+String(iso).slice(11,13);const m=String(iso).slice(14,16),ap=h>=12?"PM":"AM";h=h%12||12;return h+":"+m+" "+ap}
function hourOf(iso){return iso?+String(iso).slice(11,13)+(+String(iso).slice(14,16))/60:12}
const DAYS_DV=["އާދީއްތަ","ހޯމަ","އަންގާރަ","ބުދަ","ބުރާސްފަތި","ހުކުރު","ހޮނިހިރު"];
const DAYS_EN=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
function dayName(iso){const d=new Date(iso);return (lang==="dv"?DAYS_DV:DAYS_EN)[d.getDay()]+" "+d.getDate()+"/"+(d.getMonth()+1)}
const DIR_EN=["N","NE","E","SE","S","SW","W","NW"];
const DIR_DV=["އުތުރު","އުތުރު-އިރުމަތި","އިރުމަތި","ދެކުނު-އިރުމަތި","ދެކުނު","ދެކުނު-ހުޅަނގު","ހުޅަނގު","އުތުރު-ހުޅަނގު"];
function dir(deg){if(deg==null||!isFinite(deg))return"—";return (lang==="dv"?DIR_DV:DIR_EN)[Math.round(deg/45)%8]}
function placeName(n){if(!n)return n;const parts=String(n).split(" · ");
  if(lang!=="dv")return n;
  const base=parts[0].replace(/ Atoll$/,"");
  const nm=PLACE_DV[parts[0]]||ATOLL_DV[base]||parts[0];
  return parts[1]?nm+" · "+(ATOLL_DV[parts[1]]||parts[1]):nm}
function atollLabel(p){if(p.atoll==="Atoll")return lang==="dv"?"އަތޮޅު":"Atoll";
  if(lang==="dv")return ATOLL_DV[p.atoll]||p.atoll;
  return p.atoll==="Malé City"?"Malé City":p.atoll+" Atoll"}

function score(wind,gust,wave){let s=100;
  if(wind!=null)s-=Math.min(45,Math.max(0,wind-10)*1.6);
  if(gust!=null)s-=Math.min(30,Math.max(0,gust-18)*1.1);
  if(wave!=null)s-=Math.min(45,Math.max(0,wave-0.5)*28);
  return clamp(s)}
const gradeOf=s=>s>=75?"Good":s>=55?"Fair":s>=35?"Rough":"Bad";
const GRADE_DV={Good:"ރަނގަޅު",Fair:"އާދައިގެ",Rough:"ގަދަ",Bad:"ދަތި"};
const PHRASE={
  Good:{en:"Calm sea, light wind — a good day to fish.",dv:"ކަނޑު މަޑު، ވައި މަޑު، ރަނގަޅު ދުވަހެއް"},
  Fair:{en:"Some wind and small waves — still fishable.",dv:"ވައި މަދު މަދުން ޖެހޭ، ރާޅު ކުދި، އެކަމަވެސް މަސްވެރިކަމަށް ދެވޭނެ"},
  Rough:{en:"Rough sea — boat fishing is the better call.",dv:"ކަނޑު ގަދަ، އޭގަމުން މަސްވެރިކަން އެންމެ ރަނގަޅު"},
  Bad:{en:"Very rough sea — a hard day for fishing.",dv:"ކަނޑު ވަރަށް ގަދަ، މަސްވެރިކަން ދަތި ދުވަހެއް"}};
const badge=g=>`<span class="grade g-${g.toLowerCase()}">${lang==="dv"?GRADE_DV[g]:g}</span>`;

let place=null;try{place=JSON.parse(localStorage.getItem("df-place")||"null")}catch(e){}
let DATA=null,selFish=-1,lastFetch=0;

async function jget(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(r.status===429)throw new Error("429");
  if(!r.ok)throw new Error("HTTP "+r.status);
  return r.json();
}
async function load(){
  if(!place){render();return}
  const key="df-cache-"+place.lat.toFixed(3)+","+place.lon.toFixed(3);
  try{const c=JSON.parse(localStorage.getItem(key)||"null");
    if(c&&Date.now()-c.at<15*60*1000){DATA=c.data;render();return}}catch(e){}
  if(Date.now()-lastFetch<60*1000&&DATA){render();return}
  lastFetch=Date.now();
  $("#status").textContent=L("Loading live sea conditions…","ކަނޑުގެ ހާލަތު ލޯޑުވަމުން…");
  const fc=`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,weather_code&hourly=wind_speed_10m,wind_gusts_10m,pressure_msl,weather_code&daily=sunrise,sunset,wind_speed_10m_max,wind_gusts_10m_max&forecast_days=8&timezone=auto`;
  const mc=`https://marine-api.open-meteo.com/v1/marine?latitude=${place.lat}&longitude=${place.lon}&current=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature,ocean_current_velocity,ocean_current_direction,sea_level_height_msl&hourly=wave_height,sea_level_height_msl&forecast_days=8&timezone=auto`;
  try{
    const [f,m]=await Promise.allSettled([jget(fc),jget(mc)]);
    if(f.status!=="fulfilled")throw f.reason;
    DATA={fc:f.value,mc:m.status==="fulfilled"?m.value:null,place:{...place},at:Date.now()};
    try{localStorage.setItem(key,JSON.stringify({at:Date.now(),data:DATA}))}catch(e){}
    $("#status").textContent="";
  }catch(e){
    $("#status").textContent=String(e.message)==="429"
      ?L("Data limit reached — try again later. Showing last data if saved.","ޑޭޓާ ލިމިޓަށް ވާސިލްވެއްޖެ — ފަހުން އަލުން ބަލާ.")
      :L("Sea conditions could not load right now.","ކަނޑުގެ ހާލަތު މިހާރު ލޯޑް ނުވި.");
    try{const c=JSON.parse(localStorage.getItem(key)||"null");if(c)DATA=c.data}catch(_){}
  }
  render();
}

const SPECIES=[
 {img:"fish-gt.webp",en:"Giant trevally (GT)",dv:"މުޑަ ހަނދި",kind:"boat",boost:"dawn",
  whereEn:"Reef edge and channel mouths",whereDv:"ރީފުގެ ކައިރި އަދި ކަނޑުމަތި",
  methodEn:"Casting big poppers and stickbaits",methodDv:"ބޮޑު މަސްބުޅި ކާސްޓްކުރުން",
  lureEn:"Popper / stickbait, strong leader",lureDv:"ޕޮޕަރު / ސްޓިކްބެއިޓް މަސްބުޅި، ގަދަ ލީޑަރު",
  timeEn:"Dawn and dusk",timeDv:"އިރު އަރާ އަދި އޮއްސޭ ވަގުތު"},
 {img:"fish-trevally.webp",en:"Trevally",dv:"ހަނދި",kind:"shore",boost:"dawn",
  whereEn:"Harbour edge and reef flat",whereDv:"ބަނދަރު ކައިރި އަދި ރީފު މަތި",
  methodEn:"Light casting, fast retrieve",methodDv:"ކުދި މަސްބުޅި ކާސްޓްކޮށް އަވަހަށް ދަމާލުން",
  lureEn:"Small metal jig / minnow lure",lureDv:"ކުދި މެޓަލް ޖިގު / މިނޯ މަސްބުޅި",
  timeEn:"Dawn and dusk",timeDv:"އިރު އަރާ އަދި އޮއްސޭ ވަގުތު"},
 {img:"fish-barracuda.webp",en:"Barracuda",dv:"ފަރުތޮޅި",kind:"shore",boost:"calm",
  whereEn:"Clear, calmer water",whereDv:"ސާފު، މަޑު ފެން",
  methodEn:"Fast lure near the surface",methodDv:"މަސްބުޅި މަތީގައި އަވަހަށް ދަމާލާ",
  lureEn:"Shiny spoon / minnow, wire leader",lureDv:"ދިލިވެށި ސްޕޫން / މިނޯ، ވަޔަރު ލީޑަރު",
  timeEn:"Early morning, clear water",timeDv:"ހެނދުނު، ސާފު ފެނުގައި"},
 {img:"fish-tuna.webp",en:"Tuna (skipjack)",dv:"ކަނޑު މަސް",kind:"boat",boost:"temp",
  whereEn:"Offshore boat water, FADs",whereDv:"ބޭރު ކަނޑު، ކަނޑުފަތި",
  methodEn:"Trolling, pole and line at FAD",methodDv:"ޓްރޯލިންގ، ކަނޑުފަތީގައި ބާން",
  lureEn:"Trolling lure / live bait",lureDv:"ޓްރޯލިންގ މަސްބުޅި / ދިރި އެތުން",
  timeEn:"Morning, follow birds and current lines",timeDv:"ހެނދުނު، ދޫނި އަދި އޮއިވަރު ބަލާ"},
 {img:"fish-yellowfin.webp",en:"Yellowfin tuna",dv:"ކަންނެލި",kind:"boat",boost:"temp",
  whereEn:"Deep offshore water",whereDv:"ފުން ބޭރު ކަނޑު",
  methodEn:"Trolling / handline at FAD",methodDv:"ޓްރޯލިންގ / ކަނޑުފަތީގައި އަތު ބާން",
  lureEn:"Big trolling lure / live bait",lureDv:"ބޮޑު ޓްރޯލިންގ މަސްބުޅި / ދިރި އެތުން",
  timeEn:"Current lines and bait schools",timeDv:"އޮއިވަރު އަދި މަސް ރޫޅި ބަލާ"},
 {img:"fish-snapper.webp",en:"Snapper",dv:"ރައިމަސް",kind:"boat",boost:"night",
  whereEn:"Reef slope and drop-off",whereDv:"ރީފު ދަށަށް ދާ ތަން",
  methodEn:"Bottom fishing with bait",methodDv:"އެތުން ލައި ތިރި މަސްވެރިކަން",
  lureEn:"Cut bait / squid",lureDv:"ކަނޑާލި މަސް / ދޮންކަލަ",
  timeEn:"Towards night",timeDv:"ރޭގަނޑު ވާއިރު"},
 {img:"fish-grouper.webp",en:"Grouper",dv:"ފާނަ",kind:"boat",boost:"calm",
  whereEn:"Reef bottom and holes",whereDv:"ރީފުގެ ތިރި އަދި ވަޅުތައް",
  methodEn:"Slow jig or bait",methodDv:"މަޑުން ޖިގު ނުވަތަ އެތުން",
  lureEn:"Slow jig / cut bait",lureDv:"މަޑު ޖިގު / ކަނޑާލި މަސް",
  timeEn:"Calm sea, slack current",timeDv:"ކަނޑު މަޑު، އޮއިވަރު މަޑު ވަގުތު"}
];

let vessel="dhoni";try{const v=localStorage.getItem("df-vessel");
  if(v==="slow"||v==="dhoni"||v==="speed")vessel=v;}catch(e){}
document.querySelectorAll("#vesselPick button").forEach(b=>{
  b.onclick=()=>{vessel=b.dataset.vessel;
    try{localStorage.setItem("df-vessel",vessel);}catch(e){}render();};
});
function render(){
  document.documentElement.lang=lang;document.documentElement.dir=lang==="dv"?"rtl":"ltr";
  document.title=L("Dhivehi Fishing","ދިވެހި މަސްވެރިކަން");
  $("#appTitle").textContent=L("Dhivehi Fishing","ދިވެހި މަސްވެރިކަން");
  $("#appTag").textContent=L("Fishing conditions now","މިހާރު މަސްވެރިކަމުގެ ހާލަތު");
  $("#btnDV").classList.toggle("active",lang==="dv");
  $("#btnEN").classList.toggle("active",lang==="en");
  $("#q").placeholder=L("Search island or atoll…","ރަށް ނުވަތަ އަތޮޅު ހޯދާ…");
  $("#btnLoc").textContent=L("📍 My location","📍 އަހަރެންގެ ތަން");
  $("#seaHead").textContent=L("🌊 Sea now","🌊 މިހާރު ކަނޑު");
  $("#bestHead").textContent=L("⏰ Best time","⏰ އެންމެ ރަނގަޅު ވަގުތު");
  $("#fishHead").textContent=L("🐟 Fish","🐟 މަސްތައް");
  $("#fishHint").textContent=L("Tap a fish — method, lure, where and best time. No live bait or bird feed — scores are a guide only.",
    "މަހަކަށް ޖަހާ — މެތަޑު، މަސްބުޅި، ތަން އަދި އެންމެ ރަނގަޅު ވަގުތު ދައްކާނެ.");
  $("#methodHead").textContent=L("🎣 Methods","🎣 މެތަޑުތައް");
  $("#vesselHead").textContent=L("🚤 Choose your vessel first","🚤 ބޯޓު ހޮވާ");
  const VN={slow:L("Slow boat","މަޑު ބޯޓު"),dhoni:L("Fishing dhoni","މަސްވެރި ދޯނި"),speed:L("Speedboat","ސްޕީޑްބޯޓު")};
  document.querySelectorAll("#vesselPick button").forEach(b=>{
    b.querySelector(".v-name").textContent=VN[b.dataset.vessel];
    const on=b.dataset.vessel===vessel;
    b.classList.toggle("sel",on);b.setAttribute("aria-pressed",on?"true":"false");
  });
  $("#chartBtn").textContent=L("🗺 Fishing chart · FADs & harbours ↗","🗺 މަސްވެރިންގެ ޗާޓް · ކަނޑުފަތި އަދި ބަނދަރުތައް ↗");
  $("#daysHead").textContent=L("📅 Next 7 days","📅 ކުރިޔަށް އޮތް 7 ދުވަސް");
  $("#safetyHead").textContent=L("⚠️ Safety","⚠️ ރައްކާތެރިކަން");
  $("#foot").innerHTML=L("Live Open-Meteo forecast + marine model. Tide is modelled sea level, not an official tide table. Fish scores are a guide — not a guarantee of catch.",
    "Open-Meteo ގެ ލައިވް ފޯރްކާސްޓް އަދި ކަނޑުގެ މޮޑެލް. ދިޔަ ދައްކަނީ މޮޑެލުން ލިބޭ ކަނޑުގެ މަތީގެ ވަރު — ރަސްމީ ދިޔަ ޓޭބަލެއް ނޫން.");
  if(!place){
    $("#verdictBody").innerHTML=`<div class="phrase">${L("Pick your island above, or use your location.","މަތީން ތިބާގެ ރަށް ހޮވާ، ނުވަތަ އަހަރެންގެ ތަން ބޭނުންކުރޭ.")}</div>`;
    $("#seaBody").innerHTML=$("#bestBody").innerHTML=$("#methodBody").innerHTML=$("#daysBody").innerHTML="";
    $("#hourStrip").innerHTML="";renderFish(null);renderSafety(null);return;
  }
  if(!DATA){$("#verdictBody").innerHTML=`<div class="phrase">${L("Loading…","ލޯޑުވަމުން…")}</div>`;return}
  const fc=DATA.fc,mc=DATA.mc,cur=fc.current||{},sea=(mc&&mc.current)||{};
  const fh=fc.hourly||{},mh=(mc&&mc.hourly)||{};
  const waveAt={};(mh.time||[]).forEach((t,i)=>waveAt[t]=mh.wave_height?mh.wave_height[i]:null);
  let ci=(fh.time||[]).findIndex(t=>t>cur.time);ci=ci<=0?0:ci-1;
  const wind=cur.wind_speed_10m,gust=cur.wind_gusts_10m,wave=sea.wave_height;
  const sc=score(wind,gust,wave),grade=gradeOf(sc);
  const penW=Math.min(45,Math.max(0,(wind||0)-10)*1.6),penG=Math.min(30,Math.max(0,(gust||0)-18)*1.1),
        penV=wave==null?0:Math.min(45,Math.max(0,wave-0.5)*28);
  const shore=clamp(100-penW*1.15-penG*0.7-penV*0.45),boat=clamp(100-penW*0.8-penG-penV*1.25);
  const staleMin=Math.round((Date.now()-DATA.at)/60000);
  $("#verdictBody").innerHTML=`
    <div class="place-line">${esc(placeName(DATA.place.name))} · ${N(f2(DATA.place.lat)+", "+f2(DATA.place.lon))}</div>
    <div class="place-line">${L("Updated ","އަޕްޑޭޓް ")}${N(clock(cur.time))}${staleMin>20?" · "+L("saved data, ","ރައްކާކުރި މައުލޫމާތު، ")+N(staleMin+" min"):""}</div>
    <div class="score" dir="ltr">${sc}<small> / 100</small></div>
    <div>${badge(grade)}</div>
    <div class="phrase">${lang==="dv"?PHRASE[grade].dv:PHRASE[grade].en}</div>
    <div class="duo">
      <div class="box"><div class="line"><b>${L("🏖 Shore","🏖 ރަށުން މަސްވެރިކަން")}</b> ${badge(gradeOf(shore))}</div>
      <div class="line">${L("Score ","ސްކޯރު ")}${N(shore+" / 100")}</div></div>
      <div class="box"><div class="line"><b>${L("🚤 Boat","🚤 ބޯޓުން މަސްވެރިކަން")}</b> ${badge(gradeOf(boat))}</div>
      <div class="line">${L("Score ","ސްކޯރު ")}${N(boat+" / 100")}</div></div>
    </div>`;
  /* Sea tiles */
  const seaLvl=mh.sea_level_height_msl||[],seaTimes=mh.time||[];
  let mi=seaTimes.findIndex(t=>t>cur.time);mi=mi<=0?0:mi-1;
  let hiT=null,loT=null;
  for(let i=Math.max(1,mi+1);i<Math.min(mi+25,seaLvl.length-1)&&(!hiT||!loT);i++){
    if(seaLvl[i]==null||seaLvl[i-1]==null||seaLvl[i+1]==null)continue;
    if(!hiT&&seaLvl[i]>=seaLvl[i-1]&&seaLvl[i]>seaLvl[i+1])hiT=seaTimes[i];
    if(!loT&&seaLvl[i]<=seaLvl[i-1]&&seaLvl[i]<seaLvl[i+1])loT=seaTimes[i];}
  const rising=seaLvl[mi]!=null&&seaLvl[mi+1]!=null?seaLvl[mi+1]>=seaLvl[mi]:null;
  const moonAge=((Date.now()-Date.UTC(2000,0,6,18,14))/86400000)%29.53058867;
  const moonIllum=Math.round((1-Math.cos(2*Math.PI*moonAge/29.53058867))/2*100);
  const sunrise=fc.daily?.sunrise?.[0],sunset=fc.daily?.sunset?.[0];
  const tile=(lab,val,subs)=>`<div class="tile"><div class="lab">${lab}</div><div class="val">${val}</div>${subs.map(s=>`<div class="sub">${s}</div>`).join("")}</div>`;
  $("#seaBody").innerHTML=`<div class="tiles">
    ${tile(L("💨 Wind","💨 ވައި"),wind!=null?N(f1(wind)+" km/h"):"—",
      [L("Gust ","ވިލާގަނޑު ")+(gust!=null?N(f1(gust)+" km/h"):"—"),dir(cur.wind_direction_10m)])}
    ${tile(L("🌊 Waves","🌊 ރާޅު"),wave!=null?N(f1(wave)+" m"):"—",
      [dir(sea.wave_direction),sea.wave_period!=null?N(f1(sea.wave_period)+" s"):"—"])}
    ${tile(L("Swell","ބާނި ރާޅު"),sea.swell_wave_height!=null?N(f1(sea.swell_wave_height)+" m"):"—",
      [dir(sea.swell_wave_direction),sea.swell_wave_period!=null?N(f1(sea.swell_wave_period)+" s"):"—"])}
    ${tile(L("Sea temperature","ކަނޑުގެ ހޫނު"),sea.sea_surface_temperature!=null?N(f1(sea.sea_surface_temperature)+" °C"):"—",
      [L("Sea surface","ކަނޑުގެ މަތި")])}
    ${tile(L("Current","އޮއިވަރު"),sea.ocean_current_velocity!=null?N(f1(sea.ocean_current_velocity)+" km/h"):"—",
      [sea.ocean_current_direction!=null?L("Towards ","ދިމާލަށް ")+dir(sea.ocean_current_direction):"—"])}
    ${tile(L("Tide","ދިޔަ"),sea.sea_level_height_msl!=null?N(f1(sea.sea_level_height_msl)+" m"):"—",
      [rising==null?"—":rising?L("Rising","ދިޔަ އަރަނީ"):L("Falling","ދިޔަ ދަށްވަނީ"),
       L("High tide ","ބޮޑު ދިޔަ ")+(hiT?N(clock(hiT)):"—"),
       L("Low tide ","ހިކި ދިޔަ ")+(loT?N(clock(loT)):"—")])}
    ${tile(L("Dawn & dusk","އިރު އަރާ އަދި އޮއްސޭ ވަގުތު"),sunrise?N(clock(sunrise)):"—",
      [L("Sunrise","އިރު އަރަނީ"),L("Sunset ","އިރު އޮއްސެނީ ")+(sunset?N(clock(sunset)):"—")])}
    ${tile(L("🌙 Moon","🌙 ހަނދު"),N(moonIllum+" %"),
      [L("Moon light","ހަނދުގެ އަލިކަން"),L("Age ","ހަނދުގެ އުމުރު ")+N(f1(moonAge)+" "+L("days","ދުވަސް"))])}
  </div>`;
  /* Best 3h + hour grades */
  let best=null;const hours=[];
  for(let i=ci;i<Math.min(ci+24,(fh.time||[]).length);i++){
    const s=score(fh.wind_speed_10m[i],fh.wind_gusts_10m[i],waveAt[fh.time[i]]);
    hours.push({t:fh.time[i],s});
    if(i+2<Math.min(ci+24,fh.time.length)){
      const avg=Math.round((s+score(fh.wind_speed_10m[i+1],fh.wind_gusts_10m[i+1],waveAt[fh.time[i+1]])
        +score(fh.wind_speed_10m[i+2],fh.wind_gusts_10m[i+2],waveAt[fh.time[i+2]]))/3);
      if(!best||avg>best.avg)best={i,avg};}}
  const bestEnd=best?fh.time[best.i+2].slice(0,11)+String((+fh.time[best.i+2].slice(11,13)+1)%24).padStart(2,"0")+":00":null;
  $("#bestBody").innerHTML=best?`
    <div class="line">${L("Best 3 hours · next 24 hours","އެންމެ ރަނގަޅު 3 ގަޑިއިރު · ކުރިޔަށް އޮތް 24 ގަޑިއިރު")}</div>
    <div class="line"><b>${dayName(fh.time[best.i])}</b> · ${N(clock(fh.time[best.i]))} – ${N(clock(bestEnd))}</div>
    <div class="line">${badge(gradeOf(best.avg))} ${L("Score ","ސްކޯރު ")}${N(best.avg+" / 100")}</div>`:"—";
  $("#hourStrip").innerHTML=hours.map((h,k)=>
    `<div class="hour${best&&k>=best.i-ci&&k<best.i-ci+3?" best":""}"><div class="t">${N(clock(h.t))}</div><div class="s">${h.s}</div></div>`).join("");
  /* Fish + methods */
  const hourNow=hourOf(cur.time);
  const nearSun=Math.min(Math.abs(hourNow-hourOf(sunrise)),Math.abs(hourNow-hourOf(sunset)));
  const boosts={dawn:nearSun<=2?12:nearSun<=4?6:0,
    night:(hourNow>=18||hourNow<5)?10:0,
    calm:wave!=null&&wave<=0.8?10:wave!=null&&wave>=1.6?-14:0,
    temp:(sea.sea_surface_temperature>=27&&sea.sea_surface_temperature<=30.5?8:0)
      +(sea.ocean_current_velocity>=0.3&&sea.ocean_current_velocity<=1.6?10:sea.ocean_current_velocity>2.5?-12:0)};
  renderFish({shore,boat,boosts});
  const methods=[
    {n:L("🎣 Casting","🎣 ކާސްޓިންގ"),s:shore,w:L("Shore casting into the wind is harder as wind rises.","ވައި ގަދަވުމުން ރަށުން ކާސްޓްކުރުން ދަތިވޭ.")},
    {n:L("🚤 Trolling","🚤 ޓްރޯލިންގ"),s:boat,w:L("Boat trolling depends most on wave height and gusts.","ޓްރޯލިންގ އެންމެ ބޮޑަށް ރާޅާއި ވިލާގަނޑަށް ބަރޯސާވޭ.")},
    {n:L("⬇️ Jigging","⬇️ ޖިގިންގ"),s:clamp(boat+boosts.calm+(sea.ocean_current_velocity>2?-12:4)),
     w:L("Strong current and rough sea make jigging drift too fast.","އޮއިވަރު ގަދަ އަދި ކަނޑު ގަދަ ނަމަ ޖިގު އަވަހަށް ދާނެ.")}];
  $("#methodBody").innerHTML=`<div class="duo" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${
    methods.map(m=>`<div class="box"><div class="line"><b>${m.n}</b> ${badge(gradeOf(m.s))}</div>
      <div class="line">${L("Score ","ސްކޯރު ")}${N(m.s+" / 100")}</div><div class="line">${m.w}</div></div>`).join("")}</div>`;
  /* 7 days */
  const daily=fc.daily||{};let days="";
  for(let d=1;d<=7&&daily.time?.[d];d++){
    const date=daily.time[d];let waveMax=null;
    (mh.time||[]).forEach((t,i)=>{if(t.startsWith(date)&&mh.wave_height?.[i]!=null)waveMax=Math.max(waveMax??0,mh.wave_height[i])});
    const ds=score(daily.wind_speed_10m_max[d],daily.wind_gusts_10m_max[d],waveMax);
    days+=`<div class="day"><div class="line"><b>${dayName(date+"T12:00")}</b></div>
      <div class="line">${badge(ds>=65?"Good":ds>=40?"Fair":"Bad")}</div>
      <div class="line">${L("Score ","ސްކޯރު ")}${N(ds+" / 100")}</div>
      <div class="line">${L("Wind ","ވައި ")}${daily.wind_speed_10m_max[d]!=null?N(f1(daily.wind_speed_10m_max[d])+" km/h"):"—"}</div>
      <div class="line">${L("Waves ","ރާޅު ")}${waveMax!=null?N(f1(waveMax)+" m"):"—"}</div></div>`;}
  $("#daysBody").innerHTML=`<div class="days">${days}</div>`;
  renderSafety({cur,fh,ci,waveAt,wave,gust,grade});
}
function renderFish(ctx){
  $("#fishGrid").innerHTML=SPECIES.map((s,i)=>{
    const sc=ctx?clamp((s.kind==="boat"?ctx.boat:ctx.shore)+(ctx.boosts[s.boost]||0)):null;
    return `<button class="fish${i===selFish?" sel":""}" data-i="${i}">
      <img src="${s.img}" alt="${esc(lang==="dv"?s.dv:s.en)}" loading="lazy">
      <div class="nm">${lang==="dv"?s.dv:s.en}</div>
      <div class="sc">${sc!=null?badge(gradeOf(sc))+" "+N(sc+" / 100"):""}</div></button>`}).join("");
  document.querySelectorAll(".fish").forEach(b=>b.onclick=()=>{
    selFish=+b.dataset.i;render();
    $("#fishDetail").scrollIntoView({behavior:"smooth",block:"nearest"});});
  const d=$("#fishDetail");
  if(selFish<0||!SPECIES[selFish]){d.hidden=true;return}
  const s=SPECIES[selFish];d.hidden=false;
  d.innerHTML=`<h3>${lang==="dv"?s.dv:s.en}</h3>
    <div class="line"><b>${L("Where:","ތަން:")}</b> ${lang==="dv"?s.whereDv:s.whereEn}</div>
    <div class="line"><b>${L("Method:","މެތަޑު:")}</b> ${lang==="dv"?s.methodDv:s.methodEn}</div>
    <div class="line"><b>${L("Lure / bait:","މަސްބުޅި / އެތުން:")}</b> ${lang==="dv"?s.lureDv:s.lureEn}</div>
    <div class="line"><b>${L("Best time:","އެންމެ ރަނގަޅު ވަގުތު:")}</b> ${lang==="dv"?s.timeDv:s.timeEn}</div>`;
}
function renderSafety(ctx){
  let extra="";
  if(ctx){
    const {cur,fh,ci,waveAt,wave,gust}=ctx;
    let lightning=null;
    if([95,96,99].includes(cur.weather_code))lightning=cur.time;
    else for(let i=ci;i<Math.min(ci+6,(fh.time||[]).length);i++)
      if([95,96,99].includes(fh.weather_code[i])){lightning=fh.time[i];break}
    let returnBy=null;
    for(let i=ci;i<Math.min(ci+12,(fh.time||[]).length);i++){
      const wv=waveAt[fh.time[i]];
      if((fh.wind_gusts_10m[i]||0)>=55||(wv!=null&&wv>=2)||score(fh.wind_speed_10m[i],fh.wind_gusts_10m[i],wv)<30){returnBy=fh.time[i];break}}
    extra=`
    <div class="line"><b>${L("Boat return:","ބޯޓު އެނބުރި އައުން:")}</b> ${returnBy
      ?L("head back before ","")+N(clock(returnBy))+L(" — wind, gust or waves turn bad."," އަށް ކުރިން އެނބުރި އަންނަން. ވައި، ވިލާގަނޑު ނުވަތަ ރާޅު ގަދަވާނެ.")
      :L("no sharp worsening in the next 12 hours — still watch the sky.","ކުރިޔަށް އޮތް 12 ގަޑިއިރުގައި ވައި އަދި ރާޅު އަވަހަށް ގަދަނުވާނެ. އެކަމަވެސް އުޑަށް ބަލަމުން ހުރޭ.")}</div>
    <div class="line"><b>${L("Lightning:","ގުގުރުން:")}</b> ${lightning
      ?L("thunderstorm forecast around ","")+N(clock(lightning))+L(" — get off the water."," — ކަނޑުން ނިކުމެ ރަށަށް އަންނަން.")
      :L("no thunderstorm in the next 6 hours.","ކުރިޔަށް އޮތް 6 ގަޑިއިރު ގުގުރުން ނެތް.")}</div>
    <div class="line">${wave!=null&&wave>=1.5?L("Harbour entry: rough — take great care.","ބަނދަރަށް ވަދުން ދަތި — ވަރަށް ސަމާލުވޭ.")
      :wave!=null&&wave>=1?L("Harbour entry: choppy — take care.","ބަނދަރަށް ވަދުން ރާޅު ޖެހޭނެ — ސަމާލުވޭ.")
      :L("Harbour entry: normal care.","ބަނދަރަށް ވަދުން: އާދައިގެ ސަމާލުކަމާއެކު.")}</div>`;
  }
  $("#safetyBody").innerHTML=extra+`
    <div class="line"><b>${L("Never trust a forecast over an official warning. Follow MMS and NDMA.",
      "ފޯރްކާސްޓަށްވުރެ އޮފިޝަލް ވޯނިންގަށް އިތުބާރު ކުރައްވާ. MMS އަދި NDMA ގެ އިރުޝާދަށް ތަބާވެ ވަޑައިގަންނަވާ.")}</b></div>
    <div class="line">${L("Emergency","އެމަޖެންސީ")} · NDMA ${N("115")}</div>`;
}
/* Official alert strip — read-only MMS feed from Dhivehi Weather site. */
const LEVEL_DV={Green:"ފެހި އެލާޓް",White:"ހުދު އެލާޓް",Yellow:"ރީނދޫ އެލާޓް",Orange:"އޮރެންޖް އިންޒާރު",Red:"ރަތް އިންޒާރު"};
async function loadAlert(){
  try{
    const g=await jget("https://kodibro.github.io/dhivehi-weather/data/gov.json?"+Math.floor(Date.now()/300000));
    const now=Date.now();
    const cur=(g.alerts||[]).filter(a=>{
      const on=a.onset?Date.parse(a.onset):Date.parse(a.issuedAt||0);
      const ex=a.expires?Date.parse(a.expires):Infinity;
      return on<=now&&now<ex;}).sort((a,b)=>Date.parse(b.issuedAt||0)-Date.parse(a.issuedAt||0))[0];
    const s=$("#alertStrip");
    if(!cur){s.hidden=true;return}
    s.hidden=false;s.className="lv-"+(cur.level||"White");s.id="alertStrip";
    s.innerHTML=lang==="dv"
      ?`<b>${LEVEL_DV[cur.level]||"އެލާޓް"}</b> — ރަސްމީ ބުލެޓިންގައި ބަލާ. <a href="https://cap.meteorology.gov.mv/rss/alerts/" target="_blank" rel="noopener">MMS</a>`
      :`<b>${esc(cur.level||"")} Alert</b> — ${esc((cur.description||cur.headline||"").split(".")[0])}. <a href="https://cap.meteorology.gov.mv/rss/alerts/" target="_blank" rel="noopener">MMS</a>`;
  }catch(e){/* alert strip is best-effort; safety section always shows */}
}
/* Search + GPS — all inhabited islands (places.js), instant dropdown:
   2+ letters, partial match anywhere, accents/apostrophes ignored,
   starts-with first, big tap rows with atoll, Enter picks first. */
const fold=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/['’\-]/g,"").replace(/\s+/g," ").trim();
let searchHits=[];
function rankPlace(p,q){
  const n=fold(p.n),al=(p.a||[]).map(fold),at=fold(p.atoll||"");
  if(n===q)return 0;
  if(n.startsWith(q))return 1;
  if(al.some(a=>a.startsWith(q)))return 2;
  if(at.startsWith(q))return 3;
  if(n.includes(q))return 4;
  if(al.some(a=>a.includes(q)))return 5;
  if(at.includes(q))return 6;
  return -1;
}
function pickPlace(p){
  if(!p)return;
  place={lat:p.lat,lon:p.lon,name:p.atoll==="Atoll"?p.n:p.n+" · "+p.atoll};
  localStorage.setItem("df-place",JSON.stringify(place));
  $("#results").innerHTML="";$("#q").value="";$("#btnClear").hidden=true;
  searchHits=[];DATA=null;load();
}
function runSearch(){
  const q=fold($("#q").value);
  $("#btnClear").hidden=!$("#q").value;
  if(q.length<2){$("#results").innerHTML="";searchHits=[];return}
  searchHits=MV_PLACES.map((p,i)=>({p,i,r:rankPlace(p,q)}))
    .filter(x=>x.r>=0)
    .sort((a,b)=>a.r-b.r||a.p.n.length-b.p.n.length||a.i-b.i)
    .slice(0,12).map(x=>x.p);
  $("#results").innerHTML=searchHits.length
    ?searchHits.map((p,k)=>`<button type="button" class="hit" data-k="${k}"><span class="hit-n">${esc(placeName(p.n))}</span><span class="hit-a">${esc(atollLabel(p))}</span></button>`).join("")
    :`<span class="line">${L("No island found — check the spelling.","ރަށެއް ނުފެނުނު — ނަން އަލުން ބަލާ.")}</span>`;
  document.querySelectorAll("#results .hit").forEach(b=>b.onclick=()=>pickPlace(searchHits[+b.dataset.k]));
}
$("#q").addEventListener("input",runSearch);
$("#q").addEventListener("keydown",e=>{
  if(e.key==="Enter"&&searchHits.length){e.preventDefault();pickPlace(searchHits[0])}
  if(e.key==="Escape"){$("#q").value="";runSearch()}
});
$("#btnClear").onclick=()=>{$("#q").value="";runSearch();$("#q").focus()};
$("#btnLoc").onclick=()=>{
  if(!navigator.geolocation){$("#status").textContent=L("Location not available.","ތަން ނުލިބޭ.");return}
  $("#status").textContent=L("Finding your location…","ތިބާގެ ތަން ހޯދަމުން…");
  navigator.geolocation.getCurrentPosition(p=>{
    const {latitude:lat,longitude:lon}=p.coords;
    let best="",bd=1e9;
    for(const q of MV_PLACES){if(q.atoll==="Atoll")continue;
      const d=Math.hypot(q.lat-lat,q.lon-lon);if(d<bd){bd=d;best=q.n+" · "+q.atoll}}
    place={lat,lon,name:bd<0.25?best:L("My location","އަހަރެންގެ ތަން")};
    localStorage.setItem("df-place",JSON.stringify(place));
    DATA=null;load();
  },()=>{$("#status").textContent=L("Location denied — search your island above.","ތަން ނުދެވުނު — މަތީން ރަށް ހޯދާ.")},
  {timeout:10000});
};
$("#btnDV").onclick=()=>{lang="dv";localStorage.setItem("df-lang",lang);render();loadAlert()};
$("#btnEN").onclick=()=>{lang="en";localStorage.setItem("df-lang",lang);render();loadAlert()};
render();load();loadAlert();
setInterval(()=>{if(!document.hidden){load();loadAlert()}},15*60*1000);
