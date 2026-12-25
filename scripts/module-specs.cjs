// Offline bootstrap and read-only verification. Never connect to Prisma or load app code.
const fs = require('node:fs'), assert = require('node:assert/strict')
const root = 'docs/specifications'
const read = p => fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'').replace(/\r/g,'')
const pad = n => String(n).padStart(3,'0')
const mods = [
 ['authentication','auth','Session'],
 ['users','users','User AdministratorProvisioningAuditLog PermissionAuditLog'],
 ['entities','entities','Entity EntityConfiguration EntityConfigurationAuditLog EntityCountry'],
 ['leads','leads','Lead LeadOpen Activity LeadDocument LeadRequirementRequest RequirementVersion'],
 ['quotations','quotations','Quotation QuotationLineItem QuotationRevisionSnapshot Quote QuoteRevision QuoteLine QuoteEvent QuoteRevisionCosting'],
 ['inventory'],['procurement'],
 ['database','app'],['shared-ui'],['permissions','permissions','UserEntityAccess UserModuleGrant'],
 ['dashboard','dashboard'],['products','products','Product ProductFieldDefinition ProductCostAudit MachineModel MachineModelLine MachineModelAudit'],
 ['quotation-sheets','quotationSheets','QuotationWizardLayout'],
 ['public-enquiries','publicEnquiries','Enquiry'],['reports','reports'],
 ['reminders','reminders','ReminderDigestSend'],
 ['companies','companies','Company CompanyAddress CompanyFacility CompanyContact CompanyTaxRegistration CompanyComplianceDocument CompanyAuditLog'],
 ['numbering','','NumberingConfiguration NumberingAllocation NumberingSequenceState NumberSequence'],
 ['master-data','masterLists','MasterList MasterListAuditLog RequirementCategory RequirementSubcategory QuestionnaireMapping QuoteMasterVersion ExchangeRate ExchangeRateAudit'],
 ['audit','','EditAuditLog']
]
const future = read('docs/03-modules/FUTURE_MODULES.md').split('## P2')[1].split('## Cross-tier')[0]
const plans = {}
for(const line of future.split('\n').filter(x=>x.startsWith('| ')&&!x.startsWith('| Module '))){
 const [,name,goal,dep] = line.split('|').map(x=>x.trim())
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-')
 plans[slug]=goal+' · Dependencies: '+dep
 if(!mods.some(m=>m[0]===slug)) mods.push([slug])
}
const schema=read('apps/api/prisma/schema.prisma')
const models=new Map([...schema.matchAll(/^model (\w+) \{([^}]+)\}/gm)].map(m=>[m[1],m[2].split('\n').map(l=>l.split('//')[0].trim()).filter(Boolean)]))
const owners={}
mods.forEach(([slug,router,names],i)=>{
 const id='SPEC-'+String(i+1).padStart(4,'0')
 mods[i]={id,slug,router,tables:names?names.split(' '):[],screens:[],ops:[]}
 mods[i].tables.forEach((t,j)=>{
  assert(!owners[t],t)
  owners[t]=id+'-TBL-'+pad(j+1)
 })
})
assert.deepEqual(Object.keys(owners).sort(),[...models.keys()].sort(),'Review table ownership')
const app=read('apps/api/src/app.ts')
const nav=read('apps/web/src/app/nav-config.ts')
const ui=read('apps/web/src/app/router.tsx')
for(const [,path] of ui.matchAll(/^\s*(?:\{\s*)?path:\s*"([^"]+)"/gm)){
 const i=path.startsWith('/dev/')?9:path==='/'?11:path==='/profile'?2:1
 mods[i-1].screens.push([path,i===9?'Development only':'Route present'])
}
for(const [,p,key,ready] of nav.matchAll(/path: "([^"]+)", module: "(\w+)".*?implemented: (true|false)/g)){
 if(p==='/')continue
 const m=mods.find(x=>x.slug===(key==='masters'?'master-data':key.replaceAll('_','-')))
 assert(m,key)
 m.screens.push([p,ready==='true'?'Route present':'Placeholder'])
}
// leadDealValue.ts (SPEC-0004-ADD-006) is read last so the lead API ids before it do not shift.
// Retired route files keep their operations, and so their API ids, in place (versioning policy:
// never renumber, reuse or reassign retired ids). CHG-000067: the old quotation backend.
const retired={
 'quotations.ts':{change:'CHG-000067',ops:[['get','/api/quotations/{leadId}/changes'],['get','/api/quotations'],['get','/api/quotations/line-item-sources'],['post','/api/quotations/{leadId}/start'],['patch','/api/quotations/{leadId}/outcome'],['post','/api/quotations/{leadId}/copy-line-items'],['post','/api/quotations/{leadId}/revision'],['patch','/api/quotations/{leadId}/draft'],['patch','/api/quotations/{leadId}/step/{step}'],['get','/api/quotations/{leadId}'],['post','/api/quotations/{leadId}/preview-pdf'],['post','/api/quotations/{leadId}/preview-html'],['post','/api/quotations/{leadId}/submit']]},
 'quotationSheets.ts':{change:'CHG-000067',ops:[['get','/api/quotation-sheets/preview'],['get','/api/quotation-sheets/layout'],['get','/api/quotation-sheets'],['put','/api/quotation-sheets/layout']]}
}
const files=fs.readdirSync('apps/api/src/routes').filter(f=>f.endsWith('.ts')&&!f.endsWith('.test.ts'))
for(const name of Object.keys(retired))if(!files.includes(name)){const at=files.findIndex(x=>x.toUpperCase()>name.toUpperCase());files.splice(at<0?files.length:at,0,name)}
const LAST=['leadDealValue.ts','machineModels.ts']
files.sort((a,b)=>LAST.includes(a)-LAST.includes(b))
for(const file of [...files,'app.ts']){
 if(retired[file]&&!fs.existsSync('apps/api/src/routes/'+file)){
  const mod=mods.find(x=>x.router===(file==='quotations.ts'?'quotations':'quotationSheets'))
  assert(mod,file)
  for(const [method,path] of retired[file].ops)mod.ops.push({method,path,src:'apps/api/src/routes/'+file+' (retired '+retired[file].change+')',guards:[],statuses:[],retired:true})
  continue
 }
 const key=file==='leadWorkspace.ts'||file==='leadWorkspaceRequirements.ts'||file==='leadDealValue.ts'||file==='publicForms.ts'||file==='requirementPdf.ts'?'leads':file==='publicEnquiriesInbox.ts'?'publicEnquiries':file==='masters.ts'||file==='quoteMasters.ts'?'masterLists':file==='quotes.ts'?'quotations':file==='machineModels.ts'?'products':file.slice(0,-3)
 const routerKey=file==='masters.ts'?'masters':file==='quoteMasters.ts'?'quoteMasters':file==='quotes.ts'?'quotes':file==='machineModels.ts'?'machineModels':file==='publicEnquiriesInbox.ts'?'enquiries':file==='publicForms.ts'?'publicForms':file==='leadWorkspaceRequirements.ts'||file==='requirementPdf.ts'||file==='leadDealValue.ts'?'leads':key
 const mod=mods.find(x=>x.router===key)
 assert(mod,file)
 const src='apps/api/src/'+(key==='app'?'':'routes/')+file
 const body=read(src)
 const prefix=key==='app'?'':app.match(new RegExp('app\\.use\\("([^"]+)",\\s*'+routerKey+'Router\\)'))?.[1]
 assert(prefix!==undefined,file)
 const guards=(body.match(/\w+Router\.use\(([\s\S]*?)\);/)?.[1]||'').replace(/\s+/g,' ').trim()
 for(const m of body.matchAll(/^\s*(?:app|router|\w+Router)\.(get|post|patch|put|delete)\(\s*"([^"]+)"/gm)){
  const path=(prefix+m[2]).replace(/\/$/,'').replace(/:(\w+)/g,'{$1}')
  const start=m.index+m[0].length
  const section=body.slice(start).split(/^\s*(?:app|router|\w+Router)\.(?:get|post|patch|put|delete)\(/m)[0]
  const local=[...section.matchAll(/\brequire(?:Role|Module|Auth|FreshPassword)\b(?:\([^)]*\))?/g)].map(x=>x[0])
  const statuses=[...new Set([...section.matchAll(/res\.status\((\d{3})\)/g)].map(x=>x[1]))]
  mod.ops.push({method:m[1],path,src,guards:[guards,...local].filter(Boolean),statuses})
 }
}
const uiLinks={
 '/login':'SPEC-0001-API-001','/forgot-password':'SPEC-0001-API-005',
 '/profile':'SPEC-0001-API-006','/change-password':'SPEC-0001-API-006','/':'SPEC-0011-API-001'
}
function enrich(op,path){
 const json=schema=>({'application/json':{schema}})
 const str={type:'string'}, email={...str,format:'email'}, password={...str,writeOnly:true}
 const entityId={type:'integer',minimum:1}
 const body={
  '/api/auth/login':[{email,password:{...password,minLength:1}},['email','password']],
  '/api/auth/forgot-password':[{email},['email']],
  '/api/auth/entity':[{entityId},['entityId']],
  '/api/auth/profile':[{name:{...str,minLength:1,maxLength:255},jobTitle:{...str,maxLength:255},currentPassword:password,newPassword:{...password,maxLength:255},newPasswordConfirm:password},['name']]
 }[path]
 if(body)op.requestBody={required:true,content:json({type:'object',properties:body[0],required:body[1]})}
 if(path==='/api/dashboard')op.parameters.push({name:'entityId',in:'query',required:true,schema:entityId},{name:'timezone',in:'query',schema:str})
 if(path.startsWith('/api/auth/')||path==='/api/dashboard'){
  const ok={type:'boolean',const:true}
  const properties=path==='/api/dashboard'?{dashboard:{type:'object'}}:path.endsWith('/logout')?{ok}:path.endsWith('/forgot-password')?{ok,message:str}:{user:{type:'object'}}
  op.responses['200']={description:'Success envelope. Nested fields pending review.',content:json({type:'object',properties,required:Object.keys(properties)})}
  op['x-screens']=Object.keys(uiLinks).filter(k=>uiLinks[k]===op.operationId)
 }
}
const out={}
let index='# Master specification register\n\nDraft allocation · owner review pending. Numbers are stable once assigned. No release or acceptance implied.\n\nSee [versioning policy](VERSIONING_POLICY.md) and [discovery scope](../03-modules/FUTURE_MODULES.md).\n\n|Spec|Module|Routes incl. placeholders|Operations|Owned models|\n|---|---|---:|---:|---:|\n'
for(const {id,slug,screens,ops,tables} of mods){
 const dir=id+'-'+slug+'/'
 index+='|['+id+']('+dir+'SCREEN_REGISTRY.md)|'+slug+'|'+screens.length+'|'+ops.length+'|'+tables.length+'|\n'
 let reg='# '+id+' · '+slug+'\n\nModule version: pending · API: 0.0.0-draft · Schema: pending · Registry revision: 001\n\nOwner: Thejas Dharmaraj · Baseline acceptance pending\n\n[API contract](API_CONTRACT.yaml) · [Data dictionary](DATABASE_SCHEMA.md) · [Relationships](ER_DIAGRAM.mmd) · [Policy](../VERSIONING_POLICY.md)\n\n## Scope\n\n'+(plans[slug]||'Source inventory only. Confirm business workflow and scope against [module discovery](../../03-modules/MODULES.md).')+'\n\n## Screens\n\nSources: apps/web/src/app/router.tsx and nav-config.ts. Route presence does not establish working integration.\n\n|Screen ID|Path|Frontend|API mapping|Permissions / entity|Tests / acceptance|\n|---|---|---|---|---|---|\n'
 screens.forEach(([path,state],j)=>{
  reg+='|'+id+'-SCR-'+pad(j+1)+'|'+path+'|'+state+'|'+(uiLinks[path]||'Review')+'|Review|Pending|\n'
 })
 if(!screens.length)reg+='\nNo dedicated route identified. Review embedded controls and backend-only work.\n'
 reg+='\n## Backend and API register\n\n|API ID|Method|Path|Handler source|\n|---|---|---|---|\n'
 const doc={openapi:'3.1.0',info:{title:id+' '+slug,version:'0.0.0-draft',description:'Observed routes only. Confirm permissions, entity scope, validation, payloads and responses before use. No acceptance implied.'},paths:{}}
 ops.forEach(({path,src,method,guards,statuses},i)=>{
  const operationId=id+'-API-'+pad(i+1)
  reg+='|'+operationId+'|'+method.toUpperCase()+'|'+path+'|'+src+'|\n'
  const params=[...path.matchAll(/\{(\w+)\}/g)].map(m=>({name:m[1],in:'path',required:true,schema:{type:'string'}}))
  const item=doc.paths[path]??={}
  assert(!item[method],path)
  item[method]={operationId,...(ops[i].retired?{deprecated:true,'x-retired':'Route removed; the id is kept and never reused.'}:{}),'x-source':src,'x-guard-hints':guards,'x-review':'Pending full middleware and payload verification',parameters:params,responses:{...Object.fromEntries(statuses.map(x=>[x,{description:'Observed status literal. Verify response schema.'}])),default:{description:'Response contract pending review'}}}
  enrich(item[method],path)
 })
 if(!ops.length)reg+='\nNo dedicated HTTP operation identified.\n'
 reg+='\n## Field mappings and business rules\n\n|Requirement ID|Screen / control|API property|Backend ID / rule|Table / column ID|Validation / audit|Test reference|\n|---|---|---|---|---|---|---|\n\n## Addenda\n\n|Addendum ID|Targets|Before and proposed behaviour|Impact and rollback|Acceptance criteria|Decision and date|\n|---|---|---|---|---|---|\n\n## Change history\n\n|Change ID|Date / author|Targets and layer|Before → after and reason|Files / evidence|Addendum / approval|Versions / commit|\n|---|---|---|---|---|---|---|\n|CHG-000001|2026-12-19 / Codex|'+id+' documentation|Initial source inventory for traceability|Four files in this folder|Owner requested setup|Unreleased|\n\n## Versions and acceptance\n\n|Date|Module|API|Schema|Revision|Changes|Decision / evidence|\n|---|---|---|---|---|---|---|\n\n## Pending work\n\nConfirm ownership, history and versions. Review fields, permissions, workflows, tests and dependencies before acceptance. Preserve prior decisions and record superseding revisions here.\n'
 out[dir+'SCREEN_REGISTRY.md']=reg
 out[dir+'API_CONTRACT.yaml']=JSON.stringify(doc,null,2)+'\n'
 let db='# '+id+' · Prisma data dictionary\n\nSchema version: pending · SQLite · [Source](../../../apps/api/prisma/schema.prisma)\n\nTypes and attributes are Prisma declarations. ? means nullable. Verify physical constraints and migrations separately. Data classification, entity controls and audit review pending.\n'
 let er='erDiagram\n'
 let r=0
 for(const t of tables){
  db+='\n## '+owners[t]+' · '+t+'\n\n|Column ID|Name|Type|Attributes|\n|---|---|---|---|\n'
  let n=0,links='',edges=''
  er+='    '+t+' {\n'
  for(const line of models.get(t)){
   if(line.startsWith('@@')){links+='\n- Constraint: '+line+'\n';continue}
   const [,name,type,attr]=line.match(/^(\w+)\s+(\w+[?[\]]*)\s*(.*)$/)
   const target=type.replace(/[?[\]]/g,'')
   if(models.has(target)){
    const fk=attr.match(/fields:\s*\[([^\]]+)\]/)
    links+='\n- '+(fk?id+'-REL-'+pad(++r)+' ':'')+name+' → '+type+' ('+owners[target]+') '+attr+'\n'
    if(fk){
     const keys=fk[1].replace(/\s/g,'')
     const unique=models.get(t).some(l=>l.replace(/\s/g,'').startsWith('@@unique(['+keys+']')||l.replace(/\s/g,'').startsWith('@@id(['+keys+']')||l.split(/\s/)[0]===keys&&/@unique|@id/.test(l))
     edges+='    '+target+(type.endsWith('?')?' |o':' ||')+'--'+(unique?'o|':'o{')+' '+t+' : '+name+'\n'
    }
   }else{
    db+='|'+owners[t]+'-COL-'+pad(++n)+'|'+name+'|'+type+'|'+attr.replaceAll('|','&#124;')+'|\n'
    er+='        '+target+' '+name+(/\B@id\b/.test(attr)?' PK':attr.includes('@unique')?' UK':'')+'\n'
   }
  }
  er+='    }\n'+edges
  db+='\n### Relations and model constraints\n'+(links||'\nNone declared.\n')
 }
 if(!tables.length){db+='\nNo owned Prisma model assigned. Review cross-module references.\n';er+='    %% No owned model assigned\n'}
 out[dir+'DATABASE_SCHEMA.md']=db
 out[dir+'ER_DIAGRAM.mmd']=er
}
out['MASTER_SPEC_REGISTER.md']=index
out['VERSIONING_POLICY.md']="# Module documentation workflow\n\nCandidate allocation only. Confirm IDs and versions with Thejas Dharmaraj before adopting the baseline. Use the master register for navigation. Keep one live project checkpoint. Never renumber, reuse or silently reassign retired IDs. Preserve mappings when source order changes. Review any inventory mismatch manually. Never regenerate over existing records.\n\nUse SPEC-NNNN for each business or platform module. Append -SCR-NNN, -API-NNN, -TBL-NNN, -REL-NNN, -BE-NNN, -RULE-NNN or -ADD-NNN for local records and -COL-NNN under a table. Use .NNN.NNN for feature requirements. Allocate the next unused global CHG-NNNNNN per logical change, shared across affected modules.\n\n## Before development\n\nResolve the ID. Review the registry, contracts, affected consumers, discovery and accepted decisions. Append new features to the owning SCREEN_REGISTRY.md as proposed addenda. Include request, workflow, screens, role and entity restrictions, validation, exceptions, financial impact, audit, downstream outputs, dependencies, contract and migration impact, rollback, tests and acceptance criteria. Obtain explicit owner approval before development. Record revisions and renewed approval for material changes. Preserve rejected and superseded decisions.\n\n## Recording work\n\nLog every intentional edit including tests, documentation, reversals and backend-only work in the same registry. Include previous and new behaviour, date, author, paths, IDs, reason, results, approvals and available commit references. Record screen status independently for frontend, backend, integration and owner acceptance. Map fields to API properties, rules, columns and tests. Use one owning module per shared object. Link consumers by ID. Keep proposed changes separate from accepted behaviour.\n\nMaintain OpenAPI 3.1 in JSON syntax (valid YAML). Include parameters, validation, request and response schemas, errors, synthetic examples, auth, entity checks, users of each operation and compatibility. Draft guard and status hints are lexical observations only. Confirm against middleware, handlers and tests. Maintain the dictionary and Mermaid diagram against Prisma and approved migration evidence. Do not open databases. Review physical types, precision, indexes, referential actions, audit and retention separately.\n\n## Acceptance\n\nIncrement registry revision per recorded update. On acceptance bump module, interface and schema versions independently by impact. Breaking changes increment major, compatible additions minor and compatible corrections patch. Use 0.x.y for development after approved baselining. Leave unaffected versions unchanged. Record evidence and prior and new versions together. No automatic URL changes or migrations. Keep release manifests of accepted module versions when a release is authorized.\n\nRun node scripts/module-specs.cjs --test from the repository root for offline inventory checks. These checks use literal source conventions and flag order drift for review. They cannot prove runtime compatibility, authorization, historical acceptance or documentation completeness. Use authorized fixture tests and owner UX acceptance before marking ready.\n"
const init=process.argv[2]==='--init'
if(init){
 assert(!fs.existsSync(root),'Refusing to replace existing registries')
 for(const [file,s] of Object.entries(out)){
  fs.mkdirSync(require('node:path').dirname(root+'/'+file),{recursive:true})
  fs.writeFileSync(root+'/'+file,s,{flag:'wx'})
 }
}
function verify(get){
 const ids=new Set()
 for(const [file,s] of Object.entries(out)){
  const data=get(file)
  if(file.endsWith('.yaml')){
   const actual=JSON.parse(data),expected=JSON.parse(s)
   assert.equal(actual.openapi,'3.1.0')
   assert.match(actual.info.version,/^\d+\.\d+\.\d+(-[\w.-]+)?$/)
   assert.deepEqual(Object.keys(actual.paths).sort(),Object.keys(expected.paths).sort(),file)
   for(const [path,item] of Object.entries(expected.paths)){
    assert.deepEqual(Object.keys(actual.paths[path]).sort(),Object.keys(item).sort(),path)
    for(const [verb,op] of Object.entries(item)){
     const a=actual.paths[path][verb]
     assert.equal(a.operationId,op.operationId,path)
     assert(!ids.has(a.operationId));ids.add(a.operationId)
     assert(Object.keys(a.responses).length,path)
     if(op.requestBody)assert.deepEqual(a.requestBody,op.requestBody,path)
     if(op.responses['200']?.content)assert(a.responses['200']?.content,path)
     assert.equal(a['x-source'],op['x-source'],path)
     for(const p of op.parameters)assert(a.parameters.some(x=>x.name===p.name&&x.in===p.in&&x.required===p.required&&x.schema.type===p.schema.type),path)
    }
   }
  }else if(file.endsWith('SCREEN_REGISTRY.md')){
   for(const line of s.split('\n')){
    if(/^\|SPEC-/.test(line)) assert(data.includes(line.split('|').slice(0,4).join('|')+'|'),file+' '+line)
    if(line.startsWith('|SPEC-')&&line.includes('-SCR-')){
     const key=line.split('|')[1]
     assert.equal(data.split('\n').filter(x=>x.startsWith('|'+key+'|')).length,1,key)
    }
    if(line.startsWith('## '))assert(data.includes(line),file+' '+line)
   }
   assert(data.includes('|CHG-000001|'),file)
   for(const ref of data.match(/SPEC-\d+-API-\d+/g)||[])assert(indexOfApi.has(ref),ref)
  }else if(file.endsWith('DATABASE_SCHEMA.md')){
   for(const line of s.split('\n').filter(l=>/^(## SPEC|\|SPEC|- )/.test(l)))assert(data.includes(line),file+' '+line)
  }else if(!file.endsWith('POLICY.md'))assert(data===s,file+' differs from reviewed inventory')
 }
}
const indexOfApi=new Set(Object.values(out).join('\n').match(/"operationId": "(SPEC-\d+-API-\d+)"/g)?.map(x=>x.split('"')[3]))
verify(f=>read(root+'/'+f))
if(process.argv.includes('--test')){
 for(const [name,change] of [
  ['API_CONTRACT.yaml',s=>s.replace(/-API-001/,'-API-999')],
  ['DATABASE_SCHEMA.md',s=>s.replace('COL-001','COL-999')],
  ['SCREEN_REGISTRY.md',s=>s+'\nSPEC-9999-API-999'],
  ['ER_DIAGRAM.mmd',s=>s+'broken'],
  ['API_CONTRACT.yaml',s=>s.replace('"requestBody"','"missing"')],
  ['SCREEN_REGISTRY.md',s=>s.replace('SCR-001','SCR-999')]
 ])assert.throws(()=>verify(f=>f.endsWith(name)?change(out[f]):out[f]))
 console.log('6 negative fixture checks passed')
}
console.log(mods.length+' modules, '+mods.flatMap(m=>m.screens).length+' routes, '+indexOfApi.size+' operations, '+models.size+' models, '+Object.keys(out).length+' files verified')

