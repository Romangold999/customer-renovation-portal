(function(){
'use strict';
const $=s=>document.querySelector(s),code=new URLSearchParams(location.search).get('join')||'',root=$('#customerRoot');
const msg=t=>$('#customerMessage').textContent=t;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const statusName=s=>({planned:'Запланировано',in_progress:'В работе',completed:'Завершено',blocked:'Приостановлено'}[s]||s||'—');
let busy=false;
function setBusy(v){busy=v;$('#customerLogin').disabled=v;$('#customerSignup').disabled=v}
async function showProject(profile,project){
 const [stages,expenses,estimates,reports]=await Promise.all([
  PortalCloud.listProjectRows('stages',project.id,'id,title,description,status,start_date,due_date,position,created_at'),
  PortalCloud.listProjectRows('expenses',project.id,'id,title,category,amount,expense_date,note,created_at'),
  PortalCloud.listProjectRows('estimates',project.id,'id,version,status,notes,created_at'),
  PortalCloud.listProjectRows('reports',project.id,'id,title,note,report_date,created_at')]);
 const items=await PortalCloud.listEstimateItems(estimates.map(x=>x.id));
 const details=await Promise.all(reports.map(async report=>{const files=await PortalCloud.listReportFiles(report.id);const links=await Promise.all(files.map(async file=>({file,url:await PortalCloud.signedReportUrl(file.storage_path,900)})));return {report,links}}));
 const spend=expenses.reduce((sum,x)=>sum+Number(x.amount||0),0);
 root.className='customer-workspace';
 root.innerHTML='<header><div><p class="eyebrow">РЕМОНТ РЯДОМ · ВАШ ОБЪЕКТ</p><h1>'+esc(project.name)+'</h1><p class="customer-muted">'+esc(project.address||'Адрес не указан')+'</p></div><button id="customerLogout" class="exit" type="button">Выйти</button></header><div class="customer-stat-grid"><div class="customer-stat"><small>Бюджет</small><b>'+money(project.budget)+'</b></div><div class="customer-stat"><small>Расходы</small><b>'+money(spend)+'</b></div><div class="customer-stat"><small>Этапы работ</small><b>'+stages.length+'</b></div></div>'+
 '<section class="customer-section"><h2>Этапы работ</h2>'+(stages.length?stages.map(x=>'<p><b>'+esc(x.title)+'</b> — '+esc(statusName(x.status))+(x.description?'<br><span class="customer-muted">'+esc(x.description)+'</span>':'')+'</p>').join(''):'<p class="customer-muted">Мастер пока не добавил этапы.</p>')+'</section>'+
 '<section class="customer-section"><h2>Расходы</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' — <b>'+money(x.amount)+'</b></p>').join(''):'<p class="customer-muted">Расходов пока нет.</p>')+'</section>'+
 '<section class="customer-section"><h2>Сметы</h2>'+(estimates.length?estimates.map(x=>{const rows=items.filter(i=>i.estimate_id===x.id),sum=rows.reduce((n,i)=>n+Number(i.total||0),0);return '<article style="padding:10px 0;border-bottom:1px solid #e9edf2"><b>Версия '+x.version+'</b>'+(rows.length?rows.map(i=>'<p>'+esc(i.title)+' · '+Number(i.quantity).toLocaleString('ru-RU')+' '+esc(i.unit)+' × '+money(i.unit_price)+' = '+money(i.total)+'</p>').join(''):'<p class="customer-muted">Позиции пока не добавлены.</p>')+'<b>Итого: '+money(sum)+'</b></article>'}).join(''):'<p class="customer-muted">Смета пока не добавлена.</p>')+'</section>'+
 '<section class="customer-section"><h2>Фотоотчёты</h2>'+(details.length?details.map(x=>'<article style="padding:10px 0;border-bottom:1px solid #e9edf2"><b>'+esc(x.report.title)+'</b><p>'+esc(x.report.note||'')+'</p>'+(x.links.length?x.links.map(y=>'<p><a href="'+esc(y.url)+'" target="_blank" rel="noopener">'+esc(y.file.original_name)+'</a></p>').join(''):'<p class="customer-muted">Файлов пока нет.</p>')+'</article>').join(''):'<p class="customer-muted">Фотоотчётов пока нет.</p>')+'</section>';
 $('#customerLogout').onclick=async()=>{await PortalCloud.signOut();location.reload()};
}
async function attach(){
 const profile=await PortalCloud.getProfile();
 if(profile.role==='master'){await PortalCloud.signOut();msg('Вкладка заказчика не использует аккаунт мастера. Он отключён здесь — теперь можно создать отдельный аккаунт заказчика.');return false}
 const project=await PortalCloud.claimAccessCode(code);await showProject(profile,project);return true;
}
async function authenticate(signUp){
 if(busy)return;
 const email=$('#customerEmail').value.trim(),password=$('#customerPassword').value;
 if(!email||!password){msg('Введите почту и пароль.');return}
 if(password.length<8){msg('Пароль должен содержать не менее 8 символов.');return}
 setBusy(true);msg(signUp?'Создаём аккаунт…':'Входим в аккаунт…');
 try{
  if(signUp){const result=await PortalCloud.signUp(email,password,'',new URL('/?join='+encodeURIComponent(code),location.origin).href);if(result.confirmationRequired){msg('Аккаунт создан. Подтвердите адрес по письму — после подтверждения эта ссылка автоматически откроет ваш объект.');return}}
  else await PortalCloud.signIn(email,password);
  await attach();
 }catch(e){msg(e.message||String(e))}
 finally{setBusy(false)}
}
$('#customerLogin').onclick=()=>authenticate(false);$('#customerSignup').onclick=()=>authenticate(true);
(async function init(){
 if(!/^[0-9a-f]{32}$/i.test(code)){msg('Персональная ссылка неполная или повреждена. Попросите мастера создать новую.');$('#customerLogin').disabled=true;$('#customerSignup').disabled=true;return}
 try{await PortalCloud.getProfile();await attach()}catch(e){}
})();
})();