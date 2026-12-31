/** Small pure helpers for aviation API validation and provider normalization. */
export function normalizeAirport(row,country){
  const iata=String(row?.iata||"").toUpperCase(),icao=String(row?.icao||"").toUpperCase();
  const countryCode=String(row?.country_code||country||"").toUpperCase();
  if(countryCode!==country||!String(row?.name||"").trim()||(!/^[A-Z]{3}$/.test(iata)&&!/^[A-Z]{4}$/.test(icao)))return null;
  return {code:/^[A-Z]{3}$/.test(iata)?iata:icao,iata:/^[A-Z]{3}$/.test(iata)?iata:"",icao:/^[A-Z]{4}$/.test(icao)?icao:"",name:String(row.name).trim(),country:countryCode,city:String(row?.municipality||"").trim(),type:String(row?.type||""),timeZone:String(row?.time_zone||"")};
}
export function validateFlightLookup({carrier,flightNumber,date,origin}){
  if(!/^[A-Z0-9]{2,3}$/.test(String(carrier||"").toUpperCase())||!/^[0-9]{1,4}[A-Z]?$/.test(String(flightNumber||"").toUpperCase())||!/^\d{4}-\d{2}-\d{2}$/.test(String(date||""))||(origin&&!/^[A-Z]{3}$/.test(String(origin).toUpperCase())))return false;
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

export function normalizeFlightAwareSchedule(row,airport,airline){
  if(!row||typeof row!=="object")return null;
  const ident=String(row.ident||"").trim().toUpperCase();
  const iata=String(row.operator_iata||"").trim().toUpperCase();
  const icao=String(row.operator_icao||"").trim().toUpperCase();
  const destinationIata=String(row.destination?.code_iata||row.destination?.code||"").trim().toUpperCase();
  const destinationIcao=String(row.destination?.code_icao||"").trim().toUpperCase();
  const expectedAirport=String(airport||"").trim().toUpperCase();
  const expectedAirline=String(airline||"").trim().toUpperCase();
  const codeMatch=(iata&&iata===expectedAirline)||(icao&&icao===expectedAirline)||(!iata&&!icao&&ident.startsWith(expectedAirline));
  const airportMatch=!expectedAirport||destinationIata===expectedAirport||destinationIcao===expectedAirport;
  const flightNumber=ident||((iata||expectedAirline)+String(row.flight_number||""));
  if(!codeMatch||!airportMatch||!flightNumber||!/^([A-Z0-9]{2,3})[0-9]{1,5}[A-Z]?$/.test(flightNumber))return null;
  return {
    flightNumber,
    departureAirport:String(row.origin?.code_iata||row.origin?.code_icao||row.origin?.code||"").toUpperCase(),
    arrivalAirport:destinationIata||destinationIcao||expectedAirport,
    departureTime:row.scheduled_out||null,
    arrivalTime:row.scheduled_in||null,
    airline:String(row.operator||row.operator_name||"").trim(),
    source:"FlightAware AeroAPI"
  };
}

export function isFlightAwareCommercialScheduleEnabled(env){
  return Boolean(
    typeof env?.FLIGHTAWARE_API_KEY==="string" &&
    env.FLIGHTAWARE_API_KEY.trim().length>=16 &&
    env.FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED==="true"
  );
}


function shiftIsoDate(value,days){
  const date=new Date(value+"T00:00:00Z");
  if(!Number.isFinite(date.getTime()))return null;
  date.setUTCDate(date.getUTCDate()+days);
  return date.toISOString().slice(0,10);
}

export function normalizeOagSchedule(row,{airport,airline,airlineIcao,departureDate,arrivalDate}={}){
  if(!row||typeof row!=="object"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(departureDate||"")))return null;
  const iata=String(row.carrierCode?.iata||"").trim().toUpperCase();
  const icao=String(row.carrierCode?.icao||"").trim().toUpperCase();
  const expectedIata=String(airline||"").trim().toUpperCase();
  const expectedIcao=String(airlineIcao||"").trim().toUpperCase();
  if((expectedIata&&iata!==expectedIata)||(expectedIcao&&icao!==expectedIcao)||(!expectedIata&&!expectedIcao))return null;
  const arrivalAirport=String(row.arrival?.airport?.iata||"").trim().toUpperCase();
  const departureAirport=String(row.departure?.airport?.iata||"").trim().toUpperCase();
  if(!/^[A-Z]{3}$/.test(arrivalAirport)||arrivalAirport!==String(airport||"").trim().toUpperCase()||! /^[A-Z]{3}$/.test(departureAirport))return null;
  const start=String(row.effectivePeriod?.startDate||"");
  const end=String(row.effectivePeriod?.endDate||"");
  if((start&&departureDate<start)||(end&&departureDate>end))return null;
  const dayNames=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const weekday=dayNames[new Date(departureDate+"T00:00:00Z").getUTCDay()];
  if(Array.isArray(row.legDaysOfOperation)&&row.legDaysOfOperation.length&&!row.legDaysOfOperation.map(x=>String(x).toLowerCase()).includes(weekday))return null;
  const interval=Number.isInteger(row.arrivalIntervalDays)?row.arrivalIntervalDays:0;
  const actualArrivalDate=shiftIsoDate(departureDate,interval);
  if(!actualArrivalDate||actualArrivalDate!==arrivalDate)return null;
  const number=String(row.flightNumber??"").trim();
  if(!/^\\d{1,4}$/.test(number)||!/^([A-Z0-9]{2,3})$/.test(iata||icao))return null;
  const flightNumber=(iata||icao)+number+String(row.serviceSuffix||"").trim().toUpperCase();
  const departureLocalTime=String(row.departure?.passengerLocalTime||"").trim();
  const arrivalLocalTime=String(row.arrival?.passengerLocalTime||"").trim();
  if(!/^\\d{2}:\\d{2}$/.test(departureLocalTime)||!/^\\d{2}:\\d{2}$/.test(arrivalLocalTime))return null;
  return {flightNumber,departureAirport,arrivalAirport,departureTime:departureDate+"T"+departureLocalTime,arrivalTime:actualArrivalDate+"T"+arrivalLocalTime,departureLocalTime,arrivalLocalTime,airline:String(row.carrierName||iata||icao).trim(),source:"OAG Schedules API",scheduleFingerprint:String(row.oagFingerprint||"")||null,scheduleType:"published_schedule",timesAreLocal:true};
}
