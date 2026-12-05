// Tambo Study Partner — JWT-verified gateway, deployed but fail-closed until reviewed activation.
// Requires HTTPS inference host, exact hostname allowlist, quota RPCs and server-only secrets.
// No raw provider keys or shared tokens should appear in the browser or GitHub.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const ORIGIN = "https://tinuolaknowledge.vercel.app";
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body), {
  status, headers: {...cors, "Content-Type":"application/json; charset=utf-8",
    "Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
});
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0,max) : "";
Deno.serve(async req => {
  if(req.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
  if(req.method !== "POST") return reply({error:"Method not allowed"},405);
  const origin=req.headers.get("Origin");
  if(origin && origin !== ORIGIN) return reply({error:"Origin not allowed"},403);
  const len=Number(req.headers.get("content-length")||0);
  if(len>10000) return reply({error:"Request is too large"},413);
  const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token || token.length>6000) return reply({error:"Student sign-in required"},401);
  const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_ANON_KEY");
  if(!url||!key) return reply({error:"Authentication unavailable"},503);
  const db=createClient(url,key,{
    global:{headers:{Authorization:"Bearer "+token}},
    auth:{persistSession:false,autoRefreshToken:false}
  });
  const {data:auth,error:authErr}=await db.auth.getUser(token);
  if(authErr||!auth.user) return reply({error:"Student session expired"},401);
  const {data:p,error:pe}=await db.from("tkz_profiles").select("role,approval_status,guardian_approval_recorded").eq("id",auth.user.id).single();
  if(pe || p?.role!=="learner" || p.approval_status!=="approved" || p.guardian_approval_recorded!==true)
    return reply({error:"Approved learner and guardian permission required"},403);
  let input:Record<string,unknown>;
  try {
    const raw = await req.text();
    if(raw.length > 10000) return reply({error:"Request is too large"},413);
    const parsed:unknown=JSON.parse(raw);
    if(!parsed || typeof parsed!=="object" || Array.isArray(parsed))
      return reply({error:"Expected a JSON object"},400);
    input=parsed as Record<string,unknown>;
  } catch {return reply({error:"Invalid JSON"},400);}
  const question=clean(input.question,901);
  const week=input.week;
  if(question.length<2||question.length>900||typeof week!=="number"||!Number.isInteger(week)||week<1||week>12)
    return reply({error:"Provide a question (2–900 characters) and week 1–12"},400);
  // Students may have more than one self-enrolled TKZ course. Never accept a
  // course solely because the browser supplies it: verify their enrollment.
  const selected=clean(input.courseId,80);
  if(!/^[a-z][a-z0-9-]{2,79}$/.test(selected))
    return reply({error:"Select a valid enrolled TKZ course"},400);
  const {data:enrollment,error:ee}=await db.from("tkz_enrollments")
    .select("course_id").eq("user_id",auth.user.id)
    .eq("course_id",selected).maybeSingle();
  if(ee||!enrollment)
    return reply({error:"You must enroll in this TKZ course before asking Tambo"},403);
  // Deliberate manual release gate: secrets alone must never activate access.
  // An explicit server-side switch is required after production security review.
  if(Deno.env.get("TAMBO_STUDENT_AI_ENABLED")!=="true")
    return reply({error:"School-hosted tutor is not yet activated"},503);
  const assigned=enrollment.course_id;
  const target=Deno.env.get("TAMBO_INFERENCE_URL");
  const trustedHost=Deno.env.get("TAMBO_INFERENCE_HOST");
  const shared=Deno.env.get("TAMBO_INFERENCE_TOKEN");
  if(!target||!trustedHost||!shared||shared.length<32) return reply({error:"School-hosted tutor is not yet activated"},503);
  let endpoint:URL;
  try{
    endpoint=new URL(target);
    if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||
       endpoint.pathname!=="/infer"||endpoint.port!==""||!endpoint.hostname||
       !/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(trustedHost)||endpoint.hostname!==trustedHost||
       endpoint.hostname==="localhost"||
       endpoint.hostname.endsWith(".localhost")||endpoint.hostname.endsWith(".local")||
       endpoint.hostname==="127.0.0.1"||endpoint.hostname==="0.0.0.0")
      throw Error("Invalid endpoint");
  }catch{return reply({error:"School inference configuration requires review"},503);}
  // Reserve an attempt. Server-only finalization refunds worker errors/busy.
  // These RPCs must first be installed and security-audited in staging.
  const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!serviceKey) return reply({error:"School tutor quota service is not configured"},503);
  const admin=createClient(url,serviceKey,{
    auth:{persistSession:false,autoRefreshToken:false}
  });
  const {data:reservation,error:reserveErr}=await db.rpc(
    "tkz_tutor_reserve_quota",{p_course_id:assigned}
  );
  if(reserveErr || typeof reservation!=="string"){
    const msg=reserveErr?.message||"";
    if(msg.includes("Daily Tambo Study Partner limit"))
      return reply({error:"Daily TKZ question limit reached"},429);
    if(msg.includes("Tutor access denied"))
      return reply({error:"Course permission has changed. Please contact your instructor."},403);
    return reply({error:"Student usage reservation is temporarily unavailable"},503);
  }

  let succeeded=false;
  let resultBody:unknown={error:"The school AI server could not complete the request"};
  let status=503;
  try{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),55000);
    let upstream:Response;
    try{
      upstream=await fetch(endpoint.toString(),{
        method:"POST",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+shared},
        body:JSON.stringify({courseId:assigned,week,question}),
        signal:controller.signal,
        redirect:"error"
      });
    }finally{clearTimeout(timer);}
    if(upstream.status===429){
      resultBody={error:"Tambo is handling other lessons. Please try again shortly"};
      status=429;
    }else if(!upstream.ok){
      resultBody={error:"The school AI server is not ready. Please try later"};
    }else{
      const result=await upstream.json();
      const answer=clean(result.answer,5000);
      if(answer){
        succeeded=true;
        status=200;
        resultBody={answer,courseId:assigned,week,truncated:result.truncated===true};
      }else resultBody={error:"No answer was returned by the school AI"};
    }
  }catch{
    resultBody={error:"The school AI server could not complete the request"};
  }
  // Fail closed: a successfully generated answer must be accounted for before
  // returning it. If finalization fails, no answer is delivered.
  const {data:finalized,error:finishErr}=await admin.rpc("tkz_tutor_finish_quota",{
    p_reservation_id:reservation,p_success:succeeded
  });
  if(finishErr || finalized!==true)
    return reply({error:"Tutor accounting needs attention. Contact your instructor."},503);
  return reply(resultBody,status);
});
