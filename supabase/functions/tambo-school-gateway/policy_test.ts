import { studentAIEnabled, trustedInferenceEndpoint, quotaErrorResponse } from "./policy.ts";
function expect(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}
Deno.test("student release gate defaults off; only exact true enables", () => {
  for(const value of [undefined,"","false","TRUE","1"," true","true "]) {
    expect(!studentAIEnabled(value), "Must reject "+String(value));
  }
  expect(studentAIEnabled("true"), "Explicit true should enable");
});
Deno.test("inference hostname must match reviewed HTTPS endpoint", () => {
  const host="tambo-ai.school.example";
  expect(trustedInferenceEndpoint("https://"+host+"/infer",host)?.hostname===host,"Valid host rejected");
  for(const url of [
    "http://"+host+"/infer",
    "https://evil.example/infer",
    "https://"+host+":1234/infer",
    "https://user:pass@"+host+"/infer",
    "https://"+host+"/infer?debug=1",
    "https://"+host+"/infer#frag",
    "https://"+host+"/admin",
    "https://"+host+".evil.example/infer",
    "https://127.0.0.1/infer",
    "https://[::1]/infer",
  ]) {
    expect(trustedInferenceEndpoint(url,host)===null,"Must reject: "+url);
  }
  for(const hostAttempt of ["localhost","localhost.local","127.0.0.1","169.254.169.254","0.0.0.0","something.local"]) {
    expect(trustedInferenceEndpoint("https://"+hostAttempt+"/infer",hostAttempt)===null,"Must reject unsafe host "+hostAttempt);
  }
});
Deno.test("error classification never calls backend faults a quota exceed", () => {
  expect(quotaErrorResponse("Daily Tambo Study Partner limit reached").status===429,"Daily cap");
  expect(quotaErrorResponse("Tutor access denied for this learner or course").status===403,"Revoked access");
  expect(quotaErrorResponse("unexpected database outage").status===503,"Database outage");
  expect(quotaErrorResponse(undefined).status===503,"Undefined error");
});
