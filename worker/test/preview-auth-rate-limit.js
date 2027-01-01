export function isRegistrationThrottleResponse(status, data) {
  return status === 429 &&
    /too many registration attempts\. try again later\.?/i.test(String(data?.error || ""));
}

export function isD1DailyReadQuotaResponse(status, data) {
  return status === 503 && data?.code === "D1_DAILY_ROW_READ_LIMIT";
}
