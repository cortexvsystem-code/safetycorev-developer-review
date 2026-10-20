declare const process: { exitCode?: number };
import { assessApplicationReadiness, sanitizeApplicationDraft, type ApplicationDraftPayload } from '../src/applicationReadiness';

const AS_OF = new Date('2026-09-06T12:00:00Z');
let pass=0, fail=0;
function check(name:string, ok:boolean, detail='') { if(ok){pass++;console.log(`PASS | ${name}${detail?` | ${detail}`:''}`)} else {fail++;console.error(`FAIL | ${name}${detail?` | ${detail}`:''}`)} }
function fixture():ApplicationDraftPayload {
  return sanitizeApplicationDraft({
    driverId:'DRV-TEST',applicationId:'APP-TEST',lastSection:'review',completed:[],submitted:false,signedName:'Test Driver',signedAt:'',
    fields:{firstName:'Test',lastName:'Driver',dob:'1990-01-01',cdlState:'TX',cdlNumber:'TX123456',licenseClass:'A',cdlExpiration:'2028-01-01',phone:'(202-555-4200',email:'review-14gkbyd@example.invalid',address:'1 Test Way',city:'Hidalgo',state:'TX',zip:'78557',cmvHistory10Attest:'Yes',yearsTractor:'5',equipmentExperience:'Reefer',teamWilling:'No',noAccidents:'Yes',noViolations:'Yes',licenseAction:'No',daDisclosure:'No',sapDisclosure:'No',authPrevEmployer:'Yes',authMvr:'Yes',authPsp:'Yes',clearinghouseAck:'Yes',authContact:'Yes',eSignConsent:'Yes',certifyTruth:'Yes'},
    residences:[{id:'R1',address:'1 Test Way',city:'Hidalgo',state:'TX',zip:'78557',from:'2023-01',to:'Present'}],
    employers:[{id:'E1',company:'Test Carrier',address:'2 Yard Rd',start:'2023-01',end:'Present',position:'Driver',reason:'Current'}],
    accidents:[],violations:[],documents:[],evidence:[
      {documentId:'DOC-F',kind:'CDL_FRONT',authority:'SERVER',status:'UPLOADED'},
      {documentId:'DOC-B',kind:'CDL_BACK',authority:'SERVER',status:'VERIFIED'}
    ]
  });
}
const full=fixture();
let r=assessApplicationReadiness(full,{asOf:AS_OF,protectedSsnVerified:false});
check('E10 H0 data reaches exactly 100',r.data.percent===100&&r.data.complete,`data=${r.data.percent}`);
check('H0 broad complete remains false',r.broadComplete===false&&r.submission.status==='H1_LOCKED');
check('Evidence authoritative server state ready',r.evidence.ready&&r.evidence.percent===100);
check('Protected SSN remains truthful pending',!r.protectedSsn.ready&&r.protectedSsn.status==='PROTECTED_CAPTURE_PENDING');
check('Certification readiness present but H1 locked',r.submission.certificationReady&&!r.submission.ready);

const ninetyNine=fixture(); ninetyNine.fields.authContact='No';
r=assessApplicationReadiness(ninetyNine,{asOf:AS_OF});
check('E2 99 percent is NOT complete',r.data.percent===99&&!r.data.complete,`data=${r.data.percent}`);

const critical=fixture(); critical.fields.authPrevEmployer='No';
r=assessApplicationReadiness(critical,{asOf:AS_OF});
check('E3 critical blocker prevents complete',!r.data.complete&&r.criticalBlockers.some(x=>x.code==='DUE_PROCESS_NOTICE'));

const residenceGap=fixture(); residenceGap.residences=[{id:'R1',address:'1 Test Way',city:'Hidalgo',state:'TX',zip:'78557',from:'2026-01',to:'Present'}];
r=assessApplicationReadiness(residenceGap,{asOf:AS_OF});
check('E4 residence gap detected',r.missing.some(x=>x.code==='RESIDENCE_36_MONTH_COVERAGE'));

const employmentGap=fixture(); employmentGap.employers=[{id:'E1',company:'Test Carrier',address:'2 Yard Rd',start:'2026-01',end:'Present',position:'Driver',reason:'Current'}];
r=assessApplicationReadiness(employmentGap,{asOf:AS_OF});
check('E5 employment gap detected',r.missing.some(x=>x.code==='EMPLOYMENT_36_MONTH_COVERAGE'));

const localEvidence=fixture(); localEvidence.evidence=[{kind:'CDL_FRONT',displayName:'front.jpg',authority:'BROWSER_LOCAL',status:'SELECTED_LOCAL'},{kind:'CDL_BACK',displayName:'back.jpg',authority:'BROWSER_LOCAL',status:'SELECTED_LOCAL'}];localEvidence.fields.cdlFrontName='front.jpg';localEvidence.fields.cdlBackName='back.jpg';
r=assessApplicationReadiness(localEvidence,{asOf:AS_OF});
check('E6/F local evidence does not count authoritative',!r.evidence.ready&&r.evidence.status==='STORAGE_PENDING');

const noCert=fixture(); noCert.fields.certifyTruth='No';noCert.signedName='';
r=assessApplicationReadiness(noCert,{asOf:AS_OF});
check('E8 certification/signature readiness pending',!r.submission.certificationReady&&r.submission.missing.some(x=>x.code==='CERTIFICATION_SIGNATURE_READINESS'));

const malicious:any=fixture();malicious.submitted=true;malicious.fields.ssn='111-22-3333';malicious.fields.nested='safe';malicious.employers=[...malicious.employers,{id:'X',company:'OTHER ACTIVITY — test',start:'2024-01',end:'2024-02',position:'Other',reason:'test',social_security_number:'999-88-7777',nested:{SSN:'123456789',ok:'yes'}}];
const sanitized:any=sanitizeApplicationDraft(malicious);
check('P0-A malicious submitted=true forced false',sanitized.submitted===false);
const serialized=JSON.stringify(sanitized).toLowerCase();
check('G5 recursive protected SSN keys stripped',!serialized.includes('111-22-3333')&&!serialized.includes('999-88-7777')&&!serialized.includes('123456789')&&!serialized.includes('social_security')&&!serialized.includes('"ssn"'));

let malformed=false;try{sanitizeApplicationDraft('not-an-object' as any)}catch{malformed=true}
check('Malformed draft shape rejected',malformed);

const blank=assessApplicationReadiness(sanitizeApplicationDraft({}),{asOf:AS_OF});
check('E1 blank is incomplete',blank.data.percent===0&&!blank.data.complete,`data=${blank.data.percent}`);

console.log(`TOTAL | PASS=${pass} FAIL=${fail}`); process.exitCode=fail?1:0;
