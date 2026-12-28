'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const SITE='https://safircards.com/pages/les-cartes';
const RAR=['Commune','Peu commune','Rare','Ultra rare','Secret rare','Special rare','Légendaire'];
const CLS=['Ciel','Nature','Chaos','Démon','Dragon','Vampire','Cosmic','Forêt','Humain','Ange','Aqua','Orc','Glace','Kin'];
const HUE=[205,95,285,350,18,325,255,140,38,52,180,75,195,8];
const ETATS=['Neuve','Excellente','Bonne','Jouée','Abîmée','Gradée'];
const TABS={cat:'Cartes',bind:'Classeur',list:'Listes',deck:'Decks',stat:'Stats',set:'Réglages'};
let CARDS=[],BY={},SEAS=[],S={v:1,cards:{},decks:[],saved:0},photos=new Set();
const ui={tab:'cat',sea:null,q:'',rar:'',cls:'',own:'',cmd:false,page:0,list:'wish',deck:null,dq:''};

/* --- stockage --- */
let db;
const openDB=()=>new Promise((ok,ko)=>{const r=indexedDB.open('ecrin',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('photos')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const rq=(st,mode,f)=>new Promise((ok,ko)=>{const t=db.transaction(st,mode),r=f(t.objectStore(st));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>ko(t.error)});
const get=(st,k)=>rq(st,'readonly',o=>o.get(k)),put=(st,k,v)=>rq(st,'readwrite',o=>o.put(v,k));
const save=()=>put('kv','state',S).catch(()=>toast('Enregistrement impossible : espace insuffisant ?'));
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3200)}

/* --- collection --- */
const rec=id=>S.cards[id]||(S.cards[id]={lots:[],wish:false,note:'',loc:'',date:''});
const qty=id=>(S.cards[id]?.lots||[]).reduce((a,l)=>a+l.q,0);
const wish=id=>!!S.cards[id]?.wish;
function step(id,d){const r=rec(id);
 if(d>0){const l=r.lots[0];l?l.q++:r.lots.push({q:1,e:'Neuve',v:'Normale'})}
 else if(r.lots.length){const l=r.lots.at(-1);if(--l.q<1)r.lots.pop()}
 save()}

/* --- visuel original, dessiné selon la classe et la rareté --- */
function art(c){
 let h=2166136261;for(const x of c.id)h=Math.imul(h^x.charCodeAt(0),16777619)>>>0;
 const rnd=()=>(h=Math.imul(h^h>>>15,2246822519)+1>>>0)/2**32,k=Math.max(0,CLS.indexOf(c.cls[0])),u=HUE[k],r=RAR.indexOf(c.rar);
 const cx=70+rnd()*60,cy=95+rnd()*50,a=rnd()*360;let g='';
 for(let i=0;i<7;i++){const o=.12+i*.055,f=`hsl(${u+i*7} 60% ${62-i*3}%)`,z=95-i*13;
  g+=[`<circle cx="${cx}" cy="${cy}" r="${z}" fill="none" stroke="${f}" stroke-width="5" opacity="${o+.2}"/>`,
  `<path d="M0 ${60+i*28}Q50 ${30+i*28+rnd()*30} 100 ${60+i*28}T200 ${60+i*28}V280H0Z" fill="${f}" opacity="${o}"/>`,
  `<rect x="${cx-z/2}" y="${cy-z/2}" width="${z}" height="${z}" transform="rotate(${a+i*14} ${cx} ${cy})" fill="${f}" opacity="${o}"/>`,
  `<path d="M${cx} ${cy}L${cx+220*Math.cos(a+i*.9)} ${cy+220*Math.sin(a+i*.9)}L${cx+220*Math.cos(a+i*.9+.35)} ${cy+220*Math.sin(a+i*.9+.35)}Z" fill="${f}" opacity="${o+.1}"/>`,
  `<path d="M${rnd()*200} ${30+rnd()*150}l${20+z/3} 45l-${20+z/3} 45l-${20+z/3} -45z" fill="${f}" opacity="${o}"/>`][k%5]}
 let p='';for(let i=0;i<=r;i++)p+=`<circle cx="${100+(i-r/2)*13}" cy="262" r="4" fill="#fff"/>`;
 return `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="280" fill="hsl(${u} 45% 23%)"/>${g}<rect y="196" width="200" height="84" fill="hsl(${u} 45% 13%)" opacity=".86"/><text x="100" y="240" text-anchor="middle" fill="#fff" font-size="34" font-weight="700" font-family="system-ui,sans-serif">${esc(c.num||'–')}</text>${p}</svg>`}
const pic=c=>photos.has(c.id)?`<img data-ph="${esc(c.id)}" alt="">`:art(c);
const seen=new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;seen.unobserve(e.target);const d=await get('photos',e.target.dataset.ph);if(d)e.target.src=d}),{rootMargin:'300px'});
const hydrate=r=>$$('img[data-ph]',r).forEach(i=>seen.observe(i));

const label=c=>`S${c.sea} · ${c.num?'n° '+c.num:'sans n°'}`;
const tile=(c,mini)=>{const n=qty(c.id);return `<div class="tile ${n?'':'miss'} ${mini?'slot':''}" data-id="${esc(c.id)}">
<button class="art" data-a="open" aria-label="${esc(c.name)}, ${n} exemplaire${n>1?'s':''}">${pic(c)}${n?`<span class="qty">×${n}</span>`:''}${wish(c.id)?'<span class="heart">♥</span>':''}</button>
<div class="nm">${esc(c.name)}</div>${mini?'':`<div class="mut">${c.num?'N° '+esc(c.num)+' · ':''}${esc(c.rar)}</div>
<div class="step"><button data-a="dec" aria-label="Retirer un exemplaire">−</button><span>${n}</span><button data-a="inc" aria-label="Ajouter un exemplaire">+</button></div>`}</div>`};
const opts=(a,v,first)=>(first?`<option value="">${first}</option>`:'')+a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const prog=l=>{const o=l.filter(c=>qty(c.id)).length;return [o,l.length,l.length?Math.round(o/l.length*100):0]};
const seasons=all=>`<div class="row">${(all?['',...SEAS]:SEAS).map(s=>`<button class="chip" data-a="sea" data-v="${s}" aria-pressed="${String(ui.sea)===String(s)}">${s===''?'Toutes':'Saison '+s}</button>`).join('')}</div>`;

const V={
cat(){return `<h1>Mes cartes</h1>${seasons(true)}<div class="row filters">
<input id="q" type="search" placeholder="Nom ou numéro" aria-label="Rechercher" value="${esc(ui.q)}">
<select id="rar" aria-label="Rareté">${opts(RAR,ui.rar,'Toutes raretés')}</select><select id="cls" aria-label="Classe">${opts(CLS,ui.cls,'Toutes classes')}</select>
<select id="own" aria-label="Possession">${opts(['Possédées','Manquantes','En double','Souhaitées'],ui.own,'Toutes')}</select>
<label class="row"><input type="checkbox" id="cmd" ${ui.cmd?'checked':''}> Commandants</label></div><div id="res"></div>`},
bind(){const l=CARDS.filter(c=>c.sea===ui.sea),np=Math.ceil(l.length/9),wide=innerWidth>1000?2:1;ui.page=Math.max(0,Math.min(ui.page,np-1));if(wide===2)ui.page-=ui.page%2;
 const pg=i=>i<np?`<div class="sheet">${l.slice(i*9,i*9+9).map(c=>tile(c,1)).join('')}</div>`:'';
 return `<h1>Classeur</h1>${seasons()}<div class="pages">${pg(ui.page)}${wide===2?pg(ui.page+1):''}</div>
 <div class="row" style="justify-content:center"><button class="btn" data-a="pg" data-v="${-wide}" ${ui.page?'':'disabled'}>Précédente</button><span>Page ${ui.page+1} sur ${np}</span><button class="btn" data-a="pg" data-v="${wide}" ${ui.page+wide<np?'':'disabled'}>Suivante</button></div>`},
list(){const T={wish:'Souhaits',dup:'Doubles',miss:'Manquantes'},l=listOf();
 return `<h1>Listes</h1><div class="row">${Object.entries(T).map(([k,v])=>`<button class="chip" data-a="lst" data-v="${k}" aria-pressed="${ui.list===k}">${v}</button>`).join('')}</div>
 <div class="row sp" style="margin:16px 0"><span>${l.length} carte${l.length>1?'s':''}</span>${l.length?'<button class="btn pri" data-a="share">Partager la liste</button>':''}</div>
 ${l.length?l.map(c=>`<div class="li" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><span class="mut">${label(c)} · ${esc(c.rar)}${ui.list==='dup'?` · ${qty(c.id)-1} à échanger`:''}</span></span><button class="btn" data-a="open">Voir</button></div>`).join(''):`<p class="empty">${ui.list==='wish'?'Ouvre une carte et touche « Ajouter aux souhaits » pour la retrouver ici.':ui.list==='dup'?'Les cartes possédées en plusieurs exemplaires apparaîtront ici.':'Aucune carte manquante, collection complète !'}</p>`}`},
deck(){const d=S.decks.find(x=>x.id===ui.deck);
 if(!d)return `<h1>Decks</h1><button class="btn pri" data-a="dnew">Créer un deck</button>${S.decks.map(d=>`<div class="li"><span><b>${esc(d.name)}</b><br><span class="mut">${dn(d)} cartes</span></span><button class="btn" data-a="dopen" data-v="${d.id}">Ouvrir</button></div>`).join('')||'<p class="empty">Aucun deck pour le moment.</p>'}`;
 const l=CARDS.filter(c=>d.cards[c.id]);
 return `<button class="btn" data-a="dback">← Tous les decks</button><label class="f">Nom du deck<input id="dname" maxlength="80" value="${esc(d.name)}"></label>
 <h2>${dn(d)} cartes</h2>${l.map(c=>dl(c,d)).join('')||'<p class="mut">Cherche une carte ci-dessous pour l’ajouter.</p>'}
 <h2>Ajouter une carte possédée</h2><input id="dq" type="search" style="width:100%" placeholder="Nom de la carte" aria-label="Chercher une carte à ajouter" value="${esc(ui.dq)}"><div id="dres"></div>
 <p><button class="btn dan" data-a="ddel">Supprimer ce deck</button></p>`},
stat(){const [o,t,p]=prog(CARDS),tot=CARDS.reduce((a,c)=>a+qty(c.id),0),ln=(n,l)=>{const [a,b,q]=prog(l);return `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${q}%"></i></div><span>${a} / ${b}</span></div>`};
 return `<h1>Statistiques</h1><div class="big"><div><b>${p} %</b>de la collection</div><div><b>${o} / ${t}</b>cartes différentes</div><div><b>${tot}</b>exemplaires</div><div><b>${tot-o}</b>doubles</div></div>
 <h2>Par saison</h2>${SEAS.map(s=>ln('Saison '+s,CARDS.filter(c=>c.sea===s))).join('')}<h2>Par rareté</h2>${RAR.map(r=>ln(r,CARDS.filter(c=>c.rar===r))).join('')}<h2>Par classe</h2>${CLS.map(r=>ln(r,CARDS.filter(c=>c.cls.includes(r)))).join('')}`},
set(){return `<h1>Réglages</h1>
 <div class="box"><h2>Importer mes images</h2><p>Choisis tous tes fichiers d’un coup, toutes saisons confondues ou une seule. Ils sont associés par nom ou par numéro, par exemple <b>12_nom-de-la-carte.jpg</b>.</p>
 <div class="row"><select id="bsea" aria-label="Saison des images"><option value="">Toutes les saisons</option>${SEAS.map(s=>`<option value="${s}">Saison ${s}</option>`).join('')}</select><span class="file btn pri">Choisir les images<input id="bulk" type="file" accept="image/*" multiple aria-label="Choisir les images"></span></div>
 <p class="mut">${photos.size} image${photos.size>1?'s':''} enregistrée${photos.size>1?'s':''} sur cet appareil.</p><div id="bres"></div></div>
 <div class="box"><h2>Sauvegarde et transfert</h2><p>Exporte ici, puis importe le fichier sur ton autre appareil. L’import <b>remplace</b> la collection de l’appareil.</p>
 <div class="row"><button class="btn pri" data-a="exp">Exporter</button><label class="row"><input type="checkbox" id="eph" checked> Avec les images</label><span class="file btn">Importer<input id="imp" type="file" accept=".json,application/json" aria-label="Importer une sauvegarde"></span></div>
 <p class="mut">Dernier export : ${S.saved?new Date(S.saved).toLocaleDateString('fr-FR'):'jamais'}</p></div>
 <div class="box"><h2>À propos</h2><p>Écrin est un outil personnel, sans lien avec Safir Cards. Liste de ${CARDS.length} cartes relevée le 28 décembre 2026.</p><a href="${SITE}" target="_blank" rel="noopener">Voir les cartes sur le site officiel</a></div>`}};
const dn=d=>Object.values(d.cards).reduce((a,b)=>a+b,0);
const dl=(c,d)=>{const n=d.cards[c.id]||0,o=qty(c.id);return `<div class="li" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><span class="mut">${label(c)} · ${c.cls.join(', ')}${n>o?` · <span class="dan">tu en possèdes ${o}</span>`:` · possédée ×${o}`}</span></span><span class="step" style="gap:10px"><button data-a="dm" aria-label="Retirer du deck">−</button>${n}<button data-a="dp" aria-label="Ajouter au deck">+</button></span></div>`};
const listOf=()=>CARDS.filter(c=>ui.list==='wish'?wish(c.id):ui.list==='dup'?qty(c.id)>1:!qty(c.id));

function results(){const q=norm(ui.q),l=CARDS.filter(c=>(ui.sea===''||c.sea===ui.sea)&&(!q||norm(c.name).includes(q)||c.num===ui.q.trim())&&(!ui.rar||c.rar===ui.rar)&&(!ui.cls||c.cls.includes(ui.cls))&&(!ui.cmd||c.cmd)&&(!ui.own||(ui.own==='Possédées'?qty(c.id):ui.own==='Manquantes'?!qty(c.id):ui.own==='En double'?qty(c.id)>1:wish(c.id))));
 const [o,t,p]=prog(l);$('#res').innerHTML=`<div id="pr">${prHTML(o,t,p)}</div>`+(t?`<div class="grid">${l.map(c=>tile(c)).join('')}</div>`:'<p class="empty">Aucune carte ne correspond à ces filtres.</p>');results.l=l;hydrate($('#res'))}
const prHTML=(o,t,p)=>`<div class="row sp mut"><span>${o} possédées sur ${t}</span><span>${p} %</span></div><div class="bar"><i style="width:${p}%"></i></div>`;
function dres(){const q=norm(ui.dq),d=S.decks.find(x=>x.id===ui.deck);$('#dres').innerHTML=q?CARDS.filter(c=>qty(c.id)&&!d.cards[c.id]&&norm(c.name).includes(q)).slice(0,30).map(c=>dl(c,d)).join('')||'<p class="mut">Aucune carte possédée ne correspond.</p>':''}
function render(){if(ui.tab==='bind'&&ui.sea==='')ui.sea=SEAS[0];
 $('#nav').innerHTML='<b>Écrin</b>'+Object.entries(TABS).map(([k,v])=>`<button data-a="tab" data-v="${k}" ${ui.tab===k?'aria-current="page"':''}>${v}</button>`).join('');
 $('#main').innerHTML=V[ui.tab]();if(ui.tab==='cat')results();if($('#dq'))dres();hydrate($('#main'))}
function refresh(id){if(ui.tab==='cat'){const t=$$('.tile').find(x=>x.dataset.id===id);if(t){t.outerHTML=tile(BY[id]);$('#pr').innerHTML=prHTML(...prog(results.l));hydrate($('#res'))}}else{const y=scrollY;render();scrollTo(0,y)}}

/* --- fiche carte --- */
let cur;
function detail(id){cur=id;const c=BY[id],r=S.cards[id]||{lots:[]},f=x=>x??'–';
 $('#dlg').innerHTML=`<div class="row sp"><h1 style="margin:0">${esc(c.name)}</h1><button class="btn" data-a="close">Fermer</button></div>
 <p class="mut">${label(c)} · ${esc(c.rar)} · ${esc(c.cls.join(', '))}${c.cmd?' · Commandant':''}<br>Attaque ${f(c.atk)} · Valeur ${f(c.val)} · Défense ${f(c.def)}</p>
 <div class="det"><div><div class="art">${pic(c)}</div><div class="row" style="justify-content:center;margin-top:10px"><span class="file btn">${photos.has(id)?'Changer l’image':'Ajouter une image'}<input id="ph" type="file" accept="image/*" aria-label="Image de la carte"></span>${photos.has(id)?'<button class="btn dan" data-a="phdel">Retirer</button>':''}</div></div>
 <div><button class="btn ${r.wish?'pri':''}" data-a="wish">${r.wish?'♥ Dans mes souhaits':'♡ Ajouter aux souhaits'}</button>
 <h2>Mes exemplaires (${qty(id)})</h2>${r.lots.map((l,i)=>`<div class="lot" data-i="${i}"><input data-l="q" type="number" min="1" max="999" value="${l.q}" aria-label="Quantité"><select data-l="e" aria-label="État">${opts(ETATS,l.e)}</select><input data-l="v" list="vers" maxlength="60" value="${esc(l.v)}" aria-label="Version"><button class="btn dan" style="padding:0" data-a="lotdel" aria-label="Supprimer cette ligne">×</button></div>`).join('')}
 <datalist id="vers"><option>Normale<option>Brillante<option>Promo<option>Dédicacée</datalist><button class="btn" data-a="lotadd">Ajouter un exemplaire</button>
 <label class="f">Rangement<input data-r="loc" maxlength="120" placeholder="Classeur rouge, page 4" value="${esc(r.loc)}"></label><label class="f">Date d’obtention<input data-r="date" type="date" value="${esc(r.date)}"></label><label class="f">Notes<textarea data-r="note" rows="3" maxlength="2000">${esc(r.note)}</textarea></label></div></div>`;
 if(!$('#dlg').open)$('#dlg').showModal();hydrate($('#dlg'))}

/* --- images --- */
async function shrink(file){const url=URL.createObjectURL(file);try{const i=new Image;i.src=url;await i.decode();const k=Math.min(1,640/i.naturalWidth),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.84)}finally{URL.revokeObjectURL(url)}}
async function setPhoto(id,file){await put('photos',id,await shrink(file));photos.add(id)}
const mnorm=s=>norm(String(s).replace(/œ/gi,'oe').replace(/æ/gi,'ae'));
function dist(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]}
// sea vide = toutes les saisons. Du plus sûr au plus souple ; un doute reste à trancher à la main.
function match(fn,sea){const s=mnorm(fn.replace(/\.[^.]+$/,'')),num=(s.match(/^(?:n |no )?0*(\d+)\b/)||[])[1],nm=s.replace(/^(?:n |no )?\d+ ?/,''),l=CARDS.filter(c=>sea===''||c.sea===sea);
 const one=a=>a.length===1?a[0]:null,same=l.filter(c=>num&&c.num===num);
 if(!nm)return one(same);
 const exact=same.filter(c=>mnorm(c.name)===nm);if(exact.length)return one(exact);
 const near=same.filter(c=>{const x=mnorm(c.name);return dist(x,nm)<=Math.max(1,Math.floor(nm.length*.2))||nm.length>4&&x.length>4&&(x.includes(nm)||nm.includes(x))});if(near.length)return one(near);
 return one(l.filter(c=>mnorm(c.name)===nm||mnorm(c.name)===s))}
let left=[];
async function bulk(files,sea){let ok=0;left=[];const used=new Set,box=$('#bres');
 for(const [i,f] of files.entries()){box.textContent=`Import ${i+1} sur ${files.length}…`;const c=match(f.name,sea);
  if(!c||used.has(c.id)){left.push({f,sea});continue}
  try{await setPhoto(c.id,f);used.add(c.id);ok++}catch{left.push({f,sea,bad:true})}}
 box.innerHTML=`<p role="status"><b>${ok} image${ok>1?'s':''} associée${ok>1?'s':''}.</b> ${left.length?left.length+' à vérifier :':''}</p>`+left.map((x,i)=>`<div class="li"><span>${esc(x.f.name)}</span>${x.bad?'<span class="dan">Image illisible ou espace insuffisant</span>':`<select data-left="${i}" aria-label="Carte pour ${esc(x.f.name)}"><option value="">Choisir la carte</option>${CARDS.filter(c=>sea===''||c.sea===sea).map(c=>`<option value="${esc(c.id)}">${esc('S'+c.sea+' · '+(c.num||'–')+' '+c.name)}</option>`).join('')}</select>`}</div>`).join('')}

/* --- sauvegarde --- */
async function exportAll(){const o={app:'ecrin',v:1,state:{...S,saved:Date.now()}};if($('#eph').checked){o.photos={};for(const id of photos)o.photos[id]=await get('photos',id)}
 const name=`ecrin-${new Date().toISOString().slice(0,10)}.json`,f=new File([JSON.stringify(o)],name,{type:'application/json'});
 const done=()=>{S.saved=Date.now();save();render();toast('Sauvegarde créée')};
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))try{await navigator.share({files:[f]});return done()}catch(e){if(e.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);done()}
function clean(s){const t=(x,n)=>String(x??'').slice(0,n),out={v:1,cards:{},decks:[],saved:+s.saved||0},n=x=>Math.max(1,Math.min(999,Math.floor(+x)||1));
 for(const [id,r] of Object.entries(s.cards||{}))if(BY[id])out.cards[id]={lots:(Array.isArray(r.lots)?r.lots:[]).map(l=>({q:n(l.q),e:ETATS.includes(l.e)?l.e:'Neuve',v:t(l.v,60)})),wish:!!r.wish,note:t(r.note,2000),loc:t(r.loc,120),date:t(r.date,10)};
 for(const d of Array.isArray(s.decks)?s.decks:[])out.decks.push({id:uid(),name:t(d.name,80),cards:Object.fromEntries(Object.entries(d.cards||{}).filter(([k])=>BY[k]).map(([k,v])=>[k,n(v)]))});return out}
const uid=()=>'d'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
async function importAll(file){let o;try{o=JSON.parse(await file.text());if(o.app!=='ecrin'||!o.state)throw 0}catch{return toast('Ce fichier n’est pas une sauvegarde Écrin')}
 const st=clean(o.state),n=Object.values(st.cards).filter(r=>r.lots.length).length;
 if(!confirm(`Remplacer la collection de cet appareil par cette sauvegarde (${n} cartes possédées) ?${o.photos?' Ses images seront ajoutées ou remplacées.':' Tes images actuelles sont conservées.'}`))return;
 try{const ph=Object.entries(o.photos||{}).filter(([k,v])=>BY[k]&&/^data:image\/jpeg;base64,/.test(v));
 await new Promise((ok,ko)=>{const t=db.transaction(['kv','photos'],'readwrite');t.objectStore('kv').put(st,'state');for(const [k,v] of ph)t.objectStore('photos').put(v,k);t.oncomplete=ok;t.onerror=t.onabort=()=>ko(t.error)});
 S=st;ph.forEach(([k])=>photos.add(k));ui.deck=null;render();toast('Collection importée')}catch{toast('Import impossible : espace insuffisant ?')}}
async function share(){const T={wish:'Je recherche',dup:'Mes doubles à échanger',miss:'Il me manque'},text=T[ui.list]+' :\n'+listOf().map(c=>`- ${c.name} (${label(c)}, ${c.rar})${ui.list==='dup'?' ×'+(qty(c.id)-1):''}`).join('\n');
 try{if(matchMedia('(pointer:coarse)').matches&&navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);toast('Liste copiée')}}catch(e){if(e.name!=='AbortError')toast('Partage impossible')}}

/* --- actions --- */
const A={tab(v){ui.tab=v;ui.deck=null;render();scrollTo(0,0)},sea(v){ui.sea=v===''?'':+v;ui.page=0;render()},pg(v){ui.page+=+v;render()},lst(v){ui.list=v;render()},share,exp:exportAll,
open(v,id){detail(id)},inc(v,id){step(id,1);refresh(id)},dec(v,id){step(id,-1);refresh(id)},close(){$('#dlg').close()},
wish(){const r=rec(cur);r.wish=!r.wish;save();detail(cur)},lotadd(){rec(cur).lots.push({q:1,e:'Neuve',v:'Normale'});save();detail(cur)},lotdel(v,id,b){rec(cur).lots.splice(+b.closest('.lot').dataset.i,1);save();detail(cur)},
async phdel(){await rq('photos','readwrite',o=>o.delete(cur));photos.delete(cur);detail(cur)},
dnew(){const d={id:uid(),name:'Nouveau deck',cards:{}};S.decks.push(d);ui.deck=d.id;ui.dq='';save();render()},dopen(v){ui.deck=v;ui.dq='';render()},dback(){ui.deck=null;render()},
ddel(){if(confirm('Supprimer ce deck ? Tes cartes restent dans la collection.')){S.decks=S.decks.filter(d=>d.id!==ui.deck);ui.deck=null;save();render()}},
dp(v,id){const d=S.decks.find(x=>x.id===ui.deck);d.cards[id]=(d.cards[id]||0)+1;save();refresh(id)},dm(v,id){const d=S.decks.find(x=>x.id===ui.deck);if(d.cards[id]>1)d.cards[id]--;else delete d.cards[id];save();refresh(id)}};
document.addEventListener('click',e=>{if(e.target===$('#dlg'))return $('#dlg').close();const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.closest('[data-id]')?.dataset.id;A[a](b.dataset.v,id,b);
 if((a==='inc'||a==='dec')&&ui.tab==='cat')$$('.tile').find(t=>t.dataset.id===id)?.querySelector(`[data-a=${a}]`).focus({preventScroll:true})});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){ui.q=t.value;results()}else if(t.id==='dq'){ui.dq=t.value;dres()}else if(t.id==='dname'){S.decks.find(d=>d.id===ui.deck).name=t.value||'Sans nom';save()}else if(t.dataset.r){rec(cur)[t.dataset.r]=t.value;save()}});
document.addEventListener('change',async e=>{const t=e.target;
 if(['rar','cls','own'].includes(t.id)){ui[t.id]=t.value;results()}else if(t.id==='cmd'){ui.cmd=t.checked;results()}
 else if(t.dataset.l){const l=rec(cur).lots[+t.closest('.lot').dataset.i];l[t.dataset.l]=t.dataset.l==='q'?Math.max(1,Math.min(999,Math.floor(+t.value)||1)):t.value;save();if(t.dataset.l==='q')detail(cur)}
 else if(t.id==='ph'&&t.files[0]){try{await setPhoto(cur,t.files[0]);detail(cur)}catch{toast('Image illisible ou espace insuffisant')}}
 else if(t.id==='bulk'&&t.files.length){const f=[...t.files];t.value='';bulk(f,$('#bsea').value===''?'':+$('#bsea').value)}
 else if(t.id==='imp'&&t.files[0]){const f=t.files[0];t.value='';importAll(f)}
 else if(t.dataset.left&&t.value){const x=left[+t.dataset.left],id=t.value;if(photos.has(id)&&!confirm('Cette carte a déjà une image. La remplacer ?')){t.value='';return}try{await setPhoto(id,x.f);t.closest('.li').innerHTML=`<span>${esc(x.f.name)}</span><span>Associée à ${esc(BY[id].name)}</span>`}catch{toast('Image illisible ou espace insuffisant')}}});
$('#dlg').addEventListener('close',()=>refresh(cur));

(async()=>{try{
 db=await openDB();const raw=await (await fetch('cards.json')).json(),k={};
 CARDS=raw.map(([sea,num,name,rar,cls,atk,val,def,cmd])=>{let id=`${sea}|${num}|${norm(name)}`;k[id]=(k[id]||0)+1;if(k[id]>1)id+='|'+k[id];return BY[id]={id,sea,num,name,rar,cls,atk,val,def,cmd}});
 SEAS=[...new Set(CARDS.map(c=>c.sea))].sort((a,b)=>a-b);ui.sea=SEAS[0];
 S=await get('kv','state')||S;photos=new Set(await rq('photos','readonly',o=>o.getAllKeys()));render();navigator.storage?.persist?.();
 }catch(e){$('#main').textContent='Écrin n’a pas pu démarrer : '+e.message}
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})})();
