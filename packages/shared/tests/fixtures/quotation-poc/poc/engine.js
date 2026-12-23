// Quotation state -> generated BOM, sections and offer. No screen code here, so it can move to the Node server.
window.ENGINE=(()=>{
const {M,P,T,CAP,HK}=RULES,F=['key','grp','item','spec','mocs','moc','qty','unit','src','why'],num=v=>{const n=parseFloat(String(v??'').replace(/,/g,''));return isFinite(n)?n:0},cents=n=>Math.round((n+Number.EPSILON)*100);
const rules=()=>JSON.parse(JSON.stringify({P,CAP,HK}));
const fresh=(k,v={})=>{const t=FORMATS[k];return{v:{...Object.fromEntries(T[k].f.map(f=>[f[0],Array.isArray(f[4])?[...f[4]]:f[4]])),...v},x:Object.fromEntries(t.extra.map(e=>[e[0],e[2]])),e:{},se:{},sp:{},pre:'line',add:[],pr:{},hs:{},gp:{},mode:'group',ex:t.ex.map(l=>[...l]),t:{...t.term},on:{toc:k==='machine'},pending:true,ok:false}};
const hsn=(k,l,g)=>k==='machine'&&g==='Extruder'&&!l?'8477.20.00':k==='spares'?(l?({sh:'8483.10.99',cv:'8477.90.00',kn:'8477.90.00',ot:'8477.90.00',tip:'8477.90.00',br:'8477.90.00'})[l.key]:g==='Requested spares'&&'8477.90.00')||'To confirm':g==='Services'||k==='service'&&g==='Manpower'?'SAC 998739':'To confirm';
// Equipment in the machine drawing. It can be shown only when the quotation includes it.
const PARTS=[['motor','Main motor','motor'],['gear','Gearbox','gear'],['feed','Main feeder','mf'],['liq','Liquid dosing','lp'],['vent','Vent','Vent'],['side','Side feeder','sf'],['vac','Vacuum','Vac'],['screen','Screen changer','sc'],['die','Die','di'],['pel','Pelletizer','pel']];
const gen=S=>RULES.T[S.type].gen(S.q[S.type].v,S.m,S.q[S.type].bl,S.q[S.type].fb,S.q[S.type].x);
function drawing(q,g,lines){const d=q.dr||{},has=k=>lines.some(l=>l.key===k&&l.sp!=='N'),cust=k=>lines.some(l=>l.key===k&&l.sp==='C'),on=t=>g.strip.some(s=>s.t===t),p={};
 for(const[k,l,need]of PARTS){const ok=need==='Vent'||need==='Vac'?on(need):need==='pel'?has('pe')||has('di')&&q.v.pel!=='Strand':has(need);p[k]={ok,show:ok&&(d.show?.[k]??k!=='pel'),text:(d.text?.[k]??l),def:l,cust:cust(need==='Vac'?'vp':need==='pel'?'pe':need)}}
 return{p,nums:d.nums!==false,dim:d.dim!==false,cap:d.cap||'General arrangement',strand:q.v.pel==='Strand'}}
// Starting scope chosen by the user or the form. Single lines can then be changed.
const PRE={line:['Complete line',[]],extruder:['Extruder only',['Feeding and venting','Die and downstream']],extfeed:['Extruder with feeding',['Die and downstream']],extdown:['Extruder with downstream',['Feeding and venting']]};
const starts=(k,q,l)=>l.src==='opt'||k==='machine'&&PRE[q.pre||'line'][1].includes(l.grp)&&!['vp','sf','di'].includes(l.key)?'N':'T';
const deliver=q=>q.deliver&&q.deliver.a.length?q.deliver:null;
// Text and warnings that depend on who supplies what
function scope(k,g,at,all,cust,dv,safe){const S=g.S,nm=y=>all.find(l=>l.key===y)?.item.toLowerCase(),fl=g.fl;
 if(k==='machine'){const sup=S['Scope of supply'];S['Scope of supply']=['Design, manufacture and assembly of items listed',...(at('fat')==='T'?['Factory acceptance test at our works']:['No-load trial at our works']),'Operation and maintenance manual',...(at('in')==='T'?['Supervision of erection and commissioning']:[]),...(at('tr')==='T'?['Operator training']:[]),...(at('sat')==='T'?['Site acceptance test']:[])];
  S.Exclusions=['Civil work and foundations','Power cabling up to the panel',...(at('ch')==='N'?['Chiller and cooling tower']:[]),...(at('cmp')==='N'?['Air compressor']:[]),'Unloading at site and raw material for trials',...(at('in')!=='T'?['Installation and commissioning']:[])];
  if(at('motor')==='C')S['Technical specification']=S['Technical specification'].map(x=>/^Main motor/.test(x)?x+', supplied by customer':x);
  for(const y of['motor','gear','lube','coup','sh','el','fr','bf','bc','dr','cp','il'])if(at(y)==='N'&&all.some(l=>l.key===y))fl.push(`The machine cannot run without the ${nm(y)}, but it is marked Not needed. Choose Testron or Customer.`);
  if(g.strip.some(s=>s.t==='Vac')&&at('vp')==='N')fl.push('There is a vacuum vent barrel, but nobody supplies the vacuum pump.');if(g.strip.some(s=>s.t==='Side')&&at('sf')==='N')fl.push('There is a side-feed barrel, but nobody supplies the side feeder.');
  if(at('pe')==='T'&&at('wb')==='N')fl.push('Testron supplies the strand pelletizer, but nobody supplies the water bath.');if(at('pe')==='T'&&at('di')==='N')fl.push('Testron supplies the pelletizer, but nobody supplies the strand die.')}
 if(k==='spares'&&at('in')==='T')S.Exclusions=S.Exclusions.filter(x=>!/^Fitting/.test(x));
 if(dv)S[dv.t]=dv.a;if(safe)S['Safety conditions']=safe;
 if(cust.length)S['Conditions for customer-supplied items']=['Items must match the required specification listed',...({machine:['Drawings and technical data to be shared before design freeze','Items needed for assembly must reach our works on the agreed date','Delay or mismatch may change the delivery date and price'],spares:['Drawings or samples to be shared before manufacture','Delay or mismatch may change the delivery date and price'],service:['Items must be ready at site before the visit starts','Delay or mismatch may change the visit dates and price'],rnd:['Material must reach our works before the agreed trial date, with data sheets','Delay or a different grade may change the trial dates and price']})[k],'Testron warranty does not cover customer-supplied items']}
function derive(S){const k=S.type,q=S.q[k],R=S.m.rules;Object.assign(P,R.P);Object.assign(CAP,R.CAP);Object.assign(HK,R.HK);
 const g=gen(S),all=[...g.L.map(x=>Object.fromEntries(F.map((f,i)=>[f,x[i]]))),...q.add.map(x=>({...x,grp:'Additional items',mocs:M[x.m]||M.none,src:'man',why:'Added by you from the item list'}))];
 // A user's edit wins over the rule. If the rule later gives another value, the line keeps the edit and is marked.
 for(const l of all){l.old=[];const e=q.e[l.key];if(e)for(const f in e){if(l.src!=='man'&&String(e[f].b)!==String(l[f]))l.old.push([f,l[f]]);l[f]=e[f].v;l.ed=true}}
 for(const l of all){const e=q.sp[l.key];l.ev=e||null;l.sp=e?.s??(l.moc==='Customer supply'?'C':starts(k,q,l));if(l.sp==='T'&&l.moc==='Customer supply')l.moc='Bought-out item'}
 const lines=all.filter(l=>l.sp==='T'),cust=all.filter(l=>l.sp==='C'),none=all.filter(l=>l.sp==='N'),at=y=>all.find(l=>l.key===y)?.sp||'N',groups=[...new Set(lines.map(l=>l.grp))],L=i=>String.fromCharCode(65+i);
 scope(k,g,at,all,cust,deliver(q),q.x._safe);
 // Materials on the specification page follow the BOM, including edits.
 if(k==='machine')g.S['Materials of construction']=[['Screw shafts','sh'],['Screw elements','el'],['Barrels','bc'],['Main feeder','mf']].map(([n,y])=>{const l=all.find(z=>z.key===y);return l&&l.sp!=='N'&&`${n}: ${l.sp==='C'?'Customer supply':l.moc}`}).filter(Boolean);
 const sec=Object.entries(g.S).map(([t,a])=>{const b=a.join('\n'),e=q.se[t];return{t,b,x:e?e.v:b,ed:!!e,stale:!!e&&e.b!==b}});
 const rows=q.mode==='item'?lines.map(l=>({k:l.key,g:l.grp,d:l.item,s:l.spec,m:l.moc==='Not applicable'?'Service':l.moc,h:q.hs[l.key]??hsn(k,l,l.grp),q:l.qty,u:l.unit,r:q.pr[l.key]??''})):groups.map((G,i)=>{const ls=lines.filter(l=>l.grp===G);return{k:G,d:`${G} (BOM ${L(i)})`,s:'',n:ls.length,m:'As per BOM',h:q.hs['g:'+G]??hsn(k,null,G),q:1,u:'Lot',r:q.gp[G]??''}});
 q.ex.forEach((e,i)=>rows.push({x:i,d:e[0],s:'',m:e[1],h:e[2],q:e[3],u:e[4],r:e[5]}));
 let goods=0,miss=0;for(const r of rows){if(String(r.r).trim()===''){r.a=0;if(num(r.q))miss++;continue}r.a=cents(num(r.q)*num(r.r));goods+=r.a}
 const fr=cents(num(q.t.freight)),dp=Math.min(100,Math.max(0,num(S.f.discount))),dis=Math.round(goods*dp/100),net=goods+fr-dis,tax=Math.round(net*num(S.f.tax)/100);
 return{dr:k==='machine'?drawing(q,g,all):null,type:k,m:S.m,f:{...S.f,...q.x,...q.t},v:q.v,g,all,lines,cust,none,at,form:q.form||null,frows:q.rows||[],fb:!!q.fb,groups,letter:L,sec,rows,photos:S.photos,on:q.on,pending:q.pending,ok:q.ok,gantt:FORMATS[k].gantt,tot:{goods,fr,sub:goods+fr,dp,dis,tax,total:net+tax,miss}}}
const barrels=st=>{const n=st.length,v=st.findIndex(s=>s.t==='Vent'),cut=v>0?v:Math.round(n*.4);return st.map((s,i)=>s.t==='Feed'?['feed','Main feeding','Feed opening']:s.t==='Vent'?['vent','Atmospheric venting','Open vent']:s.t==='Side'?['side','Side feeding','Side-feed opening']:s.t==='Vac'?['vac','Vacuum degassing','Vacuum vent']:['close',i===n-1?'Pressure build-up':i<cut?'Conveying and melting':'Mixing and dispersion','Closed'])};
return{gen,PARTS,PRE,derive,fresh,rules,barrels,num,cents}})();
