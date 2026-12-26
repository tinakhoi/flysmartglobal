export function dateKeyInZone(date,timezone){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return values.year+"-"+values.month+"-"+values.day;
}
export function zonedDateStartUtc(dateKey,timezone){
  const [year,month,day]=dateKey.split("-").map(Number);
  const target=Date.UTC(year,month-1,day);
  let guess=target;
  const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  for(let attempt=0;attempt<4;attempt++){
    const parts=Object.fromEntries(formatter.formatToParts(new Date(guess)).map(part=>[part.type,part.value]));
    const represented=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute),Number(parts.second));
    const correction=target-represented;
    if(correction===0)break;
    guess+=correction;
  }
  return new Date(guess).toISOString();
}
export function reportPeriodBuckets(from,to,groupBy,timezone){
  const parse=value=>{const [y,m,d]=value.split("-").map(Number);return new Date(Date.UTC(y,m-1,d));};
  const key=date=>date.toISOString().slice(0,10);
  const addDays=(date,n)=>new Date(date.getTime()+n*86400000);
  const start=parse(from),end=parse(to);
  let cursor=new Date(start);
  if(groupBy==="weekly"){const offset=(cursor.getUTCDay()+6)%7;cursor=addDays(cursor,-offset);}
  else if(groupBy==="monthly")cursor=new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth(),1));
  else if(groupBy==="yearly")cursor=new Date(Date.UTC(cursor.getUTCFullYear(),0,1));
  const buckets=[];
  while(cursor<=end&&buckets.length<401){
    const next=groupBy==="daily"?addDays(cursor,1):groupBy==="weekly"?addDays(cursor,7):groupBy==="monthly"?new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth()+1,1)):new Date(Date.UTC(cursor.getUTCFullYear()+1,0,1));
    const bucketStart=cursor<start?start:cursor;
    const bucketEnd=next>addDays(end,1)?addDays(end,1):next;
    const label=groupBy==="monthly"?key(cursor).slice(0,7):groupBy==="yearly"?String(cursor.getUTCFullYear()):key(cursor);
    buckets.push({period:label,start:zonedDateStartUtc(key(bucketStart),timezone),end:zonedDateStartUtc(key(bucketEnd),timezone)});
    cursor=next;
  }
  return buckets;
}
