/** Small pure helpers for aviation API validation and provider normalization. */
export function normalizeAirport(row,country){
  const iata=String(row?.iata||"").toUpperCase(),icao=String(row?.icao||"").toUpperCase();
  const countryCode=String(row?.country_code||country||"").toUpperCase();
  if(countryCode!==country||!String(row?.name||"").trim()||(!/^[A-Z]{3}$/.test(iata)&&!/^[A-Z]{4}$/.test(icao)))return null;
  return {code:/^[A-Z]{3}$/.test(iata)?iata:icao,iata:/^[A-Z]{3}$/.test(iata)?iata:"",icao:/^[A-Z]{4}$/.test(icao)?icao:"",name:String(row.name).trim(),country:countryCode,city:String(row?.municipality||"").trim(),type:String(row?.type||""),timeZone:String(row?.time_zone||"")};
}
export function isValidOagDate(value){
  if(typeof value!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(value))return false;
  const [year,month,day]=value.split("-").map(Number);
  const parsed=new Date(Date.UTC(year,month-1,day));
  return parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day;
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

/** Normalize OAG Flight Info v2 records without inventing missing schedule fields. */
export function normalizeOagFlight(row){
  if(!row||typeof row!=="object")return null;
  const carrierCode=String(row.carrier?.iata||row.carrier?.icao||"").trim().toUpperCase();
  const numericFlight=String(row.flightNumber??"").trim();
  const departureAirport=String(row.departure?.airport?.iata||row.departure?.airport?.icao||"").trim().toUpperCase();
  const arrivalAirport=String(row.arrival?.airport?.iata||row.arrival?.airport?.icao||"").trim().toUpperCase();
  if(!carrierCode||!/^\d{1,4}$/.test(numericFlight)||!departureAirport||!arrivalAirport)return null;
  return {flightNumber:carrierCode+numericFlight,carrierCode,carrierName:String(row.carrier?.name||"").trim()||null,departureAirport,arrivalAirport,departureDate:String(row.departure?.date?.local||"").trim()||null,departureTime:String(row.departure?.time?.local||"").trim()||null,arrivalDate:String(row.arrival?.date?.local||"").trim()||null,arrivalTime:String(row.arrival?.time?.local||"").trim()||null,durationMinutes:Number.isFinite(Number(row.elapsedTime))?Number(row.elapsedTime):null,aircraftType:String(row.aircraftType?.iata||row.aircraftType?.icao||"").trim()||null,source:"OAG Flight Info v2"};
}
