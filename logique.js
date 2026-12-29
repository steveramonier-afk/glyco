// Calculs purs, testables hors navigateur.
(function(g){
const MIN=60000;
// Fleche de Libre (1 a 5) -> sens affiche, pour montrer la meme que l'appli officielle.
const SENS={1:-2,2:-1,3:0,4:1,5:2};
const FLECHES={1:'↓',2:'↘',3:'→',4:'↗',5:'↑'};
function projeter(pts,now=Date.now()){ // pts triés {t,v}
  const der=pts[pts.length-1];if(!der)return null;
  const age=(now-der.t)/MIN,r={v:der.v,t:der.t,age,vieux:age>=15};
  const ref=pts.filter(p=>der.t-p.t>=10*MIN&&der.t-p.t<=25*MIN).pop();
  if(r.vieux||!ref)return r;
  const pente=(der.v-ref.v)/((der.t-ref.t)/MIN);
  const c=der.v+pente*10; // pente amortie : la plus juste en rejouant l'historique
  r.pente=pente;r.sens=SENS[der.f]??pente;r.centre=Math.min(500,Math.max(40,Math.round(c)));r.bas=Math.max(40,Math.round((c-20)/5)*5);r.haut=Math.min(500,Math.max(r.bas+20,Math.round((c+20)/5)*5));
  r.fleche=pente<=-2?'↓':pente<=-1?'↘':pente<1?'→':pente<2?'↗':'↑';
  r.brut=Math.round(der.v+pente*20); // prudent, pour l'alerte de baisse
  return r;}
// Capteur muet pendant une descente : suite probable, calee sur 1 342 vraies chutes (minutes de pente a prolonger, marge).
// Au-dessus de 220, les chutes durent plus longtemps ; en dessous, on garde une suite volontairement prudente.
const SUITE_B=[[0,0,0],[15,11.5,20],[30,20,46],[45,25.5,66],[60,28.5,80]],SUITE_H=[[0,0,0],[15,13.5,22],[30,24,46],[45,31.5,69],[60,36,85]];
function chute(pts,now=Date.now(),doigt=0){const p=projeter(pts,now),der=pts[pts.length-1];if(!der)return null;const age=(now-der.t)/MIN;if(age<6||age>60||doigt>der.t)return null;
  const ref=pts.filter(q=>der.t-q.t>=10*MIN&&der.t-q.t<=25*MIN).pop(),pente=ref?(der.v-ref.v)/((der.t-ref.t)/MIN):0;if(pente>-1)return null;
  const SUITE=der.v>220?SUITE_H:SUITE_B,a=m=>{const i=Math.max(1,SUITE.findIndex(x=>x[0]>=m)),[m0,f0,e0]=SUITE[i-1],[m1,f1,e1]=SUITE[i],k=(m-m0)/(m1-m0),c=der.v+pente*(f0+k*(f1-f0)),e=e0+k*(e1-e0),b=x=>Math.min(500,Math.max(40,x));return{t:der.t+m*MIN,v:Math.round(b(c)),bas:Math.round(b(c-e)/5)*5,haut:Math.round(b(c+e)/5)*5}};
  const l=[];for(let m=0;m<age;m+=3)l.push(a(m));l.push(a(age));return{...l[l.length-1],age,der,ligne:l}}
// Heure de debut du capteur en cours, d'apres le dernier grand trou de mesures (55 min ou plus).
function debutCapteur(pts){let i=pts.length-1;if(i<0)return null;while(i>0&&pts[i].t-pts[i-1].t<55*MIN)i--;return pts[i].t}
// Un trou de mesures ressemble a une pose. La date lue dans LibreLinkUp tranche, si elle a ete relue assez longtemps apres le trou (le serveur la garde 20 min).
function capteurNeuf(pts,pose,now=Date.now()){const d=debutCapteur(pts),H12=12*60*MIN;if(pose?.debut&&now-pose.debut<H12)return true;if(d==null||now-d>=H12)return false;return!(pose?.debut&&pose.vu>=d+21*MIN)}
const zone=v=>v<70?'bas':v<=180?'ok':v<=250?'haut':'fort';
function situation(p,reg){const sb=reg?.seuil_bas??80,sh=reg?.seuil_haut??250; // phrase affichée en titre, mêmes seuils que les notifications
  if(!p||p.vieux)return{e:'',titre:p?'Mesure trop ancienne':'Pas de capteur actif',texte:'Contrôle au doigt en attendant. Sans mesure récente, pas de projection ni d\'alerte.'};
  const{v,pente:d=0,brut=v,sens:m=d}=p,calme=v>=80&&m>-1; // calme : Libre ne voit pas de vraie baisse et il reste de la marge
  if(v<54)return{e:'bas',urgent:1,titre:'Hypo sévère',texte:'Prends du sucre maintenant et préviens quelqu\'un.'};
  if(v<70)return{e:'bas',urgent:1,titre:'Tu es en hypo',texte:'Prends du sucre maintenant, puis recontrôle dans 15 minutes.'};
  if(d<0&&brut<70&&!calme)return{e:'bas',urgent:1,titre:'Hypo possible',texte:'Ça descend. Contrôle et garde du sucre à portée.'};
  if(d<0&&brut<sb&&v>=sb&&calme)return{e:'haut',titre:'Légère baisse, à surveiller',texte:''};
  if(d<0&&(v<sb||brut<sb))return{e:'haut',titre:'Tu approches de l\'hypo',texte:'Garde du sucre à portée.'};
  const e=zone(v);
  if(d>=1&&brut>=sh&&v<sh)return{e:'fort',titre:'Tu montes vite',texte:`Tu risques de passer au-dessus de ${sh}.`};
  if(v>=300)return{e:'fort',titre:m<=-1?'Haut, mais ça descend':'Très haut',texte:''};
  if(v>180)return{e,titre:m>=1?'Haut, et ça monte':m<=-1?'Haut, mais ça descend':'Au-dessus de ta cible',texte:''};
  return{e,titre:m>=1?'Dans la cible, ça monte':m<=-1?'Dans la cible, ça descend':'Tu es stable',texte:''}}
function lisser(pts){const m=new Map();for(const p of pts){const k=Math.floor(p.t/(15*MIN));const o=m.get(k)||{s:0,n:0};o.s+=p.v;o.n++;m.set(k,o)}
  return[...m].sort((a,b)=>a[0]-b[0]).map(([k,o])=>({t:k*15*MIN,v:o.s/o.n}))}
function stats(pts){if(!pts.length)return null;const n=pts.length,p=f=>Math.round(100*pts.filter(f).length/n);
  return{n,moy:Math.round(pts.reduce((s,x)=>s+x.v,0)/n),cible:p(x=>x.v>=70&&x.v<=180),haut:p(x=>x.v>180),bas:Math.round(1000*pts.filter(x=>x.v<70).length/n)/10}}
function mediane(a){if(!a.length)return null;a=[...a].sort((x,y)=>x-y);const i=a.length>>1;return a.length%2?a[i]:(a[i-1]+a[i])/2}
function parHeure(pts){const h=Array.from({length:24},()=>[]);for(const p of pts)h[new Date(p.t).getHours()].push(p.v);return h.map(mediane)}
function reponses(repas,pts){const g=new Map();
  for(const r of repas){const t=Date.parse(r.ts),nom=(r.libelle||'').trim();if(!nom)continue;
    const pres=(x,tol)=>pts.filter(p=>Math.abs(p.t-x)<=tol*MIN).sort((a,b)=>Math.abs(a.t-x)-Math.abs(b.t-x))[0];
    const dep=pres(t,20),fin=pres(t+180*MIN,20),w=pts.filter(p=>p.t>=t&&p.t<=t+180*MIN);if(!dep||!fin||w.length<8)continue;
    const pic=w.reduce((a,b)=>b.v>a.v?b:a);const k=nom.toLowerCase(),o=g.get(k)||{nom,l:[]};
    o.l.push({hausse:pic.v-dep.v,delai:(pic.t-t)/MIN,fin:fin.v,bas:w.some(p=>p.v<70)});g.set(k,o)}
  return[...g.values()].map(o=>({nom:o.nom,n:o.l.length,hausse:Math.round(mediane(o.l.map(x=>x.hausse))),delai:Math.round(mediane(o.l.map(x=>x.delai))),fin:Math.round(mediane(o.l.map(x=>x.fin))),bas:o.l.filter(x=>x.bas).length})).sort((a,b)=>b.n-a.n)}
const MOTS={un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10,onze:11,douze:12,treize:13,quatorze:14,quinze:15,seize:16,vingt:20,trente:30};
const LENTE='lente|lantus|toujeo|tresiba|levemir|abasaglar',SPORT='sport|muscu(?:lation)?|course|courir|couru|footing|v[ée]lo|marche|marché|natation|nage|foot|rando(?:nnée)?|ski|padel|tennis|salle';
function comprendre(texte,favoris=[],now=Date.now()){
  let s=' '+texte.trim().replace(/[’]/g,"'")+' ',ts=now,m;const out=[];
  s=s.replace(new RegExp(`(^|[\\s,])(${Object.keys(MOTS).join('|')})(?=\\s+(?:unit|ui\\b|u\\b|min|heure|g\\b|gramme|morceau|sucres?\\b))`,'gi'),(_,a,b)=>a+MOTS[b.toLowerCase()]);
  if(m=s.match(/il y a (?:(\d+)\s*h(?:eures?)?\s*)?(?:(\d+)\s*(?:min(?:utes?)?)?)?(?=[\s,.])/i)){if(m[1]||m[2]){ts=now-((+m[1]||0)*60+(+m[2]||0))*MIN;s=s.replace(m[0],' ')}}
  else if(m=s.match(/(?:à|a|vers)\s+(\d{1,2})\s*(?:h|:|heures?)\s*(\d{2})?(?=[\s,.])/i)){if(+m[1]<24&&(+m[2]||0)<60){const d=new Date(now);d.setHours(+m[1],+m[2]||0,0,0);if(d.getTime()>now+5*MIN)d.setDate(d.getDate()-1);ts=d.getTime();s=s.replace(m[0],' ')}}
  s=s.replace(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:unit[ée]s?|ui|u)(?![a-zà-ÿ])(\\s*(?:d'|de |en |d'insuline )?\\s*(?:insuline\\s*)?(?:(${LENTE})|rapide|novorapid|humalog|fiasp|apidra|lyumjev)?)?`,'gi'),(x,n,_,l)=>{out.push({type:l?'lente':'rapide',unites:+n.replace(',','.')});return' '});
  let gl=null;s=s.replace(/(\d+(?:[.,]\d+)?)\s*g(?:rammes?)?\s*(?:de\s+)?glucides?/i,(x,n)=>{gl=+n.replace(',','.');return' '});
  if(m=s.match(new RegExp(`(?:^|[^a-zà-ÿ])(${SPORT})(?![a-zà-ÿ])`,'i'))){let d=null;s=s.replace(/(?:(\d+)\s*h(?:eures?)?\s*(\d{2})?|(\d+)\s*min(?:utes?)?)(?=[\s,.])/i,(x,h,mm,mi)=>{d=h?+h*60+(+mm||0):+mi;return' '});
    out.push({type:'sport',libelle:m[1][0].toUpperCase()+m[1].slice(1).toLowerCase(),duree_min:d});s=s.replace(new RegExp(`(?:de |du |la |le )?${m[1]}`,'i'),' ')}
  // « 30 g de sucre » seul est un resucrage ; dans une phrase plus longue (« yaourt avec 10 g de sucre »), c'est un repas.
  const seul=/^[\s,.]*(?:(?:j'ai|je viens d[e']|pris|prendre|mangé|avalé|de|du)\s+)*\d+(?:[.,]\d+)?\s*(?:g(?:rammes?)?\s*(?:de\s+)?)?sucres?[\s,.!]*$/i.test(s),sucre=seul||/resucr|dextro|morceaux? de sucre|(?:^|\s)jus\s/i.test(s);
  if(sucre&&gl==null){if(m=s.match(/(\d+(?:[.,]\d+)?)\s*g(?:rammes?)?(?![a-zà-ÿ])(?:\s*(?:de\s+)?sucres?(?![a-zà-ÿ]))?/i)){gl=+m[1].replace(',','.');s=s.replace(m[0],' ')}else if(m=s.match(/(\d+)\s*(?:morceaux?(?:\s+de\s+sucre)?|sucres?)(?![a-zà-ÿ])/i))gl=5*m[1]}
  const V="j'ai|je me suis|je viens d[e']?|mangé|pris|fait|injecté|piqué|bu|insuline|rapide|resucr\\S*",P="avec|et|puis|plus|de|pour|du|des|de la|une?|le|la|les|d'";
  s=s.replace(/[\s,.;+]+/g,' ');
  for(let i=0;i<6;i++){s=s.replace(new RegExp(`^\\s*(?:${V}|${P})(?=\\s|$)`,'i'),' ').replace(new RegExp(`(?:\\s)(?:${V}|${P})\\s*$`,'i'),' ').replace(/\s+/g,' ')}
  s=s.replace(/ et (?:pris|injecté|piqué|fait)(?= |$)/gi,' ').replace(/\s+/g,' ').trim();
  if(sucre){out.push({type:'sucre',libelle:s?s[0].toUpperCase()+s.slice(1):'Resucrage',glucides:gl});gl=null;s=''}
  if(s||gl!=null){const n=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const f=favoris.find(f=>n(s)===n(f.nom))||null;
    out.unshift({type:'repas',libelle:f?f.nom:(s?s[0].toUpperCase()+s.slice(1):null),glucides:gl??(f?f.glucides:null)})}
  return out.map(e=>({...e,ts:new Date(ts).toISOString()}))}
function lireCSV(txt,jours=90){const l=txt.replace(/^\uFEFF/,'').split(/\r?\n/);const i=l.findIndex(x=>/Horodatage de l'appareil/.test(x));if(i<0)throw new Error("Ce n'est pas un export LibreView en français.");
  const c=x=>{const o=[];let q=false,b='';for(const ch of x){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(b);b=''}else b+=ch}o.push(b);return o};
  const h=c(l[i]),it=h.findIndex(x=>/^Horodatage/.test(x)),iy=h.findIndex(x=>/^Type d/.test(x)),iv=h.findIndex(x=>/^Historique de la glyc/.test(x));
  if(iv<0||iy<0)throw new Error('Colonnes de glycémie introuvables.');if(!/mg\/dL/i.test(h[iv]))throw new Error('Export attendu en mg/dL.');
  const m=new Map();for(const x of l.slice(i+1)){if(!x)continue;const a=x.includes('"')?c(x):x.split(',');if(a[iy]!=='0')continue;const d=a[it].match(/^(\d\d)-(\d\d)-(\d{4}) (\d\d):(\d\d)/),v=Math.round(+a[iv]);if(!d||!(v>=20&&v<=600))continue;
    m.set(new Date(+d[3],d[2]-1,+d[1],+d[4],+d[5]).getTime(),v)}
  if(!m.size)throw new Error('Aucune mesure dans ce fichier.');let max=0;for(const t of m.keys())if(t>max)max=t;const min=max-jours*86400000;
  return[...m].filter(([t])=>t>=min).sort((a,b)=>a[0]-b[0]).map(([t,v])=>({ts:new Date(t).toISOString(),mgdl:v,source:'import'}))}
// ---------- Bolus : application stricte de l'ordonnance, aucun apprentissage ----------
// En cas de doute sur un palier (220 est dans deux lignes), on prend le plus petit.
function correction(v,o){let c=0;o.paliers.forEach(([seuil,u],i)=>{if(i===0?v>=seuil:v>seuil)c=u});return c}
function finOrdonnance(o){const d=new Date(o.date+'T12:00:00');d.setMonth(d.getMonth()+o.mois);return d.getTime()}
const momentDe=t=>{const h=new Date(t).getHours();return h>=4&&h<11?'matin':h>=11&&h<17?'midi':'soir'};
const dureeTxt=m=>m<60?`${Math.round(m)} min`:`${Math.floor(m/60)} h ${String(Math.round(m%60)).padStart(2,'0')}`;
// e : {mode:'repas'|'correction', moment, taille:'habituel'|'leger'|'sans', cetones, gly:{v,t,brut}, ev, ord, now}
function bolus(e){const{ord:o,gly:g,now}=e,al=[],non=(titre,texte,urgent)=>({dose:null,titre,texte,urgent:!!urgent,alertes:al});
  if(!o)return non('Ordonnance absente','Entre les doses de ton ordonnance dans Réglages.');
  if(now>finOrdonnance(o))return non('Ordonnance à renouveler',`Celle du ${o.date.split('-').reverse().join('/')} a dépassé ${o.mois} mois. Mets les nouvelles doses dans Réglages.`);
  if(!g||now-g.t>15*MIN||g.t>now+2*MIN)return non('Il me faut ta glycémie','Contrôle au doigt et note le résultat : aucune mesure assez récente.');
  if(g.v<70)return non('Du sucre d\'abord',`Tu es à ${g.v}. Prends environ 15 g de sucre, recontrôle dans 15 minutes. Pas d'insuline avant d'être remonté.`,1);
  if(g.brut!=null&&g.brut<70)return non('Tu descends, attends',`Tu es à ${g.v} et tu pourrais passer sous 70 dans 20 minutes. Garde du sucre à portée et contrôle au doigt avant de piquer.`,1);
  const rap=e.ev.filter(x=>x.type==='rapide').map(x=>({u:+x.unites,m:(now-Date.parse(x.ts))/MIN})).filter(x=>x.m>=-5&&x.m<180).sort((a,b)=>a.m-b.m),act=rap.reduce((s,x)=>s+x.u,0),dernier=rap[0],txtRap=dernier&&`${String(act).replace('.',',')} UI de rapide dans les 3 dernières heures (la dernière il y a ${dureeTxt(Math.max(0,dernier.m))})`;
  const sport=e.ev.filter(x=>x.type==='sport'&&now-Date.parse(x.ts)<12*60*MIN&&Date.parse(x.ts)<=now+5*MIN);if(sport.length)al.push('Sport dans les 12 dernières heures : risque de baisse, même la nuit. Ton ordonnance ne prévoit pas d\'ajustement.');
  const sucre=e.ev.some(x=>x.type==='sucre'&&now-Date.parse(x.ts)<60*MIN&&Date.parse(x.ts)<=now+5*MIN);if(sucre)al.push('Resucrage il y a moins d\'une heure : ta glycémie peut encore bouger.');
  const oublie=e.mode==='repas'&&e.ev.filter(x=>x.type==='repas'&&!x.sans_insuline).map(x=>(now-Date.parse(x.ts))/MIN).filter(m=>m>30&&m<180).sort((a,b)=>a-b)[0];if(oublie&&!rap.length)al.push(`Un repas est noté il y a ${dureeTxt(oublie)} sans insuline. Cette dose est prévue avant de manger, pas en rattrapage.`);
  const cor0=correction(g.v,o),neuf=g.neuf&&cor0>0,cor=neuf?0:cor0,L1=[];if(neuf)al.push(`Capteur posé depuis moins de 12 h : la correction de ${cor0} UI n'est pas ajoutée, car il peut se tromper nettement. Un contrôle au doigt la débloque.`);
  const h=new Date(now).getHours(),nuit=h>=21||h<5;
  const finir=(dose,lignes)=>{if(nuit&&dose>0)al.push('Il est tard : recontrôle avant de dormir. ');return{dose,lignes,alertes:al,titre:null}};
  if(e.mode==='correction'){
    // 3 h apres la derniere rapide et le dernier repas, a 15 min pres. Avant, on dit combien et a partir de quand.
    const der=e.ev.filter(x=>(x.type==='repas'||x.type==='rapide')&&Date.parse(x.ts)<=now+5*MIN).map(x=>({r:x.type==='rapide',m:Math.max(0,(now-Date.parse(x.ts))/MIN)})).sort((a,b)=>a.m-b.m)[0],prevu=cor+(e.cetones&&cor?o.cetones:0);
    if(der&&der.m<165&&prevu){const q=new Date(now+(180-der.m)*MIN);return non(`${prevu} UI, à partir de ${q.getHours()}h${String(q.getMinutes()).padStart(2,'0')}`,`C'est ce que prévoit ton ordonnance à ${g.v}, 3 h après ${der.r?'ta dernière rapide':'ton repas'} (il y a ${dureeTxt(der.m)}). Le chiffre suivra ta glycémie d'ici là.`)}
    if(e.cetones){al.unshift('Bois beaucoup, contrôle glycémie et cétones toutes les 3 h. Pas d\'amélioration, vomissements ou moindre doute : urgences ou 15.');if(neuf)return{...non('Contrôle au doigt d\'abord',`Le capteur affiche ${g.v}, mais il est trop récent pour calculer une dose. Note une glycémie au doigt : la correction et le supplément pour les cétones s'afficheront. Si tu ne peux pas, appelle ton équipe ou le 15.`),doigt:true};if(!cor)return{...non('Appelle un médecin',`Des cétones au-dessus de 1 avec une glycémie sous ${o.paliers[0][0]} ne sont pas prévues par ton ordonnance. Appelle ton équipe ou le 15.`,1),medecin:true};return finir(cor+o.cetones,[[`Correction à ${g.v}`,cor],['Cétones au-dessus de 1',o.cetones]])}
    if(neuf)return{...non('Capteur trop récent pour corriger',`Il affiche ${g.v}, mais il est posé depuis moins de 12 h et peut se tromper nettement. Note une glycémie au doigt pour calculer la correction.`),doigt:true};return cor?finir(cor,[[`Correction à ${g.v}`,cor]]):non('Pas de correction',`Tu es à ${g.v}. Ton ordonnance corrige à partir de ${o.paliers[0][0]}.`)}
  if(e.taille!=='habituel'){const c=!rap.length&&cor;return{...non(e.taille==='sans'?'Dose fixe à ne pas faire telle quelle':'Dose fixe trop forte pour ce repas ?',`Tes ${o[e.moment]} UI du ${e.moment} sont prévues pour un repas habituel. ${e.taille==='sans'?'Sans glucides, elles pourraient provoquer une grosse hypo.':'Pour un repas léger, ton ordonnance ne donne pas de dose : demande à ton diabétologue comment l\'adapter.'}${c?` À ${g.v}, la correction seule serait de ${c} UI.`:''}`)}}
  const base=o[e.moment];if(act>=base/2)return non('Déjà injecté ?',`${txtRap}. Refaire la dose du repas s'y ajouterait. Vérifie ton journal.`);
  L1.push([`Repas du ${e.moment}`,base]);if(rap.length){al.unshift(`${txtRap} : elle agit encore.`);if(cor)al.unshift(`Correction de ${cor} UI non ajoutée, car ta dernière rapide date de moins de 3 h.`)}else if(cor)L1.push([`Correction à ${g.v}`,cor]);
  return finir(base+(rap.length?0:cor),L1)}
// ---------- Resucrage : 15 g, ou 20 g si c'est bas, rapide, ou si de l'insuline agit encore ----------
const SUCRES={15:['3 morceaux de sucre','15 cl de jus de fruits ou de soda non light','1 cuillère à soupe de miel ou de confiture'],20:['4 morceaux de sucre','20 cl de jus de fruits ou de soda non light','1 cuillère à soupe et demie de miel ou de confiture']};
function resucrage({v,pente=0,ev,now}){const av=(t,m)=>ev.filter(x=>x.type===t&&now-Date.parse(x.ts)<m*MIN&&Date.parse(x.ts)<=now+2*MIN),pris=av('sucre',60),act=av('rapide',180).reduce((s,x)=>s+ +x.unites,0),raisons=[];
  if(v<54)raisons.push('tu es sous 54');if(pente<=-2)raisons.push('tu chutes vite');else if(act&&pente<=-1)raisons.push('tu descends avec de la rapide encore active');
  const g=raisons.length?20:15;return{g,raisons,act,tours:pris.map(x=>Date.parse(x.ts)).sort((a,b)=>a-b).reduce((o,t)=>t-o.t>=12*MIN?{t,n:o.n+1}:o,{t:-1e15,n:0}).n,total:pris.reduce((s,x)=>s+(+x.glucides||0),0),eq:SUCRES[g]}}
// Glucides d'un repas : grammes x glucides pour 100 g. La marge depend de l'origine de la quantite. Meme calcul que dans la fonction coach.
const MARGE={dit:0,etiquette:0,habitude:.15,photo:.25,courant:.35};
function compterAliments(al){const g=al.map(x=>x.grammes*x.pour100/100),t=Math.min(500,g.reduce((a,b)=>a+b,0)),m=Math.sqrt(g.reduce((s,v,i)=>s+(v*(MARGE[al[i].source]??.35))**2,0)),flou=Math.round(m)>=1;
  return{glucides:Math.round(t),glucides_min:flou?Math.max(0,Math.round(t-m)):null,glucides_max:flou?Math.min(500,Math.round(t+m)):null}}
// Les oublis probables des 24 dernieres heures : une montee nette sans rien de note, ou une rapide sans repas.
// Une montee compte si elle gagne au moins `seuil` mg/dL en 90 min, hors nuit et hors rebond d'hypo, et si elle a eu le temps de se confirmer.
function montees(pts,seuil=50){const s=lisser(pts),o=[];for(let i=0;i<s.length-1;i++){if(s[i+1].t-s[i].t>30*MIN||s[i+1].v-s[i].v<4)continue;let k=i,j=i;while(j+1<s.length&&s[j+1].t-s[j].t<=30*MIN&&s[j+1].v>s[k].v-10){j++;if(s[j].v>s[k].v)k=j}
    const w=s.slice(i,k+1).filter(x=>x.t<=s[i].t+90*MIN);if(w.length>2&&w[w.length-1].v-s[i].v>=seuil)o.push({t:s[i].t,v:Math.round(s[i].v),pic:Math.round(s[k].v),tp:s[k].t});i=Math.max(i,k)}return o}
function oublis(pts,ev,now=Date.now()){const e=ev.map(x=>({...x,t:Date.parse(x.ts)})).filter(x=>now-x.t<30*3600000),h=t=>{const d=new Date(t);return d.getHours()+d.getMinutes()/60},vu=(type,t,av,ap)=>e.some(x=>type.includes(x.type)&&x.t>=t-av*MIN&&x.t<=t+ap*MIN),o=[];
  for(const m of montees(pts.filter(p=>now-p.t<24*3600000)))if(h(m.t)>=6&&h(m.t)<23.5&&m.v>=75&&now-m.t>=60*MIN&&!vu(['repas'],m.t,150,45)&&!vu(['sucre'],m.t,60,45)&&!e.some(x=>x.type==='note'&&x.libelle==='Montée sans repas'&&Math.abs(x.t-m.t)<75*MIN))o.push({genre:'montee',...m});
  for(const x of e)if(x.type==='rapide'&&now-x.t>=75*MIN&&now-x.t<24*3600000&&!vu(['repas'],x.t,90,75)&&!e.some(y=>y.type==='note'&&y.libelle==='Correction'&&Math.abs(y.t-x.t)<5*MIN))o.push({genre:'dose',t:x.t,unites:+x.unites});
  const doses=[...o.filter(x=>x.genre==='dose'),...e.filter(x=>x.type==='note'&&x.libelle==='Correction')];return o.filter(x=>x.genre==='dose'||!doses.some(d=>Math.abs(d.t-x.t)<120*MIN)).sort((a,b)=>b.t-a.t)}
g.L={montees,oublis,compterAliments,debutCapteur,capteurNeuf,chute,resucrage,bolus,correction,finOrdonnance,momentDe,zone,situation,MIN,FLECHES,projeter,lisser,stats,parHeure,reponses,comprendre,lireCSV,mediane};
})(typeof window==='undefined'?globalThis:window);
