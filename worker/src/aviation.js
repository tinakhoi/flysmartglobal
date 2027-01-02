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



/** OAG Flight Info v2 provider helpers. The subscription key is server-side only. */
export function isOagSubscriptionConfigured(env){
  return typeof env?.OAG_SUBSCRIPTION_KEY==="string" && env.OAG_SUBSCRIPTION_KEY.trim().length>=16;
}

/**
 * OAG evaluation/subscription credentials do not grant public redistribution rights.
 * Public schedule responses require an explicit rights approval reference configured
 * by the project owner after the OAG contract permits redistribution.
 */
export function isOagPublicRedistributionApproved(env){
  return env?.OAG_PUBLIC_REDISTRIBUTION_APPROVED==="true" &&
    typeof env?.OAG_PUBLIC_REDISTRIBUTION_LICENSE_ID==="string" &&
    env.OAG_PUBLIC_REDISTRIBUTION_LICENSE_ID.trim().length>=4;
}

function oagLocalDateTime(direction){
  const date=String(direction?.date?.local||direction?.date?.utc||"").trim();
  const time=String(direction?.time?.local||direction?.time?.utc||"").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&/^\d{2}:\d{2}/.test(time)?date+"T"+time.slice(0,8):null;
}

export function normalizeOagFlightInfo(row,expectedArrival){
  if(!row||typeof row!=="object")return null;
  const carrier=row.carrier||row.carrierCode||{};
  const iata=String(carrier.iata||"").trim().toUpperCase();
  const icao=String(carrier.icao||"").trim().toUpperCase();
  const flightNumber=String(row.flightNumber??"").trim();
  const suffix=String(row.serviceSuffix||"").trim().toUpperCase();
  const designator=(/^[A-Z0-9]{2}$/.test(iata)?iata:/^[A-Z]{3}$/.test(icao)?icao:"")+flightNumber+suffix;
  const departure=row.departure||{},arrival=row.arrival||{};
  const origin=String(departure.airport?.iata||departure.airport?.icao||"").trim().toUpperCase();
  const destination=String(arrival.airport?.iata||arrival.airport?.icao||"").trim().toUpperCase();
  if(!/^([A-Z0-9]{2}|[A-Z]{3})\d{1,4}[A-Z]?$/.test(designator)||!origin||!destination)return null;
  if(expectedArrival&&destination!==String(expectedArrival).trim().toUpperCase()&&String(arrival.airport?.icao||"").trim().toUpperCase()!==String(expectedArrival).trim().toUpperCase())return null;
  const departureTime=oagLocalDateTime(departure),arrivalTime=oagLocalDateTime(arrival);
  if(!departureTime||!arrivalTime)return null;
  return {
    flightNumber:designator,
    departureAirport:origin,
    arrivalAirport:destination,
    departureTime,
    arrivalTime,
    airline:String(carrier.name||row.carrierName||"").trim(),
    source:"OAG Flight Info API",
    scheduleInstanceKey:typeof row.scheduleInstanceKey==="string"?row.scheduleInstanceKey:null
  };
}
