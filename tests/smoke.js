const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert");
class FakeElement{constructor(id){this.id=id;this.listeners={};this.dataset={};this.innerHTML="";this.textContent="";this.value="";this.classList={add(){},remove(){},toggle(){}}}addEventListener(t,f){this.listeners[t]=f}click(){if(this.listeners.click)this.listeners.click()}}
const elements={},get=s=>elements[s]||(elements[s]=new FakeElement(s)),storage={};
const localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=String(v)};
const document={querySelector:get,querySelectorAll:()=>[]};
class FakeFormData{constructor(form){this.form=form}get(k){return this.form.values?.[k]??""}}
const context={document,localStorage,structuredClone,Intl,Date,console,alert(){},FormData:FakeFormData};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8"),context);
get("#masterDemoBtn").click();
function masterTab(tab){get("#masterApp").listeners.click({target:{closest(sel){if(sel==="[data-project-id]")return null;if(sel==="[data-master-tab],[data-master-go]")return{dataset:{masterTab:tab}};return null}}})}
function submit(form){get("#masterContent").listeners.submit({preventDefault(){},target:form})}
masterTab("customers");
submit({id:"projectForm",values:{name:"Объект тестирования",customerName:"Анна Смирнова",customerPhone:"+79990000000",address:"Тестовый адрес"}});
let db=JSON.parse(storage.renovationPortalDataV1);
const project=db.projects.find(x=>x.name==="Объект тестирования");
assert(project,"project not created");
assert(/^\d{6}$/.test(project.accessCode),"access code invalid");
masterTab("stages");
submit({id:"stageForm",values:{name:"Укладка плитки",date:"10–15 декабря",status:"В работе"}});
masterTab("finance");
submit({id:"expenseForm",values:{name:"Клей для плитки",category:"Материалы",amount:"12500",date:"05.12.2026"}});
masterTab("estimate");
submit({id:"estimateForm",values:{name:"Укладка плитки",amount:"150000",category:"Работа",status:"Выполнено"}});
masterTab("reports");
submit({id:"reportForm",values:{note:"Первый фотоотчёт"},elements:{photos:{files:[{name:"bathroom-01.jpg"},{name:"bathroom-02.jpg"}]}}});
db=JSON.parse(storage.renovationPortalDataV1);
const saved=db.projects.find(x=>x.id===project.id),original=db.projects.find(x=>x.id==="project-001");
assert(saved.stages.length===1,"stage not saved");
assert(saved.expenses.length===1&&saved.expenses[0].amount===12500,"expense not saved");
assert(saved.estimate.length===1&&saved.estimate[0].amount===150000,"estimate not saved");
assert(saved.reports.length===1&&saved.reports[0].count===2,"report metadata not saved");
assert(original.stages.length===4,"stage data leaked");
assert(original.estimate.length===4,"estimate data leaked");
get("#accessCode").value=project.accessCode;
get("#loginBtn").click();
function customerTab(tab){get("#nav").listeners.click({target:{closest:()=>({dataset:{tab}})}})}
customerTab("stages");
assert(get("#content").innerHTML.includes("Укладка плитки"),"customer stage missing");
assert(get("#content").innerHTML.includes("В работе"),"customer stage status missing");
customerTab("finance");
assert(get("#content").innerHTML.includes("Клей для плитки"),"customer expense missing");
customerTab("estimate");
assert(get("#content").innerHTML.includes("Укладка плитки"),"customer estimate missing");
assert(get("#content").innerHTML.includes("150"),"customer estimate amount missing");
customerTab("reports");
assert(get("#content").innerHTML.includes("Первый фотоотчёт"),"customer report missing");
const cloudAuthSource=fs.readFileSync(path.join(__dirname,"..","cloud-auth-ui.js"),"utf8");
assert(cloudAuthSource.includes("<h1>'+esc(title)+'</h1>"),"cloud workspace title must be HTML-escaped");
assert(cloudAuthSource.includes("e.target.dataset.submitting==='1'"),"master project form must prevent duplicate submissions");
const portalCloudSource=fs.readFileSync(path.join(__dirname,"..","portal-cloud.js"),"utf8");
assert(portalCloudSource.includes("rpc('create_master_project'"),"cloud project creation must use the master-only RPC");
assert(!portalCloudSource.includes(".from('projects').insert(payload)"),"cloud project creation must not insert directly from the client");
const androidSource=fs.readFileSync(path.join(__dirname,"..","android","src","ru","romgold","renovationmaster","MainActivity.java"),"utf8");
assert(androidSource.includes('https://" + PORTAL_HOST + PORTAL_PATH + "?mode=master'),"master APK must load the GitHub Pages cloud portal");
assert(!androidSource.includes("view.evaluateJavascript"),"master APK must not bypass cloud authentication");
console.log("SMOKE_TEST_OK");
console.log("projects=2 stages=1 expenses=1 estimate_items=1 report_files=2 customer_access_code=6_digits");
