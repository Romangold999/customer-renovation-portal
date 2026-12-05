(function(){
'use strict';
const $=s=>document.querySelector(s),code=new URLSearchParams(location.search).get('join')||'',root=$('#customerRoot');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const statusName=s=>({planned:'Запланировано',in_progress:'В работе',completed:'Завершено',blocked:'Приостановлено'}[s]||s||'—');
function showError(message){
 root.innerHTML='<section class="customer-card"><div class="brand-mark">Р<span>·</span></div><p class="eyebrow">КАБИНЕТ ЗАКАЗЧИКА</p><h1>Не удалось открыть объект</h1><p class="customer-error">'+esc(message)+'</p><p class="customer-muted">Попросите мастера проверить ссылку или создать новую.</p></section>';
}
function render(data){
 const project=data.project,stages=data.stages||[],expenses=data.expenses||[],estimates=data.estimates||[],items=data.estimateItems||[],reports=data.reports||[],purchases=data.purchases||[],financeEntries=data.financeEntries||[];
 const spend=expenses.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const materialSpend=purchases.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const workPayments=financeEntries.filter(x=>x.entry_type==='work_payment'),materialFunding=financeEntries.filter(x=>x.entry_type==='material_funding');
 const workReceived=workPayments.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const workSpend=expenses.filter(x=>x.category==='work').reduce((sum,x)=>sum+Number(x.amount||0),0);
 const workCash=workReceived-workSpend,workDue=Math.max(0,Number(project.budget||0)-workReceived);
 const materialReceived=materialFunding.reduce((sum,x)=>sum+Number(x.amount||0),0),materialBalance=materialReceived-materialSpend;
 const rub=n=>money(n);
 const workPaymentsHtml=workPayments.length?workPayments.map(x=>'<article class="customer-report"><div class="customer-purchase-head"><div><b>'+esc(x.description||'Поступление')+'</b><p class="customer-muted">'+new Date(x.created_at).toLocaleString('ru-RU')+'</p></div><b>'+rub(x.amount)+'</b></div></article>').join(''):'<p class="customer-muted">Поступлений пока нет.</p>';
 const workExpenses=expenses.filter(x=>x.category==='work');
 const workExpensesHtml=workExpenses.length?workExpenses.map(x=>'<article class="customer-report"><div class="customer-purchase-head"><div><b>'+esc(x.title)+'</b><p class="customer-muted">'+new Date(x.created_at||x.expense_date).toLocaleString('ru-RU')+'</p>'+(x.note?'<p class="customer-muted">'+esc(x.note)+'</p>':'')+'</div><b>'+rub(x.amount)+'</b></div></article>').join(''):'<p class="customer-muted">Расходов по работам пока нет.</p>';
 const materialFundingHtml=materialFunding.length?materialFunding.map(x=>'<article class="customer-report"><div class="customer-purchase-head"><div><b>'+esc(x.description||'Пополнение')+'</b><p class="customer-muted">'+new Date(x.created_at).toLocaleString('ru-RU')+'</p></div><b>'+rub(x.amount)+'</b></div></article>').join(''):'<p class="customer-muted">Пополнений пока нет.</p>';
 const estimateHtml=estimates.length?estimates.map(x=>{
  const rows=items.filter(i=>i.estimate_id===x.id),sum=rows.reduce((n,i)=>n+Number(i.total||0),0);
  return '<article class="customer-report"><b>Версия '+esc(x.version)+' · '+esc(x.status)+'</b>'+
   (rows.length?rows.map(i=>'<p>'+esc(i.title)+' · '+Number(i.quantity).toLocaleString('ru-RU')+' '+esc(i.unit)+' × '+money(i.unit_price)+' = '+money(i.total)+'</p>').join(''):'<p class="customer-muted">Позиции пока не добавлены.</p>')+
   '<b>Итого: '+money(sum)+'</b></article>';
 }).join(''):'<p class="customer-muted">Смета пока не добавлена.</p>';
 const purchaseHtml=purchases.length?purchases.map(p=>{
  const files=p.files||[];
  const attachments=files.map(f=>{
   if(String(f.mime_type||'').startsWith('image/'))return '<img class="customer-photo" src="'+esc(f.url)+'" alt="'+esc(f.original_name)+'" loading="lazy" draggable="false">';
   if(f.mime_type==='application/pdf')return '<div class="customer-pdf"><iframe src="'+esc(f.url)+'#toolbar=0&navpanes=0'+'" title="'+esc(f.original_name)+'"></iframe></div>';
   return '';
  }).join('');
  return '<article class="customer-report"><div class="customer-purchase-head"><div><b>'+esc(p.description)+'</b><p class="customer-muted">'+new Date(p.created_at).toLocaleString('ru-RU')+'</p></div><b>'+money(p.amount)+'</b></div>'+(attachments?'<div class="customer-photo-grid">'+attachments+'</div>':'<p class="customer-muted">Чек не прикреплён.</p>')+'</article>';
 }).join(''):'<p class="customer-muted">Покупок пока нет.</p>';
 const reportHtml=reports.length?reports.map(r=>{
  const photos=(r.files||[]).filter(f=>String(f.mime_type||'').startsWith('image/'));
  return '<article class="customer-report"><b>'+esc(r.title)+'</b><p>'+esc(r.note||'')+'</p>'+
   (photos.length?'<div class="customer-photo-grid">'+photos.map(f=>'<img class="customer-photo" src="'+esc(f.url)+'" alt="'+esc(f.original_name)+'" loading="lazy" draggable="false">').join('')+'</div>':'<p class="customer-muted">Фотографий пока нет.</p>')+
   '</article>';
 }).join(''):'<p class="customer-muted">Фотоотчётов пока нет.</p>';
 root.innerHTML='<section class="customer-card"><div class="brand-mark">Р<span>·</span></div><p class="eyebrow">РЕМОНТ РЯДОМ · ВАШ ОБЪЕКТ</p><h1>'+esc(project.name)+'</h1><p class="customer-muted">'+esc(project.address||'Адрес не указан')+'</p>'+
  '<div class="customer-stat-grid"><div class="customer-stat"><small>Этапов работ</small><b>'+stages.length+'</b></div><div class="customer-stat"><small>Покупок материалов</small><b>'+purchases.length+'</b></div></div>'+
  '<section class="customer-section"><h2>Баланс за работы</h2><div class="customer-stat-grid"><div class="customer-stat"><small>Стоимость работ</small><b>'+money(project.budget)+'</b></div><div class="customer-stat"><small>Поступило</small><b>'+money(workReceived)+'</b></div><div class="customer-stat"><small>Потрачено</small><b>'+money(workSpend)+'</b></div><div class="customer-stat"><small>Остаток полученных денег</small><b>'+money(workCash)+'</b></div><div class="customer-stat"><small>Ещё получить</small><b>'+money(workDue)+'</b></div></div><div class="customer-progress"><div style="height:10px;background:#edf0f4;border-radius:20px;overflow:hidden"><div style="height:10px;width:'+Math.min(100,Number(project.budget)>0?workReceived/Number(project.budget)*100:0)+'%;background:#16a34a;border-radius:20px"></div></div></div><h3>Поступления от заказчика</h3>'+workPaymentsHtml+'<h3>Расходы по работам</h3>'+workExpensesHtml+'</section>'+
  '<section class="customer-section"><h2>Баланс материалов</h2><div class="customer-stat-grid"><div class="customer-stat"><small>Всего перечислено</small><b>'+money(materialReceived)+'</b></div><div class="customer-stat"><small>Потрачено</small><b>'+money(materialSpend)+'</b></div><div class="customer-stat"><small>Остаток</small><b>'+money(materialBalance)+'</b></div></div><div style="height:10px;background:#edf0f4;border-radius:20px;overflow:hidden;margin:12px 0"><div style="height:10px;width:'+Math.min(100,materialReceived>0?materialSpend/materialReceived*100:0)+'%;background:#d97706;border-radius:20px"></div></div><h3>Пополнения на материалы</h3>'+materialFundingHtml+'</section>'+
  '<section class="customer-section"><h2>Этапы работ</h2>'+(stages.length?stages.map(x=>'<p><b>'+esc(x.title)+'</b> — '+esc(statusName(x.status))+(x.description?'<br><span class="customer-muted">'+esc(x.description)+'</span>':'')+'</p>').join(''):'<p class="customer-muted">Мастер пока не добавил этапы.</p>')+'</section>'+
  '<section class="customer-section"><h2>Дополнительные расходы</h2>'+(expenses.filter(x=>x.category!=='work').length?expenses.filter(x=>x.category!=='work').map(x=>'<p>'+esc(x.title)+' — <b>'+money(x.amount)+'</b></p>').join(''):'<p class="customer-muted">Дополнительных расходов пока нет.</p>')+'</section>'+
  '<section class="customer-section"><h2>Покупки и чеки</h2><div class="customer-material-total">'+money(materialSpend)+' потрачено на материалы</div>'+purchaseHtml+'</section>'+
  '<section class="customer-section"><h2>Сметы</h2>'+estimateHtml+'</section>'+
  '<section class="customer-section"><h2>Фотоотчёты</h2>'+reportHtml+'</section>'+
  '<p class="customer-muted">Данные обновляются мастером. Эта страница доступна только по персональной ссылке.</p></section>';
 const counter=root.querySelector('#materialsCounter');
 if(counter){
  const target=Number(counter.dataset.target||0),start=performance.now(),duration=1000;
  const format=n=>Math.round(n).toLocaleString('ru-RU')+' ₽';
  const tick=now=>{const t=Math.min(1,(now-start)/duration),eased=1-Math.pow(1-t,3);counter.textContent=format(target*eased);if(t<1)requestAnimationFrame(tick)};
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)counter.textContent=format(target);
  else requestAnimationFrame(tick);
 }
}
(async function init(){
 if(!/^[0-9a-f]{32}$/i.test(code)){showError('Персональная ссылка неполная или повреждена.');return;}
 let timeoutId;
 try{
  const request=PortalCloud.getPublicProject(code);
  const timeout=new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error('Сервер не ответил за 15 секунд. Проверьте подключение и попросите мастера обновить ссылку.')),15000);});
  const data=await Promise.race([request,timeout]);
  clearTimeout(window.__customerBootTimer);render(data);
 }catch(e){clearTimeout(window.__customerBootTimer);showError(e.message||String(e));}
 finally{if(timeoutId)clearTimeout(timeoutId);}
})();
})();
