const $=s=>document.querySelector(s), money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
const data={progress:45,spent:385000,budget:860000,paid:420000,
stages:[['Подготовка и демонтаж','Защита помещений, демонтаж старых покрытий и вывоз мусора.','Завершено · 18 ноября','done'],['Черновая электрика','Разводка кабелей, подрозетники и подготовка щита.','В работе · 2–6 декабря','active'],['Штукатурка и выравнивание','Подготовка стен и углов под чистовую отделку.','План · 7–14 декабря','planned'],['Сантехника','Разводка водоснабжения и канализации.','План · 15–19 декабря','planned'],['Чистовая отделка','Покраска, декоративные покрытия и укладка плитки.','План · после черновых работ','planned']],
events:[['▧','Добавлен фотоотчёт','Черновая электрика · 6 новых фотографий','Сегодня, 16:40'],['✓','Завершён демонтаж','Работы приняты, помещение подготовлено','Вчера, 18:20'],['₽','Добавлен расход','Кабель и расходные материалы · 18 500 ₽','2 декабря, 12:15']],
expenses:[['Кабель и расходные материалы','Материалы',18500,'02.12.2026'],['Работы по демонтажу','Работа',42000,'29.11.2026'],['Вывоз строительного мусора','Услуги',8500,'28.11.2026'],['Защита пола и помещений','Материалы',6200,'26.11.2026']],
reports:[['Электрика: разводка кабеля','Сегодня · 16:40','6 фотографий','⚡'],['Демонтаж: результат','Вчера · 18:20','8 фотографий','▤'],['Общий вид объекта','30 ноября · 14:10','4 фотографии','⌂']],
estimate:[['Демонтаж перегородок','Работа',42000,'Выполнено'],['Электромонтажные работы','Работа',95000,'В работе'],['Кабель и расходники','Материалы',38500,'Частично'],['Штукатурка стен','Работа',110000,'Ожидает']]};
function show(tab='home'){
const titles={home:'Обзор ремонта',stages:'Этапы работ',reports:'Фотоотчёты',finance:'Финансы объекта',estimate:'Смета работ'};
$('#pageTitle').textContent=titles[tab];document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));const c=$('#content');
if(tab==='home')c.innerHTML='<div class="greeting"><div><h1>Здравствуйте! 👋</h1><p>Вот что происходит на вашем объекте прямо сейчас.</p></div><span class="updated">Обновлено сегодня, 16:40</span></div><div class="grid stats"><div class="stat"><div class="stat-head">Готовность объекта <span class="stat-icon">◴</span></div><strong>'+data.progress+'%</strong><small>12 из 27 запланированных задач</small></div><div class="stat"><div class="stat-head">Потрачено по объекту <span class="stat-icon">₽</span></div><strong>'+money(data.spent)+'</strong><small>Из бюджета '+money(data.budget)+'</small></div><div class="stat"><div class="stat-head">Оплачено вами <span class="stat-icon">✓</span></div><strong>'+money(data.paid)+'</strong><small>Остаток бюджета '+money(data.budget-data.spent)+'</small></div></div><div class="panel progress-panel"><div class="panel-title"><h3>Общий ход ремонта</h3><span class="status">Идём по плану</span></div><div class="progress-line"><span style="width:'+data.progress+'%"></span></div><div class="progress-meta"><span>Начало · 18 ноября</span><b>'+data.progress+'% выполнено</b><span>План · 28 февраля</span></div></div><div class="grid two-col"><section class="panel"><div class="panel-title"><h3>Последние события</h3><a href="#" data-go="reports">Все отчёты →</a></div><div class="timeline">'+data.events.map(e=>'<div class="event"><div class="event-icon">'+e[0]+'</div><div><b>'+e[1]+'</b><p>'+e[2]+'</p></div><time>'+e[3]+'</time></div>').join('')+'</div></section><section class="panel"><div class="panel-title"><h3>Текущий этап</h3><span class="status">В работе</span></div><h3 style="font:700 15px Manrope;margin:0 0 7px">Черновая электрика</h3><p style="font-size:10px;color:#8994a5;line-height:1.6">Разводка кабелей, установка подрозетников и подготовка электрического щита.</p><div class="next-box"><small>СЛЕДУЮЩИЙ ЭТАП</small><b>Штукатурка и выравнивание</b><p>Планируемое начало: 7 декабря</p></div></section></div>';
if(tab==='stages')c.innerHTML='<div class="section-heading"><div><h1>Этапы ремонта</h1><p>План работ и текущий статус по каждому этапу</p></div></div><div class="stage-list">'+data.stages.map((s,i)=>'<article class="stage-card '+s[3]+'"><div class="stage-num">'+(s[3]==='done'?'✓':String(i+1).padStart(2,'0'))+'</div><div><h3>'+s[0]+'</h3><p>'+s[1]+'</p><small>'+s[2]+'</small></div><span class="status" style="'+(s[3]==='planned'?'background:#f1f4f8;color:#7e899a':s[3]==='active'?'background:#fff4df;color:#b07a22':'')+'">'+(s[3]==='done'?'Завершено':s[3]==='active'?'В работе':'Запланировано')+'</span></article>').join('')+'</div>';
if(tab==='reports')c.innerHTML='<div class="section-heading"><div><h1>Фотоотчёты</h1><p>Фотографии и заметки мастера по ходу ремонта</p></div><span class="tag">18 фото · 3 отчёта</span></div><div class="grid report-grid">'+data.reports.map(r=>'<article class="report-card"><div class="report-photo">'+r[3]+'</div><div class="report-body"><b>'+r[0]+'</b><p>'+r[2]+' · Фото будут доступны в опубликованном отчёте.</p><small>'+r[1]+'</small></div></article>').join('')+'</div><p class="tiny" style="text-align:left">В демонстрации показаны макеты карточек. Реальные фотографии загружаются мастером после подключения хранилища.</p>';
if(tab==='finance')c.innerHTML='<div class="section-heading"><div><h1>Финансы объекта</h1><p>Прозрачный учёт расходов и оплат</p></div></div><div class="finance-total"><div class="stat"><div class="stat-head">Общие расходы</div><strong>'+money(data.spent)+'</strong><small>Материалы, работа и услуги</small></div><div class="stat"><div class="stat-head">Оплачено</div><strong>'+money(data.paid)+'</strong><small>Платежи заказчика</small></div><div class="stat"><div class="stat-head">Бюджет сметы</div><strong>'+money(data.budget)+'</strong><small>Плановая стоимость</small></div></div><div class="panel"><div class="panel-title"><h3>История расходов</h3><span class="tag">Демо-данные</span></div><table class="table"><thead><tr><th>Статья</th><th>Категория</th><th>Сумма</th><th>Дата</th></tr></thead><tbody>'+data.expenses.map(x=>'<tr><td>'+x[0]+'</td><td><span class="tag">'+x[1]+'</span></td><td class="amount">'+money(x[2])+'</td><td>'+x[3]+'</td></tr>').join('')+'</tbody></table></div>';
if(tab==='estimate')c.innerHTML='<div class="section-heading"><div><h1>Смета работ</h1><p>Состав работ, стоимость и состояние выполнения</p></div></div><div class="panel"><div class="panel-title"><h3>Согласованная смета</h3><span class="tag">Версия 1 · 18.11.2026</span></div><table class="table"><thead><tr><th>Наименование</th><th>Тип</th><th>Стоимость</th><th>Статус</th></tr></thead><tbody>'+data.estimate.map(x=>'<tr><td>'+x[0]+'</td><td>'+x[1]+'</td><td class="amount">'+money(x[2])+'</td><td><span class="tag">'+x[3]+'</span></td></tr>').join('')+'</tbody></table><div class="money-line" style="margin-top:12px"><span>Итого по смете</span><b>'+money(data.estimate.reduce((sum,x)=>sum+Number(x[2]||0),0))+'</b></div></div>';
}
$('#demoBtn').addEventListener('click',()=>{$('#login').classList.add('hidden');$('#app').classList.remove('hidden');show('home')});
$('#loginBtn').addEventListener('click',()=>{const code=$('#accessCode').value.trim(),project=masterData.projects.find(p=>String(p.accessCode)===code);if(project){masterData.activeProjectId=project.id;saveMaster();$('#demoBtn').click()}else alert('Код не найден. Проверьте код доступа, выданный мастером.')});
$('#exitBtn').addEventListener('click',()=>{$('#app').classList.add('hidden');$('#login').classList.remove('hidden')});
$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)show(b.dataset.tab)});
$('#content').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){e.preventDefault();show(b.dataset.go)}});

// Отдельный демонстрационный кабинет мастера. Все изменения остаются в localStorage этого браузера.
const MASTER_KEY='renovationMasterDemoV1';
const SHARED_KEY='renovationPortalDataV1';
const masterSeed={
 stages:[
  {name:'Подготовка и демонтаж',status:'Завершено',date:'18 ноября'},
  {name:'Черновая электрика',status:'В работе',date:'2–6 декабря'},
  {name:'Штукатурка и выравнивание',status:'Запланировано',date:'7–14 декабря'},
  {name:'Сантехника',status:'Запланировано',date:'15–19 декабря'}
 ],
 expenses:[
  {name:'Кабель и расходные материалы',category:'Материалы',amount:18500,date:'02.12.2026'},
  {name:'Работы по демонтажу',category:'Работа',amount:42000,date:'29.11.2026'}
 ],
 reports:[]
};
let masterData;
try{masterData=JSON.parse(localStorage.getItem(SHARED_KEY)||localStorage.getItem(MASTER_KEY))||structuredClone(masterSeed)}catch(e){masterData=JSON.parse(JSON.stringify(masterSeed))}
if(!Array.isArray(masterData.projects)){
 const legacy=masterData;
 masterData={activeProjectId:'project-001',projects:[{id:'project-001',name:'Квартира · №001',address:'Демонстрационный объект',customerName:'Заказчик демонстрационного объекта',customerPhone:'',accessCode:'4821',status:'Активен',stages:legacy.stages||[],expenses:legacy.expenses||[],reports:legacy.reports||[],estimate:data.estimate.map(x=>x.slice())}]};
}
if(!masterData.projects.length)masterData.projects=[{id:'project-001',name:'Новый объект',address:'',customerName:'Заказчик',customerPhone:'',accessCode:'4821',status:'Активен',stages:[],expenses:[],reports:[],estimate:[]}];
masterData.projects.forEach(p=>{p.stages=Array.isArray(p.stages)?p.stages:[];p.expenses=Array.isArray(p.expenses)?p.expenses:[];p.reports=Array.isArray(p.reports)?p.reports:[];p.estimate=Array.isArray(p.estimate)?p.estimate:[];p.status=p.status||'Активен'});
if(!masterData.projects.some(p=>p.id===masterData.activeProjectId))masterData.activeProjectId=masterData.projects[0].id;
function activeProject(){return masterData.projects.find(p=>p.id===masterData.activeProjectId)||masterData.projects[0]}
function syncCustomerData(project=activeProject()){
 if(!project)return;
 const stages=Array.isArray(project.stages)?project.stages:[];
 const expenses=Array.isArray(project.expenses)?project.expenses:[];
 const reports=Array.isArray(project.reports)?project.reports:[];
 data.projectName=project.name;
 data.stages=stages.map((x,i)=>[x.name||('Этап '+(i+1)),x.description||'Информация по этапу будет добавлена мастером.',x.date||'Срок не указан',x.status==='Завершено'?'done':x.status==='В работе'?'active':'planned']);
 data.expenses=expenses.map(x=>[x.name||'Расход',x.category||'Прочее',Number(x.amount||0),x.date||'—']);
 data.reports=reports.map(x=>[x.title||x.name||'Фотоотчёт',x.date||'Добавлен мастером',(Number(x.count)||0)+' файлов · '+(x.note||'Без комментария'),'▧']);
 data.estimate=(Array.isArray(project.estimate)?project.estimate:[]).map(x=>Array.isArray(x)?x:[x.name||'Работа',x.category||'Работа',Number(x.amount||0),x.status||'Запланировано']);
 data.spent=expenses.reduce((sum,x)=>sum+Number(x.amount||0),0);
 data.progress=stages.length?Math.round(stages.filter(x=>x.status==='Завершено').length/stages.length*100):0;
 const projectLabel=document.querySelector('.project-switch b');
 if(projectLabel)projectLabel.textContent=project.name;
}
function saveMaster(){
 syncCustomerData();
 const payload=JSON.stringify(masterData);
 localStorage.setItem(SHARED_KEY,payload);
 localStorage.setItem(MASTER_KEY,payload);
}
syncCustomerData();
function masterMoney(n){return new Intl.NumberFormat('ru-RU').format(n)+' ₽'}
function masterShow(tab='overview'){
 document.querySelectorAll('.master-tab').forEach(b=>b.classList.toggle('active',b.dataset.masterTab===tab));
 const project=activeProject(), c=$('#masterContent'), spent=project.expenses.reduce((a,x)=>a+Number(x.amount||0),0);
 if(tab==='overview'){
  c.innerHTML='<div class="master-kpis"><div class="master-kpi"><small>Активные объекты</small><strong>'+masterData.projects.filter(p=>p.status==='Активен').length+'</strong><span>' + project.name + '</span></div><div class="master-kpi"><small>Этапы в работе</small><strong>'+project.stages.filter(x=>x.status==='В работе').length+'</strong><span>По текущему объекту</span></div><div class="master-kpi"><small>Зафиксировано расходов</small><strong>'+masterMoney(spent)+'</strong><span>'+project.expenses.length+' записей</span></div><div class="master-kpi"><small>Фотоотчёты</small><strong>'+project.reports.length+'</strong><span>Локально в демо</span></div></div><div class="master-columns"><section class="master-panel"><div class="master-panel-head"><h3>' + project.name + '</h3><span class="master-pill">Активен</span></div><div class="master-list">'+project.stages.map(x=>'<div class="master-row"><div><b>'+x.name+'</b><small>'+x.date+'</small></div><span class="master-pill '+(x.status==='В работе'?'pending':'')+'">'+x.status+'</span></div>').join('')+'</div></section><section class="master-panel"><h3>Быстрые действия</h3><div class="master-actions"><button class="master-action" data-master-go="stages"><span>☷</span><b>Обновить этап</b><small>Статус и сроки</small></button><button class="master-action" data-master-go="finance"><span>₽</span><b>Добавить расход</b><small>Материалы и работа</small></button><button class="master-action" data-master-go="reports"><span>▧</span><b>Фотоотчёт</b><small>Добавить материалы</small></button></div></section></div>';
 }
 if(tab==='stages'){
  c.innerHTML='<section class="master-panel"><h3>Этапы работ по объекту</h3><div class="master-list">'+project.stages.map((x,i)=>'<div class="master-row"><div><b>'+x.name+'</b><small>'+x.date+'</small></div><select data-stage-status="'+i+'" class="stage-status-select"><option '+(x.status==='Запланировано'?'selected':'')+'>Запланировано</option><option '+(x.status==='В работе'?'selected':'')+'>В работе</option><option '+(x.status==='Завершено'?'selected':'')+'>Завершено</option></select></div>').join('')+'</div></section><section class="master-panel"><h3>Добавить этап</h3><form id="stageForm" class="master-form"><label>Название этапа<input name="name" required placeholder="Например, укладка плитки"></label><label>Сроки<input name="date" placeholder="Например, 20–25 декабря"></label><label class="full">Статус<select name="status"><option>Запланировано</option><option>В работе</option><option>Завершено</option></select></label><button type="submit">Добавить этап</button></form></section>';
 }
 if(tab==='finance'){
  c.innerHTML='<section class="master-panel"><div class="master-panel-head"><h3>Расходы по объекту</h3><b>'+masterMoney(spent)+'</b></div><div class="master-list">'+project.expenses.map(x=>'<div class="master-row"><div><b>'+x.name+'</b><small>'+x.category+' · '+x.date+'</small></div><strong>'+masterMoney(Number(x.amount))+'</strong></div>').join('')+'</div></section><section class="master-panel"><h3>Добавить расход</h3><form id="expenseForm" class="master-form"><label>Наименование<input name="name" required placeholder="Что купили или сделали"></label><label>Сумма, ₽<input name="amount" required type="number" min="1" step="1" placeholder="0"></label><label>Категория<select name="category"><option>Материалы</option><option>Работа</option><option>Услуги</option><option>Доставка</option></select></label><label>Дата<input name="date" type="date" value="2026-12-05"></label><button type="submit">Сохранить расход</button></form></section>';
 }
 if(tab==='reports'){
  c.innerHTML='<section class="master-panel"><h3>Фотоотчёты объекта</h3><p style="font-size:11px;color:#8994a5">В этом макете выбираемые файлы не загружаются на сервер — сохраняются только названия файлов в браузере.</p><form id="reportForm" class="master-form"><label class="full">Выбрать фотографии<input name="photos" type="file" accept="image/*" multiple required></label><label class="full">Комментарий к отчёту<textarea name="note" placeholder="Что сделано на объекте?"></textarea></label><button type="submit">Добавить в демо-отчёт</button></form></section><section class="master-panel"><h3>Добавленные отчёты</h3>'+(project.reports.length?'<div class="master-list">'+project.reports.map(x=>'<div class="master-row"><div><b>'+x.name+'</b><small>'+x.note+'</small></div><span class="master-pill">'+x.count+' файлов</span></div>').join('')+'</div>':'<div class="master-empty">Пока нет добавленных отчётов</div>')+'</section>';
 }
 if(tab==='estimate'){
  const items=project.estimate.map(x=>Array.isArray(x)?{name:x[0],category:x[1],amount:x[2],status:x[3]}:x);
  const total=items.reduce((sum,x)=>sum+Number(x.amount||0),0);
  c.innerHTML='<section class="master-panel"><div class="master-panel-head"><h3>Смета · '+project.name+'</h3><b>'+masterMoney(total)+'</b></div>'+(items.length?'<div class="master-list">'+items.map(x=>'<div class="master-row"><div><b>'+x.name+'</b><small>'+x.category+' · '+x.status+'</small></div><strong>'+masterMoney(Number(x.amount))+'</strong></div>').join('')+'</div>':'<div class="master-empty">Смета пока не заполнена</div>')+'</section><section class="master-panel"><h3>Добавить позицию сметы</h3><form id="estimateForm" class="master-form"><label>Наименование<input name="name" required placeholder="Например, штукатурка стен"></label><label>Стоимость, ₽<input name="amount" required type="number" min="0" step="1" placeholder="0"></label><label>Категория<select name="category"><option>Работа</option><option>Материалы</option><option>Услуги</option></select></label><label>Статус<select name="status"><option>Запланировано</option><option>В работе</option><option>Выполнено</option></select></label><button type="submit">Добавить в смету</button></form></section>';
 }
 if(tab==='customers'){
  c.innerHTML='<section class="master-panel"><div class="master-panel-head"><h3>Объекты и заказчики</h3><span class="master-pill">'+masterData.projects.length+' объектов</span></div><div class="master-list">'+masterData.projects.map(p=>'<div class="master-row"><div><b>'+p.name+'</b><small>'+p.customerName+' · '+(p.address||'Адрес не указан')+'</small><small>Код доступа: <strong class="project-code">'+p.accessCode+'</strong></small></div><button class="master-primary" data-project-id="'+p.id+'">'+(p.id===masterData.activeProjectId?'Текущий объект':'Открыть объект')+'</button></div>').join('')+'</div></section><section class="master-panel"><h3>Добавить объект и заказчика</h3><form id="projectForm" class="master-form"><label>Название объекта<input name="name" required placeholder="Например, Квартира · ЖК Сосновый"></label><label>Имя заказчика<input name="customerName" required placeholder="Имя и фамилия"></label><label>Телефон заказчика<input name="customerPhone" type="tel" placeholder="+7 ..."></label><label>Адрес объекта<input name="address" placeholder="Город, улица, дом"></label><button type="submit">Создать объект</button></form></section>';
 }
}
const masterLaunchButton=$('#masterDemoBtn');if(masterLaunchButton)masterLaunchButton.addEventListener('click',()=>{$('#login').classList.add('hidden');$('#app').classList.add('hidden');$('#masterApp').classList.remove('hidden');masterShow('overview')});
const masterExitButton=$('#masterExitBtn');if(masterExitButton)masterExitButton.addEventListener('click',()=>{$('#masterApp').classList.add('hidden');$('#login').classList.remove('hidden')});
$('#masterApp').addEventListener('click',e=>{const projectButton=e.target.closest('[data-project-id]');if(projectButton){masterData.activeProjectId=projectButton.dataset.projectId;saveMaster();masterShow('customers');return}const t=e.target.closest('[data-master-tab],[data-master-go]');if(t)masterShow(t.dataset.masterTab||t.dataset.masterGo)});
$('#masterContent').addEventListener('change',e=>{if(e.target.matches('[data-stage-status]')){activeProject().stages[Number(e.target.dataset.stageStatus)].status=e.target.value;saveMaster();masterShow('stages')}});
$('#masterContent').addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,fd=new FormData(f);
 if(f.id==='projectForm'){
  const id='project-'+Date.now();
  let accessCode;
  do{accessCode=String(Math.floor(100000+Math.random()*900000))}while(masterData.projects.some(p=>String(p.accessCode)===accessCode));
  masterData.projects.unshift({id,name:String(fd.get('name')).trim(),customerName:String(fd.get('customerName')).trim(),customerPhone:String(fd.get('customerPhone')||'').trim(),address:String(fd.get('address')||'').trim(),accessCode,status:'Активен',stages:[],expenses:[],reports:[],estimate:[]});
  masterData.activeProjectId=id;saveMaster();masterShow('customers');
 }
 if(f.id==='stageForm'){activeProject().stages.push({name:String(fd.get('name')).trim(),date:String(fd.get('date')||'Срок не указан'),status:String(fd.get('status'))});saveMaster();masterShow('stages')}
 if(f.id==='expenseForm'){activeProject().expenses.unshift({name:String(fd.get('name')).trim(),category:String(fd.get('category')),amount:Number(fd.get('amount')),date:String(fd.get('date')||'05.12.2026')});saveMaster();masterShow('finance')}
 if(f.id==='estimateForm'){activeProject().estimate.push({name:String(fd.get('name')).trim(),category:String(fd.get('category')),amount:Number(fd.get('amount')),status:String(fd.get('status'))});saveMaster();masterShow('estimate')}
 if(f.id==='reportForm'){const files=[...f.elements.photos.files];activeProject().reports.unshift({title:'Фотоотчёт · '+new Date().toLocaleDateString('ru-RU'),name:files.map(x=>x.name).join(', '),count:files.length,note:String(fd.get('note')||'Без комментария'),date:new Date().toLocaleString('ru-RU')});saveMaster();masterShow('reports')}
});


// PWA registration and Android master-app entry point
if(typeof window!=='undefined'){
 if(new URLSearchParams(window.location.search).get('mode')==='demo-master' && masterLaunchButton)masterLaunchButton.click();
 if('serviceWorker' in navigator && (location.protocol==='http:' || location.protocol==='https:'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
