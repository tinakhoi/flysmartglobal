import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAirport, validateFlightLookup } from "../src/aviation.js";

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
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"12345",date:"2027-01-15"}),false);
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"123",date:"2027-02-30"}),false);
  assert.equal(validateFlightLookup({carrier:"AA",flightNumber:"123",date:"2027-01-15",origin:"LONDON"}),false);
});
