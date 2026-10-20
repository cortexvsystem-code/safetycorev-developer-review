import fs from 'node:fs';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const ts=require(process.env.TYPESCRIPT_MODULE || 'typescript');
const configs=[
  {file:'src/phase4h.tsx',ranges:[['LeadScreeningStudio','DriverRecruitingCommandV2','/driver-start'],['DriverRecruitingCommandV2','PaperBlankApplicationForm','/recruiting + /carriers/:carrierId/recruiting'],['PaperApplicationWorkspace','DriverPortalV6','/paper-application/:driverId'],['DriverApplicationPortalV2','ApplicationSection','/driver-application + /carriers/:carrierId/applicants/:driverId/application'],['DriverLifecycleProcessV2','RecruitPart','/driver-process + /carriers/:carrierId/applicants/:driverId']]},
  {file:'src/phase4f.tsx',ranges:[['DriverOperationsIndex','DriverHeader','/drivers + /carriers/:carrierId/drivers'],['DriverHeader','DriverCommand','/carriers/:carrierId/drivers/:driverId'],['DataTab','DriverWorkspace360','/carriers/:carrierId/drivers/:driverId work deck']]},
  {file:'src/phase4i.tsx',ranges:[['CarrierDrivers','CarrierPermitBooks','/carrier/:carrierId Drivers + Applications']]},
];
const rows=[];let failures=0;
function attr(open,name){return open.attributes.properties.find(p=>ts.isJsxAttribute(p)&&p.name.text===name)}
function label(node,sf){const text=node.getText(sf).replace(/<[^>]+>/g,' ').replace(/\{[^}]*\}/g,' ').replace(/\s+/g,' ').trim();return text.slice(0,100)||'(icon/dynamic label)'}
for(const cfg of configs){const text=fs.readFileSync(cfg.file,'utf8');const sf=ts.createSourceFile(cfg.file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 for(const [startName,endName,route] of cfg.ranges){const start=text.indexOf(startName);const end=endName?text.indexOf(endName,start+startName.length):text.length;if(start<0)continue;const hi=end>start?end:text.length;
  function visit(n){if(n.pos>=start&&n.end<=hi&&(ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n))){const open=ts.isJsxElement(n)?n.openingElement:n;const name=open.tagName.getText(sf);if(name==='button'||name==='Button'){const disabled=Boolean(attr(open,'disabled'));const onclick=Boolean(attr(open,'onClick'));const type=attr(open,'type')?.initializer?.getText(sf)||'';const ok=disabled||onclick||/submit/.test(type);if(!ok)failures++;rows.push({file:cfg.file,route,label:label(n,sf),disabled,onclick,ok});}}
    ts.forEachChild(n,visit)} visit(sf);
 }
}
console.log('route,file,label,disabled,onClick,result');for(const r of rows)console.log([r.route,r.file,r.label,r.disabled,r.onclick,r.ok?'SOURCE_OK':'SOURCE_FAIL'].map(v=>`"${String(v).replaceAll('"','""')}"`).join(','));
console.error(`CONTROL_SOURCE_AUDIT total=${rows.length} failures=${failures}`);if(failures)process.exit(1);
