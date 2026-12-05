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
 const project=data.project,stages=data.stages||[],expenses=data.expenses||[],estimates=data.estimates||[],items=data.estimateItems||[],reports=data.reports||[];
 const spend=expenses.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const estimateHtml=estimates.length?estimates.map(x=>{
  const rows=items.filter(i=>i.estimate_id===x.id),sum=rows.reduce((n,i)=>n+Number(i.total||0),0);
  return '<article class="customer-report"><b>Версия '+esc(x.version)+' · '+esc(x.status)+'</b>'+
   (rows.length?rows.map(i=>'<p>'+esc(i.title)+' · '+Number(i.quantity).toLocaleString('ru-RU')+' '+esc(i.unit)+' × '+money(i.unit_price)+' = '+money(i.total)+'</p>').join(''):'<p class="customer-muted">Позиции пока не добавлены.</p>')+
   '<b>Итого: '+money(sum)+'</b></article>';
 }).join(''):'<p class="customer-muted">Смета пока не добавлена.</p>';
 const reportHtml=reports.length?reports.map(r=>{
  const photos=(r.files||[]).filter(f=>String(f.mime_type||'').startsWith('image/'));
  return '<article class="customer-report"><b>'+esc(r.title)+'</b><p>'+esc(r.note||'')+'</p>'+
   (photos.length?'<div class="customer-photo-grid">'+photos.map(f=>'<img class="customer-photo" src="'+esc(f.url)+'" alt="'+esc(f.original_name)+'" loading="lazy" draggable="false">').join('')+'</div>':'<p class="customer-muted">Фотографий пока нет.</p>')+
   '</article>';
 }).join(''):'<p class="customer-muted">Фотоотчётов пока нет.</p>';
 root.innerHTML='<section class="customer-card"><div class="brand-mark">Р<span>·</span></div><p class="eyebrow">РЕМОНТ РЯДОМ · ВАШ ОБЪЕКТ</p><h1>'+esc(project.name)+'</h1><p class="customer-muted">'+esc(project.address||'Адрес не указан')+'</p>'+
  '<div class="customer-stat-grid"><div class="customer-stat"><small>Бюджет</small><b>'+money(project.budget)+'</b></div><div class="customer-stat"><small>Расходы</small><b>'+money(spend)+'</b></div><div class="customer-stat"><small>Этапы работ</small><b>'+stages.length+'</b></div></div>'+
  '<section class="customer-section"><h2>Этапы работ</h2>'+(stages.length?stages.map(x=>'<p><b>'+esc(x.title)+'</b> — '+esc(statusName(x.status))+(x.description?'<br><span class="customer-muted">'+esc(x.description)+'</span>':'')+'</p>').join(''):'<p class="customer-muted">Мастер пока не добавил этапы.</p>')+'</section>'+
  '<section class="customer-section"><h2>Расходы</h2>'+(expenses.length?expenses.map(x=>'<p>'+esc(x.title)+' — <b>'+money(x.amount)+'</b></p>').join(''):'<p class="customer-muted">Расходов пока нет.</p>')+'</section>'+
  '<section class="customer-section"><h2>Сметы</h2>'+estimateHtml+'</section>'+
  '<section class="customer-section"><h2>Фотоотчёты</h2>'+reportHtml+'</section>'+
  '<p class="customer-muted">Данные обновляются мастером. Эта страница доступна только по персональной ссылке.</p></section>';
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
