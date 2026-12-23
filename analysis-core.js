(function(root){
  'use strict';
  const aliases={'マタツボミ':'マダツボミ','トドクラー':'トドグラー','ダグドリオ':'ダグトリオ'};
  const ranks={unknown:0,none:0,small:1,medium:2,large:3};
  const modes=['normal','mixed'],gsdNames=['ピッピ','ピクシー','ピィ'];
  const islandOrder=['ワカクサ本島','シアンの砂浜','トープ洞窟','ウノハナ雪原','ラピスラズリ湖畔','ゴールド旧発電所','アンバー渓谷','ワカクサ本島EX','シアンの砂浜EX'];
  function sortIslands(names){return [...new Set(names)].sort((a,b)=>{let ai=islandOrder.indexOf(a),bi=islandOrder.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b,'ja')})}
  function wilson(hits,trials){
    // NIST/SEMATECH Wilson score interval for a proportion, at 95% confidence.
    if(!Number.isSafeInteger(trials)||trials<1||!Number.isSafeInteger(hits)||hits<0||hits>trials)return null;
    const z=1.959963984540054,z2=z*z,p=hits/trials,denominator=1+z2/trials,center=(p+z2/(2*trials))/denominator,half=z*Math.sqrt(p*(1-p)/trials+z2/(4*trials*trials))/denominator;
    return{low:hits===0?0:Math.max(0,center-half),high:hits===trials?1:Math.min(1,center+half)};
  }
  function rarityBounds(value){
    if(!value||value==='all')return null;
    if(/^[1-5]$/.test(value))return{min:Number(value),max:Number(value)};
    if(/^min[2-5]$/.test(value))return{min:Number(value.slice(3)),max:5};
    throw Error('寝顔レア度を確認してください。');
  }
  function canonical(value){let name=typeof value==='string'?value.trim().normalize('NFKC').replace(/\(/g,'（').replace(/\)/g,'）'):'';return aliases[name]||name}
  function dateValid(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;let d=new Date(value+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value}
  function offset(date,n){let d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
  function powerValue(value){if(typeof value==='string'){let digits=value.replace(/[,\s]/g,'');if(!/^\d+$/.test(digits))return null;value=Number(digits)}return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null}
  function makeSnapshot(data,master){
    if(!data||!Array.isArray(data.events))throw Error('ポケスリのバックアップJSONではありません。');
    let centers=new Set(),records=[],issues={invalidRows:0,invalidDates:0,duplicates:0},seen=new Set();
    data.events.forEach(e=>{if(dateValid(e?.pickup?.gsdCenter))centers.add(e.pickup.gsdCenter)});
    data.events.forEach((e,ei)=>{
      if(!e||!Array.isArray(e.days))return;
      let pickupRows=(Array.isArray(e.pickup?.pokemon)?e.pickup.pokemon:[]).filter(p=>p&&typeof p.name==='string'&&['small','medium','large'].includes(p.level)).map(p=>({name:canonical(p.name),level:p.level}));
      let pickupKnown=e.pickup?.status==='none'||e.pickup?.status==='set'||pickupRows.length>0;
      e.days.forEach((d,di)=>{
        if(!d||!Array.isArray(d.researches))return;
        if(!dateValid(d.date)){issues.invalidDates++;return}
        d.researches.slice(0,2).forEach((r,ri)=>{
          if(!r||typeof r!=='object')return;
          let pokemon=[],powerPokemon=[];
          for(const p of Array.isArray(r.pokemon)?r.pokemon:[]){
            if(!p||typeof p!=='object')continue;
            let name=canonical(p.name),count=p.count==null?1:Number(p.count);
            if(!name||!Number.isSafeInteger(count)||count<1||count>100000){issues.invalidRows++;continue}
            let stars=Array(6).fill(0),ratings=Array.isArray(p.rarities)?p.rarities:[];stars[0]=count;
            for(let i=0;i<Math.min(count,ratings.length);i++){let value=ratings[i];if(Number.isInteger(value)&&value>=1&&value<=5){stars[value]++;stars[0]--}}
            pokemon.push({name,count,stars,sleepType:master.typeMap[name]||p.sleepType||''});
            powerPokemon.push({name,count,rarities:ratings.slice(0,count),...(Array.isArray(p.sleepStyleIds)?{sleepStyleIds:p.sleepStyleIds.slice(0,count)}:{}),...(Array.isArray(p.powerSources)?{powerSources:p.powerSources.slice(0,count).map(s=>s==='incense'||s==='camp'?s:null)}:{})});
          }
          if(!pokemon.length||r.sleepType==='リサーチなし')return;
          let duplicateKey=d.date+'|'+ri,duplicate=seen.has(duplicateKey);if(duplicate)issues.duplicates++;seen.add(duplicateKey);
          let modeValue=Object.hasOwn(d,'encounterMode')?d.encounterMode:e.encounterMode;
          let incenseStatus=['none','used'].includes(r.pokemonIncense?.status)?r.pokemonIncense.status:'unknown';
          records.push({id:ei+':'+di+':'+ri,event:String(e.name||'イベント'),island:String(e.island||'島不明'),date:d.date,research:ri+1,sleepType:r.sleepType||'未確認',mode:modes.includes(modeValue)?modeValue:'unknown',power:powerValue(r.drowsyPower),pokemon,powerPokemon,pickupRows,pickupKnown,incense:incenseStatus,incensePokemon:canonical(r.pokemonIncense?.pokemon),duplicate});
        });
      });
    });
    return{records,centers:[...centers],issues};
  }
  function pickupLevel(record,target,centers){
    let level=record.pickupKnown?'none':'unknown';
    record.pickupRows.filter(p=>p.name===target).forEach(p=>{if(ranks[p.level]>ranks[level])level=p.level});
    if(gsdNames.includes(target))for(const center of centers){
      let gsdLevel=record.date===center?'large':[offset(center,-1),offset(center,1)].includes(record.date)?'medium':null;
      if(gsdLevel&&ranks[gsdLevel]>ranks[level])level=gsdLevel;
    }
    return level;
  }
  function sleepCategory(record,targetType){
    if(!targetType||!['うとうと','すやすや','ぐっすり','とくちょうなし','特徴なし'].includes(record.sleepType))return 'unknown';
    if(record.mode==='unknown')return 'unknown';
    let balanced=['とくちょうなし','特徴なし'].includes(record.sleepType),same=record.sleepType===targetType;
    if(record.mode==='normal')return balanced?'normalBalanced':same?'normalSame':'normalOther';
    return balanced?'mixedBalanced':same?'mixedSame':'mixedOther';
  }
  function analyze(snapshot,options,master){
    let target=canonical(options.target),targetType=master.typeMap[target]||snapshot.records.flatMap(r=>r.pokemon).find(p=>p.name===target)?.sleepType||'',width=Number(options.width);
    if(!target||!Number.isSafeInteger(width)||width<1)throw Error('ポケモンとパワー帯の幅を確認してください。');
    const minPower=options.minPower==null||options.minPower===''?null:powerValue(options.minPower),maxPower=options.maxPower==null||options.maxPower===''?null:powerValue(options.maxPower);
    if(options.minPower!=null&&options.minPower!==''&&minPower===null||options.maxPower!=null&&options.maxPower!==''&&maxPower===null||minPower!==null&&maxPower!==null&&minPower>maxPower)throw Error('ねむけパワーの範囲を確認してください。');
    let bins=new Map(),included=[],excluded={missingPower:0,normalOther:0},uncertain={mode:0,pickup:0,incense:0},totalStars=Array(6).fill(0);
    let rarity=rarityBounds(options.rarity);if(rarity)excluded.unknownRarity=0;
    for(const r of snapshot.records){
      let researchType=r.sleepType==='特徴なし'?'とくちょうなし':['うとうと','すやすや','ぐっすり','とくちょうなし'].includes(r.sleepType)?r.sleepType:'unknown';
      if(options.sleepType&&researchType!==options.sleepType)continue;
      if(options.island&&r.island!==options.island||options.research&&r.research!==Number(options.research))continue;
      if(options.from&&r.date<options.from||options.to&&r.date>options.to)continue;
      const category=sleepCategory(r,targetType),pu=pickupLevel(r,target,snapshot.centers);
      if(options.condition&&category!==options.condition||options.pickup&&(options.pickup==='any'?!['small','medium','large'].includes(pu):pu!==options.pickup)||options.incense&&r.incense!==options.incense)continue;
      if(category==='normalOther'){excluded.normalOther++;continue}
      if(r.power===null){excluded.missingPower++;continue}
      if(minPower!==null&&r.power<minPower||maxPower!==null&&r.power>maxPower)continue;
      let matches=r.pokemon.filter(p=>p.name===target),count=matches.reduce((n,p)=>n+p.count,0),stars=Array(6).fill(0);matches.forEach(p=>p.stars.forEach((n,i)=>stars[i]+=n));
      if(rarity){
        if(stars[0]){excluded.unknownRarity++;continue}
        stars=stars.map((n,i)=>i>=rarity.min&&i<=rarity.max?n:0);count=stars.reduce((sum,n)=>sum+n,0);
      }
      let index=Math.floor(r.power/width),bin=bins.get(index);
      if(!bin){bin={index,from:index*width,to:Math.min(Number.MAX_SAFE_INTEGER,(index+1)*width-1),trials:0,hits:0,count:0,stars:Array(6).fill(0),frequencies:new Map()};bins.set(index,bin)}
      bin.frequencies.set(count,(bin.frequencies.get(count)||0)+1);
      bin.trials++;bin.hits+=count>0?1:0;bin.count+=count;stars.forEach((n,i)=>{bin.stars[i]+=n;totalStars[i]+=n});
      uncertain.mode+=r.mode==='unknown'?1:0;uncertain.pickup+=pu==='unknown'?1:0;uncertain.incense+=r.incense==='unknown'?1:0;
      if(!options.summaryOnly)included.push({...r,count,stars,category,pickup:pu});
    }
    let rows=[...bins.values()].sort((a,b)=>a.index-b.index),frequencies=new Map(),trials=rows.reduce((n,b)=>n+b.trials,0),count=rows.reduce((n,b)=>n+b.count,0);
    rows.forEach(b=>{b.rate=b.hits/b.trials;b.mean=b.count/b.trials;b.ci=wilson(b.hits,b.trials);b.distribution=distributionRows(b.frequencies,b.trials);b.frequencies.forEach((n,k)=>frequencies.set(k,(frequencies.get(k)||0)+n));delete b.frequencies});
    let hits=rows.reduce((n,b)=>n+b.hits,0);
    return{target,targetType,bins:rows,records:included,excluded,uncertain,stars:totalStars,trials,hits,count,mean:trials?count/trials:0,ci:wilson(hits,trials),distribution:distributionRows(frequencies,trials)};
  }
  function distributionRows(frequencies,trials){
    let keys=[...new Set([0,1,2,...frequencies.keys()])].sort((a,b)=>a-b),max=keys[keys.length-1];
    if(max<=50)keys=Array.from({length:max+1},(_,i)=>i);
    return keys.map(count=>({count,researches:frequencies.get(count)||0,rate:trials?(frequencies.get(count)||0)/trials:0}));
  }
  function rank(snapshot,options,master){
    let names=[...new Set(snapshot.records.flatMap(r=>r.pokemon.map(p=>p.name)))],rows=[];
    for(const name of names){
      let result=analyze(snapshot,{...options,target:name,summaryOnly:true},master);
      if(result.count)rows.push({name,trials:result.trials,hits:result.hits,count:result.count,mean:result.mean,rate:result.hits/result.trials,uncertain:result.uncertain,ci:result.ci,excluded:result.excluded});
    }
    let sort=['mean','rate','count'].includes(options.sort)?options.sort:'mean';
    rows.sort((a,b)=>b[sort]-a[sort]||b.trials-a.trials||a.name.localeCompare(b.name,'ja'));return rows;
  }
  function audit(snapshot,options={}){
    const groups=new Map(),details=[];
    for(const r of snapshot.records){
      if(options.island&&r.island!==options.island||options.research&&r.research!==Number(options.research)||options.from&&r.date<options.from||options.to&&r.date>options.to)continue;
      let type=r.sleepType==='特徴なし'?'とくちょうなし':['うとうと','すやすや','ぐっすり','とくちょうなし'].includes(r.sleepType)?r.sleepType:'unknown';
      if(options.sleepType&&options.sleepType!==type)continue;
      let stars=r.pokemon.reduce((sum,p)=>sum+p.stars[0],0),missing={power:r.power===null,rarity:stars>0,pickup:!r.pickupKnown,mode:r.mode==='unknown',incense:r.incense==='unknown'||r.incense==='used'&&!r.incensePokemon};
      if(!groups.has(r.island))groups.set(r.island,{island:r.island,total:0,power:0,rarity:0,pickup:0,mode:0,incense:0,unknownStars:0});
      let group=groups.get(r.island);group.total++;group.unknownStars+=stars;Object.keys(missing).forEach(key=>group[key]+=missing[key]?1:0);
      if(Object.values(missing).some(Boolean))details.push({...r,missing,unknownStars:stars});
    }
    const order=sortIslands([...groups.keys()]);
    details.sort((a,b)=>b.date.localeCompare(a.date)||a.research-b.research||a.id.localeCompare(b.id));
    return{groups:order.map(name=>groups.get(name)),details,total:[...groups.values()].reduce((n,g)=>n+g.total,0)};
  }
  function encounters(snapshot,options,master){
    const target=canonical(options.target),rarity=rarityBounds(options.rarity),targetType=master.typeMap[target]||'',min=options.minPower==null||options.minPower===''?null:powerValue(options.minPower),max=options.maxPower==null||options.maxPower===''?null:powerValue(options.maxPower);
    if(options.minPower!=null&&options.minPower!==''&&min===null||options.maxPower!=null&&options.maxPower!==''&&max===null||min!==null&&max!==null&&min>max)throw Error('ねむけパワーの範囲を確認してください。');
    let rows=[];
    for(const r of snapshot.records){
      if(options.island&&r.island!==options.island||options.research&&r.research!==Number(options.research)||options.from&&r.date<options.from||options.to&&r.date>options.to)continue;
      let type=r.sleepType==='特徴なし'?'とくちょうなし':['うとうと','すやすや','ぐっすり','とくちょうなし'].includes(r.sleepType)?r.sleepType:'unknown';
      if(options.sleepType&&options.sleepType!==type)continue;
      let pickup=pickupLevel(r,target,snapshot.centers),category=sleepCategory(r,targetType);
      if(options.condition&&category!==options.condition||options.pickup&&(options.pickup==='any'?!['small','medium','large'].includes(pickup):options.pickup!==pickup)||options.incense&&options.incense!==r.incense)continue;
      if((min!==null||max!==null)&&r.power===null||min!==null&&r.power<min||max!==null&&r.power>max)continue;
      let matches=r.pokemon.filter(p=>p.name===target),stars=Array(6).fill(0);matches.forEach(p=>p.stars.forEach((n,i)=>stars[i]+=n));
      let count=stars.reduce((sum,n)=>sum+n,0),matched=rarity?stars.reduce((sum,n,i)=>sum+(i>=rarity.min&&i<=rarity.max?n:0),0):count;
      if(matched)rows.push({...r,count,matched,stars,pickup,category});
    }
    rows.sort((a,b)=>options.encounterSort==='date'?b.date.localeCompare(a.date)||a.research-b.research:(a.power??Infinity)-(b.power??Infinity)||b.date.localeCompare(a.date)||a.research-b.research);
    return rows;
  }
  const api={canonical,dateValid,makeSnapshot,pickupLevel,sleepCategory,analyze,rank,wilson,audit,islandOrder,sortIslands,encounters};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ResearchAnalysis=api;
})(typeof globalThis!=='undefined'?globalThis:this);
