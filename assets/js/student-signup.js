(() => {
'use strict';
const form=document.getElementById('tkz-student-signup');
const status=document.getElementById('tkz-signup-message');
if(!form||!status)return;
const conf=window.TKZ_ACCOUNT_CONFIG||{};
const message=(text,error=false)=>{status.textContent=text;status.className='account-message'+(error?' is-error':'');};
if(!conf.enabled||!conf.url||!conf.publishableKey||!window.supabase?.createClient){message('Online account registration is temporarily unavailable. Please contact TKZ administration.',true);form.querySelector('button[type=submit]').disabled=true;return;}
const db=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
form.addEventListener('submit',async event=>{
 event.preventDefault();
 const data=new FormData(form),name=String(data.get('student_name')||'').trim(),email=String(data.get('email')||'').trim().toLowerCase();
 const password=String(data.get('password')||''),confirm=String(data.get('confirm')||'');
 if(name.length<2||name.length>80||password.length<12||password!==confirm||!data.has('laptop')||!data.has('acknowledgement')){
  message('Check the student details, laptop confirmation and matching password (12 characters minimum).',true);return;
 }
 const button=form.querySelector('button[type=submit]');button.disabled=true;
 message('Submitting your pending registration…');
 try {
   const {error}=await db.auth.signUp({email,password,options:{data:{student_name:name},emailRedirectTo:location.origin+'/my-portal.html'}});
   if(error){
     if(error.status===429||/rate.limit/i.test(error.message||''))message('Registration email limit reached. Please do not repeatedly retry. Contact TKZ administration to enable reliable email delivery.',true);
     else message('Registration could not be completed: '+error.message,true);
     return;
   }
   form.reset();
   message('Your registration request was received. If email confirmation is enabled, check your inbox before signing in. TKZ must separately verify your identity and guardian permission, then approve your learner account.');
 }catch(e){message('The registration service is unavailable. Check your connection and retry later.',true);}
 finally{button.disabled=false;}
});
})();