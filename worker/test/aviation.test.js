import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAirport, normalizeAirline, normalizeFlightAwareSchedule, isFlightAwareCommercialScheduleEnabled, validateFlightLookup, normalizeOagFlight, isValidOagDate } from "../src/aviation.js";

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

test("OAG Flight Info v2 records normalize scheduled flight instance fields and reject incomplete rows",()=>{
  const row={carrier:{iata:"AA",icao:"AAL",name:"Example Airlines"},flightNumber:123,departure:{airport:{iata:"JFK",icao:"KJFK"},date:{local:"2027-01-15"},time:{local:"08:30"}},arrival:{airport:{iata:"LHR",icao:"EGLL"},date:{local:"2027-01-15"},time:{local:"20:10"}},elapsedTime:460,aircraftType:{iata:"789"}};
  assert.deepEqual(normalizeOagFlight(row),{flightNumber:"AA123",carrierCode:"AA",carrierName:"Example Airlines",departureAirport:"JFK",arrivalAirport:"LHR",departureDate:"2027-01-15",departureTime:"08:30",arrivalDate:"2027-01-15",arrivalTime:"20:10",durationMinutes:460,aircraftType:"789",source:"OAG Flight Info v2"});
  assert.equal(normalizeOagFlight({...row,flightNumber:null}),null);
  assert.equal(normalizeOagFlight({...row,departure:{airport:{},date:{},time:{}}}),null);
});

test("OAG date validation accepts real ISO dates and rejects malformed or impossible dates",()=>{
  assert.equal(isValidOagDate("2027-01-15"),true);
  assert.equal(isValidOagDate("2027-02-30"),false);
  assert.equal(isValidOagDate("2027-2-05"),false);
  assert.equal(isValidOagDate("not-a-date"),false);
});
