(function(){
'use strict';
const pendingJoin = new URLSearchParams(window.location.search).get('join');
if(pendingJoin){window.location.replace('/customer.html?join='+encodeURIComponent(pendingJoin)+window.location.hash);return;}
const $=s=>document.querySelector(s);
const login=$('#login');
if(!login||!window.PortalCloud)return;
const panel=document.createElement('section');
panel.id='cloudAuthPanel';
panel.style.cssText='margin-top:22px;padding-top:18px;border-top:1px solid #e7eaf0;text-align:left';
panel.innerHTML='<p class="eyebrow">КАБИНЕТ МАСТЕРА</p><label for="cloudEmail">Электронная почта мастера</label><input id="cloudEmail" type="email" autocomplete="username" placeholder="name@example.com" style="width:100%;margin:7px 0 12px"><label for="cloudPassword">Пароль</label><input id="cloudPassword" type="password" autocomplete="current-password" placeholder="Ваш пароль" style="width:100%;margin:7px 0 12px"><button id="cloudSignIn" class="primary wide" type="button">Войти в кабинет мастера</button><p id="cloudAuthMessage" class="tiny" role="status" aria-live="polite"></p>';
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
 root.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><p class="eyebrow">РЕМОНТ РЯДОМ · ОБЛАКО</p><h1>'+esc(title)+'</h1></div><button id="cloudLogout" class="exit">Выйти</button></header><div id="cloudWorkspaceBody">'+html+'</div>';
 $('#cloudLogout').onclick=async()=>{try{await PortalCloud.signOut()}finally{root.remove();login.classList.remove('hidden')}};
 return $('#cloudWorkspaceBody');
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function openMaster(profile){
 currentProfile=profile;
 const projects=await PortalCloud.listProjects();
 const body=shell('Кабинет мастера','<p>Вход выполнен: '+esc(profile.email)+'</p><section class="panel" style="padding:18px;margin:18px 0"><h2>Новый объект</h2><form id="cloudProjectForm" class="master-form"><label>Название объекта<input name="name" required></label><label>Адрес<input name="address"></label><label>Бюджет, ₽<input name="budget" type="number" min="0" step="1" value="0"></label><button type="submit">Создать объект</button></form></section><section class="panel" style="padding:18px"><h2>Мои объекты</h2><div id="cloudProjects">'+(projects.length?projects.map(p=>'<article style="padding:12px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(p.name)+'</b><p>'+esc(p.address||'Адрес не указан')+'</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-manage-project="'+esc(p.id)+'">Управлять объектом</button><button type="button" data-delete-project="'+esc(p.id)+'" data-project-name="'+esc(p.name)+'">Удалить</button></div></article>').join(''):'<p>Объектов пока нет.</p>')+'</div></section>');
 body.querySelector('#cloudProjectForm').onsubmit=async e=>{e.preventDefault();if(e.target.dataset.submitting==='1')return;e.target.dataset.submitting='1';const submit=e.target.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent='Создаём…'}const f=new FormData(e.target);try{await PortalCloud.createProject({name:f.get('name'),address:f.get('address'),budget:f.get('budget')});await openMaster(profile)}catch(err){e.target.dataset.submitting='0';if(submit){submit.disabled=false;submit.textContent='Создать объект'}alert(err.message||String(err))}};
 body.querySelectorAll('[data-manage-project]').forEach(btn=>btn.onclick=()=>openMasterProject(profile,btn.dataset.manageProject));
 body.querySelectorAll('[data-delete-project]').forEach(btn=>btn.onclick=()=>deleteProjectForever(profile,btn.dataset.deleteProject,btn.dataset.projectName));
}
async function deleteProjectForever(profile,projectId,projectName){
 const approved=window.confirm('Удалить объект «'+String(projectName||'без названия')+'» навсегда?\n\nБудут безвозвратно удалены этапы, сметы, расходы, фотоотчёты и фотографии. Ссылка заказчика перестанет работать. Восстановить данные будет невозможно.');
 if(!approved)return;
 try{
  await PortalCloud.deleteProject(projectId);
  await openMaster(profile);
 }catch(err){alert(err.message||String(err))}
}
async function openMasterProject(profile,projectId){
 const project=await PortalCloud.getProject(projectId);
 const [stages,expenses,estimates,reports,purchases]=await Promise.all([
  PortalCloud.listProjectRows('stages',projectId,'id,title,description,status,start_date,due_date,position,created_at'),
  PortalCloud.listProjectRows('expenses',projectId,'id,title,category,amount,expense_date,note,created_at'),
  PortalCloud.listProjectRows('estimates',projectId,'id,version,status,notes,created_at'),
  PortalCloud.listProjectRows('reports',projectId,'id,title,note,report_date,created_at'),
  PortalCloud.listProjectRows('project_purchases',projectId,'id,description,amount,created_at')
 ]);
 const purchaseFiles=await PortalCloud.listPurchaseFiles(purchases.map(x=>x.id));
 const purchaseLinks=await Promise.all(purchaseFiles.map(async file=>({file,url:await PortalCloud.signedPurchaseUrl(file.storage_path,1800)})));
 const purchaseTotal=purchases.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const purchaseHtml='<section class="panel" style="padding:18px;margin:16px 0"><h2>Покупки и чеки</h2><p style="font-size:24px;font-weight:800;color:#167a50">Потрачено на материалы: '+purchaseTotal.toLocaleString('ru-RU')+' ₽</p>'+(purchases.length?purchases.map(p=>'<article style="padding:12px 0;border-bottom:1px solid #e8ebf0"><div style="display:flex;justify-content:space-between;gap:12px;align-items:start"><div><b>'+esc(p.description)+'</b><p style="font-size:12px;color:#7b8798">'+new Date(p.created_at).toLocaleString('ru-RU')+'</p></div><b>'+Number(p.amount).toLocaleString('ru-RU')+' ₽</b></div>'+(purchaseLinks.filter(x=>x.file.purchase_id===p.id).map(x=>String(x.file.mime_type).startsWith('image/')?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener"><img src="'+esc(x.url)+'" alt="'+esc(x.file.original_name)+'" style="max-width:150px;max-height:120px;object-fit:contain;border-radius:8px;margin:6px"></a>':'<p><a href="'+esc(x.url)+'" target="_blank" rel="noopener">Открыть PDF: '+esc(x.file.original_name)+'</a></p>').join(''))+'<button type="button" data-delete-purchase="'+esc(p.id)+'" style="margin-top:8px">Удалить покупку</button></article>').join(''):'<p>Покупок пока нет.</p>')+'<form id="cloudPurchaseForm" class="master-form"><label>Описание покупки<input name="description" placeholder="Например: Бауцентр — плитка, клей и затирка" required></label><label>Сумма, ₽<input name="amount" type="number" min="0" step="0.01" required></label><label>Фото чека или PDF<input name="files" type="file" accept="image/*,application/pdf" multiple></label><small>Дата добавится автоматически. До 25 МБ на файл.</small><button type="submit">Добавить покупку</button></form></section>';
 const body=shell(project.name,'<div style="display:flex;gap:8px;flex-wrap:wrap"><button id="backProjects" type="button">← К объектам</button><button id="deleteCurrentProject" type="button" style="background:#a83232;color:#fff;border:0;border-radius:10px;padding:10px 14px">Удалить объект</button></div><p>'+esc(project.address||'')+'</p><section class="panel" style="padding:18px;margin:16px 0"><h2>Доступ заказчика</h2><p>Создай персональную ссылку на этот объект и отправь её заказчику.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="createCustomerLink" type="button">Создать ссылку заказчику</button><button id="revokeCustomerLink" type="button">Отозвать ссылку</button></div><div id="customerLinkResult" style="overflow-wrap:anywhere"></div></section><section class="panel" style="padding:18px;margin:16px 0"><h2>Этапы работ</h2><div>'+(stages.length?stages.map(s=>'<div style="padding:8px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(s.title)+'</b> <select data-cloud-stage="'+esc(s.id)+'"><option value="planned" '+(s.status==='planned'?'selected':'')+'>Запланировано</option><option value="in_progress" '+(s.status==='in_progress'?'selected':'')+'>В работе</option><option value="completed" '+(s.status==='completed'?'selected':'')+'>Завершено</option><option value="blocked" '+(s.status==='blocked'?'selected':'')+'>Приостановлено</option></select></div>').join(''):'<p>Этапов пока нет.</p>')+'</div><form id="cloudStageForm" class="master-form"><label>Новый этап<input name="title" required></label><label>Описание<input name="description"></label><label>Статус<select name="status"><option value="planned">Запланировано</option><option value="in_progress">В работе</option><option value="completed">Завершено</option></select></label><button type="submit">Добавить этап</button></form></section><section class="panel" style="padding:18px;margin:16px 0"><h2>Расходы</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' · '+Number(x.amount).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Расходов пока нет.</p>')+'<form id="cloudExpenseForm" class="master-form"><label>Наименование<input name="title" required></label><label>Сумма, ₽<input name="amount" type="number" min="0" step="0.01" required></label><label>Категория<select name="category"><option value="materials">Материалы</option><option value="work">Работа</option><option value="services">Услуги</option></select></label><label>Комментарий<input name="note"></label><button type="submit">Добавить расход</button></form></section>'+purchaseHtml+'<section class="panel" style="padding:18px;margin:16px 0"><h2>Сметы</h2>'+(estimates.length?estimates.map(x=>'<p>Версия '+x.version+' · '+esc(x.status)+'</p>').join(''):'<p>Смет пока нет.</p>')+'<form id="cloudEstimateForm" class="master-form"><label>Позиция сметы<input name="title" required></label><label>Количество<input name="quantity" type="number" min="0" step="0.01" value="1"></label><label>Цена за единицу, ₽<input name="unit_price" type="number" min="0" step="0.01" required></label><button type="submit">Создать смету с позицией</button></form></section><section class="panel" style="padding:18px;margin:16px 0"><h2>Фотоотчёты</h2>'+(reports.length?reports.map(x=>'<p><b>'+esc(x.title)+'</b> · '+esc(x.note)+'</p>').join(''):'<p>Фотоотчётов пока нет.</p>')+'<form id="cloudReportForm" class="master-form"><label>Заголовок<input name="title" value="Фотоотчёт"></label><label>Комментарий<input name="note"></label><label>Фотографии<input name="files" type="file" accept="image/*" multiple required></label><button type="submit">Загрузить фотоотчёт</button></form></section>');
 const createLinkBtn=body.querySelector('#createCustomerLink');
 const linkResult=body.querySelector('#customerLinkResult');
 createLinkBtn.onclick=async()=>{
  createLinkBtn.disabled=true;createLinkBtn.textContent='Создаём ссылку…';linkResult.textContent='';
  try{
   const code=await PortalCloud.createAccessCode(projectId);
   const link=new URL('/customer.html?join='+encodeURIComponent(code),window.location.origin).href;
   linkResult.innerHTML='<div style="padding:12px 0"><b>Персональная ссылка готова</b><p style="font-size:12px;margin:8px 0"><a href="'+esc(link)+'" target="_blank" rel="noopener">'+esc(link)+'</a></p><button type="button" id="copyCustomerLink">Скопировать ссылку</button><span id="copyCustomerStatus" style="font-size:11px;margin-left:8px"></span><p style="font-size:11px;color:#7b8798;margin:8px 0 0">Заказчику не нужны регистрация, почта или пароль — достаточно открыть эту ссылку. Если создать новую ссылку, предыдущая перестанет работать.</p></div>';
   body.querySelector('#copyCustomerLink').onclick=async()=>{
    const status=body.querySelector('#copyCustomerStatus');
    try{await navigator.clipboard.writeText(link);status.textContent='Ссылка скопирована'}
    catch(e){const input=document.createElement('textarea');input.value=link;input.style.position='fixed';input.style.opacity='0';document.body.appendChild(input);input.select();const ok=document.execCommand('copy');input.remove();status.textContent=ok?'Ссылка скопирована':'Не удалось скопировать — выдели ссылку выше'}
   };
  }catch(err){linkResult.textContent=err.message||String(err)}
  finally{createLinkBtn.disabled=false;createLinkBtn.textContent='Создать ссылку заказчику'}
 };
 body.querySelector('#revokeCustomerLink').onclick=async()=>{
  if(!window.confirm('Отозвать действующую ссылку заказчика? После этого она перестанет открывать объект.'))return;
  const btn=body.querySelector('#revokeCustomerLink');btn.disabled=true;btn.textContent='Отзываем…';
  try{const result=await PortalCloud.revokeProjectLink(projectId);linkResult.textContent=result.revokedLinks?'Ссылка отозвана.':'Активной ссылки не было.';}
  catch(err){alert(err.message||String(err))}
  finally{btn.disabled=false;btn.textContent='Отозвать ссылку'}
 };
 body.querySelector('#backProjects').onclick=()=>openMaster(profile);
 body.querySelector('#deleteCurrentProject').onclick=()=>deleteProjectForever(profile,projectId,project.name);
 body.querySelector('#cloudStageForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await PortalCloud.addStage(projectId,{title:f.get('title'),description:f.get('description'),status:f.get('status')});await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}};
 body.querySelectorAll('[data-cloud-stage]').forEach(sel=>sel.onchange=async()=>{try{await PortalCloud.updateStage(projectId,sel.dataset.cloudStage,{status:sel.value});}catch(err){alert(err.message||String(err));}});
 body.querySelector('#cloudExpenseForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await PortalCloud.addExpense(projectId,{title:f.get('title'),amount:f.get('amount'),category:f.get('category'),note:f.get('note')});await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}};
 body.querySelector('#cloudPurchaseForm').onsubmit=async e=>{e.preventDefault();const form=e.target,button=form.querySelector('button[type="submit"]'),data=new FormData(form);button.disabled=true;button.textContent='Сохраняем покупку…';try{await PortalCloud.createPurchase(projectId,data.get('description'),data.get('amount'),form.elements.files.files);await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));button.disabled=false;button.textContent='Добавить покупку'}};
 body.querySelectorAll('[data-delete-purchase]').forEach(btn=>btn.onclick=async()=>{if(!confirm('Удалить эту покупку и прикреплённые чеки навсегда?'))return;btn.disabled=true;try{await PortalCloud.deletePurchase(btn.dataset.deletePurchase);await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));btn.disabled=false}});

 body.querySelector('#cloudEstimateForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await PortalCloud.createEstimate(projectId,[{title:f.get('title'),quantity:f.get('quantity'),unit_price:f.get('unit_price')}],'');await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}};
 body.querySelector('#cloudReportForm').onsubmit=async e=>{e.preventDefault();const f=e.target;const fd=new FormData(f);const button=f.querySelector('button');button.disabled=true;try{await PortalCloud.createReport(projectId,fd.get('title'),fd.get('note'),f.elements.files.files);await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}finally{button.disabled=false}};
}
async function openCustomer(profile,project){
 activeProject=project;
 const [stages,expenses,estimates,reports]=await Promise.all([
  PortalCloud.listProjectRows('stages',project.id,'id,title,description,status,start_date,due_date,position,created_at'),
  PortalCloud.listProjectRows('expenses',project.id,'id,title,category,amount,expense_date,note,created_at'),
  PortalCloud.listProjectRows('estimates',project.id,'id,version,status,notes,created_at'),
  PortalCloud.listProjectRows('reports',project.id,'id,title,note,report_date,created_at')
 ]);
 const estimateItems=await PortalCloud.listEstimateItems(estimates.map(x=>x.id));
 const reportDetails=await Promise.all(reports.map(async report=>{
  const files=await PortalCloud.listReportFiles(report.id);
  const links=await Promise.all(files.map(async file=>({file,url:await PortalCloud.signedReportUrl(file.storage_path,900)})));
  return {report,links};
 }));
 const body=shell(project.name,'<p>'+esc(project.address||'')+' · '+esc(profile.email)+'</p><div class="grid stats"><div class="stat"><div class="stat-head">Бюджет</div><strong>'+Number(project.budget||0).toLocaleString('ru-RU')+' ₽</strong></div><div class="stat"><div class="stat-head">Расходы</div><strong>'+expenses.reduce((s,x)=>s+Number(x.amount||0),0).toLocaleString('ru-RU')+' ₽</strong></div><div class="stat"><div class="stat-head">Этапы</div><strong>'+stages.length+'</strong></div></div><section class="panel" style="padding:18px;margin:16px 0"><h2>Этапы работ</h2>'+(stages.length?stages.map(x=>'<p><b>'+esc(x.title)+'</b> — '+esc(x.status)+'</p>').join(''):'<p>Мастер пока не добавил этапы.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Расходы</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' — '+Number(x.amount).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Расходов пока нет.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Сметы</h2>'+(estimates.length?estimates.map(x=>{const rows=estimateItems.filter(i=>i.estimate_id===x.id);const sum=rows.reduce((n,i)=>n+Number(i.total||0),0);return '<article style="padding:10px 0;border-bottom:1px solid #e8ebf0"><b>Версия '+x.version+' — '+esc(x.status)+'</b>'+(rows.length?rows.map(i=>'<p>'+esc(i.title)+' · '+Number(i.quantity).toLocaleString('ru-RU')+' '+esc(i.unit)+' × '+Number(i.unit_price).toLocaleString('ru-RU')+' ₽ = '+Number(i.total).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Позиции пока не добавлены.</p>')+'<strong>Итого: '+sum.toLocaleString('ru-RU')+' ₽</strong></article>'}).join(''):'<p>Смета пока не добавлена.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Фотоотчёты</h2>'+(reportDetails.length?reportDetails.map(x=>'<article style="padding:10px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(x.report.title)+'</b><p>'+esc(x.report.note)+'</p>'+(x.links.length?x.links.map(y=>'<p><a href="'+esc(y.url)+'" target="_blank" rel="noopener">'+esc(y.file.original_name)+'</a></p>').join(''):'<p>В этом отчёте нет прикреплённых файлов.</p>')+'</article>').join(''):'<p>Фотоотчётов пока нет.</p>')+'</section>');
}
async function auth(){
 const email=value('#cloudEmail'),password=value('#cloudPassword');
 if(!email||!password){msg('Введите почту и пароль мастера.');return}
 $('#cloudSignIn').disabled=true;
 try{
  await PortalCloud.signIn(email,password);
  const profile=await PortalCloud.getProfile();
  if(profile.role!=='master'){await PortalCloud.signOut();msg('Это отдельная страница мастера. Заказчик входит только по персональной ссылке от мастера.');return}
  await openMaster(profile);
 }catch(e){msg(e.message||String(e))}
 finally{$('#cloudSignIn').disabled=false}
}
$('#cloudSignIn').onclick=auth;
})();
