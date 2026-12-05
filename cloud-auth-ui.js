(function(){
'use strict';
const $=s=>document.querySelector(s);
const login=$('#login');
if(!login||!window.PortalCloud)return;
const panel=document.createElement('section');
panel.id='cloudAuthPanel';
panel.style.cssText='margin-top:22px;padding-top:18px;border-top:1px solid #e7eaf0;text-align:left';
panel.innerHTML='<p class="eyebrow">ОБЛАЧНЫЙ КАБИНЕТ</p><label for="cloudEmail">Электронная почта</label><input id="cloudEmail" type="email" autocomplete="username" placeholder="name@example.com" style="width:100%;margin:7px 0 12px"><label for="cloudPassword">Пароль</label><input id="cloudPassword" type="password" autocomplete="current-password" placeholder="Не менее 8 символов" style="width:100%;margin:7px 0 12px"><label for="cloudCode">Код объекта (для заказчика)</label><input id="cloudCode" autocomplete="one-time-code" placeholder="32 символа от мастера" style="width:100%;margin:7px 0 12px"><button id="cloudSignIn" class="primary wide" type="button">Войти в облачный кабинет</button><button id="cloudSignUp" class="text-btn" type="button">Создать аккаунт заказчика</button><p id="cloudAuthMessage" class="tiny" role="status" aria-live="polite"></p>';
const card=login.querySelector('.login-card');
card.insertBefore(panel,card.querySelector('#demoBtn'));
const msg=t=>$('#cloudAuthMessage').textContent=t;
const value=id=>$(id).value.trim();
let currentProfile=null, activeProject=null;
function hideLegacy(){login.classList.add('hidden');$('#app').classList.add('hidden');$('#masterApp').classList.add('hidden')}
function shell(title,html){
 hideLegacy();
 let root=$('#cloudWorkspace');
 if(!root){root=document.createElement('main');root.id='cloudWorkspace';root.style.cssText='max-width:980px;margin:30px auto;padding:24px;color:var(--text,#172033)';document.body.appendChild(root)}
 root.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><p class="eyebrow">РЕМОНТ РЯДОМ · ОБЛАКО</p><h1>'+title+'</h1></div><button id="cloudLogout" class="exit">Выйти</button></header><div id="cloudWorkspaceBody">'+html+'</div>';
 $('#cloudLogout').onclick=async()=>{try{await PortalCloud.signOut()}finally{root.remove();login.classList.remove('hidden')}};
 return $('#cloudWorkspaceBody');
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function openMaster(profile){
 currentProfile=profile;
 const projects=await PortalCloud.listProjects();
 const body=shell('Кабинет мастера','<p>Вход выполнен: '+esc(profile.email)+'</p><section class="panel" style="padding:18px;margin:18px 0"><h2>Новый объект</h2><form id="cloudProjectForm" class="master-form"><label>Название объекта<input name="name" required></label><label>Адрес<input name="address"></label><label>Бюджет, ₽<input name="budget" type="number" min="0" step="1" value="0"></label><button type="submit">Создать объект</button></form></section><section class="panel" style="padding:18px"><h2>Мои объекты</h2><div id="cloudProjects">'+(projects.length?projects.map(p=>'<article style="padding:12px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(p.name)+'</b><p>'+esc(p.address||'Адрес не указан')+'</p><button type="button" data-code-project="'+esc(p.id)+'">Выдать код заказчику</button><p data-code-result="'+esc(p.id)+'"></p></article>').join(''):'<p>Объектов пока нет.</p>')+'</div></section>');
 body.querySelector('#cloudProjectForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const p=await PortalCloud.createProject({name:f.get('name'),address:f.get('address'),budget:f.get('budget')});msg('Объект создан в Supabase: '+p.name);await openMaster(profile)}catch(err){msg(err.message||String(err))}};
 body.querySelectorAll('[data-code-project]').forEach(btn=>btn.onclick=async()=>{const out=body.querySelector('[data-code-result="'+btn.dataset.codeProject+'"]');btn.disabled=true;try{const code=await PortalCloud.createAccessCode(btn.dataset.codeProject);out.textContent='Код для передачи заказчику: '+code+' (показывается один раз)'}catch(err){out.textContent=err.message||String(err)}finally{btn.disabled=false}});
}
async function openCustomer(profile,project){
 activeProject=project;
 const [stages,expenses,estimates,reports]=await Promise.all([
  PortalCloud.listProjectRows('stages',project.id,'id,title,description,status,start_date,due_date,position,created_at'),
  PortalCloud.listProjectRows('expenses',project.id,'id,title,category,amount,expense_date,note,created_at'),
  PortalCloud.listProjectRows('estimates',project.id,'id,version,status,notes,created_at'),
  PortalCloud.listProjectRows('reports',project.id,'id,title,note,report_date,created_at')
 ]);
 const body=shell(project.name,'<p>'+esc(project.address||'')+' · '+esc(profile.email)+'</p><div class="grid stats"><div class="stat"><div class="stat-head">Бюджет</div><strong>'+Number(project.budget||0).toLocaleString('ru-RU')+' ₽</strong></div><div class="stat"><div class="stat-head">Расходы</div><strong>'+expenses.reduce((s,x)=>s+Number(x.amount||0),0).toLocaleString('ru-RU')+' ₽</strong></div><div class="stat"><div class="stat-head">Этапы</div><strong>'+stages.length+'</strong></div></div><section class="panel" style="padding:18px;margin:16px 0"><h2>Этапы работ</h2>'+(stages.length?stages.map(x=>'<p><b>'+esc(x.title)+'</b> — '+esc(x.status)+'</p>').join(''):'<p>Мастер пока не добавил этапы.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Расходы</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' — '+Number(x.amount).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Расходов пока нет.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Сметы</h2>'+(estimates.length?estimates.map(x=>'<p>Версия '+x.version+' — '+esc(x.status)+'</p>').join(''):'<p>Смета пока не добавлена.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Фотоотчёты</h2>'+(reports.length?reports.map(x=>'<p><b>'+esc(x.title)+'</b><br>'+esc(x.note)+'</p>').join(''):'<p>Фотоотчётов пока нет.</p>')+'</section>');
}
async function auth(signUp){
 const email=value('#cloudEmail'),password=value('#cloudPassword');
 if(!email||!password){msg('Введите электронную почту и пароль.');return}
 if(password.length<8){msg('Пароль должен содержать не менее 8 символов.');return}
 $('#cloudSignIn').disabled=true;$('#cloudSignUp').disabled=true;
 try{
  if(signUp){const r=await PortalCloud.signUp(email,password,'');if(r.confirmationRequired){msg('Аккаунт создан. Подтвердите почту по письму, затем войдите.');return}}
  else await PortalCloud.signIn(email,password);
  const profile=await PortalCloud.getProfile();
  if(profile.role==='master'){await openMaster(profile);return}
  const code=value('#cloudCode');
  if(!code){msg('Аккаунт заказчика авторизован. Введите выданный мастером код из 32 символов.');return}
  const project=await PortalCloud.claimAccessCode(code);
  await openCustomer(profile,project);
 }catch(e){msg(e.message||String(e))}
 finally{$('#cloudSignIn').disabled=false;$('#cloudSignUp').disabled=false}
}
$('#cloudSignIn').onclick=()=>auth(false);
$('#cloudSignUp').onclick=()=>auth(true);
})();
