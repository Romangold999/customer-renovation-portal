(function(){
'use strict';
const pendingJoin = new URLSearchParams(window.location.search).get('join');
if(pendingJoin){const customerUrl=new URL('customer.html',window.location.href);customerUrl.searchParams.set('join',pendingJoin);customerUrl.hash=window.location.hash;window.location.replace(customerUrl.href);return;}
const $=s=>document.querySelector(s);
// Production marker: cloud submit guard deployed with cache version 20261206-9.
const cloudSubmitGuardV1 = (() => {
 document.addEventListener('submit', event => {
  const form=event.target;
  if(!form || !form.closest || !form.closest('#cloudWorkspace')) return;
  event.preventDefault();
  if(typeof form.onsubmit !== 'function') {
   let notice=document.getElementById('cloudSubmitGuardNotice');
   if(!notice) {
    notice=document.createElement('p');
    notice.id='cloudSubmitGuardNotice';
    notice.setAttribute('role','alert');
    notice.style.cssText='position:sticky;top:8px;z-index:9999;padding:12px;background:#fff0d8;color:#7a3d00;border:1px solid #e6a23c;border-radius:10px';
    const root=document.getElementById('cloudWorkspaceBody')||document.getElementById('cloudWorkspace');
    if(root) root.prepend(notice);
   }
   if(notice) notice.textContent='Ошибка интерфейса: обработчик формы «'+(form.id||'без ID')+'» не был подключён. Страница не будет перезагружена; данные не отправлены.';
   console.error('[Ремонт рядом] submit handler missing',form.id);
  }
 }, true);
 window.addEventListener('error', event => {
  console.error('[Ремонт рядом] uncaught UI error',event.message,event.filename,event.lineno,event.error);
 });
 window.addEventListener('unhandledrejection', event => {
  console.error('[Ремонт рядом] unhandled promise rejection',event.reason);
 });
 return true;
})();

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
let currentProfile=null, activeProject=null, sessionRestorePromise=Promise.resolve();
const MASTER_ACTIVE_PROJECT_KEY='renovationMasterActiveProjectV1';
const PENDING_REPORT_DB='renovationMasterPendingReportsV1';
function openPendingReportDb(){
 return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(new Error('IndexedDB недоступна'));return;}
  const request=indexedDB.open(PENDING_REPORT_DB,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('pending'))request.result.createObjectStore('pending');};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
async function savePendingReport(projectId,title,note,files){
 const db=await openPendingReportDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('pending','readwrite');
  tx.objectStore('pending').put({projectId,title:String(title||'Фотоотчёт'),note:String(note||''),files:Array.from(files||[]),savedAt:Date.now()},'report');
  tx.oncomplete=()=>{db.close();resolve(true)};
  tx.onerror=()=>{db.close();reject(tx.error)};
 });
}
async function readPendingReport(projectId){
 const db=await openPendingReportDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('pending','readonly'),req=tx.objectStore('pending').get('report');
  req.onsuccess=()=>resolve(req.result&&req.result.projectId===projectId?req.result:null);
  req.onerror=()=>reject(req.error);
  tx.oncomplete=()=>db.close();
 });
}
async function clearPendingReport(projectId){
 try{
  const db=await openPendingReportDb();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('pending','readwrite'),store=tx.objectStore('pending'),req=store.get('report');
   req.onsuccess=()=>{if(!projectId||!req.result||req.result.projectId===projectId)store.delete('report')};
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });db.close();
 }catch(error){console.warn('[Ремонт рядом] pending cleanup failed',error)}
}
async function restorePendingReport(projectId,body){
 let pending=null;
 try{pending=await readPendingReport(projectId)}catch(error){console.warn('[Ремонт рядом] pending read failed',error)}
 const bridge=window.RenovationNativeFiles;
 if(!pending&&bridge){
  try{
   const meta=JSON.parse(bridge.getPendingFiles()||'[]'),files=[];
   for(const item of meta){
    const encoded=bridge.readPendingFileBase64(item.id);if(!encoded)continue;
    const binary=atob(encoded),bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    files.push(new File([bytes],item.name||'photo',{type:item.type||'application/octet-stream',lastModified:item.lastModified||Date.now()}));
   }
   if(files.length){pending={projectId,title:'Фотоотчёт',note:'',files};await savePendingReport(projectId,pending.title,pending.note,files);bridge.clearPendingFiles()}
  }catch(error){console.warn('[Ремонт рядом] native file restore failed',error)}
 }
 if(!pending||!pending.files||!pending.files.length)return;
 const form=body.querySelector('#cloudReportForm');if(!form)return;
 form.elements.title.value=pending.title||'Фотоотчёт';form.elements.note.value=pending.note||'';
 try{const dt=new DataTransfer();pending.files.forEach(file=>dt.items.add(file));form.elements.files.files=dt.files}catch(error){console.warn('Could not restore file input',error)}
 const status=form.querySelector('#cloudReportStatus');
 if(status)status.textContent='Восстановлены файлы: '+pending.files.map(file=>file.name).join(', ')+'. Нажми «Загрузить фотоотчёт».';
}
function hideLegacy(){login.classList.add('hidden');$('#app').classList.add('hidden');$('#masterApp').classList.add('hidden')}
function shell(title,html){
 hideLegacy();
 let root=$('#cloudWorkspace');
 if(!root){root=document.createElement('main');root.id='cloudWorkspace';root.style.cssText='max-width:980px;margin:30px auto;padding:24px;color:var(--text,#172033)';document.body.appendChild(root)}
 root.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><p class="eyebrow">РЕМОНТ РЯДОМ · ОБЛАКО</p><h1>'+esc(title)+'</h1></div><button id="cloudLogout" class="exit">Выйти</button></header><div id="cloudWorkspaceBody">'+html+'</div>';
 $('#cloudLogout').onclick=async()=>{try{await PortalCloud.signOut()}finally{localStorage.removeItem(MASTER_ACTIVE_PROJECT_KEY);clearPendingReport();if(window.RenovationNativeFiles)window.RenovationNativeFiles.clearPendingFiles();root.remove();currentProfile=null;activeProject=null;login.classList.remove('hidden')}};
 return $('#cloudWorkspaceBody');
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function openMaster(profile){
 localStorage.removeItem(MASTER_ACTIVE_PROJECT_KEY);
 const projects=await PortalCloud.listProjects();
 currentProfile=profile;
 const body=shell('Кабинет мастера','<p>Вход выполнен: '+esc(profile.email)+'</p><section class="panel" style="padding:18px;margin:18px 0"><h2>Новый объект</h2><form id="cloudProjectForm" class="master-form"><label>Название объекта<input name="name" required></label><label>Адрес<input name="address"></label><label>Стоимость работ, ₽<input name="budget" type="number" min="0" step="1" value="0"></label><button type="submit">Создать объект</button></form></section><section class="panel" style="padding:18px"><h2>Мои объекты</h2><div id="cloudProjects">'+(projects.length?projects.map(p=>'<article style="padding:12px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(p.name)+'</b><p>'+esc(p.address||'Адрес не указан')+'</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-manage-project="'+esc(p.id)+'">Управлять объектом</button><button type="button" data-delete-project="'+esc(p.id)+'" data-project-name="'+esc(p.name)+'">Удалить</button></div></article>').join(''):'<p>Объектов пока нет.</p>')+'</div></section>');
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
 localStorage.setItem(MASTER_ACTIVE_PROJECT_KEY,projectId);
 const project=await PortalCloud.getProject(projectId);
 const [stages,expenses,estimates,reports,purchases,financeEntries]=await Promise.all([
  PortalCloud.listProjectRows('stages',projectId,'id,title,description,status,start_date,due_date,position,created_at'),
  PortalCloud.listProjectRows('expenses',projectId,'id,title,category,amount,expense_date,note,created_at'),
  PortalCloud.listProjectRows('estimates',projectId,'id,version,status,notes,created_at'),
  PortalCloud.listProjectRows('reports',projectId,'id,title,note,report_date,created_at'),
  PortalCloud.listProjectRows('project_purchases',projectId,'id,description,amount,created_at'),
  PortalCloud.listProjectRows('project_finance_entries',projectId,'id,entry_type,description,amount,created_at')
 ]);
 const purchaseFiles=await PortalCloud.listPurchaseFiles(purchases.map(x=>x.id));
 const purchaseLinks=await Promise.all(purchaseFiles.map(async file=>({file,url:await PortalCloud.signedPurchaseUrl(file.storage_path,1800)})));
 const purchaseTotal=purchases.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const workPayments=financeEntries.filter(x=>x.entry_type==='work_payment');
 const materialFunding=financeEntries.filter(x=>x.entry_type==='material_funding');
 const workReceived=workPayments.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const workSpent=expenses.filter(x=>x.category==='work').reduce((sum,x)=>sum+Number(x.amount||0),0);
 const workRemaining=Math.max(0,Number(project.budget||0)-workReceived);
 const workCash=workReceived-workSpent;
 const materialReceived=materialFunding.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const materialRemaining=materialReceived-purchaseTotal;
 const rub=n=>Number(n||0).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
 const workFinanceHtml='<section class="panel" style="padding:18px;margin:16px 0"><h2>Баланс за работы</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px"><div><small>Стоимость работ</small><p style="font-size:23px;font-weight:800;margin:5px 0">'+rub(project.budget)+'</p></div><div><small>Поступило от заказчика</small><p style="font-size:23px;font-weight:800;color:#167a50;margin:5px 0">'+rub(workReceived)+'</p></div><div><small>Потрачено на работы</small><p style="font-size:23px;font-weight:800;margin:5px 0">'+rub(workSpent)+'</p></div><div><small>Остаток полученных денег</small><p style="font-size:23px;font-weight:800;color:'+(workCash>=0?'#167a50':'#a83232')+';margin:5px 0">'+rub(workCash)+'</p></div><div><small>Ещё получить</small><p style="font-size:23px;font-weight:800;color:#a66a13;margin:5px 0">'+rub(workRemaining)+'</p></div></div><form id="cloudWorkTotalForm" class="master-form"><label>Общая стоимость работ, ₽<input name="budget" type="number" min="0" step="0.01" value="'+Number(project.budget||0)+'" required></label><button type="submit">Сохранить стоимость работ</button></form><div style="height:10px;background:#edf0f4;border-radius:20px;overflow:hidden;margin:12px 0"><div style="height:100%;width:'+Math.min(100,Number(project.budget)>0?workReceived/Number(project.budget)*100:0)+'%;background:#16a34a;border-radius:20px"></div></div><h3>Поступления от заказчика</h3>'+(workPayments.length?workPayments.map(x=>'<p style="display:flex;justify-content:space-between;gap:10px"><span>'+esc(x.description||'Поступление')+' <small style="color:#8792a4">'+new Date(x.created_at).toLocaleString('ru-RU')+'</small></span><b>'+rub(x.amount)+'</b><button type="button" data-delete-finance="'+esc(x.id)+'">×</button></p>').join(''):'<p>Поступлений пока нет.</p>')+'<form id="cloudWorkPaymentForm" class="master-form"><label>Описание платежа<input name="description" placeholder="Например: Аванс, второй платёж" required></label><label>Сумма, ₽<input name="amount" type="number" min="0.01" step="0.01" required></label><button type="submit">Добавить поступление</button></form><h3>Расходы за работу</h3>'+(expenses.filter(x=>x.category==='work').length?expenses.filter(x=>x.category==='work').map(x=>'<article style="padding:8px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(x.title)+'</b> · '+rub(x.amount)+(x.note?'<p style="margin:4px 0;color:#7b8798">'+esc(x.note)+'</p>':'')+'</article>').join(''):'<p>Расходов за работу пока нет.</p>')+'<form id="cloudWorkExpenseForm" class="master-form"><label>Наименование<input name="title" required></label><label>Сумма, ₽<input name="amount" type="number" min="0.01" step="0.01" required></label><label>Комментарий<input name="note"></label><button type="submit">Добавить расход за работу</button></form></section>';

 const purchaseHtml='<section class="panel" style="padding:18px;margin:16px 0"><h2>Баланс материалов и чеки</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px"><div><small>Всего перечислено</small><p style="font-size:23px;font-weight:800;color:#167a50;margin:5px 0">'+rub(materialReceived)+'</p></div><div><small>Потрачено</small><p style="font-size:23px;font-weight:800;margin:5px 0">'+rub(purchaseTotal)+'</p></div><div><small>Остаток на материалы</small><p style="font-size:23px;font-weight:800;color:'+(materialRemaining>=0?'#167a50':'#a83232')+';margin:5px 0">'+rub(materialRemaining)+'</p></div></div><div style="height:10px;background:#edf0f4;border-radius:20px;overflow:hidden;margin:12px 0"><div style="height:10px;width:'+Math.min(100,materialReceived>0?purchaseTotal/materialReceived*100:0)+'%;background:#d97706;border-radius:20px"></div></div><h3>Пополнения на материалы</h3>'+(materialFunding.length?materialFunding.map(x=>'<p style="display:flex;justify-content:space-between;gap:10px"><span>'+esc(x.description||'Пополнение')+' <small style="color:#8792a4">'+new Date(x.created_at).toLocaleString('ru-RU')+'</small></span><b>'+rub(x.amount)+'</b><button type="button" data-delete-finance="'+esc(x.id)+'">×</button></p>').join(''):'<p>Пополнений пока нет.</p>')+'<form id="cloudMaterialFundingForm" class="master-form"><label>Описание пополнения<input name="description" placeholder="Например: Пополнение на материалы"></label><label>Сумма, ₽<input name="amount" type="number" min="0.01" step="0.01" required></label><button type="submit">Добавить поступление на материалы</button></form><h3>Покупки и чеки · всего потрачено: '+rub(purchaseTotal)+'</h3>'+(purchases.length?purchases.map(p=>'<article style="padding:12px 0;border-bottom:1px solid #e8ebf0"><div style="display:flex;justify-content:space-between;gap:12px;align-items:start"><div><b>'+esc(p.description)+'</b><p style="font-size:12px;color:#7b8798">'+new Date(p.created_at).toLocaleString('ru-RU')+'</p></div><b>'+Number(p.amount).toLocaleString('ru-RU')+' ₽</b></div>'+(purchaseLinks.filter(x=>x.file.purchase_id===p.id).map(x=>String(x.file.mime_type).startsWith('image/')?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener"><img src="'+esc(x.url)+'" alt="'+esc(x.file.original_name)+'" style="max-width:150px;max-height:120px;object-fit:contain;border-radius:8px;margin:6px"></a>':'<p><a href="'+esc(x.url)+'" target="_blank" rel="noopener">Открыть PDF: '+esc(x.file.original_name)+'</a></p>').join(''))+'<button type="button" data-delete-purchase="'+esc(p.id)+'" style="margin-top:8px">Удалить покупку</button></article>').join(''):'<p>Покупок пока нет.</p>')+'<form id="cloudPurchaseForm" class="master-form"><label>Описание покупки<input name="description" placeholder="Например: Бауцентр — плитка, клей и затирка" required></label><label>Сумма, ₽<input name="amount" type="number" min="0" step="0.01" required></label><label>Фото чека или PDF<input name="files" type="file" accept="image/*,application/pdf" multiple></label><small>Дата добавится автоматически. До 25 МБ на файл.</small><button type="submit">Добавить покупку</button></form></section>';
 const body=shell(project.name,'<div style="display:flex;gap:8px;flex-wrap:wrap"><button id="backProjects" type="button">← К объектам</button><button id="deleteCurrentProject" type="button" style="background:#a83232;color:#fff;border:0;border-radius:10px;padding:10px 14px">Удалить объект</button></div><p>'+esc(project.address||'')+'</p><section class="panel" style="padding:18px;margin:16px 0"><h2>Доступ заказчика</h2><p>Создай персональную ссылку на этот объект и отправь её заказчику.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="createCustomerLink" type="button">Создать ссылку заказчику</button><button id="revokeCustomerLink" type="button">Отозвать ссылку</button></div><div id="customerLinkResult" style="overflow-wrap:anywhere"></div></section><section class="panel" style="padding:18px;margin:16px 0"><h2>Этапы работ</h2><div>'+(stages.length?stages.map(s=>'<div style="padding:8px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(s.title)+'</b> <select data-cloud-stage="'+esc(s.id)+'"><option value="planned" '+(s.status==='planned'?'selected':'')+'>Запланировано</option><option value="in_progress" '+(s.status==='in_progress'?'selected':'')+'>В работе</option><option value="completed" '+(s.status==='completed'?'selected':'')+'>Завершено</option><option value="blocked" '+(s.status==='blocked'?'selected':'')+'>Приостановлено</option></select></div>').join(''):'<p>Этапов пока нет.</p>')+'</div><form id="cloudStageForm" class="master-form"><label>Новый этап<input name="title" required></label><label>Описание<input name="description"></label><label>Статус<select name="status"><option value="planned">Запланировано</option><option value="in_progress">В работе</option><option value="completed">Завершено</option></select></label><button type="submit">Добавить этап</button></form></section><section class="panel" style="display:none"><h2>Расходы</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' · '+Number(x.amount).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Расходов пока нет.</p>')+'<form id="cloudExpenseForm" class="master-form"><label>Наименование<input name="title" required></label><label>Сумма, ₽<input name="amount" type="number" min="0" step="0.01" required></label><label>Категория<select name="category"><option value="materials">Материалы</option><option value="work">Работа</option><option value="services">Услуги</option></select></label><label>Комментарий<input name="note"></label><button type="submit">Добавить расход</button></form></section>'+workFinanceHtml+purchaseHtml+'<section class="panel" style="padding:18px;margin:16px 0"><h2>Сметы</h2>'+(estimates.length?estimates.map(x=>'<p>Версия '+x.version+' · '+esc(x.status)+'</p>').join(''):'<p>Смет пока нет.</p>')+'<form id="cloudEstimateForm" class="master-form"><label>Позиция сметы<input name="title" required></label><label>Количество<input name="quantity" type="number" min="0" step="0.01" value="1"></label><label>Цена за единицу, ₽<input name="unit_price" type="number" min="0" step="0.01" required></label><button type="submit">Создать смету с позицией</button></form></section><section class="panel" style="padding:18px;margin:16px 0"><h2>Фотоотчёты</h2>'+(reports.length?reports.map(x=>'<p><b>'+esc(x.title)+'</b> · '+esc(x.note)+'</p>').join(''):'<p>Фотоотчётов пока нет.</p>')+'<form id="cloudReportForm" class="master-form"><label>Заголовок<input name="title" value="Фотоотчёт"></label><label>Комментарий<input name="note"></label><label>Фотографии<input name="files" type="file" accept="image/*" multiple required></label><p id="cloudReportStatus" role="status" aria-live="polite" style="font-size:12px;color:#52705f"></p><button type="submit">Загрузить фотоотчёт</button></form></section>');
 const createLinkBtn=body.querySelector('#createCustomerLink');
 const linkResult=body.querySelector('#customerLinkResult');
 createLinkBtn.onclick=async()=>{
  createLinkBtn.disabled=true;createLinkBtn.textContent='Создаём ссылку…';linkResult.textContent='';
  try{
   const code=await PortalCloud.createAccessCode(projectId);
   const customerUrl=new URL('customer.html',window.location.href);customerUrl.searchParams.set('join',code);const link=customerUrl.href;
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
 body.querySelector('#backProjects').onclick=()=>{localStorage.removeItem(MASTER_ACTIVE_PROJECT_KEY);openMaster(profile)};
 body.querySelector('#deleteCurrentProject').onclick=()=>deleteProjectForever(profile,projectId,project.name);
 body.querySelector('#cloudStageForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await PortalCloud.addStage(projectId,{title:f.get('title'),description:f.get('description'),status:f.get('status')});await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}};
 body.querySelectorAll('[data-cloud-stage]').forEach(sel=>sel.onchange=async()=>{try{await PortalCloud.updateStage(projectId,sel.dataset.cloudStage,{status:sel.value});}catch(err){alert(err.message||String(err));}});
 body.querySelector('#cloudWorkTotalForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),b=e.target.querySelector('button');b.disabled=true;try{await PortalCloud.updateProjectWorkTotal(projectId,f.get('budget'));await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));b.disabled=false}};
 body.querySelector('#cloudWorkPaymentForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),b=e.target.querySelector('button');b.disabled=true;try{await PortalCloud.createFinanceEntry(projectId,'work_payment',f.get('description'),f.get('amount'));await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));b.disabled=false}};
 body.querySelector('#cloudWorkExpenseForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),b=e.target.querySelector('button');b.disabled=true;try{await PortalCloud.addExpense(projectId,{title:f.get('title'),amount:f.get('amount'),category:'work',note:f.get('note')});await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));b.disabled=false}};
 body.querySelector('#cloudMaterialFundingForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),b=e.target.querySelector('button');b.disabled=true;try{await PortalCloud.createFinanceEntry(projectId,'material_funding',f.get('description'),f.get('amount'));await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));b.disabled=false}};
 body.querySelectorAll('[data-delete-finance]').forEach(btn=>btn.onclick=async()=>{if(!confirm('Удалить эту финансовую операцию?'))return;btn.disabled=true;try{await PortalCloud.deleteFinanceEntry(btn.dataset.deleteFinance);await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));btn.disabled=false}});
 body.querySelector('#cloudExpenseForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await PortalCloud.addExpense(projectId,{title:f.get('title'),amount:f.get('amount'),category:f.get('category'),note:f.get('note')});await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}};
 body.querySelector('#cloudPurchaseForm').onsubmit=async e=>{e.preventDefault();const form=e.target,button=form.querySelector('button[type="submit"]');if(button.disabled)return;const data=new FormData(form),label=button.textContent;button.disabled=true;button.textContent='Сохраняем покупку и файлы…';try{await PortalCloud.createPurchase(projectId,data.get('description'),data.get('amount'),form.elements.files.files);await openMasterProject(profile,projectId)}catch(err){alert('Не удалось сохранить покупку: '+(err.message||String(err)))}finally{if(button.isConnected){button.disabled=false;button.textContent=label}}};
 body.querySelectorAll('[data-delete-purchase]').forEach(btn=>btn.onclick=async()=>{if(!confirm('Удалить эту покупку и прикреплённые чеки навсегда?'))return;btn.disabled=true;try{await PortalCloud.deletePurchase(btn.dataset.deletePurchase);await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err));btn.disabled=false}});

 body.querySelector('#cloudEstimateForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await PortalCloud.createEstimate(projectId,[{title:f.get('title'),quantity:f.get('quantity'),unit_price:f.get('unit_price')}],'');await openMasterProject(profile,projectId)}catch(err){alert(err.message||String(err))}};
 const reportForm=body.querySelector('#cloudReportForm'),reportFiles=body.querySelector('#cloudReportForm').elements.files;
 const reportStatus=reportForm.querySelector('#cloudReportStatus');let pendingReportSave=Promise.resolve();
 const persistSelectedReportFiles=()=>{const selected=Array.from(reportFiles.files||[]);if(!selected.length)return;pendingReportSave=savePendingReport(projectId,reportForm.elements.title.value,reportForm.elements.note.value,selected).then(()=>{if(reportStatus)reportStatus.textContent='Файлы сохранены на устройстве: '+selected.map(file=>file.name).join(', ')}).catch(error=>{console.warn('Pending file save failed',error);if(reportStatus)reportStatus.textContent='Файл выбран. Не закрывай приложение до завершения загрузки.'})};
 reportFiles.addEventListener('change',persistSelectedReportFiles);reportForm.elements.title.addEventListener('input',persistSelectedReportFiles);reportForm.elements.note.addEventListener('input',persistSelectedReportFiles);
 await restorePendingReport(projectId,body);
 reportForm.onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');if(button.disabled)return;const label=button.textContent;button.disabled=true;button.textContent='Загружаем фотографии…';try{await pendingReportSave;let files=Array.from(form.elements.files.files||[]);if(!files.length){let pending=null;try{pending=await readPendingReport(projectId)}catch(error){}if(pending)files=Array.from(pending.files||[])}if(!files.length){alert('Выбери фотографии ещё раз — список файлов пуст.');return}await PortalCloud.createReport(projectId,form.elements.title.value,form.elements.note.value,files);await clearPendingReport(projectId);if(window.RenovationNativeFiles)window.RenovationNativeFiles.clearPendingFiles();await openMasterProject(profile,projectId)}catch(err){if(reportStatus)reportStatus.textContent='Загрузка не завершена. Выбранные файлы сохранены — можно повторить.';alert('Не удалось загрузить фотоотчёт: '+(err.message||String(err)))}finally{if(button.isConnected){button.disabled=false;button.textContent=label}}};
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
 const body=shell(project.name,'<p>'+esc(project.address||'')+' · '+esc(profile.email)+'</p><div class="grid stats"><div class="stat"><div class="stat-head">Бюджет</div><strong>'+Number(project.budget||0).toLocaleString('ru-RU')+' ₽</strong></div><div class="stat"><div class="stat-head">Расходы</div><strong>'+expenses.reduce((s,x)=>s+Number(x.amount||0),0).toLocaleString('ru-RU')+' ₽</strong></div><div class="stat"><div class="stat-head">Этапы</div><strong>'+stages.length+'</strong></div></div><section class="panel" style="padding:18px;margin:16px 0"><h2>Этапы работ</h2>'+(stages.length?stages.map(x=>'<p><b>'+esc(x.title)+'</b> — '+esc(x.status)+'</p>').join(''):'<p>Мастер пока не добавил этапы.</p>')+'</section>'+workFinanceHtml+'<section class="panel" style="padding:18px;margin:16px 0"><h2>Расходы по объекту</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' — '+Number(x.amount).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Расходов пока нет.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Сметы</h2>'+(estimates.length?estimates.map(x=>{const rows=estimateItems.filter(i=>i.estimate_id===x.id);const sum=rows.reduce((n,i)=>n+Number(i.total||0),0);return '<article style="padding:10px 0;border-bottom:1px solid #e8ebf0"><b>Версия '+x.version+' — '+esc(x.status)+'</b>'+(rows.length?rows.map(i=>'<p>'+esc(i.title)+' · '+Number(i.quantity).toLocaleString('ru-RU')+' '+esc(i.unit)+' × '+Number(i.unit_price).toLocaleString('ru-RU')+' ₽ = '+Number(i.total).toLocaleString('ru-RU')+' ₽</p>').join(''):'<p>Позиции пока не добавлены.</p>')+'<strong>Итого: '+sum.toLocaleString('ru-RU')+' ₽</strong></article>'}).join(''):'<p>Смета пока не добавлена.</p>')+'</section><section class="panel" style="padding:18px;margin:16px 0"><h2>Фотоотчёты</h2>'+(reportDetails.length?reportDetails.map(x=>'<article style="padding:10px 0;border-bottom:1px solid #e8ebf0"><b>'+esc(x.report.title)+'</b><p>'+esc(x.report.note)+'</p>'+(x.links.length?x.links.map(y=>'<p><a href="'+esc(y.url)+'" target="_blank" rel="noopener">'+esc(y.file.original_name)+'</a></p>').join(''):'<p>В этом отчёте нет прикреплённых файлов.</p>')+'</article>').join(''):'<p>Фотоотчётов пока нет.</p>')+'</section>');
}
async function auth(){
 await sessionRestorePromise;
 if(currentProfile)return;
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

// Recover the persisted Supabase session when WebView reloads after the Android
// file picker or the operating system recreates the Activity.
sessionRestorePromise = (async function restoreSavedMasterSession(){
 try{
  const {data,error}=await PortalCloud.getClient().auth.getSession();
  if(error)throw error;
  if(!data||!data.session||!data.session.user)return;
  msg('Восстанавливаем сохранённый вход…');
  const profile=await PortalCloud.getProfile();
  if(profile.role==='master'){
   const lastProjectId=localStorage.getItem(MASTER_ACTIVE_PROJECT_KEY);
   if(lastProjectId){try{await openMasterProject(profile,lastProjectId)}catch(projectError){console.warn('Could not restore last project',projectError);localStorage.removeItem(MASTER_ACTIVE_PROJECT_KEY);await openMaster(profile)}}else await openMaster(profile);
  }else{
   msg('Сохранённый вход не относится к мастеру. Войдите под аккаунтом мастера.');
  }
 }catch(error){
  currentProfile=null;
  console.warn('[Ремонт рядом] Не удалось восстановить сессию мастера',error);
  msg('Не удалось автоматически восстановить вход: '+(error.message||String(error)));
 }
})();

})();
