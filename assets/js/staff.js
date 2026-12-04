(() => {
'use strict';
const $=id=>document.getElementById(id);
const conf=window.TKZ_ACCOUNT_CONFIG||{};
const views=['staff-locked','staff-login','staff-denied','staff-dashboard'];
const show=(id)=>views.forEach(v=>{$(v).hidden=v!==id;});
const msg=(s,error=false)=>{const el=$('staff-message');el.textContent=s||'';el.className='account-message'+(error?' is-error':'');};
if(!conf.url||!conf.publishableKey||!conf.staffEnabled||!window.supabase?.createClient){show('staff-locked');return;}
const db=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let version=0;
async function refresh(){
 const tick=++version;
 const {data,error}=await db.auth.getUser();
 if(tick!==version)return;
 if(error||!data?.user){show('staff-login');return;}
 const user=data.user;
 const {data:profile,error:profileError}=await db.from('tkz_profiles')
   .select('id,display_name,role,approval_status').eq('id',user.id).single();
 if(tick!==version)return;
 if(profileError||!profile||profile.role!=='instructor'||profile.approval_status!=='approved'){
  $('staff-denied-reason').textContent=profile?.role==='instructor'
    ? 'Your instructor account is awaiting school approval or has been suspended. Please contact TKZ administration.'
    : 'This account is not assigned an approved instructor role. Student and administrator accounts must use their own portals.';
  show('staff-denied');return;
 }
 $('staff-name').textContent=profile.display_name||'Instructor';
 $('staff-email').textContent=user.email||'';
 show('staff-dashboard');
}
$('staff-login-form').addEventListener('submit',async e=>{
 e.preventDefault();msg('');
 const btn=e.currentTarget.querySelector('button');btn.disabled=true;
 const f=new FormData(e.currentTarget);
 try{
 const {error}=await db.auth.signInWithPassword({email:String(f.get('email')||'').trim(),password:String(f.get('password')||'')});
 if(error){msg('Sign-in failed. Check your details or contact the TKZ school office.',true);return;}
 e.currentTarget.reset();await refresh();
 }catch(_){msg('Connection error. Please try again.',true);}
 finally{btn.disabled=false;}
});
async function signOut(){
 ++version;
 const {error}=await db.auth.signOut();
 if(error){msg('Sign-out failed. Please retry.',true);return;}
 show('staff-login');msg('You have signed out.');
}
$('staff-signout').addEventListener('click',signOut);
$('staff-denied-signout').addEventListener('click',signOut);
db.auth.onAuthStateChange((event)=>{
 if(event==='SIGNED_OUT'){++version;show('staff-login');}
});
refresh().catch(()=>{show('staff-login');msg('Unable to check your account. Refresh and try again.',true);});
})();