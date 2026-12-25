/* FLYSMARTGLOBAL Step 5.1 — evidence-backed visa and transit rule evaluation.
 * Only human-verified, currently effective rules are considered.
 * A match is a source-backed reference, never a guarantee of boarding or admission.
 * Traveler inputs are processed in memory and are not persisted.
 */
const ISO2 = /^[A-Z]{2}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const AIRPORT = /^[A-Z0-9]{3,4}$/;
const TYPES = new Set(["ordinary","diplomatic","official","refugee","other"]);
const PURPOSES = new Set(["tourism","business","study","work","transit","other"]);
const DOC_TYPES = new Set(["visa","residence_permit","permanent_residence","other"]);
const ROUTE_MODES = new Set(["airside","landside","unknown"]);
const bool = value => value === true || value === 1;
function validDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
}
function iso2(value, optional=false) {
  if (optional && (value == null || value === "")) return "";
  return typeof value === "string" && ISO2.test(value.toUpperCase()) ? value.toUpperCase() : null;
}
export function validateVisaCheckInput(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {ok:false,error:"Enter a valid travel profile."};
  const nationality=iso2(raw.passportNationality), destination=iso2(raw.destinationCountry), residence=iso2(raw.residenceCountry,true);
  const passportType=String(raw.passportType||"");
  const purpose=String(raw.purpose||"");
  const departureDate=raw.departureDate;
  const stayDays=raw.stayDays==null?null:Number(raw.stayDays);
  if (!nationality || !destination || residence===null) return {ok:false,error:"Use valid two-letter country codes for nationality, residence and destination."};
  if (!TYPES.has(passportType) || !PURPOSES.has(purpose) || !validDate(departureDate)) return {ok:false,error:"Choose a supported passport type and travel purpose, and enter a valid departure date."};
  if (stayDays!==null && (!Number.isInteger(stayDays)||stayDays<1||stayDays>730)) return {ok:false,error:"Planned stay must be between 1 and 730 days."};
  const documents=Array.isArray(raw.documents)?raw.documents:[];
  if (documents.length>10) return {ok:false,error:"Enter no more than 10 existing visa or residence-permit records."};
  const cleanDocs=[];
  for (const doc of documents) {
    if (!doc || typeof doc!=="object") return {ok:false,error:"Invalid third-country document description."};
    const issuer=iso2(doc.issuerCountry), type=String(doc.documentType||""), category=String(doc.visaCategory||"").trim().slice(0,80);
    if (!issuer || !DOC_TYPES.has(type) || !category || (doc.validUntil&&!validDate(doc.validUntil))) return {ok:false,error:"A third-country document needs an issuing country, document type, category and valid expiry date."};
    cleanDocs.push({issuerCountry:issuer,documentType:type,visaCategory:category,validUntil:doc.validUntil||null,entryCount:["single","multiple","unknown"].includes(doc.entryCount)?doc.entryCount:"unknown",used:typeof doc.used==="boolean"?doc.used:null});
  }
  const legs=Array.isArray(raw.routeLegs)?raw.routeLegs:[];
  if(legs.length>12)return {ok:false,error:"A route can contain up to 12 transit legs."};
  const cleanLegs=[];
  for(const leg of legs){
    const country=iso2(leg?.countryCode), mode=String(leg?.transitMode||"unknown");
    const airport=leg?.airportCode?String(leg.airportCode).toUpperCase():"";
    if(!country||!ROUTE_MODES.has(mode)||(airport&&!AIRPORT.test(airport)))return {ok:false,error:"Each transit leg needs a valid country, optional airport code and transit mode."};
    cleanLegs.push({countryCode:country,airportCode:airport,transitMode:mode,separateTicket:leg.separateTicket===true,selfTransfer:leg.selfTransfer===true,baggageRecheck:leg.baggageRecheck===true,airportChange:leg.airportChange===true,overnight:leg.overnight===true});
  }
  const airlineCode=raw.airlineCode?String(raw.airlineCode).trim().toUpperCase():"";
  if(airlineCode&&!/^[A-Z0-9]{2,3}$/.test(airlineCode))return {ok:false,error:"Enter a valid airline code, or leave it blank."};
  return {ok:true,value:{passportNationality:nationality,passportType,residenceCountry:residence,destinationCountry:destination,purpose,departureDate,stayDays,documents:cleanDocs,routeLegs:cleanLegs,airlineCode}};
}
async function rulesFor(env, type, profile, destination, extra={}) {
  const rows=await env.DB.prepare(
    "SELECT id,rule_version,rule_type,passport_nationality,passport_type,residence_country,destination_country,purpose,recognition_basis,recognized_issuer,recognized_document_type,visa_category,minimum_remaining_validity_days,entry_count_condition,must_be_used,transit_airport,transit_mode,airline_code,separate_ticket_allowed,self_transfer_allowed,baggage_recheck_allowed,airport_change_allowed,overnight_allowed,maximum_stay_days,effective_from,effective_to,source_url,source_published_at,last_verified_at,summary,conditions_json FROM visa_rules WHERE status='verified' AND rule_type=? AND destination_country=? AND passport_nationality IN (?, '*') AND passport_type IN (?, '*') AND residence_country IN (?, '*') AND purpose IN (?, '*') AND effective_from<=? AND (effective_to IS NULL OR effective_to>=?) ORDER BY rule_version DESC LIMIT 100"
  ).bind(type,destination,profile.passportNationality,profile.passportType,profile.residenceCountry||"*",profile.purpose,profile.departureDate,profile.departureDate).all();
  return (rows.results||[]).filter(rule=>{
    if(rule.transit_airport&&rule.transit_airport!=="*"&&rule.transit_airport!==extra.airportCode)return false;
    if(rule.transit_mode&&rule.transit_mode!=="*"&&rule.transit_mode!==extra.transitMode)return false;
    if(rule.airline_code&&rule.airline_code!=="*"&&rule.airline_code!==profile.airlineCode)return false;
    if(rule.maximum_stay_days&&profile.stayDays&&profile.stayDays>rule.maximum_stay_days)return false;
    for(const [field,condition] of [["separateTicket","separate_ticket_allowed"],["selfTransfer","self_transfer_allowed"],["baggageRecheck","baggage_recheck_allowed"],["airportChange","airport_change_allowed"],["overnight","overnight_allowed"]]){
      if(extra[field]===true&&rule[condition]===0)return false;
    }
    if(rule.recognition_basis==="third_country_visa"||rule.recognition_basis==="residence_permit"){
      const typeNeeded=rule.recognition_basis==="residence_permit"?"residence_permit":rule.recognized_document_type;
      const doc=profile.documents.find(d=>(rule.recognized_issuer==="*"||d.issuerCountry===rule.recognized_issuer)&&(typeNeeded==="*"||d.documentType===typeNeeded)&&(rule.visa_category==="*"||d.visaCategory===rule.visa_category));
      if(!doc)return false;
      if(rule.minimum_remaining_validity_days!==null&&rule.minimum_remaining_validity_days!==undefined){
        if(!doc.validUntil)return false;
        const remaining=Math.floor((Date.parse(doc.validUntil+"T00:00:00Z")-Date.parse(profile.departureDate+"T00:00:00Z"))/86400000);
        if(remaining<rule.minimum_remaining_validity_days)return false;
      }
      if(rule.must_be_used!==null&&rule.must_be_used!==undefined&&doc.used!==Boolean(rule.must_be_used))return false;
      if(rule.entry_count_condition==="multiple"&&doc.entryCount!=="multiple")return false;
      if(rule.entry_count_condition==="single"&&doc.entryCount!=="single")return false;
    }
    return true;
  });
}
function publicRule(rule) {
  return {ruleId:rule.id,version:rule.rule_version,ruleType:rule.rule_type,summary:rule.summary,sourceUrl:rule.source_url,sourcePublishedAt:rule.source_published_at,lastVerifiedAt:rule.last_verified_at,effectiveFrom:rule.effective_from,effectiveTo:rule.effective_to,maximumStayDays:rule.maximum_stay_days};
}
function section(matches, missingReason) {
  return matches.length
    ? {status:"VERIFIED_RULE_REFERENCE_FOUND",decision:"REVIEW_REQUIRED",message:"A human-verified rule reference matches the submitted fields. Review its conditions and confirm with the issuing authority before travel.",matches:matches.slice(0,8).map(publicRule)}
    : {status:"NOT_YET_VERIFIED",decision:"NO_DECISION",message:missingReason,matches:[]};
}
export async function checkVisaReadiness(env, raw) {
  const validated=validateVisaCheckInput(raw);
  if(!validated.ok)return {ok:false,error:validated.error,status:400};
  const p=validated.value;
  const [entry,recognition,border,airline]=await Promise.all([
    rulesFor(env,"entry",p,p.destinationCountry),
    rulesFor(env,"third_country_recognition",p,p.destinationCountry),
    rulesFor(env,"border_entry",p,p.destinationCountry),
    p.airlineCode?rulesFor(env,"airline_boarding",p,p.destinationCountry):Promise.resolve([])
  ]);
  const visaMatches=[...entry,...recognition];
  const transitResults=await Promise.all(p.routeLegs.map(async leg=>{
    const matches=await rulesFor(env,"transit",p,leg.countryCode,leg);
    return {countryCode:leg.countryCode,airportCode:leg.airportCode||null,...section(matches,"No exact verified transit rule is available for this transit country, airport and route condition.")};
  }));
  return {
    ok:true,checkedAt:new Date().toISOString(),stored:false,
    profileScope:{passportNationality:p.passportNationality,passportType:p.passportType,residenceCountry:p.residenceCountry||null,destinationCountry:p.destinationCountry,purpose:p.purpose,departureDate:p.departureDate},
    visaEligibility:section(visaMatches,"No exact verified visa or third-country-document recognition rule is available for this nationality, passport type, destination, purpose and date."),
    transitReadiness:transitResults.length?{status:transitResults.every(x=>x.status==="VERIFIED_RULE_REFERENCE_FOUND")?"VERIFIED_RULE_REFERENCES_FOUND":"NOT_YET_VERIFIED",legs:transitResults}:{status:"NOT_PROVIDED",legs:[]},
    airlineBoardingReadiness:p.airlineCode?section(airline,"No verified airline document rule is available for this carrier and itinerary."):{status:"NOT_CHECKED",message:"Enter the operating airline code to check for an approved carrier rule.",matches:[]},
    borderEntryReadiness:section(border,"No exact verified border-entry rule is available for this profile and travel date."),
    warnings:["A rule reference is not a visa approval, boarding authorization or guarantee of admission.","Airline and border decisions remain with the carrier and competent authorities.","No passport number, document image or identity document was requested; this check was not saved."]
  };
}
export async function getVisaRuleCoverage(env) {
  const rows=await env.DB.prepare("SELECT rule_type,COUNT(*) AS rule_count,COUNT(DISTINCT destination_country) AS destination_count,MAX(last_verified_at) AS last_verified_at FROM visa_rules WHERE status='verified' AND effective_from<=date('now') AND (effective_to IS NULL OR effective_to>=date('now')) GROUP BY rule_type ORDER BY rule_type").all();
  const total=(rows.results||[]).reduce((sum,row)=>sum+Number(row.rule_count||0),0);
  return {ok:true,verifiedRuleCount:total,ruleTypes:rows.results||[],coverageStatus:total?"LIMITED_VERIFIED_RULE_COVERAGE":"NO_VERIFIED_VISA_RULES_YET",note:"Coverage is limited to the exact jurisdictions and conditions represented by published rules. An empty or unmatched result is NOT YET VERIFIED, never visa-free or safe."};
}
