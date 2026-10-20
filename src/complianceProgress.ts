export type CompletionTone = 'complete'|'near'|'strong'|'attention'|'warning'|'critical'|'empty'|'na';

export type CompletionVisual = {
  percent: number | null;
  tone: CompletionTone;
  label: string;
  color: string;
  fill: string;
  solidGreen: boolean;
};

export function clampPercent(value:number){
  if(!Number.isFinite(value)) return 0;
  return Math.max(0,Math.min(100,Math.round(value)));
}

/**
 * SafetyCoreV completion color lock:
 * SOLID GREEN is reserved for exactly 100% complete/verified.
 * A 99% record may be very close, but it is not complete and therefore cannot render solid green.
 */
export function completionVisual(value:number|null|undefined):CompletionVisual{
  if(value===null||value===undefined||Number.isNaN(Number(value))){
    return {percent:null,tone:'na',label:'N/A',color:'#64748b',fill:'#94a3b8',solidGreen:false};
  }
  const percent=clampPercent(Number(value));
  if(percent===100)return {percent,tone:'complete',label:'Complete',color:'#166534',fill:'#16a34a',solidGreen:true};
  if(percent>=95)return {percent,tone:'near',label:'Near complete',color:'#166534',fill:'linear-gradient(90deg,#86efac 0%,#14b8a6 100%)',solidGreen:false};
  if(percent>=85)return {percent,tone:'strong',label:'Strong / incomplete',color:'#0e7490',fill:'#0891b2',solidGreen:false};
  if(percent>=70)return {percent,tone:'attention',label:'Attention',color:'#86198f',fill:'#c026d3',solidGreen:false};
  if(percent>=50)return {percent,tone:'warning',label:'Incomplete',color:'#92400e',fill:'#d97706',solidGreen:false};
  if(percent>0)return {percent,tone:'critical',label:'Critical gap',color:'#991b1b',fill:'#dc2626',solidGreen:false};
  return {percent,tone:'empty',label:'Not started',color:'#7f1d1d',fill:'#b91c1c',solidGreen:false};
}

export function averagePercent(values:number[]){
  if(!values.length)return 0;
  return clampPercent(values.reduce((sum,value)=>sum+clampPercent(value),0)/values.length);
}

export function weightedPercent(items:Array<{percent:number;weight?:number}>){
  const active=items.filter(item=>Number.isFinite(item.percent)&&(item.weight??1)>0);
  if(!active.length)return 0;
  const denominator=active.reduce((sum,item)=>sum+(item.weight??1),0);
  return clampPercent(active.reduce((sum,item)=>sum+clampPercent(item.percent)*(item.weight??1),0)/denominator);
}

export function priorityRank(input:{hardBlock?:boolean;oos?:boolean;expired?:boolean;overdue?:number;percent?:number;openActions?:number}){
  const percent=clampPercent(input.percent??100);
  return (input.hardBlock?100000:0)+(input.oos?90000:0)+(input.expired?70000:0)+Math.max(0,input.overdue??0)*1000+(100-percent)*100+Math.max(0,input.openActions??0);
}

export function completionStroke(value:number|null|undefined){
  const v=completionVisual(value);
  if(v.tone==='complete')return '#16a34a';
  if(v.tone==='near')return '#14b8a6';
  if(v.tone==='strong')return '#0891b2';
  if(v.tone==='attention')return '#c026d3';
  if(v.tone==='warning')return '#d97706';
  if(v.tone==='critical')return '#dc2626';
  if(v.tone==='empty')return '#b91c1c';
  return '#94a3b8';
}
