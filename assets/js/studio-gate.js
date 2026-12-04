/* TKZ learner-only studio entry. Lesson UI loads only after Supabase confirms
   an approved learner and guardian verification. Never grant access based on local storage. */
(() => {
  'use strict';
  const loading=document.getElementById('portal-loading');
  const root=document.getElementById('portal-app');
  const deny=(heading,reason)=>{
    if(root)root.hidden=true;
    if(loading){
      loading.replaceChildren();
      const h=document.createElement('h2');h.textContent=heading;
      const p=document.createElement('p');p.textContent=reason;
      const a=document.createElement('a');a.href='/my-portal.html';a.textContent='Go to Student Sign-In →';
      loading.append(h,p,a);
    }
  };
  const conf=window.TKZ_ACCOUNT_CONFIG||{};
  if(!conf.enabled || !conf.url || !conf.publishableKey || !window.supabase?.createClient){
    deny('Learning Studio unavailable','Student authentication is not configured.');return;
  }
  const db=window.supabase.createClient(conf.url,conf.publishableKey,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
  async function script(src){
    return new Promise((resolve,reject)=>{
      const node=document.createElement('script');node.src=src;
      node.onload=resolve;node.onerror=()=>reject(new Error('Unable to load course materials'));
      document.body.appendChild(node);
    });
  }
  async function start(){
    try{
      const {data:auth,error:authError}=await db.auth.getUser();
      if(authError||!auth?.user){deny('Student sign-in required','Create a TKZ student account through the school, then sign in to begin learning.');return;}
      const {data:profile,error:profileError}=await db.from('tkz_profiles')
       .select('role,approval_status,guardian_approval_recorded').eq('id',auth.user.id).single();
      if(profileError||!profile||profile.role!=='learner'||profile.approval_status!=='approved'||profile.guardian_approval_recorded!==true){
        deny('School approval required','Your learner account must be approved, with guardian permission verified where required, before entering the Learning Studio.');return;
      }
      const {data:verification,error:verificationError}=await db.from('tkz_guardian_verifications')
       .select('learner_id').eq('learner_id',auth.user.id).maybeSingle();
      // The authoritative access decision is the RLS-protected approved profile.
      // Verification rows are not exposed to learners; never make their visibility a requirement here.
      void verification;void verificationError;
      const files=[
        '/assets/js/learning-catalog.js',
        '/assets/js/python-course-full.js',
        '/assets/js/expanded-all-courses.js',
        '/assets/js/studio-cloud.js',
        '/assets/js/data-learning-app.js'
      ];
      for(const file of files)await script(file);
      db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')location.replace('/my-portal.html');});
    }catch(e){deny('Learning Studio unavailable','We could not verify your access or load course materials. Please return to your learner dashboard and try again.');}
  }
  start();
})();