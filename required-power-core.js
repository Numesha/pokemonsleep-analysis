(function(root){
 'use strict';
 const normalIslands=['ワカクサ本島','シアンの砂浜','トープ洞窟','ウノハナ雪原','ラピスラズリ湖畔','ゴールド旧発電所','アンバー渓谷'];
 function source(value){return value==='incense'||value==='camp'?value:null}
 function sources(p){return Array.from({length:Math.max(0,Math.floor(Number(p.count)||0))},(_,i)=>source(p.powerSources?.[i]))}
 const dittoIds=new Set(['322','323','324','325','326','327','371','623','858']);
 function styleIds(p){return Array.from({length:Math.max(0,Math.floor(Number(p.count)||0))},(_,i)=>p.name==='メタモン'&&p.rarities?.[i]===4&&dittoIds.has(String(p.sleepStyleIds?.[i]))?String(p.sleepStyleIds[i]):null)}
 function power(value){if(typeof value==='string'){if(!value.trim())return null;value=Number(value.replace(/[,\s]/g,''))}return Number.isSafeInteger(value)&&value>=0?value:null}
 function lookup(data,name,rarity,island,styleId){
  let group=normalIslands.includes(island)?0:island==='ワカクサ本島EX'?1:island==='シアンの砂浜EX'?2:-1;
  if(group<0||!Number.isInteger(rarity)||rarity<1||rarity>5)return null;
  const selected=name==='メタモン'&&rarity===4&&dittoIds.has(String(styleId))?data?.dittoStyles?.[String(styleId)]:null;
  const value=selected?selected.powers?.[group]:data?.entries?.[name]?.[rarity]?.[group];
  return Array.isArray(value)&&power(value[0])!==null?{value:value[0],estimated:value[1]===1}:null;
 }
 function calculate(data,pokemon,island,researchPower){
  const rows=[];let sum=0,known=0,unknown=0,excluded=0,estimated=false;
  for(const[pindex,p]of (pokemon||[]).entries()){
   const count=Number(p.count);if(!Number.isSafeInteger(count)||count<1)continue;
   const marks=sources(p),styles=styleIds(p);
   for(let slot=0;slot<count;slot++){
    const rarity=Number.isInteger(p.rarities?.[slot])&&p.rarities[slot]>=1&&p.rarities[slot]<=5?p.rarities[slot]:null;
    const styleId=styles[slot],found=lookup(data,p.name,rarity,island,styleId),mark=marks[slot];
    rows.push({name:p.name,pindex,slot,rarity,styleId,styleName:styleId?data?.dittoStyles?.[styleId]?.name||'':null,source:mark,power:found?.value??null,estimated:found?.estimated||false});
    if(mark){excluded++;continue}if(!found){unknown++;continue}sum+=found.value;known++;estimated||=found.estimated;
   }
  }
  const total=power(researchPower),safe=Number.isSafeInteger(sum);
  return{rows,sum:safe?sum:null,known,unknown,excluded,estimated,researchPower:total,difference:safe&&(known>0||rows.length>0&&unknown===0)&&total!==null?total-sum:null,partial:unknown>0};
 }
 const api={source,sources,styleIds,power,lookup,calculate};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RequiredPower=api;
})(typeof globalThis!=='undefined'?globalThis:this);
