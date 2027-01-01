export function isRegistrationThrottleResponse(status, data) {
  return status === 429 &&
    /too many registration attempts\. try again later\.?/i.test(String(data?.error || ""));
}
