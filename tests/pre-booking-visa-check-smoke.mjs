import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const widths = [320, 390, 768, 1365];
const browser = await chromium.launch({ headless: true });
try {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv", route => route.fulfill({status:200,contentType:"text/csv",body:"type,name,iso_country,iata_code,icao_code,municipality\nlarge_airport,Mexico City International Airport,MX,MEX,MMMX,Mexico City\nlarge_airport,John F Kennedy International Airport,US,JFK,KJFK,New York\nsmall_airport,Example Municipal Airfield,US,,KZZZ,Example Town\nlarge_airport,Toronto Pearson International Airport,CA,YYZ,CYYZ,Toronto\n"}));
    await page.route("https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat", route => route.fulfill({status:200,contentType:"text/plain",headers:{"access-control-allow-origin":"*"},body:'1,"Example Air",,AB,EXA,EXAMPLE,Exampleland,Y\n'}));
    const airportRequests=[],flightLookups=[];
    await page.route("**/api/aviation/airports**",route=>{
      const url=new URL(route.request().url()),country=url.searchParams.get("country"),offset=Number(url.searchParams.get("offset")||0);
      airportRequests.push({country,offset});
      const airports=[
        {code:"MEX",iata:"MEX",icao:"MMMX",name:"Mexico City International Airport",country:"MX",city:"Mexico City",type:"large_airport"},
        {code:"JFK",iata:"JFK",icao:"KJFK",name:"John F Kennedy International Airport",country:"US",city:"New York",type:"large_airport"},
        {code:"KZZZ",iata:"",icao:"KZZZ",name:"Example Municipal Airfield",country:"US",city:"Example Town",type:"small_airport"},
        {code:"YYZ",iata:"YYZ",icao:"CYYZ",name:"Toronto Pearson International Airport",country:"CA",city:"Toronto",type:"large_airport"}
      ].filter(item=>item.country===country);
      return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"AIRPORTS_LIVE",airports:airports.slice(offset,offset+100),total:airports.length,limit:100,offset,hasMore:false,license:"CC-BY-4.0"})});
    });
    let submittedPayload=null;
    await page.route("**/api/legal/sources", route => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, sources: [{ id: "sample-source" }] })
    }));
    await page.route("**/api/aviation/airlines**", route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"LIVE_AIRLINE_RESULTS",checkedAt:"2026-12-25T00:00:00Z",totalMatches:1,license:"ODbL-1.0",airlines:[{name:"Example Air",iataCode:"AB",icaoCode:"EXA",country:"Exampleland"},{name:"No IATA Air",iataCode:null,icaoCode:"NIA",country:"Exampleland"}]})}));
    await page.route("**/api/aviation/airport-arrivals**", route => {
      const url=new URL(route.request().url()),icao=url.searchParams.get("airlineIcao");
      const flight=icao?{flightNumber:"NIA123",departureAirport:"JFK",arrivalAirport:"MEX",departureTime:"10:00"}:{flightNumber:"AB123",departureAirport:"JFK",arrivalAirport:"MEX",departureTime:"09:00"};
      return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"LIVE_SCHEDULE_RESULTS",checkedAt:"2026-12-25T00:00:00Z",provider:"FlightAware AeroAPI",flights:[flight]})});
    });
    await page.route("**/api/aviation/flight-status**",route=>{
      const url=new URL(route.request().url());
      flightLookups.push({carrier:url.searchParams.get("carrier"),flightNumber:url.searchParams.get("flightNumber"),date:url.searchParams.get("date")});
      return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"FLIGHT_STATUS_LIVE",source:"FlightByte",checkedAt:"2026-12-26T00:00:00Z",flight:{ident:"AB123",status:"scheduled"}})});
    });
    await page.route("**/api/visa/document-types**",route=>{
      const issuer=new URL(route.request().url()).searchParams.get("issuer");
      const types=issuer==="US"?[{id:"visitor",name:"Standard Visitor",category:"tourist",method:"embassy",sourceUrl:"https://travel.state.gov/",sourceName:"U.S. Department of State",sourceType:"government"}]:[];
      return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:types.length?"COUNTRY_VISA_TYPES_AVAILABLE":"NO_COUNTRY_VISA_TYPES",issuerCountry:issuer,types,classification:"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED",attribution:"TravelRequirements.info CC BY 4.0"})});
    });
    await page.route("**/api/visa/check", route => {submittedPayload=route.request().postDataJSON();return route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ok:true,stored:false,visaEligibility:{status:"VERIFIED_RULE_REFERENCE_FOUND",entryOutcome:"visa_required",message:"Verified visa-required rule.",matches:[]},transitReadiness:{status:"NOT_PROVIDED",legs:[]},airlineBoardingReadiness:{status:"NOT_CHECKED",message:"Carrier rule unavailable.",matches:[]},borderEntryReadiness:{status:"NOT_YET_VERIFIED",message:"No border rule.",matches:[]},additionalNationalityAssessment:{passportNationality:"CA",visaEligibility:{status:"NOT_YET_VERIFIED",entryOutcome:"unknown",matches:[]},borderEntryReadiness:{status:"NOT_YET_VERIFIED"},notice:"Separate passport assessment."}})
    });});
    await page.route("**/api/visa/coverage", route => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ok:true,verifiedRuleCount:0,coverageStatus:"NO_VERIFIED_VISA_RULES_YET"})
    }));
    await page.route("**/api/visa/assistant", route => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ok:true,status:"ADVISORY_SOURCE_GROUNDED",answer:"Use the official source for current requirements.",sources:[{title:"Official source",sourceUrl:"https://www.gov.uk/"}]})
    }));
    const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
    assert.ok(response?.ok(), "homepage should load");
    await page.waitForSelector("#fsg-prebook-visa", { timeout: 10000 });
    await page.waitForSelector("#fsg-pv-open", { timeout: 10000 });

    // The floating AI launcher must never cover the Visa Requirements card.
    const overlap = await page.evaluate(async () => {
      const button = document.querySelector("#fsg-ai-button");
      const section = document.querySelector("#fsg-prebook-visa");
      if (!button || !section) throw new Error("AI launcher or Visa Requirements section is missing.");
      const a = button.getBoundingClientRect();
      const b = section.getBoundingClientRect();
      const targetSectionTop = a.top - Math.min(a.height, b.height) / 2;
      const targetScroll = Math.max(0, window.scrollY + b.top - targetSectionTop);
      window.scrollTo(0, targetScroll);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const buttonRect = button.getBoundingClientRect();
      const sectionRect = section.getBoundingClientRect();
      const intersects = buttonRect.left < sectionRect.right && buttonRect.right > sectionRect.left &&
        buttonRect.top < sectionRect.bottom && buttonRect.bottom > sectionRect.top;
      return {
        intersects,
        hidden: button.classList.contains("fsg-ai-visa-overlap") &&
          getComputedStyle(button).visibility === "hidden" &&
          getComputedStyle(button).pointerEvents === "none" &&
          button.getAttribute("aria-hidden") === "true" &&
          button.getAttribute("tabindex") === "-1",
        button: {top:buttonRect.top,bottom:buttonRect.bottom},
        section: {top:sectionRect.top,bottom:sectionRect.bottom}
      };
    });
    assert.equal(overlap.intersects, true, "test must place the AI launcher over the Visa Requirements card");
    assert.equal(overlap.hidden, true, "AI launcher must be hidden and non-interactive while it overlaps Visa Requirements: " + JSON.stringify(overlap));
    // Move the entire Visa Requirements card outside the viewport. Returning to page top
    // is not a valid "clear" state because the card may still intersect the fixed launcher.
    await page.evaluate(() => {
      const section = document.querySelector("#fsg-prebook-visa");
      window.scrollTo(0, section.offsetTop + section.offsetHeight + window.innerHeight);
    });
    await page.waitForFunction(() => {
      const button = document.querySelector("#fsg-ai-button");
      return button &&
        !button.classList.contains("fsg-ai-visa-overlap") &&
        button.getAttribute("aria-hidden") === "false" &&
        !button.hasAttribute("tabindex") &&
        getComputedStyle(button).pointerEvents !== "none";
    });


    const order = await page.evaluate(() => {
      const flight = document.querySelector("#flights");
      const banner = document.querySelector("#fsg-prebook-visa");
      return Boolean(flight && banner && banner.compareDocumentPosition(flight) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert.equal(order, true, "pre-booking check must appear before flight search");

    const widthCheck = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      viewport: innerWidth
    }));
    assert.ok(widthCheck.document <= width + 1 && widthCheck.body <= width + 1,
      "pre-booking entry point must not create horizontal overflow: " + JSON.stringify(widthCheck));

    await page.locator("#fsg-pv-open").click();
    await page.locator("#fsg-pv-form").waitFor();
    assert.equal(await page.locator("#fsg-pv-form").evaluate(form => form.checkValidity()), false, "required profile fields must be validated");
    await page.locator('#fsg-pv-form select[name="nationality"]').selectOption("VN");
    await page.locator('#fsg-pv-form select[name="passportType"]').selectOption("ordinary");
    await page.locator('#fsg-pv-form input[name="passportExpiry"]').fill("2030-06-30");
    await page.locator('#fsg-pv-form select[name="dualNationality"]').selectOption("CA");
    await page.locator('#fsg-pv-form select[name="purpose"]').selectOption("tourism");
    await page.locator('#fsg-pv-form input[name="stayDays"]').fill("14");
    await page.locator('#fsg-pv-form input[name="airlineSearch"]').fill("Example");
    await page.locator("#pv-search-airline").click();
    await page.waitForFunction(() => document.querySelector("#pv-airline-directory-status")?.textContent.includes("Global directory matches loaded"));
    await page.locator('#fsg-pv-form select[name="airlineCode"]').selectOption("AB");
    await page.locator('#fsg-pv-form select[name="transitMode"]').selectOption("landside");
    await page.locator('#fsg-pv-form select[name="destination"]').selectOption("MX");
    await page.locator('#fsg-pv-form select[name="destinationAirport"]').selectOption("MEX",{timeout:15000});
    await page.locator('#fsg-pv-form select[name="transitAirportCountry"]').selectOption("US");
    await page.waitForFunction(() => Array.from(document.querySelector('#fsg-pv-form select[name="transitAirport"]').options).some(option=>option.value==="KZZZ"));
    await page.locator('#fsg-pv-form select[name="transitAirport"]').selectOption("JFK",{timeout:15000});
    await page.locator("#pv-add-transit-stop").click();
    await page.locator('#pv-transit-stops .check select').nth(0).selectOption("landside");
    await page.locator('#fsg-pv-form select[name="transitMode"]').selectOption("airside");
    await page.locator('#fsg-pv-form select[name="transitAirportCountry"]').selectOption("CA");
    await page.locator('#fsg-pv-form select[name="transitAirport"]').selectOption("YYZ",{timeout:15000});
    await page.locator("#pv-add-transit-stop").click();
    await page.locator('#pv-transit-stops .check select').nth(1).selectOption("airside");
    await page.locator('#fsg-pv-form input[name="departureDate"]').fill("2027-04-10");
    await page.waitForFunction(()=>Array.from(document.querySelector('#fsg-pv-form select[name="scheduledFlightNumber"]').options).some(option=>option.value==="AB123"));
    const icaoScheduleResponse=page.waitForResponse(response=>response.url().includes("/api/aviation/airport-arrivals")&&new URL(response.url()).searchParams.get("airlineIcao")==="NIA");
    await page.locator('#fsg-pv-form select[name="airlineCode"]').selectOption("NIA");
    const icaoResponse=await icaoScheduleResponse;
    assert.equal(new URL(icaoResponse.url()).searchParams.get("airlineIcao"),"NIA","ICAO-only airlines must use the airlineIcao query parameter");
    await page.waitForFunction(()=>Array.from(document.querySelector("#fsg-pv-form select[name='scheduledFlightNumber']").options).some(option=>option.value==="NIA123"));
    const iataScheduleResponse=page.waitForResponse(response=>response.url().includes("/api/aviation/airport-arrivals")&&new URL(response.url()).searchParams.get("airline")==="AB");
    await page.locator('#fsg-pv-form select[name="airlineCode"]').selectOption("AB");
    await iataScheduleResponse;
    await page.locator('#fsg-pv-form select[name="scheduledFlightNumber"]').selectOption("AB123");
    await page.locator("#pv-verify-flight").click();
    await page.waitForFunction(()=>document.querySelector("#pv-flight-status")?.textContent.includes("FlightByte"));
    assert.deepEqual(flightLookups[0],{carrier:"AB",flightNumber:"123",date:"2027-04-10"},"known-flight lookup must split the selected IATA code from the flight number and use the travel date");
    await page.locator('#fsg-pv-form select[name="documentIssuer"]').selectOption("US");
    await page.waitForFunction(() => Array.from(document.querySelector('#fsg-pv-form select[name="documentCategoryDetail"]').options).some(option=>option.value==="Standard Visitor"));
    await page.locator('#fsg-pv-form select[name="documentCategory"]').selectOption("tourism");
    await page.locator('#fsg-pv-form select[name="documentCategoryDetail"]').selectOption("U.S. Green Card / permanent residence");
    assert.equal(await page.locator('#fsg-pv-form select[name="documentType"]').first().inputValue(),"permanent_residence","selecting a Green Card must classify it as permanent residence");
    await page.locator('#fsg-pv-form select[name="documentCategoryDetail"]').selectOption("Standard Visitor");
    await page.locator('#fsg-pv-form input[name="documentIssueDate"]').fill("2025-01-01");
    await page.locator('#fsg-pv-form input[name="documentExpiry"]').fill("2028-12-31");
    assert.match(await page.locator('#fsg-pv-form [data-validity-remaining]').first().textContent(),/days valid on planned departure|días de vigencia en la fecha de salida|Còn hiệu lực/i,"remaining document validity must be shown");
    await page.locator('#fsg-pv-form select[name="documentStatus"]').selectOption("valid");
    await page.locator('#fsg-pv-form select[name="documentEntries"]').selectOption("multiple");
    await page.locator('#fsg-pv-form input[name="documentEntriesAllowed"]').fill("3");
    await page.locator('#fsg-pv-form input[name="documentEntriesUsed"]').fill("1");
    await page.locator('#fsg-pv-form select[name="documentUsed"]').selectOption("yes");
    assert.match(await page.locator("#pv-docs-help").textContent(),/Add each document separately/);
    await page.locator("#pv-add-document").click();
    await page.locator('#fsg-pv-form select[name="documentIssuer"]').nth(1).selectOption("CA");
    await page.locator('#fsg-pv-form select[name="documentCategory"]').nth(1).selectOption("work");
    await page.locator('#fsg-pv-form select[name="documentStatus"]').nth(1).selectOption("valid");
    await page.locator("#pv-route input").nth(1).check();
    await page.locator("#pv-route input").nth(2).check();
    const invalidFields=await page.locator("#fsg-pv-form").evaluate(form=>Array.from(form.elements).filter(field=>field.willValidate&&!field.checkValidity()).map(field=>({name:field.name,value:field.value,validity:field.validity})));
    assert.deepEqual(invalidFields,[],"completed visa profile should pass native form validation");
    await page.locator("#pv-submit").click();
    await page.locator("#pv-result:not([hidden])").waitFor();
    await page.waitForFunction(() => document.querySelectorAll("#pv-status-grid article").length === 5);
    assert.equal(await page.locator("#pv-pending").textContent(), "NOT YET VERIFIED");
    assert.equal(submittedPayload.destinationAirportCode,"MEX");
    assert.equal(submittedPayload.additionalNationality,"CA");
    assert.equal(submittedPayload.documents[0].issuedOn,"2025-01-01");
    assert.equal(submittedPayload.documents[0].entriesAllowed,3);
    assert.equal(submittedPayload.documents[0].entriesUsed,1);
    assert.equal(submittedPayload.documents[0].documentStatus,"valid");
    assert.equal(submittedPayload.documents[0].visaCategory,"Standard Visitor");
    assert.equal(submittedPayload.documents[0].documentType,"visa");
    assert.ok(airportRequests.some(item=>item.country==="MX")&&airportRequests.some(item=>item.country==="US")&&airportRequests.some(item=>item.country==="CA"),"destination and transit airports must load through the FLYSMARTGLOBAL API");
    assert.equal(submittedPayload.documents.length,2,"multiple third-country visas and residence permits must be submitted");
    assert.equal(submittedPayload.documents[1].issuerCountry,"CA");
    assert.equal(submittedPayload.routeLegs.some(leg=>leg.countryCode==="US"&&leg.airportCode==="JFK"),true,"country-first transit airport must be included in route checks");
    assert.equal(submittedPayload.routeLegs.find(leg=>leg.countryCode==="US"&&leg.airportCode==="JFK").transitMode,"landside");
    assert.equal(submittedPayload.routeLegs.find(leg=>leg.countryCode==="CA"&&leg.airportCode==="YYZ").transitMode,"airside","each transit airport must preserve its own airside/landside mode");
    assert.equal(submittedPayload.airlineCode,"AB");
    assert.equal(submittedPayload.flightNumber,"AB123");
    assert.match(await page.locator("#pv-schedule-status").textContent(),/FlightAware AeroAPI/);
    assert.equal(await page.locator("#pv-status-grid article").count(), 5,
      "visa, transit, airline boarding, border and alternative-passport readiness must remain separate");
    assert.ok((await page.locator("#pv-status-grid").textContent()).includes("Visa required"), "verified visa-required rule must be explicit");
    await page.waitForFunction(() => document.querySelector("#pv-source-state")?.textContent.includes("1 curated official-source records"));
    await page.locator("#pv-ai-question").fill("What does the official immigration source say?");
    await page.locator("#pv-ai-ask").click();
    try {
      await page.waitForFunction(() => document.querySelector("#pv-ai-answer")?.textContent.includes("Use the official source"), { timeout: 10000 });
    } catch (error) {
      const answerText = await page.locator("#pv-ai-answer").textContent().catch(() => "");
      throw new Error("Pre-booking assistant answer did not render. Current answer: " + answerText + ". Browser errors: " + errors.join(" | "));
    }

    assert.match(await page.locator("#pv-source-state").textContent(), /1 curated official-source records/);
    const stored = await page.evaluate(() => Object.keys(localStorage).filter(key => /visa|passport/i.test(key)));
    assert.deepEqual(stored, [], "pre-booking intake must not persist passport or visa details");
    assert.equal(errors.length, 0, "no uncaught browser errors: " + errors.join(" | "));

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#fsg-prebook-dialog")?.classList.contains("open"));
    await page.waitForFunction(()=>typeof window.FSGSetLanguage==="function");
await page.evaluate(()=>window.FSGSetLanguage("vi",{navigate:false}));
    await page.waitForFunction(() => document.querySelector("#fsg-pv-title")?.textContent.includes("trước khi mua vé"));
    await page.locator("#fsg-pv-open").click();
    await page.locator("#fsg-pv-form-title").waitFor();
    assert.match(await page.locator("#fsg-pv-form-title").textContent(), /Bắt đầu kiểm tra/);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#fsg-prebook-dialog")?.classList.contains("open"));
    await page.close();
  }

  const failurePage = await browser.newPage();
  await failurePage.route("https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv", route => route.fulfill({status:200,contentType:"text/csv",body:"type,name,iso_country,iata_code,icao_code,municipality\nlarge_airport,Tokyo Haneda Airport,JP,HND,RJTT,Tokyo\n"}));
  await failurePage.route("https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat", route => route.fulfill({status:503,body:"Unavailable"}));
  await failurePage.route("**/api/aviation/airports**",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"AIRPORT_PROVIDER_UNAVAILABLE",airports:[]})}));
  await failurePage.route("**/api/aviation/airlines**",route=>route.fulfill({status:503,body:"Unavailable"}));
  await failurePage.route("**/api/legal/sources", route => route.fulfill({ status: 503, body: "Unavailable" }));
  await failurePage.route("**/api/visa/check", route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,stored:false,visaEligibility:{status:"NOT_YET_VERIFIED",message:"No rule.",matches:[]},transitReadiness:{status:"NOT_PROVIDED",legs:[]},airlineBoardingReadiness:{status:"NOT_CHECKED",message:"Not checked.",matches:[]},borderEntryReadiness:{status:"NOT_YET_VERIFIED",message:"No rule.",matches:[]}})}));
  await failurePage.route("**/api/visa/coverage", route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,verifiedRuleCount:0})}));

  await failurePage.goto(baseURL, { waitUntil: "domcontentloaded" });
  await failurePage.locator("#fsg-pv-open").click();
  await failurePage.locator('#fsg-pv-form select[name="nationality"]').selectOption("MX");
  await failurePage.locator('#fsg-pv-form select[name="passportType"]').selectOption("ordinary");
  await failurePage.locator('#fsg-pv-form select[name="destination"]').selectOption("JP");
  await failurePage.locator('#fsg-pv-form input[name="departureDate"]').fill("2027-05-12");
  await failurePage.locator("#pv-submit").click();
  await failurePage.locator("#pv-result:not([hidden])").waitFor();
  await failurePage.waitForFunction(() => document.querySelector("#pv-source-state")?.textContent.includes("catalogue is unavailable"));
  assert.match(await failurePage.locator("#pv-source-state").textContent(), /catalogue is unavailable/);
  assert.equal(await failurePage.locator("#pv-pending").textContent(), "NOT YET VERIFIED",
    "source failure must never create a positive eligibility result");
  await failurePage.close();
} finally {
  await browser.close();
}
