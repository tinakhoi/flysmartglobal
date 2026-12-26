import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAirport, normalizeAirline, normalizeFlightAwareSchedule, isFlightAwareCommercialScheduleEnabled, validateFlightLookup } from "../src/aviation.js";

test("FreeAirportDB rows are normalized only when country and a real IATA/ICAO code match",()=>{
  assert.deepEqual(normalizeAirport({code:"KJFK",iata:"JFK",icao:"KJFK",name:"John F Kennedy International",country_code:"US",municipality:"New York"}, "US"),{
    code:"JFK",iata:"JFK",icao:"KJFK",name:"John F Kennedy International",country:"US",city:"New York",type:"",timeZone:""
  });
  assert.equal(normalizeAirport({name:"No code",country_code:"US"},"US"),null);
  assert.equal(normalizeAirport({name:"Wrong country",iata:"JFK",country_code:"CA"},"US"),null);
});
test("FlightByte lookup input rejects malformed carriers, numbers, calendar dates and origin codes",()=>{
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"123",date:"2027-01-15"}),true);
  assert.equal(validateFlightLookup({carrier:"A",flightNumber:"123",date:"2027-01-15"}),false);
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"12A/3",date:"2027-01-15"}),false);
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"123",date:"2027-02-30"}),false);
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"123",date:"2027-01-15",origin:"LONDON"}),false);
});

test("global airline directory normalizes active IATA/ICAO records and rejects invalid or inactive entries",()=>{
  assert.deepEqual(normalizeAirline({name:"Example Air",iata:"EA",icao:"EXA",country:"Exampleland",callsign:"EXAMPLE",active:true}),{name:"Example Air",iataCode:"EA",icaoCode:"EXA",country:"Exampleland",callsign:"EXAMPLE",active:true});
  assert.equal(normalizeAirline({name:"No codes",active:true}),null);
  assert.equal(normalizeAirline({name:"Defunct Air",iata:"DA",active:false}),null);
});

test("FlightAware scheduled arrivals are normalized only for the selected carrier and destination",()=>{
  const row={ident:"AB123",operator:"Example Air",operator_iata:"AB",operator_icao:"EXA",origin:{code_iata:"JFK",code_icao:"KJFK"},destination:{code_iata:"LHR",code_icao:"EGLL"},scheduled_out:"2027-01-02T08:00:00Z",scheduled_in:"2027-01-02T19:00:00Z"};
  assert.deepEqual(normalizeFlightAwareSchedule(row,"LHR","EXA"),{
    flightNumber:"AB123",departureAirport:"JFK",arrivalAirport:"LHR",departureTime:"2027-01-02T08:00:00Z",arrivalTime:"2027-01-02T19:00:00Z",airline:"Example Air",source:"FlightAware AeroAPI"
  });
  assert.equal(normalizeFlightAwareSchedule(row,"JFK","EXA"),null);
  assert.equal(normalizeFlightAwareSchedule(row,"LHR","ZZZ"),null);
});

test("FlightAware schedule integration remains disabled without explicit commercial B2C license confirmation",()=>{
  assert.equal(isFlightAwareCommercialScheduleEnabled({FLIGHTAWARE_API_KEY:"valid-api-key-123456",FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED:"true"}),true);
  assert.equal(isFlightAwareCommercialScheduleEnabled({FLIGHTAWARE_API_KEY:"valid-api-key-123456"}),false);
  assert.equal(isFlightAwareCommercialScheduleEnabled({FLIGHTAWARE_API_KEY:"valid-api-key-123456",FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED:"false"}),false);
  assert.equal(isFlightAwareCommercialScheduleEnabled({FLIGHTAWARE_API_KEY:"short",FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED:"true"}),false);
});
