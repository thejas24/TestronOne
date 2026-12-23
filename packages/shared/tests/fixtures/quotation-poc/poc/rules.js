// Generation rules, material lists and item list, taken from the "Quotation wizard prototype" artifact.
// Quantities, limits and energy values are samples until Testron's own data replaces them.
window.RULES=(()=>{
const num=v=>Math.max(0,+v||0),up=Math.ceil;
const M={
 screw:['EN 41B, nitrided','D2 tool steel','M2 high speed steel','PM-HIP tool steel','SS 316L','Nickel alloy'],
 barrel:['EN 41B, nitrided','Bimetallic liner, wear grade','Bimetallic liner, corrosion grade','PM-HIP liner','SS 316L'],
 shaft:['EN 24','EN 19','17-4 PH stainless','Maraging steel'],
 body:['Mild steel, powder coated','SS 304','SS 316','SS 316L','Cast iron'],
 die:['Tool steel, hardened','Tool steel, hard chrome plated','SS 316L','Nickel alloy'],
 heat:['Cast aluminium','Cast bronze','Ceramic band','Cartridge, SS sheath'],
 seal:['Nitrile (NBR)','Viton (FKM)','PTFE','Copper'],
 knife:['Tool steel','Tungsten carbide','Stellite tipped'],
 none:['Bought-out item','As per maker','Customer supply','Not applicable']};
const P={
 'PP / PE compound':[.18,0,0],'Colour masterbatch':[.24,1,0],'CaCO3 / talc filled compound':[.16,1,1],'Glass filled PA / PBT':[.22,3,3],
 'Flame retardant compound (halogenated)':[.2,5,2],'ABS / PC blend':[.22,0,0],'TPE / TPU':[.24,0,0],'Biodegradable (PLA / PBAT)':[.2,4,4],'Food or pharma grade':[.2,4,4]};
const hkw=d=>HK[d]??HK[D.reduce((a,b)=>Math.abs(b-d)<Math.abs(a-d)?b:a)];
const PN=Object.keys(P),D=[20,27,32,40,52,65,75,95],CAP={20:15,27:50,32:90,40:200,52:450,65:900,75:1400,95:2800},HK={20:.8,27:1.2,32:1.6,40:2.5,52:4,65:6,75:8,95:12};
const MO=[5.5,7.5,11,15,18.5,22,30,37,45,55,75,90,110,132,160,200,250,315,400,500,630,800,1000];
const LD=[32,36,40,44,48,52,60],mm=D.map(d=>[d,d+' mm']);
const T={
new:{name:'New / custom machinery',code:'MC',f:[
 ['poly','Material to be processed','sel',PN,'Colour masterbatch','Decides motor power and screw/barrel metallurgy',1],
 ['out','Required output (kg/hr)','num',0,150,'Decides screw size, motor and strands'],
 ['d','Screw diameter','sel',[['auto','Suggest from output'],...mm],'auto','Leave on suggest, or fix it yourself'],
 ['ld','L/D ratio','sel',LD,40,'Decides process length and barrel count'],
 ['rpm','Screw speed (rpm)','num',0,600,'Used for the torque check'],
 ['kw','Main motor (kW)','num',0,'','Leave blank to calculate it'],
 ['side','Side feeders','sel',[0,1,2],1,'Adds a feeder and a side-feed barrel each'],
 ['liq','Liquid dosing','sel',['No','Yes'],'No','Adds pump and injection nozzle'],
 ['vac','Vacuum venting','sel',['Yes','No'],'Yes','Adds vent barrel, pump and trap'],
 ['pel','Pelletizing method','sel',['Strand','Die-face, air cooled','Water ring','Underwater'],'Strand','Decides the downstream line'],
 ['auto','Control system','sel',['PLC with touch screen','PLC with recipe and data logging','Basic panel with PID controllers'],'PLC with touch screen','Decides the control panel']],
 gen(v){const o=num(v.out),d=v.d=='auto'?(D.find(x=>CAP[x]>=o)||95):+v.d,ld=+v.ld,n=ld/4,len=d*ld,p=P[v.poly],need=o*p[0]/.85,mot=num(v.kw)||MO.find(x=>x>=need)||1000,side=+v.side,vac=v.vac=='Yes',rpm=num(v.rpm),z=n+1,hk=(n-1)*hkw(d)+2,tq=rpm?Math.round(9550*mot/(2*rpm)):0,L=[],st=up(o/10)||1;
 const a=(...x)=>L.push(x),sm=M.screw[p[1]],bm=M.barrel[p[2]],closed=n-1-side-(side?1:0)-(vac?1:0),A='Extruder',B='Feeding and venting',C='Die and downstream',E='Electrical and control';
 a('motor',A,'Main drive motor',mot+' kW AC motor',M.none,'Bought-out item',1,'no.','rule',`${o} kg/hr × ${p[0]} kWh/kg ÷ 0.85 = ${need.toFixed(1)} kW, ${num(v.kw)?`motor size fixed at ${mot} kW`:`next standard size ${mot} kW`}`);
 a('gear',A,'Twin output gearbox',`For ${d} mm screws, ${tq||'—'} Nm per shaft`,M.none,'Bought-out item',1,'no.','rule',`9550 × ${mot} kW ÷ (2 shafts × ${rpm} rpm)`);
 a('lube',A,'Gearbox lubrication and cooling unit','Pump, filter, oil cooler',M.none,'Bought-out item',1,'set','tpl','Standard with every machine');
 a('coup',A,'Safety coupling','Torque limiting, motor to gearbox',M.none,'Bought-out item',1,'no.','tpl','Standard with every machine');
 a('bf',A,'Feed barrel',`${d} mm, 4D (${d*4} mm), water cooled`,M.barrel,bm,1,'no.','rule','One per machine, always barrel 1');
 a('bc',A,'Closed barrel',`${d} mm, 4D (${d*4} mm)`,M.barrel,bm,closed,'no.','rule',`${ld} L/D ÷ 4D = ${n} barrels, less ${n-closed} feed, side-feed and vent barrels`);
 if(side){a('bs',A,'Side-feed barrel',`${d} mm, 4D`,M.barrel,bm,side,'no.','rule','One for each side feeder');a('ba',A,'Atmospheric vent barrel',`${d} mm, 4D`,M.barrel,bm,1,'no.','rule','Lets air out before the side feed')}
 if(vac)a('bv',A,'Vacuum vent barrel',`${d} mm, 4D`,M.barrel,bm,1,'no.','rule','Added because vacuum venting is Yes');
 a('sh',A,'Screw shaft',`For ${len} mm process length, splined`,M.shaft,M.shaft[0],2,'nos.','rule','Two shafts for a twin screw machine');
 a('el',A,'Screw element set',`Conveying, kneading and mixing, ${d} mm, ${len} mm per shaft`,M.screw,sm,1,'set','rule',`${v.poly} suggests ${sm}`);
 a('fr',A,'Base frame and guards','Fabricated, with safety interlock',M.body,M.body[0],1,'set','tpl','Standard with every machine');
 a('mf',B,'Main feeder','Gravimetric twin screw, '+o+' kg/hr',M.body,'SS 304',1,'no.','rule','Sized to full line output');
 if(side)a('sf',B,'Side feeder',`Twin screw, for ${d} mm machine`,M.body,'SS 304',side,'no.','rule','As entered');
 if(v.liq=='Yes')a('lp',B,'Liquid dosing pump','With injection nozzle and piping',M.body,'SS 316',1,'set','rule','Added because liquid dosing is Yes');
 if(vac)a('vp',B,'Vacuum pump with trap','Water ring pump, condensate pot',M.none,'Bought-out item',1,'set','rule','Added because vacuum venting is Yes');
 a('sc',C,'Screen changer','Manual slide plate',M.die,M.die[0],1,'no.','tpl','Standard; change if hydraulic is needed');
 if(v.pel=='Strand'){a('di',C,'Strand die',st+' holes, 4 mm',M.die,M.die[1],1,'no.','rule',`${o} kg/hr ÷ 10 kg/hr per strand`);a('wb',C,'Strand water bath','4 m, with guide rollers',M.body,'SS 304',1,'no.','rule','Needed for strand pelletizing');a('ak',C,'Air knife','Strand dryer with blower',M.none,'Bought-out item',1,'no.','rule','Needed for strand pelletizing');a('pe',C,'Strand pelletizer',st+' strands, variable speed',M.knife,M.knife[1],1,'no.','rule','Matched to strand count')}
 else{a('di',C,v.pel+' pelletizing head','For '+o+' kg/hr, with die plate and knives',M.die,M.die[0],1,'set','rule','Pelletizing method entered');if(v.pel=='Die-face, air cooled')a('cy',C,'Air conveying and cyclone','Blower, ducting, cyclone',M.body,'SS 304',1,'set','rule','Cools and conveys pellets');else a('cd',C,'Centrifugal dryer and water tank','With pump and filter',M.body,'SS 304',1,'set','rule','Separates pellets from water')}
 a('vs',C,'Vibro classifier','Two deck',M.body,'SS 304',1,'no.','tpl','Standard downstream item');
 a('ht',E,'Barrel heater',hkw(d)+' kW per barrel',M.heat,M.heat[0],n-1,'set','rule',`${n} barrels less the feed barrel`);
 a('tc',E,'Thermocouple','J type, bayonet',M.none,'Bought-out item',z+1,'nos.','rule',`${n-1} barrel + 2 die zones + 1 melt`);
 a('sv',E,'Cooling solenoid valve','One per heated barrel',M.none,'Bought-out item',n-1,'nos.','rule','Matches heated barrels');
 a('dr',E,'Main motor drive (VFD)',mot+' kW',M.none,'Bought-out item',1,'no.','rule','Matches main motor');
 a('cp',E,'Control panel',`${v.auto}, ${z} temperature zones`,M.body,M.body[0],1,'no.','rule','Control system entered');
 const s=Array.from({length:n},(_,i)=>({t:i?'Closed':'Feed',c:i?'':'k'}));if(side){s[2]={t:'Vent',c:'o'};s[3]={t:'Side',c:'k'}}if(side>1)s[5]={t:'Side',c:'k'};if(vac)s[n-2]={t:'Vac',c:'o'};
 const fl=[];if(!o)fl.push('Enter the required output.');if(num(v.kw)&&num(v.kw)<need)fl.push(`The ${mot} kW motor is below the ${need.toFixed(1)} kW this output needs.`);if(!rpm)fl.push('Enter the screw speed to calculate torque.');if(o>CAP[d])fl.push(`${o} kg/hr is above the ${CAP[d]} kg/hr sample limit for a ${d} mm screw. Choose a larger size or check with engineering.`);
 return{x:{d,ld,n,len,mot,tq,rpm,o,z,hk,sm,bm,side,vac,st},L,fl,strip:s,cap:`Barrel layout, ${n} barrels, material flows left to right`,calc:[['Screw diameter',d+' mm',v.d=='auto'?'Smallest size whose sample limit covers the output':'Fixed by you'],['Process length',len.toLocaleString('en-IN')+' mm',`${d} mm × ${ld} L/D`],['Barrels',n,`${ld} L/D ÷ 4D per barrel`],['Main motor',mot+' kW',`${o} × ${p[0]} ÷ 0.85 = ${need.toFixed(1)} kW needed${num(v.kw)?', size fixed in the inputs':', rounded up to a standard motor'}`],['Torque per shaft',tq+' Nm',`9550 × ${mot} ÷ (2 × ${rpm})`],['Screw metallurgy',sm,'From the material to be processed']],
 S:{'Technical specification':[`Co-rotating twin screw extruder, ${d} mm, L/D ${ld}`,`Output: ${o} kg/hr on ${v.poly}, subject to formulation`,`Main motor: ${mot} kW, screw speed up to ${rpm} rpm`,`Temperature zones: ${z}`,`Pelletizing: ${v.pel}`],'Utilities required':[`Main motor and barrel heating: about ${Math.round(mot+hk)} kW (other drives extra)`,'Chilled or cooling water: flow to be confirmed','Compressed air: 6 bar, clean and dry'],'Scope of supply':['Design, manufacture and assembly of items listed','No-load trial at our works','Operation and maintenance manual','Supervision of erection and commissioning'],'Exclusions':['Civil work and foundations','Power cabling up to the panel','Cooling tower, chiller and compressor','Unloading at site and raw material for trials']}}}},
spares:{name:'Machinery spares',code:'SP',f:[
 ['ser','Machine model or serial no.','txt',0,'Sample machine 01','Later this will fetch size and history',1],
 ['d','Screw diameter','sel',mm,40,'Decides the size of every part'],
 ['ld','L/D ratio','sel',LD,40,'Decides length and element count'],
 ['poly','Material being processed','sel',PN,'CaCO3 / talc filled compound','Suggests the metallurgy',1],
 ['wear','Wear level','sel',['Light','Medium','Heavy'],'Medium','Light 30%, medium 60%, heavy 100% of screw length'],
 ['nb','Barrels to replace','num',0,3,'Used only if Barrels is ticked'],
 ['parts','Parts needed','chk',['Screw elements','Shafts','Barrels','Heaters','Thermocouples','Die and nozzles','Pelletizer knives','Gearbox seals'],['Screw elements','Shafts','Barrels'],'',1]],
 gen(v){const d=+v.d,ld=+v.ld,n=up(ld/4),pc={Light:.3,Medium:.6,Heavy:1}[v.wear],p=P[v.poly],has=x=>v.parts.includes(x),nb=num(v.nb),L=[],a=(...x)=>L.push(x),tot=2*up(ld*pc),kn=2*Math.round(tot*.125),ot=2*Math.round(tot*.05),cv=tot-kn-ot,sm=M.screw[p[1]],bm=M.barrel[p[2]],G='Requested spares',H='Suggested with these';
 if(has('Screw elements')){a('cv',G,'Conveying element',`${d} mm, average 1D length`,M.screw,sm,cv,'nos.','rule','About 65% of the elements replaced');a('kn',G,'Kneading block',`${d} mm, 5 disc`,M.screw,sm,kn,'nos.','rule','About 25% of the elements replaced');a('ot',G,'Mixing and reverse element',`${d} mm`,M.screw,sm,ot,'nos.','rule','About 10% of the elements replaced');a('tip',H,'Screw tip',`${d} mm`,M.screw,sm,2,'nos.','rule','Normally changed with elements')}
 if(has('Shafts')){a('sh',G,'Screw shaft',`For ${d*ld} mm process length`,M.shaft,M.shaft[0],2,'nos.','rule','Always supplied as a pair');a('ss',H,'Shaft seal set',`For ${d} mm shaft`,M.seal,M.seal[1],1,'set','rule','Must be changed when shafts are removed')}
 if(has('Barrels')&&nb){a('br',G,'Barrel',`${d} mm, 4D (${d*4} mm)`,M.barrel,bm,nb,'nos.','rule','Number entered');a('bb',H,'Barrel bolt and dowel set','High tensile',M.none,'Bought-out item',nb,'set','rule','One set for each barrel')}
 if(has('Heaters'))a('ht',G,'Barrel heater',hkw(d)+' kW',M.heat,M.heat[0],n-1,'set','rule',`${n} barrels less the feed barrel`);
 if(has('Thermocouples'))a('tc',G,'Thermocouple','J type, bayonet',M.none,'Bought-out item',n+2,'nos.','rule','All barrel, die and melt points');
 if(has('Die and nozzles'))a('di',G,'Die plate','Hole count to be confirmed',M.die,M.die[1],1,'no.','tpl','Confirm against the existing die drawing');
 if(has('Pelletizer knives'))a('kv',G,'Pelletizer rotor and bed knife','To match the machine',M.knife,M.knife[1],1,'set','tpl','Rotor and bed knife supplied together');
 if(has('Gearbox seals'))a('gs',G,'Gearbox seal kit',`For ${d} mm machine`,M.seal,M.seal[1],1,'set','tpl','Standard kit');
 const fl=[];if(!L.length)fl.push('Tick at least one part.');if(has('Barrels')&&!nb)fl.push('Enter how many barrels to replace.');if(nb>n)fl.push(`This machine has only ${n} barrels.`);if(v.wear=='Heavy'&&!has('Shafts'))fl.push('Wear is heavy but shafts are not ticked. Check the shafts for twist or spline wear.');
 const k=has('Screw elements')?Math.round(10*pc):0;
 return{L,fl,strip:Array.from({length:10},(_,i)=>({t:i<k?'New':'Keep',c:i<k?'k':'o'})),cap:'Share of screw length being replaced',calc:[['Elements to replace',has('Screw elements')?tot+' nos.':'None',`2 shafts × ${ld} L/D × ${pc*100}%, average 1D each`],['Suggested screw metallurgy',sm,'From the material being processed'],['Suggested barrel metallurgy',bm,'From the material being processed'],['Matching items added',L.filter(x=>x[1]==H).length,'Parts normally changed together']],
 S:{'Technical notes':[`Spares for ${v.ser||'machine to be confirmed'}, ${d} mm, L/D ${ld}`,'Dimensions to be confirmed against drawing or old sample','Metallurgy suggested for '+v.poly],'Customer to provide':['Machine serial number and photo of name plate','Existing screw configuration, if elements are ordered','Old sample or drawing for non-standard parts'],'Delivery':['Lead time: as stated in Commercial Terms','Packing: rust-preventive oil and wooden box'],'Exclusions':['Fitting at site unless quoted separately','Return of old parts']}}}},
service:{name:'Service and maintenance',code:'SV',f:[
 ['kind','Service type','sel',['Breakdown visit','Preventive maintenance','Annual contract (AMC)','Installation and commissioning','Gearbox or machine overhaul'],'Preventive maintenance','Decides base days and checklist',1],
 ['ser','Machine model or serial no.','txt',0,'Sample machine 01','Later this will fetch machine history'],
 ['d','Screw diameter','sel',mm,65,'65 mm and above adds one day'],
 ['age','Machine age (years)','num',0,6,'Above 5 years adds an alignment check'],
 ['vis','Visits','num',0,1,'For an AMC, visits per year'],
 ['loc','Site location','sel',['Local','Other state','Overseas'],'Other state','Decides travel days'],
 ['area','Areas to attend','chk',['Gearbox','Screws and barrels','Heating and cooling','Electrical and control','Vacuum system','Pelletizer'],['Gearbox','Screws and barrels','Electrical and control'],'',1]],
 gen(v){const d=+v.d,big=d>=65?1:0,b={'Breakdown visit':2,'Preventive maintenance':2,'Annual contract (AMC)':2,'Installation and commissioning':6,'Gearbox or machine overhaul':7}[v.kind],ar=v.area,ex=up(Math.max(0,ar.length-1)/2),days=b+ex+big,vis=Math.max(1,Math.round(num(v.vis))),tr={Local:0,'Other state':2,Overseas:4}[v.loc],age=num(v.age)>5,L=[],a=(...x)=>L.push(x),has=x=>ar.includes(x),A='Manpower',B='Travel and stay',C='Consumables and likely spares',N=M.none,na='Not applicable',men=has('Electrical and control')?3:2;
 a('se',A,'Service engineer','Mechanical, senior',N,na,days*vis,'days','rule',`${b} base + ${ex} for areas + ${big} for size = ${days} days × ${vis} visit(s)`);
 a('te',A,'Technician','Fitter',N,na,days*vis,'days','rule','Works with the engineer');
 if(has('Electrical and control'))a('ee',A,'Electrical engineer','Drives, PLC and heating',N,na,up(days/2)*vis,'days','rule','Half the site days, as electrical is ticked');
 a('ta',B,'Travel, return',v.loc,N,na,men*vis,'trips','rule',`${men} people × ${vis} visit(s)`);
 if(tr){a('td',B,'Travel days','Charged per person',N,na,tr*men*vis,'days','rule',`${tr} days × ${men} people × ${vis}`);a('st',B,'Boarding and lodging','Per person per day',N,na,(men==3?2*days+up(days/2):2*days)*vis,'days','rule','Total site days of the team')}
 if(has('Gearbox')){a('oil',C,'Gearbox oil','Grade and quantity as per gearbox plate',N,'As per maker',vis,'fill','rule','Gearbox ticked');a('gs',C,'Gearbox seal kit',`For ${d} mm machine`,M.seal,M.seal[1],1,'set','rule','Kept ready, charged if used')}
 if(has('Heating and cooling')){a('ht',C,'Barrel heater',hkw(d)+' kW',M.heat,M.heat[0],2,'nos.','rule','Kept ready, charged if used');a('tc',C,'Thermocouple','J type',N,'Bought-out item',4,'nos.','rule','Kept ready, charged if used')}
 if(has('Vacuum system'))a('vs',C,'Vacuum pump seal kit','To match pump',M.seal,M.seal[1],1,'set','rule','Vacuum system ticked');
 if(has('Pelletizer'))a('kv',C,'Pelletizer knife set','To match machine',M.knife,M.knife[1],1,'set','rule','Pelletizer ticked');
 a('cs',C,'Cleaning and consumable kit','Anti-seize, cleaning compound, gaskets',N,'Bought-out item',vis,'set','tpl','One for each visit');
 const chk={Gearbox:'Gearbox: oil condition, noise, temperature, backlash, seals','Screws and barrels':`Screws and barrels: wear measurement, ${d} mm bore, clearances`,'Heating and cooling':'Heating and cooling: heater load, thermocouples, solenoid valves','Electrical and control':'Electrical: drive parameters, interlocks, panel tightness','Vacuum system':'Vacuum system: pump, trap and line leakage',Pelletizer:'Pelletizer: knife gap and sharpness'};
 const s=[];for(let i=0;i<tr/2;i++)s.push({t:'Travel',c:'o'});for(let i=0;i<days;i++)s.push({t:'Site',c:'k'});for(let i=0;i<tr/2;i++)s.push({t:'Travel',c:'o'});
 return{L,fl:[...(ar.length?[]:['Tick at least one area.']),...(v.kind.includes('AMC')&&vis<2?['An annual contract normally has more than one visit.']:[])],strip:s,cap:'Days for one visit',calc:[['Site days per visit',days,`${b} base for ${v.kind.toLowerCase()} + ${ex} for ${ar.length} areas + ${big} for size`],['Travel days per person',tr,'From site location, both ways'],['Team',men+' people',men==3?'Engineer, technician and electrical engineer':'Engineer and technician'],['Visits',vis,'As entered']],
 S:{'Work checklist':[...ar.map(x=>chk[x]),...(age?['Alignment: shaft and barrel check, as the machine is over 5 years old']:[]),'Handover: trial run with customer material and signed service report'],'Customer to provide':['Machine cleaned and available for the full visit','Lifting equipment and helpers','Power, water, air and material for the trial'],'Terms for this service':['Days are estimated; extra days charged at actuals','Spares charged only if used','Waiting time due to site readiness is chargeable'],'Exclusions':['Repair of parts not listed','Civil and utility work']}}}},
rnd:{name:'Process development / R&D',code:'PD',f:[
 ['poly','Material','sel',PN,'Biodegradable (PLA / PBAT)','Suggests screw metallurgy for the trial',1],
 ['goal','Target result','txt',0,'Uniform dispersion with stable pellets','Written into the objective',1],
 ['fil','Filler or additive (%)','num',0,20,'Splits the raw material quantity'],
 ['tri','Number of trials','num',0,5,'Multiplies material, time and tests'],
 ['bat','Batch per trial (kg)','num',0,25,'Decides material and running time'],
 ['d','Trial extruder','sel',mm.slice(0,4),27,'Decides trial throughput'],
 ['rm','Raw material supplied by','sel',['Customer','Testron'],'Customer','Customer supply is marked as not charged'],
 ['rep','Report','sel',['Detailed report with recommendations','Summary report'],'Detailed report with recommendations','Sets reporting days'],
 ['tests','Tests on each trial','chk',['Melt flow index','Tensile','Impact','Ash content','Moisture','Dispersion check','DSC'],['Melt flow index','Tensile','Dispersion check'],'',1]],
 gen(v){const n=Math.round(num(v.tri)),b=num(v.bat),d=+v.d,f=Math.min(100,num(v.fil)),thr=CAP[d]*.5,h=b/thr+2,dy=up(n*h/8),q=up(n*b*1.15),fq=Math.round(q*f/100),td=v.tests.length?up(n*v.tests.length/6)+1:0,rd=v.rep[0]=='D'?3:1,cu=v.rm=='Customer',mo=cu?'Customer supply':'Bought-out item',L=[],a=(...x)=>L.push(x),A='Raw material',B='Trials',C='Testing and report',N=M.none,na='Not applicable';
 a('bp',A,'Base polymer',v.poly,N,mo,q-fq,'kg','rule',`${n} trials × ${b} kg + 15% for start-up and purging, less filler`);
 if(fq)a('fi',A,'Filler or additive','Grade to be confirmed',N,mo,fq,'kg','rule',f+'% of total material');
 a('pu',A,'Purging compound','For cleaning between trials',N,'Bought-out item',n*2,'kg','rule','2 kg for each trial');
 a('ex',B,'Trial extruder time',`${d} mm lab line`,M.screw,M.screw[P[v.poly][1]],dy,'days','rule',`${n} × (${b} kg ÷ ${thr} kg/hr + 2 hr set-up) ÷ 8 hr`);
 a('en',B,'Process engineer','Runs trials and records settings',N,na,dy,'days','rule','Same as extruder days');a('op',B,'Operator','Feeding and pelletizing',N,na,dy,'days','rule','Same as extruder days');
 v.tests.forEach((t,i)=>a('t'+t,C,t+' test','Per sample',N,na,n,'tests','rule','One for each trial'));
 a('re',C,v.rep,'Settings, results and observations',N,na,1,'no.','tpl','Included in every project');a('sa',C,'Sample packing and dispatch','Labelled by trial',N,'Bought-out item',n,'nos.','rule','One sample for each trial');
 const days=[['Prep',2,'o'],['Trial',dy,'k'],['Test',td,''],['Report',rd,'o']].filter(x=>x[1]),fl=[];if(!n||!b)fl.push('Enter the number of trials and batch size.');if(num(v.fil)>60)fl.push('Filler is above 60%. Check feeding and torque with engineering.');if(!v.tests.length)fl.push('No tests ticked. Results will be visual only.');
 return{x:{days:days.reduce((s,x)=>s+x[1],0)},L,fl,strip:days.map(x=>({t:x[0],n:x[1],c:x[2],g:Math.max(x[1],1.4)})),cap:'Working days for the project',calc:[['Raw material',q+' kg',`${n} × ${b} kg + 15%`],['Extruder days',dy,`${thr} kg/hr at half of sample capacity, plus 2 hr set-up per trial`],['Tests',n*v.tests.length,`${n} trials × ${v.tests.length} tests`],['Total duration',days.reduce((s,x)=>s+x[1],0)+' working days','Preparation, trials, testing and report']],
 S:{'Objective':['Target result: '+(v.goal||'To be entered'),'Material: '+v.poly],'Trial plan':[`${n} trials of ${b} kg each on the ${d} mm line`,'Trial 1 sets the base condition','Later trials change screw speed, temperature or formulation one at a time'],'Deliverables':[v.rep,'Pellet samples from each trial','Recommended process settings'],'Terms for this project':['Results depend on the material supplied','A specific result is not guaranteed','Confidentiality as per agreement'],'Customer to provide':[cu?'Raw material with safety and technical data sheets':'Approval of raw material grades','Target values and acceptable limits']}}}}};
const CAT=[['Extruder','Closed barrel','4D','barrel','no.'],['Extruder','Vent barrel','4D','barrel','no.'],['Extruder','Side-feed barrel','4D','barrel','no.'],['Extruder','Conveying element','Pitch and length to confirm','screw','no.'],['Extruder','Kneading block','5 disc','screw','no.'],['Extruder','Reverse element','','screw','no.'],['Extruder','Mixing element','Toothed','screw','no.'],['Extruder','Screw shaft','Splined','shaft','no.'],['Extruder','Barrel liner','','barrel','no.'],
['Feeding','Volumetric feeder','Single screw','body','no.'],['Feeding','Gravimetric feeder','Loss in weight','body','no.'],['Feeding','Side feeder','Twin screw','body','no.'],['Feeding','Vacuum loader','','none','no.'],['Feeding','High speed mixer','','body','no.'],['Feeding','Liquid dosing pump','','body','set'],['Feeding','Vacuum pump with trap','Water ring','none','set'],
['Downstream','Hydraulic screen changer','','die','no.'],['Downstream','Melt pump','Gear type','die','no.'],['Downstream','Strand die','','die','no.'],['Downstream','Water bath','','body','no.'],['Downstream','Pelletizer knife set','','knife','set'],['Downstream','Vibro classifier','','body','no.'],['Downstream','Pellet silo','','body','no.'],['Downstream','Metal detector','','none','no.'],
['Electrical','Barrel heater','','heat','no.'],['Electrical','Thermocouple','J type','none','no.'],['Electrical','Melt pressure transducer','','none','no.'],['Electrical','Main motor drive (VFD)','','none','no.'],['Electrical','Chiller','','none','no.'],
['Seals','Shaft seal set','','seal','set'],['Seals','Gearbox seal kit','','seal','set'],['Service','Service engineer','Extra day','none','days'],['Service','Operator training','At site','none','days'],['Service','Recommended spares kit','','none','set'],['Testing','Additional lab test','','none','tests'],['Testing','Additional trial','','none','no.']];

// ---- Added when merged into the Testron quotation ----
for(const k of['spares','service'])for(const f of T[k].f)if(f[0]==='d'||f[0]==='ld'){f[2]='num';f[3]=0}
// Lines a customer may or may not want. They start as "not needed" until ticked in a form or chosen in Scope.
const OPT=new Set(['ldr','vst','mp','cv','ch','cmp','sat','rsp','trn']);
T.machine=T.new;delete T.new;
const g0=T.machine.gen;
T.machine.gen=(v,m,bl)=>{const g=g0(v),x=g.x,E='Electrical and control',K='Tools and start-up spares',a=(...y)=>g.L.push(y);
 // A barrel layout edited by the user replaces the generated one while it still fits the inputs.
 if(bl){const ct=t=>bl.filter(y=>y===t).length;x.custom=bl.length===x.n&&ct('Side')===x.side&&(ct('Vac')>0)===x.vac;
  if(!x.custom)g.fl.push('Your edited barrel layout no longer fits the inputs, so the generated layout is used. Edit it again in the Drawing step, or reset it there.');
  else{g.strip=bl.map(t=>({t,c:t==='Feed'||t==='Side'?'k':t==='Closed'?'':'o'}));const W='Counted from your barrel layout',bm=x.bm,at=g.L.findIndex(l=>l[0]==='bc');
   g.L=g.L.filter(l=>!['bc','bs','ba','bv'].includes(l[0]));
   g.L.splice(at,0,...[['bc','Closed barrel','Closed'],['bs','Side-feed barrel','Side'],['ba','Atmospheric vent barrel','Vent'],['bv','Vacuum vent barrel','Vac']].filter(y=>ct(y[2])).map(y=>[y[0],'Extruder',y[1],`${x.d} mm, 4D${y[0]==='bc'?` (${x.d*4} mm)`:''}`,M.barrel,bm,ct(y[2]),'no.','rule',W]));
   if(bl[bl.length-1]!=='Closed')g.fl.push('The last barrel is not closed. It is normally closed to build pressure before the die.')}}
 a('ldr','Feeding and venting','Vacuum loader','For the main hopper',M.none,'Bought-out item',1,'no.','opt','Optional item');
 a('vst','Feeding and venting','Vent stuffer','Twin screw, for vent barrel',M.body,'SS 304',1,'no.','opt','Optional item');
 a('mp','Die and downstream','Melt pump','Gear type, with drive and pressure control',M.die,M.die[0],1,'no.','opt','Optional item');
 a('cv','Die and downstream','Pellet conveying and packing','Blower, silo and bagging station',M.body,'SS 304',1,'set','opt','Optional item');
 a('il',E,'Safety interlocks','Melt pressure, torque, lube oil, emergency stops',M.none,'Bought-out item',1,'set','tpl','Standard with every machine');
 a('cb',E,'Cables and trays','Within machine battery limits',M.none,'Bought-out item',1,'lot','tpl','Standard with every machine');
 a('xt',K,'Screw extraction tool',`For ${x.d} mm screws`,M.body,M.body[0],1,'set','tpl','Standard with every machine');
 a('su',K,'Start-up spares kit','Heaters, thermocouples, seals, fuses',M.none,'Bought-out item',1,'set','tpl','Standard with every machine');
 a('rsp',K,'Recommended two-year spares package','Item list submitted with the order drawings',M.none,'As per maker',1,'set','opt','Optional item');
 a('ch','Utilities','Chiller','Capacity as per cooling load',M.none,'Bought-out item',1,'no.','opt','Optional item');
 a('cmp','Utilities','Air compressor','6 bar, clean and dry',M.none,'Bought-out item',1,'no.','opt','Optional item');
 a('fat','Services','Factory acceptance test','At Bengaluru works',M.none,'Not applicable',1,'job','tpl','Standard with every machine');
 a('in','Services','Installation supervision and commissioning','At customer site',M.none,'Not applicable',1,'job','tpl','Standard with every machine');
 a('tr','Services','Operator training','At customer site',M.none,'Not applicable',1,'job','tpl','Standard with every machine');
 a('sat','Services','Site acceptance test','At customer site',M.none,'Not applicable',1,'job','opt','Optional item');
 // Cross-check of motor size against the gearbox torque rating
 const k=+m.doDi||1.55,c=(x.d+x.d/k)/2,sp=x.tq/((c/10)**3);x.c=c;x.sp=sp;
 g.calc.splice(5,0,['Specific torque',sp.toFixed(1)+' Nm/cm³',`${x.tq} Nm ÷ (${(c/10).toFixed(2)} cm centre distance)³, gearbox master limit ${m.torqueLimit}`]);
 if(sp>+m.torqueLimit)g.fl.push(`Specific torque ${sp.toFixed(1)} Nm/cm³ is above the gearbox limit of ${m.torqueLimit}. Use a larger screw, higher speed or smaller motor.`);
 const S=g.S,L=key=>g.L.find(l=>l[0]===key);
 g.S={'Technical specification':[`Screw diameter: ${x.d} mm`,`Do/Di ratio: ${k}`,`Centre distance: ${c.toFixed(1)} mm`,`L/D ratio: ${x.ld}`,`Process length: ${x.len.toLocaleString('en-US')} mm`,'Shaft rotation: Co-rotating, intermeshing',`Maximum screw speed: ${x.rpm} rpm`,`Main motor: ${x.mot} kW`,`Torque per shaft: ${x.tq} Nm`,`Output: ${x.o} kg/hr on ${v.poly}, subject to formulation`,`Temperature zones: ${x.z}`,`Pelletizing: ${v.pel}`,`Control system: ${v.auto}`],
 'Materials of construction':[`Screw shafts: ${L('sh')[5]}`,`Screw elements: ${x.sm}`,`Barrels: ${x.bm}`],
 'Utilities required':[`Main motor and barrel heating: About ${Math.round(x.mot+x.hk)} kW (other drives extra)`,'Cooling water: Flow to be confirmed with the layout drawing','Compressed air: 6 bar, clean and dry'],'Scope of supply':S['Scope of supply'],Exclusions:S.Exclusions};
 return g};
// Spares: rows from the customer's own BOM replace the wear estimate when they are given.
const s0=T.spares.gen;
T.spares.gen=(v,m,bl,fb,xt)=>{const g=s0(v);if(fb&&fb.length){const mat=t=>/shaft/i.test(t)?M.shaft:/barrel|liner/i.test(t)?M.barrel:/element|block|screw/i.test(t)?M.screw:M.none,bar=x=>+(((x.dim||'').match(/\bL\s*=?\s*(\d+(?:\.\d+)?)/i)||[])[1]||0);
  const rows=fb.map((x,i)=>['fb'+i,'Requested spares',x.d,[x.dim,x.oem&&'OEM '+x.oem,x.dr&&'Drg '+x.dr].filter(Boolean).join(', '),mat(x.d),x.m||mat(x.d)[0],x.q,{pieces:'nos.',pairs:'pairs',sets:'sets'}[String(x.u).toLowerCase()]||x.u,'form',`Customer form, BOM item ${i+1}`]);
  const more=g.L.filter(l=>l[1]==='Suggested with these').map(l=>{l[8]='opt';return l});g.L=[...rows,...more];
  const len=fb.reduce((s,x)=>s+(/element|block/i.test(x.d)&&!/shaft/i.test(x.d)?bar(x)*x.q:0),0),want=+(xt&&xt._len)||0;g.fl=[];if(want&&len&&want!==len)g.fl.push(`Element lengths in the BOM add up to ${len} mm, but the form says ${want} mm.`);
  g.strip=[];g.cap='Quantities come from the customer’s own BOM';g.calc=[['BOM items from the form',rows.length,'Section 12 of the form'],...(len?[['Total element length',len.toLocaleString('en-US')+' mm',want?`Form total ${want.toLocaleString('en-US')} mm`:'Length × quantity, both shafts']]:[]),['Matching items to offer',more.length,'Off until chosen in Scope']]}
 g.L.push(['in','Services','Installation supervision and commissioning','At customer site',M.none,'Not applicable',1,'job','tpl','Standard with spares; switch off for supply only']);return g};
const v0=T.service.gen;
T.service.gen=v=>{const g=v0(v);g.L.push(['trn','Services','Operator training','During the visit',M.none,'Not applicable',1,'job','opt','Optional item']);return g};
return{M,P,T,CAT,CAP,HK,D,PN,OPT}})();
