// Requirement forms (TE-QF-001, 002, 004, 005) -> wizard state.
// Ticks and numbers are taken as facts. Anything worked out from free text is marked for a person to check.
window.FORMS=(()=>{
const META={'001':{type:'machine',name:'New Machinery & Extrusion Line'},'002':{type:'spares',name:'Twin Screw Extruder Spare Parts'},'004':{type:'service',name:'Service, Maintenance & Refurbishment'},'005':{type:'rnd',name:'Process Development & R&D'}};
const blank=v=>/^(n\/?a|nil|none|-+|not applicable|unknown|not known|not available|to be measured|testron to recommend)\.?$/i.test(v);
const nums=t=>(String(t).replace(/(\d),(?=\d{3}\b)/g,'$1').match(/\d+(?:\.\d+)?/g)||[]).map(Number);
const loadLib=()=>window.PDFLib?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='pdf-lib.min.js';s.onload=ok;s.onerror=()=>no(new Error('lib'));document.head.append(s)});
const codeOf=n=>{for(const c of['001','004','005'])if(n.some(x=>x.startsWith(c+'_')))return c;return n.includes('f0542')&&n.includes('f0098')?'002':null};
async function readPdf(buf){await loadLib();let doc;try{doc=await PDFLib.PDFDocument.load(buf,{ignoreEncryption:true})}catch(e){throw new Error('This file could not be opened as a PDF.')}
 const vals={},names=[];let fs=[];try{fs=doc.getForm().getFields()}catch(e){}
 for(const f of fs){const n=f.getName();names.push(n);try{if(f instanceof PDFLib.PDFCheckBox){if(f.isChecked())vals[n]='Yes'}else if(f instanceof PDFLib.PDFTextField){const t=(f.getText()||'').trim();if(t)vals[n]=t}}catch(e){}}
 if(!names.length)throw new Error('This PDF has no form fields. Scanned, printed or flattened copies cannot be read. Ask for the saved form, or enter the inputs by hand.');
 const code=codeOf(names);if(!code)throw new Error('This is not one of the forms the wizard knows: TE-QF-001, 002, 004 or 005.');
 if(!Object.keys(vals).length)throw new Error(`This TE-QF-${code} form is empty.`);return{code,vals}}
// Words that point to a scope line. Order matters: specific before general.
const SYN={machine:[['dr',/\bvfds?\b|inverter|motor drive|ac drive/i],['motor',/main (drive )?motor|\bmotors?\b(?! drive)/i],['gear',/gear ?box/i],['sf',/side feeders?/i],['mf',/main feeder|gravimetric|volumetric|(?<!side )\bfeeders?\b/i],['lp',/liquid (dosing|pump|inject\w*)/i],['vst',/vent stuffer/i],['vp',/vacuum (pump|system)/i],['ldr',/(vacuum|hopper) loader/i],['sc',/screen changer|filtration/i],['mp',/melt pump/i],['di',/\bdies?\b/i],['wb',/(water|cooling) bath/i],['ak',/air knife/i],['pe',/pelleti[sz]er/i],['vs',/classifier/i],['cv',/conveying|bagging|packing|silo/i],['cp',/control panel|\bpanel\b/i],['ch',/chiller|cooling tower/i],['cmp',/air compressor|compressor/i],['cb',/\bcables?\b/i],['fr',/base frame/i]],
 spares:[['ht',/heaters?/i],['tc',/thermocouples?/i],['sh',/\bshafts?\b/i],['br',/\bbarrels?\b(?! heater)/i],['cv',/screw elements?/i],['di',/\bdie\b/i]],
 service:[['oil',/\boil\b/i],['gs',/seal kit|seals?/i],['ht',/heaters?/i],['tc',/thermocouples?/i],['ta',/travel|flight|ticket/i],['st',/hotel|accommodation|boarding|lodging|food/i],['kv',/kni(fe|ves)/i],['cs',/cleaning material|consumables?/i]],
 rnd:[['bp',/raw material|base polymer|polymer/i],['fi',/raw material|filler|glass fibre|additive/i],['pu',/purging/i]]};
const GROUP={machine:[[/downstream/i,['sc','di','wb','ak','pe','cy','cd','vs']]]};
const CUST=/customer('s)?[- ](will )?(suppl|provid|arrang|scope)|customer (has|have|is supplying|own)|(supplied|provided|arranged|issued) by (the )?(customer|us|buyer|client)|by (the )?(customer|buyer|client)\b|we (will )?(supply|provide|have)|customer supplied|free issue/i,NOT=/not required|not needed|not in (the )?scope|exclud|without|\bno need\b/i,OURS=/testron (to |will |shall )?(supply|provide)|by testron|in testron (scope|offer)|testron scope/i;
// Splits free text into clauses and finds who supplies what.
function scopeText(type,texts){const hit={},loose=[],HAS=/\b(is|are) existing\b|\bhas existing\b|existing (at|on) site/i,cust=c=>CUST.test(c)||type==='machine'&&HAS.test(c);for(const[label,t]of texts)for(const cl of t.split(/(?<=[.;\n])\s+|,?\s+(?:but|while)\s+|,\s*(?=(?:customer|testron|we)\b)/i)){
  const s=OURS.test(cl)&&!cust(cl)?'T':NOT.test(cl)&&!cust(cl)?'N':cust(cl)?'C':null;if(!s)continue;let any=false;
  for(const[re,ks]of GROUP[type]||[])if(re.test(cl)){any=true;ks.forEach(k=>hit[k]??={s:s==='C'?'N':s,e:cl.trim(),f:label})}
  let rest=cl;for(const[k,re]of SYN[type]){if(re.test(rest)){any=true;hit[k]={s:s==='C'&&/existing|has\b/i.test(cl)&&!/suppl|provid/i.test(cl)?'N':s,e:cl.trim(),f:label};if(k==='sf'||k==='dr')rest=rest.replace(re,'')}}
  if(!any&&s==='C')loose.push(cl.trim())}
 return{hit,loose}}
function map(code,vals,today){
 const type=META[code].type,raw=n=>String(vals[n]??'').trim(),p=n=>code==='002'?'f'+String(n).padStart(4,'0'):code+'_'+n,V=n=>{const t=raw(typeof n==='number'?p(n):n);return blank(t)?'':t},on=n=>raw(p(n))==='Yes';
 const v={},x={},f={},t={},sp={},notes=[],from={};const set=(k,val)=>{if(val!==''&&val!=null&&!(typeof val==='number'&&!isFinite(val))){v[k]=val;from[k]=1}},note=s=>notes.push({t:s,ok:false});
 const tick=(list,s,e)=>list.forEach(k=>sp[k]={s,src:'form',e,chk:false});
 const near=(list,n)=>list.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a);
 // ---- customer and commercial, same questions in every form
 if(code==='002'){Object.assign(f,{customer:V(3),address:[V(5),V(6)].filter(Boolean).join(', '),contact:[V(8),V(9)].filter(Boolean).join(', '),email:V(11),phone:V(12)})}else Object.assign(f,{customer:V(3),address:V(5),contact:V(7),email:V(9),phone:V(10)});
 f.reference=[V(2)&&'RFQ '+V(2),`Form TE-QF-${code}`].filter(Boolean).join(', ');
 const cm={'001':137,'002':713,'004':109,'005':115}[code],C=code==='002'?{dl:V(713),del:V(715),cur:V(719),inco:V(720),war:V(723)}:{dl:V(cm),del:V(cm+2),cur:V(cm+4),inco:V(cm+5),war:V(cm+6)};
 const cur=(C.cur.toUpperCase().match(/USD|AED|INR|EUR|SAR/)||[])[0];if(cur)f.currency=cur;else if(C.cur)note(`Currency "${C.cur}" is not in the list. Choose it by hand.`);
 if(C.inco){const m=C.inco.match(/^(EXW|FCA|FOB|CFR|CIF|CPT|CIP|DAP|DPU|DDP|ex[- ]?works)\b[\s,–-]*(.*)$/i);if(m)t.inco=(/works/i.test(m[1])?'EXW':m[1].toUpperCase())+(m[2]?' – '+m[2]:'');else note(`Incoterms "${C.inco}" could not be read. Check Terms.`)}
 const w=nums(C.war)[0];if(w){const mo=/year/i.test(C.war)?w*12:w;if(mo!==+FORMATS[type].term.warranty)note(`Customer asks for ${mo} months warranty. The offer keeps your standard warranty until you change it in Terms.`)}
 const iso=s=>{const m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:''};
 const dates={deadline:iso(C.dl),delivery:iso(C.del)};
 let texts=[],rows=[],fb=null,pre=null,deliver=null;const row=(l,n)=>{const a=V(n);if(a)rows.push([l,a])};
 if(code==='001'){
  const mix=[39,45,46,47,32,50].map(V).join(' | ').toLowerCase(),rein=V(46),fil=V(45),R=(re)=>re.test(mix);
  const poly=rein&&/glass|carbon|fib(re|er)/i.test(rein)?['Glass filled PA / PBT','reinforcement']:R(/pvc|halogen|flame retard/)?['Flame retardant compound (halogenated)','PVC or flame retardant']:R(/\bpla\b|pbat|biodegrad|compost/)?['Biodegradable (PLA / PBAT)','base polymer']:on(29)&&R(/food|pharma/)?['Food or pharma grade','application']:R(/\btpe\b|\btpu\b|elastomer/)?['TPE / TPU','base polymer']:on(25)&&R(/pigment|colour|color|carbon black|tio2/)?['Colour masterbatch','Masterbatch tick and pigment']:/caco3|calcium|talc|mineral/i.test(fil)?['CaCO3 / talc filled compound','filler']:R(/\babs\b|\bpc\b/)?['ABS / PC blend','base polymer']:R(/\bpp\b|\bpe\b|ldpe|hdpe|lldpe|polyprop|polyeth/)?['PP / PE compound','base polymer']:null;
  if(poly){set('poly',poly[0]);note(`Material group read as "${poly[0]}" from the ${poly[1]}. It decides motor power and metallurgy.`)}else note('Material group could not be read. Choose it in Inputs.');
  set('out',nums(V(33))[0]);if(!V(33))note('Target output is missing.');
  const d=nums(V(57)||V('additional_1_2_0'))[0];if(d&&!on(56)){const n=near(RULES.D,d);set('d',String(n));if(n!==d)note(`Customer asked for a ${d} mm screw. ${n} mm is the nearest size in the list.`)}else{set('d','auto')}
  const ld=nums(V(58)||V('additional_1_2_1'))[0];if(ld){const n=near([32,36,40,44,48,52,60],ld);set('ld',String(n));if(n!==ld)note(`Customer asked for L/D ${ld}. ${n} is the nearest in the list.`)}
  const r=nums(V(61));if(r.length)set('rpm',Math.max(...r));const kw=nums(V(62))[0];if(kw)set('kw',kw);
  set('side',on(72)?'1':'0');set('liq',on(73)?'Yes':'No');set('vac',on(75)||on(77)?'Yes':'No');
  const pt=(V('additional_1_5_5')+' '+V(98)).toLowerCase();set('pel',on(91)?'Underwater':on(92)?'Water ring':on(90)?'Strand':/under/.test(pt)?'Underwater':/ring/.test(pt)?'Water ring':'Strand');
  set('auto',on(118)||on(119)?'PLC with recipe and data logging':'PLC with touch screen');
  if(V(105))x.power=V(105);if(V(110))x.site=V(110);if(V(51))x.note=V(51);
  // Supply scope: ticks first, then wording
  const down={sc:on(88)||on(89),mp:on(87),wb:on(93),ak:on(94),vs:on(95),cv:on(96),pe:on(90),dh:on(91)||on(92)},anyDown=Object.values(down).some(Boolean),only=on(23),turn=on(22);
  pre=only?'extruder':'line';
  if(only&&turn)note('Both "Turnkey line" and "Extruder only" are ticked. Ask the customer which one is right.');
  if(!only&&!turn&&!anyDown){pre='extfeed';note('No downstream equipment is ticked, and neither "Turnkey line" nor "Extruder only". Downstream is set to Not needed.')}
  if(only){tick(['sc','di','wb','ak','pe','vs','cy','cd'],'N','"Extruder only" is ticked')}
  else if(anyDown){for(const k of['sc','wb','ak','vs'])if(!down[k])sp[k]={s:turn?'T':'N',src:'form',e:turn?'Not ticked, kept because "Turnkey line" is ticked':'Not ticked in section 06',chk:turn}}
  for(const[k,b]of Object.entries(down))if(b&&k!=='dh')tick([k],'T','Ticked in section 06');if(down.dh)tick(['di'],'T','Pelletizer ticked in section 06');
  if(on(70)||on(71))tick(['mf'],'T',on(71)?'Gravimetric feeder is ticked':'Volumetric feeder is ticked');if(on(70)&&!on(71))note('Volumetric feeder is ticked. Change the main feeder specification in the BOM.');
  if(on(72))tick(['sf'],'T','Side feeder is ticked');if(on(77))tick(['vp'],'T','Vacuum pump is ticked');else if(on(75))sp.vp={s:'T',src:'form',e:'Vacuum vent is ticked but Vacuum pump is not',chk:true};if(on(76))tick(['vst'],'T','Vent stuffer is ticked');if(on(73))tick(['lp'],'T','Liquid dosing is ticked');
  if(!on(121))sp.cp={s:'T',src:'form',e:'Control panel in scope is not ticked',chk:true};else tick(['cp'],'T','Control panel in scope is ticked');
  tick(['in'],on(147)||on(148)?'T':'N',on(147)||on(148)?'Installation or commissioning is ticked':on(146)?'"Supply only" is ticked':'Not ticked in section 09');tick(['tr'],on(149)||on(134)?'T':'N',on(149)||on(134)?'Training is ticked':'Training is not ticked');tick(['fat'],on(132)?'T':'N',on(132)?'Factory acceptance test is ticked':'Not ticked in section 08');tick(['sat'],on(133)?'T':'N',on(133)?'Site acceptance test is ticked':'Not ticked in section 08');if(on(135))tick(['rsp'],'T','Spare parts package is ticked');
  texts=[['Project objectives',38],['Feeding scope',86],['Line scope',104],['Exclusions and customer supply','additional_1_7_13'],['VFD','additional_1_6_3'],['Commercial constraints',151]].map(([l,n])=>[l,V(n)]).filter(a=>a[1]);if(/customer/i.test(V('additional_1_6_3')))texts=texts.map(a=>a[0]==='VFD'?['VFD preferred make','VFD supplied by customer']:a);else texts=texts.filter(a=>a[0]!=='VFD');
  [['Product and end use',32],['Output range (kg/hr)',34],['Operating hours per day',35],['Base polymer',39],['Virgin / recycled (%)',40],['Filler (%)',45],['Additives (%)',47],['Bulk density (g/L)',42],['Moisture (%)',43],['Maximum melt temperature (°C)',65],['Vacuum target',83],['Pellet size (mm)',98],['Available electrical load (kW)',106],['Available space',111],['PLC / HMI preference',113],['Standards',115],['Quality target',123]].forEach(a=>row(...a));
  if(on(53)||on(55))note('Counter-rotating or conical is ticked. The rules cover parallel co-rotating machines only.');
 }
 if(code==='002'){
  set('ser',[V(25),V(26)].filter(Boolean).join(' / '));const d=nums(V(28)||V(29))[0];if(d)set('d',d);else note('Screw diameter is missing.');const ld=nums(V(33))[0];if(ld)set('ld',ld);
  const mix=[410,411,418,420,422].map(V).join(' ').toLowerCase();const poly=on(430)||on(431)||/glass|carbon fib/.test(mix)?'Glass filled PA / PBT':on(404)||on(435)||/pvc/.test(mix)?'Flame retardant compound (halogenated)':/\bpla\b|pbat/.test(mix)?'Biodegradable (PLA / PBAT)':on(408)?'Food or pharma grade':on(427)||on(428)||on(433)||/calcium|caco3|talc/.test(mix)?'CaCO3 / talc filled compound':on(405)?'TPE / TPU':/\babs\b|polycarb/.test(mix)?'ABS / PC blend':on(397)?'Colour masterbatch':/\bpp\b|\bpe\b|polyprop|polyeth/.test(mix)?'PP / PE compound':null;
  if(poly){set('poly',poly);note(`Material group read as "${poly}". It suggests metallurgy where the form gives none.`)}else note('Material being processed could not be read. Choose it in Inputs.');
  const any=(a,b)=>{for(let i=a;i<=b;i++)if(on(i))return true;return false},parts=[];if(any(60,71))parts.push('Screw elements');if(any(82,87))parts.push('Shafts');if(any(72,81))parts.push('Barrels');if(on(92)||on(93))parts.push('Die and nozzles');set('parts',parts);if(!parts.length)note('No spare parts are ticked in section 03.');
  const nb=nums(V(204)||V(236))[0];if(nb)set('nb',nb);
  fb=[];for(let i=0;i<10;i++){const c=j=>V(542+i*7+j);if(c(0))fb.push({d:c(0),oem:c(1),dr:c(2),dim:c(3),m:c(4),q:nums(c(5))[0]??1,u:c(6)||'Pieces'})}
  if(!fb.length){fb=null;note('The item-wise BOM is empty, so quantities come from the wear rule. Check them after measurement.');if(parts.includes('Screw elements'))note('Set the wear level in Inputs. The form does not ask for it directly.')}else x._len=nums(V(619))[0]||0;
  for(const[n,l]of[[73,'Barrel housing'],[74,'Barrel liners'],[83,'Gearbox-end adapters'],[88,'Side feeder screws'],[89,'Side feeder barrels'],[90,'Vent stuffer screws'],[91,'Vent stuffer barrels'],[94,'Melt pump components'],[95,'Filtration components'],[96,'Other custom components']])if(on(n)&&!fb)note(`"${l}" is ticked in section 03 but has no rule. Add it from the item list if needed.`);
  if(V(23))x.oem=V(23);x.basis=[[640,'Customer drawing'],[641,'Approved sample'],[642,'Reverse engineering of samples'],[643,'Modified design'],[644,'Material upgrade'],[645,'New engineering design']].filter(a=>on(a[0])).map(a=>a[1]).join(', ')||'Customer sample and approved drawing';
  tick(['in'],[693,694,695,696,697,698].some(on)?'T':'N',[693,694,695,696,697,698].some(on)?'Installation support is ticked in section 15':on(692)?'"Supply only" is ticked':'Not ticked in section 15');
  deliver={t:'Inspection documents requested',a:FORM_FIELDS['002'].fields.filter(a=>a[2]&&/^f06(5[1-9]|[67]\d|8[0-3])$/.test(a[0])&&vals[a[0]]).map(a=>a[1].split(' / ').pop())};
  texts=[['Other components',97],['BOM remarks',620],['Additional requirements',770],['Component details',395]].map(([l,n])=>[l,V(n)]).filter(a=>a[1]);
  [['Screw outer diameter (mm)',29],['Centre distance (mm)',32],['Effective screw length (mm)',34],['Barrel sections',35],['Motor power (kW)',38],['Rated torque per shaft (Nm)',42],['Actual / designed capacity (kg/hr)',46],['Filler',418],['Filler share (%)',419],['Problem reported',499],['Spline standard',138],['Target service life',524]].forEach(a=>row(...a));if(V(46)&&V(45)){const r=rows.find(a=>/^Actual/.test(a[0]));if(r)r[1]=V(46)+' / '+V(45)}
  if(on(726))note('Emergency breakdown is ticked. Check the delivery time in Terms.');
 }
 if(code==='004'){
  const k=[[28,'Breakdown visit'],[31,'Gearbox or machine overhaul'],[32,'Gearbox or machine overhaul'],[34,'Installation and commissioning'],[35,'Annual contract (AMC)'],[29,'Preventive maintenance'],[30,'Preventive maintenance'],[33,'Preventive maintenance']].filter(a=>on(a[0]));if(k.length){set('kind',k[0][1]);if(new Set(k.map(a=>a[1])).size>1)note(`More than one service is ticked. "${k[0][1]}" is used.`)}else note('No service type is ticked. Choose it in Inputs.');
  set('ser',V(20));const dl=nums(V(23));if(dl[0])set('d',dl[0]);const y=nums(V(21))[0];if(y>1980)set('age',Math.max(0,+today.slice(0,4)-y));
  const amc=nums(V(98))[0]||nums(V('additional_4_8_10'))[0];set('vis',on(35)?amc||1:1);if(on(35)&&!amc)note('AMC is ticked but the number of visits is missing.');
  const ad=(V(5)+' '+V(76)).toLowerCase();set('loc',/bengaluru|bangalore|karnataka/.test(ad)?'Local':/india/.test(ad)?'Other state':'Overseas');note(`Location read as "${v.loc}" from the address. It decides travel days.`);
  const ar=[];if(on(60)||on(61))ar.push('Gearbox');if(on(57)||on(58)||on(59))ar.push('Screws and barrels');if(on(63)||on(64))ar.push('Heating and cooling');if(on(62)||on(65))ar.push('Electrical and control');if(on(66)&&/vacuum/i.test(V('additional_4_5_7')))ar.push('Vacuum system');if(on(66)&&/pellet|kni/i.test(V('additional_4_5_9')))ar.push('Pelletizer');if(on(66))note('"Auxiliaries" is ticked. Check whether vacuum system and pelletizer are the right areas.');set('area',ar);
  if(V(19))x.oem=V(19);if(V(26))x.hours=V(26);const fa=[];for(let i=37;i<=46;i++)if(on(i))fa.push(FORM_FIELDS['004'].fields.find(a=>a[0]===p(i))[1]);x.problem=fa.length?fa.join(', '):V(56)||'No fault, planned service';
  if((on(88)||on(89))&&!on(87)&&!on(90)){tick(['ta','td','st'],'N','No site visit is ticked in section 05')}
  tick(['trn'],on(105)||on(121)?'T':'N',on(105)||on(121)?'Training is ticked':'Training is not ticked');
  deliver={t:'Reports requested',a:FORM_FIELDS['004'].fields.filter(a=>a[2]&&/^004_10[1-7]$/.test(a[0])&&a[0]!=='004_105'&&vals[a[0]]).map(a=>a[1])};
  const tv=V(86);texts=[['Service request',36],['Excluded consumables',100],['Commercial constraints',123]].map(([l,n])=>[l,V(n)]).filter(a=>a[1]);if(tv)texts.push(['Travel responsibility',tv]);if(V('additional_4_7_12'))texts.push(['Customer supplied tools','Customer supplied: '+V('additional_4_7_12')]);
  [['Service request',36],['Motor power / speed',24],['Gearbox model',25],['Alarm codes',49],['Operating speed / load',50],['Material processed',52],['Previous repairs',54],['Shutdown window',77],['Lifting equipment',82],['Customer manpower',84],['Output needed after service',92],['Response time expected',99],['Acceptance',108]].forEach(a=>row(...a));
 }
 if(code==='005'){
  const mix=[19,35,43,44].map(V).join(' ').toLowerCase(),poly=/glass|carbon fib/.test(mix)?'Glass filled PA / PBT':/pvc|flame retard/.test(mix)?'Flame retardant compound (halogenated)':/\bpla\b|pbat|compost|biodegrad/.test(mix)?'Biodegradable (PLA / PBAT)':/food|pharma/.test(mix)?'Food or pharma grade':/\btpe\b|\btpu\b/.test(mix)?'TPE / TPU':/pigment|colour|color|masterbatch/.test(mix)?'Colour masterbatch':/caco3|calcium|talc/.test(mix)?'CaCO3 / talc filled compound':/\babs\b|\bpc\b/.test(mix)?'ABS / PC blend':/\bpp\b|\bpe\b|polyprop|polyeth/.test(mix)?'PP / PE compound':null;
  if(poly){set('poly',poly);note(`Material group read as "${poly}".`)}else note('Material could not be read. Choose it in Inputs.');
  set('goal',V(22));const fm=V(43).match(/(?:caco3|calcium|talc|glass(?: fibre| fiber)?|carbon(?: fibre)?|filler|gf)\D{0,12}(\d+(?:\.\d+)?)/i);if(fm)set('fil',+fm[1]);else if(V(43)){set('fil',0);note(`Filler share could not be read from "${V(43)}".`)}else set('fil',0);
  const tr=nums(V(71)||V('additional_5_5_3'))[0],b=nums(V(72)||V('additional_5_5_4'))[0];if(tr)set('tri',tr);else note('Number of trials is missing.');if(b)set('bat',b);else note('Sample size per trial is missing.');
  const d=nums(V('additional_5_4_1'))[0];if(d){const n=near([20,27,32,40],d);set('d',String(n));if(n!==d)note(`Trial extruder of ${d} mm is not in the list. ${n} mm is used.`)}else if(nums(V(97))[0]){const n=[20,27,32,40].find(a=>RULES.CAP[a]*.5>=nums(V(97))[0])||40;set('d',String(n));note(`Trial extruder ${n} mm chosen from the pilot throughput.`)}
  const sq=raw(p(46));const cust=/customer/i.test(V(129))&&CUST.test(V(129)),ours=/testron/i.test(sq+' '+V(36))||OURS.test(V(129));set('rm',ours&&!cust?'Testron':cust||nums(sq)[0]?'Customer':'Testron');note(`Raw material is set to "${v.rm}" supply, from the sample quantity and remarks.`);
  const tt=[74,102,77,'additional_5_6_7','additional_5_6_8'].map(V).join(' ').toLowerCase(),te=[];[['Melt flow index',/melt flow|mfi|mfr/],['Tensile',/tensile/],['Impact',/impact/],['Ash content',/\bash\b/],['Moisture',/moisture|karl/],['Dispersion check',/dispers|gel/],['DSC',/\bdsc\b/]].forEach(a=>a[1].test(tt)&&te.push(a[0]));set('tests',te);if(!te.length)note('No known test was found in Analytical methods.');
  set('rep',on(108)||/detail/i.test(V(104))?'Detailed report with recommendations':'Summary report');x.present=[V(20),V(21)].filter(Boolean).join(': ');if(V(26))x.nda=V(26);if(V(106))x.owner=V(106);
  deliver={t:'Deliverables',a:FORM_FIELDS['005'].fields.filter(a=>a[2]&&/^005_1(0[7-9]|1[0-3])$/.test(a[0])&&vals[a[0]]).map(a=>a[1])};
  if(on(110)||on(109)||on(111))note('Scale-up study, equipment specification or commercial proposal is ticked. Add a charge for it in Price.');
  if([91,92,93,94].some(on)){const h=[[92,'Risk assessment before trials'],[93,'Inerting'],[94,'Special containment'],[91,'SDS supplied with the form']].filter(a=>on(a[0])).map(a=>a[1]);x._safe=h}
  texts=[['Commercial constraints',129]].map(([l,n])=>[l,V(n)]).filter(a=>a[1]&&!/raw material/i.test(a[1]));
  [['Project',18],['End product',19],['Development stage',23],['Material grades',35],['Composition',43],['Additives',44],['Temperature profile (°C)',52],['Screw speed range (rpm)',51],['Target properties',77],['Acceptance',78],['Hazard classification',82],['Target commercial capacity (kg/hr)',24]].forEach(a=>row(...a));
 }
 const{hit,loose}=scopeText(type,texts);for(const[k,h]of Object.entries(hit)){const was=sp[k];if(was?was.s===h.s:h.s==='T'){if(was)was.chk=false;continue}sp[k]={s:h.s,src:'text',e:`${h.f}: “${h.e}”${was&&was.s==='T'?' The item is also ticked in the form.':''}`,chk:true}}
 loose.forEach(l=>note(`Customer supply is mentioned but not matched to an item: “${l}”`));
 for(const k in f)if(!f[k])delete f[k];
 const filled=Object.keys(vals).filter(k=>!blank(vals[k])).length;
 return{type,v,x,f,t,sp,notes,from,rows,fb,pre,deliver,dates,filled}}
const answers=(code,vals)=>FORM_FIELDS[code].sections.map((s,i)=>[s,FORM_FIELDS[code].fields.filter(a=>a[3]===i&&vals[a[0]]&&!/^n\/?a$/i.test(vals[a[0]])).map(a=>[a[1],a[2]?'Ticked':vals[a[0]]])]).filter(a=>a[1].length);
return{META,readPdf,map,answers,scopeText,nums}})();
