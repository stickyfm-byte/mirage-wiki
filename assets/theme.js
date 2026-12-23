/* Follows the theme of the main Mirage site (set there in /admin/ > Theme), so both always look alike.
   The last known theme is used straight away; without one the wiki keeps the default blue. */
(function(){
"use strict";
const sheet=document.createElement("style");sheet.id="themeStyle";document.head.append(sheet);      // scene.js repaints when this changes
const ok=v=>/^#[0-9a-f]{6}$/i.test(v||""),rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const shade=(h,cap)=>{const c=rgb(h),k=Math.min(1,cap/Math.max(1,...c));return c.map(v=>Math.round(v*k)).join()};
function active(e,now){
  const s=new Date(e.start),n=new Date(e.end);if(isNaN(s)||isNaN(n))return false;if(!e.yearly)return now>=s&&now<=n;
  return[-1,0].some(d=>{const a=new Date(s),b=new Date(n);a.setFullYear(now.getFullYear()+d);b.setFullYear(now.getFullYear()+d);if(b<a)b.setFullYear(b.getFullYear()+1);return now>=a&&now<=b});
}
function apply(k){
  const hit=(k.sched||[]).find(e=>e&&e.theme&&active(e,new Date())),t=hit?hit.theme:k.theme;if(!t||!ok(t.from)||!ok(t.accent))return;
  const mid=ok(t.mid)?t.mid:t.from,to=ok(t.to)?t.to:t.from,b=ok(t.accent2)?t.accent2:t.accent,css=[],set=(n,v)=>css.push(n+":"+v);
  set("--cyan",t.accent);set("--sand",b);set("--accent",rgb(t.accent).join());set("--accent2",rgb(b).join());set("--ground",t.from);
  set("--sky",`linear-gradient(${(+t.angle||180)%360}deg,${t.from},${mid},${to})`);
  if(t.preset!=="default"){set("--surface",shade(t.from,28));set("--surface2",shade(mid,48));set("--well",shade(t.from,16))}
  document.documentElement.dataset.fx=t.fx||"";sheet.textContent=`:root{${css.join(";")}}`;
  const m=document.querySelector("meta[name=theme-color]");if(m)m.content=t.from;
}
try{const k=JSON.parse(localStorage.getItem("wiki-theme"));if(k)apply(k)}catch(e){}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});
const site=(document.currentScript&&document.currentScript.dataset.site)||"https://miragesmp.org/";
get(site+"content.json").catch(()=>get("https://raw.githubusercontent.com/stickyfm-byte/mirage/main/content.json")).then(c=>{const k={theme:c.theme,sched:c.themeSchedule||[]};apply(k);try{localStorage.setItem("wiki-theme",JSON.stringify(k))}catch(e){}}).catch(()=>{});
})();
