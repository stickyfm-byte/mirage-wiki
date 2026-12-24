/* Uses the theme chosen in the wiki's settings. Without one it follows the main Mirage site (set there in /admin/ > Theme), seasonal schedule included.
   The last known theme is used straight away; without one the wiki keeps the default blue. */
(function(){
"use strict";
const sheet=document.createElement("style");sheet.id="themeStyle";document.head.append(sheet);      // scene.js repaints when this changes
const PRESETS={
  default:{name:"Default blue",from:"#061a2b",mid:"#0b2e4a",to:"#245f8b",angle:180,accent:"#65eaff",accent2:"#ffcf8a",fx:"none"},
  christmas:{name:"Christmas",from:"#0a1f14",mid:"#14402a",to:"#6a1620",angle:160,accent:"#ffd56b",accent2:"#ff6b6b",fx:"snow"},
  easter:{name:"Easter",from:"#2b2250",mid:"#6a4aa3",to:"#d98ab3",angle:160,accent:"#9cf2c9",accent2:"#ffe58a",fx:"none"},
  halloween:{name:"Halloween",from:"#0b0612",mid:"#2a0f3d",to:"#7a2a0a",angle:170,accent:"#ff8a2b",accent2:"#b98cff",fx:"embers"},
  nether:{name:"Nether",from:"#1a0808",mid:"#4a1212",to:"#a33a12",angle:180,accent:"#ffb35c",accent2:"#ff7a5c",fx:"embers"},
  end:{name:"The End",from:"#0d0a18",mid:"#2a2145",to:"#6b5a8f",angle:180,accent:"#e6e79a",accent2:"#c89bff",fx:"none"}
};
const ok=v=>/^#[0-9a-f]{6}$/i.test(v||""),rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const shade=(h,cap)=>{const c=rgb(h),k=Math.min(1,cap/Math.max(1,...c));return c.map(v=>Math.round(v*k)).join()};
const bright=h=>{let c=rgb(h);while(c[0]*.3+c[1]*.59+c[2]*.11<125)c=c.map(v=>Math.ceil(v+(256-v)*.12));return"#"+c.map(v=>Math.min(255,v).toString(16).padStart(2,"0")).join("")};      // links must stay readable on the dark panels
function active(e,now){
  const s=new Date(e.start),n=new Date(e.end);if(isNaN(s)||isNaN(n))return false;if(!e.yearly)return now>=s&&now<=n;
  return[-1,0].some(d=>{const a=new Date(s),b=new Date(n);a.setFullYear(now.getFullYear()+d);b.setFullYear(now.getFullYear()+d);if(b<a)b.setFullYear(b.getFullYear()+1);return now>=a&&now<=b});
}
function apply(k){
  const hit=(k.sched||[]).find(e=>e&&e.theme&&active(e,new Date())),t=hit?hit.theme:k.theme;if(!t||!ok(t.from)||!ok(t.accent))return;
  const mid=ok(t.mid)?t.mid:t.from,to=ok(t.to)?t.to:t.from,a=bright(t.accent),b=ok(t.accent2)?bright(t.accent2):a,css=[],set=(n,v)=>css.push(n+":"+v);
  set("--cyan",a);set("--sand",b);set("--accent",rgb(a).join());set("--accent2",rgb(b).join());set("--ground",t.from);
  set("--sky",`linear-gradient(${(+t.angle||180)%360}deg,${t.from},${mid},${to})`);
  if(t.preset!=="default"){set("--surface",shade(t.from,28));set("--surface2",shade(mid,48));set("--well",shade(t.from,16))}
  document.documentElement.dataset.fx=t.fx||"";sheet.textContent=`:root{${css.join(";")}}`;
  const m=document.querySelector("meta[name=theme-color]");if(m)m.content=t.from;
}
const me=document.currentScript&&document.currentScript.dataset||{},get=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});
let own=null,wait=null;
const main=()=>wait||(wait=get((me.site||"https://miragesmp.org/")+"content.json").catch(()=>get("https://raw.githubusercontent.com/stickyfm-byte/mirage/main/content.json")));      // the main site's content: theme and videos
function use(t){
  own=t||null;if(own)return apply({theme:own});
  try{const k=JSON.parse(localStorage.getItem("wiki-theme"));if(k)apply(k)}catch(e){}
  main().then(c=>{const k={theme:c.theme,sched:c.themeSchedule||[]};if(!own)apply(k);try{localStorage.setItem("wiki-theme",JSON.stringify(k))}catch(e){}}).catch(()=>{});
}
window.WikiTheme={PRESETS,use,main};
let t=null;try{t=JSON.parse(me.theme||"null")}catch(e){}
use(t);
})();
