import {GROQ_URL,GROQ_MODEL,freePilotEnabled,buildGroqPayload,parseGroqReply,groqErrorStatus} from "./groq.ts";
function ok(v:boolean,reason:string){if(!v)throw Error(reason)}
Deno.test("Groq free backend is explicitly selected and cannot override endpoint",()=>{
  ok(!freePilotEnabled(undefined),"missing backend");
  ok(!freePilotEnabled("openai"),"paid backend");
  ok(!freePilotEnabled("GROQ"),"case sensitive selection");
  ok(freePilotEnabled("groq"),"free backend");
  ok(GROQ_URL==="https://api.groq.com/openai/v1/chat/completions","fixed endpoint");
  ok(GROQ_MODEL==="openai/gpt-oss-20b","named model");
});
Deno.test("Provider prompt has bounded output and no learner identity",()=>{
 const p=buildGroqPayload("coding-software-development",1,"Explain a loop");
 ok(p.model===GROQ_MODEL && p.max_completion_tokens===450,"bounded output");
 ok(p.messages.length===2 && p.messages[1].content==="Explain a loop","question");
 ok(p.messages[0].content.includes("have not received"),"curriculum honesty");
 ok(!JSON.stringify(p).includes("guardian_contact"),"no personal fields");
});
Deno.test("Only valid Groq completion text is returned",()=>{
 ok(parseGroqReply({choices:[{message:{content:"  Loops repeat instructions.  "}}]})==="Loops repeat instructions.","trim");
 ok(parseGroqReply({choices:[{message:{content:null}}]})==="","null content");
 ok(parseGroqReply({})==="","missing");
 ok(parseGroqReply(null)==="","null");
});
Deno.test("429 overload is distinguishable from provider outages",()=>{
 ok(groqErrorStatus(429)===429,"rate limited");
 ok(groqErrorStatus(401)===503,"invalid key");
 ok(groqErrorStatus(500)===503,"outage");
});
