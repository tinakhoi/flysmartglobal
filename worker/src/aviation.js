/** Small pure helpers for aviation API validation and provider normalization. */
export function normalizeAirport(row,country){
  const iata=String(row?.iata||"").toUpperCase(),icao=String(row?.icao||"").toUpperCase();
  const countryCode=String(row?.country_code||country||"").toUpperCase();
  if(countryCode!==country||!String(row?.name||"").trim()||(!/^[A-Z]{3}$/.test(iata)&&!/^[A-Z]{4}$/.test(icao)))return null;
  return {code:/^[A-Z]{3}$/.test(iata)?iata:icao,iata:/^[A-Z]{3}$/.test(iata)?iata:"",icao:/^[A-Z]{4}$/.test(icao)?icao:"",name:String(row.name).trim(),country:countryCode,city:String(row?.municipality||"").trim(),type:String(row?.type||""),timeZone:String(row?.time_zone||"")};
}
export function validateFlightLookup({carrier,flightNumber,date,origin}){
  if(!/^[A-Z0-9]{2,3}$/.test(String(carrier||"").toUpperCase())||!/^[0-9]{1,5}[A-Z]?$/.test(String(flightNumber||"").toUpperCase())||!/^\d{4}-\d{2}-\d{2}$/.test(String(date||""))||(origin&&!/^[A-Z]{3}$/.test(String(origin).toUpperCase())))return false;
  const parsed=new Date(date+"T00:00:00Z");
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date;
}

export function normalizeAirline(row){
  if(!row||typeof row!=="object"||row.active===false)return null;
  const iata=String(row.iata||"").trim().toUpperCase(),icao=String(row.icao||"").trim().toUpperCase();
  const name=String(row.name||row.airline||"").trim(),country=String(row.country||"").trim();
  if(!name||(!/^[A-Z0-9]{2}$/.test(iata)&&!/^[A-Z]{3}$/.test(icao)))return null;
  return {name,iataCode:/^[A-Z0-9]{2}$/.test(iata)?iata:null,icaoCode:/^[A-Z]{3}$/.test(icao)?icao:null,country,callsign:String(row.callsign||"").trim(),active:row.active!==false};
}
