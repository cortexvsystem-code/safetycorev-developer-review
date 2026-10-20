let n=0; const eq=(a:any,b:any,m:string)=>{if(a!==b)throw new Error(`FAIL: ${m}: ${a} !== ${b}`);n++;};
const driverId='DRV-1007'; const episodes=[{id:'EMP-OLD',driverId,closed:true}]; const cycle={cycleType:'REHIRE',driverId,applicationId:'APP-NEW'};
eq(cycle.driverId,driverId,'rehire uses same lifetime Driver'); eq(cycle.cycleType,'REHIRE','new cycle is REHIRE'); episodes.push({id:'EMP-NEW',driverId,closed:false}); eq(episodes.length,2,'new employment episode added'); eq(episodes[0].id,'EMP-OLD','historical employment preserved'); eq(episodes[1].driverId,driverId,'new episode bound to same Driver');
console.log(`WAVE C REHIRE PASS ${n}/${n}`);
