import { averagePercent, clampPercent, completionVisual, priorityRank } from '../src/complianceProgress';
import { dqBreakdownForScore, voeEmployersFor, hosBreakdownForScore, scoreReconciles, rankUrgency } from '../src/managedSafetyLogic';

let passed=0;
const failures:string[]=[];
function check(name:string,condition:boolean){
  if(condition){passed+=1;console.log(`PASS  ${String(passed).padStart(3,'0')}  ${name}`)}
  else{failures.push(name);console.error(`FAIL       ${name}`)}
}

// 01-16: strict completion color lock across representative bands.
const visualCases:[number,string][]=[
  [0,'empty'],[1,'critical'],[25,'critical'],[49,'critical'],[50,'warning'],[60,'warning'],[69,'warning'],[70,'attention'],
  [75,'attention'],[84,'attention'],[85,'strong'],[90,'strong'],[94,'strong'],[95,'near'],[99,'near'],[100,'complete']
];
for(const [value,tone] of visualCases){
  const v=completionVisual(value);
  check(`Completion ${value}% uses ${tone} and solid green only if exactly 100`,v.tone===tone&&v.solidGreen===(value===100));
}

// 17-40: DQ summaries reconcile to their exact component percentages.
const dqScores=[71,86,89,92,96,97,99,100];
for(const score of dqScores){
  const parts=dqBreakdownForScore(score);
  check(`DQ ${score}% has 10 explicit component requirements`,parts.length===10);
  check(`DQ ${score}% component arithmetic reconciles to summary`,scoreReconciles(score,parts));
  check(`DQ ${score}% components remain inside 0-100`,parts.every(p=>p.percent>=0&&p.percent<=100));
}

// 41-48: VOE rollups reconcile to employer-level workflow scores.
const voeScores=[25,50,56,75,85,90,95,100];
for(const score of voeScores){
  const employers=voeEmployersFor('DRV-3014',score);
  check(`VOE ${score}% reconciles to employer-level percentages`,averagePercent(employers.map(e=>e.percent))===score);
}

// 49-52: user's 56% VOE example: four employers, three initiated, two responses, exact 56 rollup.
const voe56=voeEmployersFor('DRV-3014',56);
check('VOE 56% contains four applicable employers',voe56.length===4);
check('VOE 56% has three employers initiated',voe56.filter(e=>e.attempts>0).length===3);
check('VOE 56% has two employer responses received/reviewing',voe56.filter(e=>e.responses>0).length===2);
check('VOE 56% employer scores are 100 / 100 / 25 / 0',JSON.stringify(voe56.map(e=>e.percent))===JSON.stringify([100,100,25,0]));

// 53-73: HOS summaries reconcile to five exact controls.
const hosScores=[86,91,96,97,98,99,100];
for(const score of hosScores){
  const parts=hosBreakdownForScore(score);
  check(`HOS ${score}% has five explicit controls`,parts.length===5);
  check(`HOS ${score}% control arithmetic reconciles to summary`,averagePercent(parts.map(p=>p.percent))===score);
  check(`HOS ${score}% controls remain inside 0-100`,parts.every(p=>p.percent>=0&&p.percent<=100));
}

// 74-85: urgency is risk/obligation driven, not decorative-score driven.
const baseline=priorityRank({percent:90,openActions:1});
const lower=priorityRank({percent:80,openActions:1});
const hard=priorityRank({hardBlock:true,percent:99,openActions:0});
const oos=priorityRank({oos:true,percent:100,openActions:0});
const expired=priorityRank({expired:true,percent:100,openActions:0});
const overdue=priorityRank({percent:100,overdue:5,openActions:0});
check('Lower incomplete percentage increases urgency',lower>baseline);
check('Hard block outranks ordinary incomplete work',hard>lower);
check('OOS outranks ordinary incomplete work',oos>lower);
check('Expired requirement outranks ordinary incomplete work',expired>lower);
check('Five overdue days increases urgency over fully current record',overdue>priorityRank({percent:100}));
check('Additional open actions increase urgency',priorityRank({percent:90,openActions:8})>baseline);
check('100% without blockers has zero percentage penalty',priorityRank({percent:100})===0);
check('99% still carries an incomplete penalty',priorityRank({percent:99})>0);
check('Hard block at 100% remains urgent',priorityRank({hardBlock:true,percent:100})>priorityRank({percent:50}));
check('OOS at 100% remains urgent',priorityRank({oos:true,percent:100})>priorityRank({percent:50}));
check('Expired at 100% remains urgent',priorityRank({expired:true,percent:100})>priorityRank({percent:50}));
check('Overdue count is monotonic',priorityRank({overdue:10,percent:100})>priorityRank({overdue:1,percent:100}));

// 86-90: shared percent math.
check('Average 100/100/25/0 rounds to 56',averagePercent([100,100,25,0])===56);
check('Average of all 100 is 100',averagePercent([100,100,100])===100);
check('Empty average is zero',averagePercent([])===0);
check('Clamp prevents values above 100',clampPercent(145)===100);
check('Clamp prevents values below zero',clampPercent(-12)===0);

// 91-95: portfolio urgency sorting.
const ranked=rankUrgency([
  {id:'routine',percent:95,openActions:1},
  {id:'blocked',percent:99,hardBlock:true},
  {id:'low-score',percent:70,openActions:2},
  {id:'expired',percent:100,expired:true},
  {id:'oos',percent:100,oos:true},
] as Array<{id:string;percent:number;openActions?:number;hardBlock?:boolean;expired?:boolean;oos?:boolean}>);
check('Urgency ranking puts hard block first',ranked[0].id==='blocked');
check('Urgency ranking puts OOS before normal work',ranked.findIndex(r=>r.id==='oos')<ranked.findIndex(r=>r.id==='low-score'));
check('Urgency ranking puts expired before normal work',ranked.findIndex(r=>r.id==='expired')<ranked.findIndex(r=>r.id==='low-score'));
check('Urgency ranking puts 70% before routine 95%',ranked.findIndex(r=>r.id==='low-score')<ranked.findIndex(r=>r.id==='routine'));
check('Routine 95% remains last in this urgency set',ranked[ranked.length-1].id==='routine');

// 96-100: exact boundary behavior around the green rule.
check('94% is not green',completionVisual(94).tone==='strong'&&!completionVisual(94).solidGreen);
check('95% is near-complete, not solid green',completionVisual(95).tone==='near'&&!completionVisual(95).solidGreen);
check('98% is near-complete, not solid green',completionVisual(98).tone==='near'&&!completionVisual(98).solidGreen);
check('99% is near-complete, not solid green',completionVisual(99).tone==='near'&&!completionVisual(99).solidGreen);
check('100% alone is solid green',completionVisual(100).tone==='complete'&&completionVisual(100).solidGreen);

if(passed!==100||failures.length){
  console.error(`\n${passed}/100 managed-safety domain scenarios passed.`);
  if(failures.length)console.error(`Failures: ${failures.join('; ')}`);
  throw new Error('Managed-safety domain simulation failed');
}
console.log(`\n100/100 managed-safety domain scenarios passed.`);
console.log('NOTE: This is an executable domain/business-rule simulation using the same progress/DQ/VOE/HOS logic imported by the UI. It is not a browser E2E claim.');
