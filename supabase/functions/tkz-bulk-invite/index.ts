import { createClient } from "npm:@supabase/supabase-js@2.120.0";
const origin="https://tinuolaknowledge.vercel.app";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
  try {
    const url=Deno.env.get("SUPABASE_URL")!;
    const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!token)return reply(401,{error:"Authentication required"});
    const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError}=await admin.auth.getUser(token);
    if(authError||!auth.user)return reply(401,{error:"Invalid session"});
    const {data:profile,error:profileError}=await admin.from("tkz_profiles").select("role,approval_status").eq("id",auth.user.id).single();
    if(profileError||profile?.role!=="admin"||profile.approval_status!=="approved")return reply(403,{error:"Approved administrator required"});
    const raw=await req.text();
    if(raw.length>30000)return reply(413,{error:"Batch too large"});
    let body;try{body=JSON.parse(raw)}catch{return reply(400,{error:"Invalid JSON"})}
    if(!Array.isArray(body.students)||body.students.length<1||body.students.length>20)return reply(400,{error:"Provide 1–20 students"});
    const rows=body.students.map((s: any)=>({name:typeof s?.name==="string"?s.name.trim():"",email:typeof s?.email==="string"?s.email.trim().toLowerCase():"",className:typeof s?.className==="string"?s.className.toUpperCase().replace(/[.\s]/g,""):"",ownsLaptop:s?.ownsLaptop===true}));
    const counts=new Map<string,number>();for(const row of rows)counts.set(row.email,(counts.get(row.email)||0)+1);
    const results=[];
    for(const row of rows){
      let reason="";
      if(row.name.length<2||row.name.length>80)reason="Invalid name";
      else if(row.email.length>254||!/^([^\s@]+)@([^\s@]+)\.([^\s@]+)$/.test(row.email))reason="Invalid email";
      else if(!/^(JSS3|SS[123])[AB]?$/.test(row.className)||!row.ownsLaptop)reason="Not eligible";
      else if(counts.get(row.email)!>1)reason="Repeated email in batch";
      if(reason){results.push({email:row.email,status:"rejected",reason});continue;}
      if(body.send!==true){results.push({email:row.email,status:"eligible"});continue;}
      if(Deno.env.get("TKZ_BULK_INVITES_ENABLED")!=="true")return reply(503,{error:"Invitation sending is disabled"});
      const {error}=await admin.auth.admin.inviteUserByEmail(row.email,{data:{student_name:row.name},redirectTo:origin+"/my-portal.html"});
      results.push({email:row.email,status:error?"not_sent":"invited",reason:error?"Account already exists or invitation could not be sent":undefined});
    }
    return reply(200,{results});
  }catch{return reply(500,{error:"Unable to process batch"});}
});