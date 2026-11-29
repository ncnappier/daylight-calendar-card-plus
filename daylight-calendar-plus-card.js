// Daylight Plus: composition layer; existing Daylight resource must be loaded.
const types=['breakfast','lunch','dinner','side','dessert','snack','drink'];
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const localDate=d=>{const x=new Date(d);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-');};
class DaylightPlus extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});this.generation=0;}
 setConfig(c){
  if(!c.calendar)throw Error('calendar configuration is required');
  this.config=c;this.side=c.sidebar||{};this.panels=this.side.panels||[];this.active=this.side.default_panel||this.panels[0]?.id;
  this.mount();
 }
 set hass(h){this._hass=h;if(this.calendar)this.calendar.hass=h;for(const card of this.childrenCards||[])card.hass=h;}
 getCardSize(){return 6;}
 static getStubConfig(){return {calendar:{entities:[]},sidebar:{position:'right',panels:[]}};}
 async mount(){
  const token=++this.generation;this.shadowRoot.replaceChildren();
  const css=el('style');css.textContent=':host{display:block}.layout{display:flex;gap:12px;align-items:stretch}.calendar{flex:1;min-width:0}.side{min-width:0;box-sizing:border-box;padding:12px;overflow:auto;max-height:85vh;background:var(--card-background-color);border-radius:12px}.toolbar,.controls{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}button,input,select{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:8px;max-width:100%}button{cursor:pointer}button[aria-pressed=true]{background:var(--primary-color);color:var(--text-primary-color,white)}.recipe{display:block;width:100%;text-align:left;margin:5px 0;touch-action:pan-y}.status{font-size:12px;white-space:pre-wrap}.cards{display:grid;gap:8px}@media(max-width:650px){.layout{flex-direction:column!important}.side{width:100%!important;max-height:55vh}}';
  const toolbar=el('div');toolbar.className='toolbar';this.toolbar=toolbar;
  const layout=el('div');layout.className='layout';layout.style.flexDirection=this.side.position==='left'?'row-reverse':'row';this.layout=layout;
  const main=el('div');main.className='calendar';const aside=el('aside');aside.className='side';this.aside=aside;
  aside.style.width=Math.max(20,Math.min(50,parseFloat(this.side.width)||30))+'%';
  layout.append(main,aside);this.shadowRoot.append(css,toolbar,layout);const debug=el('div','Daylight Plus r10 | Calendar clicks: 0 | Waiting for calendar');debug.className='status';toolbar.append(debug);let clicks=0;
  for(const p of this.panels){const b=el('button',p.title||p.id);b.onclick=()=>{this.active=p.id;this.showPanel();};b.dataset.panel=p.id;toolbar.append(b);}
  const hide=el('button','Hide sidebar');hide.onclick=()=>{this.active=null;this.showPanel();};toolbar.append(hide);
  try{
   await Promise.race([customElements.whenDefined('daylight-calendar-card'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Load the original Daylight resource first')),10000))]);
   if(token!==this.generation)return;
   const calendar=document.createElement('daylight-calendar-card');calendar.setConfig({...this.config.calendar,type:'custom:daylight-calendar-card'});this.calendar=calendar;
   const entityOf=e=>e?.entityId??e?.entity_id??e?.calendarId??e?.calendar_id;
   const mealPanelFor=event=>{
    const entity=entityOf(event);
    if(typeof entity!=='string')return null;
    return this.panels.find(p=>p.type==='meal_planner'&&(p.calendar_entities?.includes(entity)||Object.hasOwn(p.calendar_meal_types||{},entity)))||
     (/^calendar\.mealie(?:_|$)/i.test(entity)&&this.panels.filter(p=>p.type==='meal_planner').length===1?this.panels.find(p=>p.type==='meal_planner'):null);
   };
   const route=event=>{
    const sources=event?.sourceEvents?.length?event.sourceEvents:[event];
    const matches=sources.map(e=>({e,p:mealPanelFor(e)})).filter(x=>x.p);
    if(matches.length===1&&sources.length===1){const {e,p}=matches[0];debug.textContent='Daylight Plus r10 | Calendar clicks: '+clicks+' | Matched '+entityOf(e);this.editMeal({...e,entityId:entityOf(e)},p).catch(err=>{debug.textContent='Daylight Plus r10 | Editor error: '+String(err.message||err);});return true;}
    const diagnostic='Event: '+String(event?.summary||'')+' | Calendar: '+String(entityOf(event)||'unknown')+' | Sources: '+sources.map(e=>String(entityOf(e)||'unknown')).join(', ')+' | Configured meal calendars: '+this.panels.filter(p=>p.type==='meal_planner').flatMap(p=>[...(p.calendar_entities||[]),...Object.keys(p.calendar_meal_types||{})]).join(', ');
    this.eventDiagnostic.textContent='Daylight Plus r10 | Calendar clicks: '+clicks+' | '+diagnostic;console.info('Daylight Plus event routing',diagnostic);
    return false;
   };
   this.eventDiagnostic=debug;debug.textContent='Daylight Plus r10 | Calendar clicks: 0 | Editor hook: '+typeof calendar.showEventModal;
   if(typeof calendar.showEventModal==='function'){
    const original=calendar.showEventModal.bind(calendar);
    calendar.showEventModal=(event,...args)=>{if(!route(event))return original(event,...args);};
   }
   const intercept=e=>{
    debug.textContent='Daylight Plus r10 | Calendar clicks: '+(++clicks)+' | '+e.type+' | Path: '+e.composedPath().map(n=>n?.tagName||n?.nodeName||'').filter(Boolean).slice(0,12).join(' > ');
    const node=e.composedPath().find(n=>n?.getAttribute?.('data-event'));
    if(!node)return;
    let event;try{event=JSON.parse(node.getAttribute('data-event'));}catch{return;}
    if(route(event)){this.selected=null;this.dragRecipe=null;e.preventDefault();e.stopImmediatePropagation();}
   };
   main.addEventListener('click',intercept,true);
   main.addEventListener('dblclick',intercept,true);
   main.append(calendar);if(this._hass)calendar.hass=this._hass;
   main.addEventListener('dragover',e=>{if(this.dragRecipe&&this.dateFrom(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';}},true);
   main.addEventListener('drop',e=>{const date=this.dateFrom(e);if(!date||!this.dragRecipe)return;e.preventDefault();e.stopImmediatePropagation();const recipe=this.dragRecipe;this.dragRecipe=null;this.schedule(recipe,date);},true);
   main.addEventListener('click',e=>{const date=this.dateFrom(e);if(!date||!this.selected)return;e.preventDefault();e.stopImmediatePropagation();const recipe=this.selected;this.selected=null;this.schedule(recipe,date);},true);
  }catch(e){main.textContent=e.message;}
  if(token===this.generation)this.showPanel();
 }
 dateFrom(e){const node=e.composedPath().find(x=>x?.dataset?.date);const raw=node?.dataset.date;if(!raw)return null;if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;return Number.isNaN(Date.parse(raw))?null:localDate(raw);}
 async showPanel(){
  const token=(this.panelGeneration||0)+1;this.panelGeneration=token;this.selected=null;this.dragRecipe=null;this.childrenCards=[];this.aside.replaceChildren();
  const p=this.panels.find(x=>x.id===this.active);this.aside.hidden=!p||this.side.enabled===false;this.aside.style.display=this.aside.hidden?'none':'';
  for(const b of this.toolbar.querySelectorAll('[data-panel]'))b.setAttribute('aria-pressed',String(!this.aside.hidden&&b.dataset.panel===this.active));
  if(this.aside.hidden)return;
  if(p.type==='cards'){
   const holder=el('div');holder.className='cards';this.aside.append(holder);
   try{const helpers=await window.loadCardHelpers();if(token!==this.panelGeneration)return;for(const cfg of p.cards||[]){const card=helpers.createCardElement(cfg);this.childrenCards.push(card);if(this._hass)card.hass=this._hass;holder.append(card);}}catch(e){holder.textContent=e.message;}return;
  }
  if(p.type!=='meal_planner'){this.aside.textContent='Unsupported panel type';return;}
  this.mealPanel=p;const controls=el('div');controls.className='controls';const search=el('input');search.placeholder='Search recipes';search.type='search';const category=el('select');category.append(new Option('All categories',''));category.setAttribute('aria-label','Mealie category');
  const meal=el('select');for(const t of types)meal.append(new Option(t,t));meal.value=types.includes(p.default_meal_type)?p.default_meal_type:'dinner';this.mealType=meal;controls.append(search,category);
  const status=el('div');status.className='status';this.status=status;const list=el('div');this.aside.append(controls,status,list);
  let seq=0,timer;
  const load=async()=>{const id=++seq;status.textContent='Loading recipes…';try{
   if(!this._hass)throw Error('Home Assistant not connected');if(!p.config_entry_id)throw Error('Set config_entry_id in the meal panel');
   const reply=await this._hass.callWS({type:'call_service',domain:'mealie',service:'get_recipes',service_data:{config_entry_id:p.config_entry_id,search_terms:search.value,result_limit:p.result_limit||100},return_response:true});
   if(id!==seq||token!==this.panelGeneration)return;const response=reply?.response??reply;const payload=response?.recipes??response;let recipes=Array.isArray(payload)?payload:payload?.items;
   if(!Array.isArray(recipes))throw Error('Unexpected recipe response format; response keys: '+Object.keys(response||{}).join(', ')+'; recipe keys: '+Object.keys(payload||{}).join(', '));
   const categoryNames=r=>{const a=r.recipe_category??r.recipeCategory??r.categories??r.recipe_categories;return Array.isArray(a)?a.map(c=>typeof c==='string'?c:c.name).filter(Boolean):null;};
   const chosen=category.value;
   if(chosen||!search.value){
    const enriched=[];
    for(let i=0;i<recipes.length;i+=6){
     if(id!==seq||token!==this.panelGeneration)return;
     enriched.push(...await Promise.all(recipes.slice(i,i+6).map(async r=>{
      let names=categoryNames(r);
      if(names===null){const res=await this._hass.callWS({type:'call_service',domain:'mealie',service:'get_recipe',service_data:{config_entry_id:p.config_entry_id,recipe_id:String(r.slug||r.id)},return_response:true});const d=res?.response??res;names=categoryNames(d.recipe??d);if(names===null)throw Error('Recipe category metadata unavailable');}
      return {r,names};
     })));
    }
    if(id!==seq||token!==this.panelGeneration)return;
    const names=[...new Set(enriched.flatMap(x=>x.names))].sort((a,b)=>a.localeCompare(b));
    category.replaceChildren(new Option('All categories',''),...names.map(n=>new Option(n,n)));if(chosen&&!names.includes(chosen))category.append(new Option(chosen,chosen));category.value=chosen;
    recipes=enriched.filter(x=>!chosen||x.names.some(n=>n.toLowerCase()===chosen.toLowerCase())).map(x=>x.r);
   }
   list.replaceChildren();status.textContent=recipes.length+' recipes. Drag or select a recipe, then tap a date.';
   for(const recipe of recipes){if(!recipe.id&&!recipe.slug)continue;const b=el('button',recipe.name||recipe.slug||recipe.id);b.className='recipe';b.draggable=true;b.onclick=()=>{this.selected=recipe;status.textContent='Selected '+b.textContent+' — tap a calendar date';};b.ondragstart=e=>{this.dragRecipe=recipe;e.dataTransfer.setData('text/plain',recipe.id||recipe.slug);e.dataTransfer.effectAllowed='copy';};b.ondragend=()=>{this.dragRecipe=null;};list.append(b);}
  }catch(e){if(id===seq&&token===this.panelGeneration)status.textContent=String(e.message||e);}};
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(load,500);};category.onchange=load;const refresh=el('button','Refresh recipes');refresh.onclick=load;controls.append(refresh);load();
 }
 async editMeal(event,p){
  if(this.mealDialog?.open)return;
  const dialog=el('dialog');this.mealDialog=dialog;
  dialog.style.cssText='background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:14px;padding:20px;width:min(420px,85vw)';
  const title=el('h3',event.summary||'Scheduled meal'),status=el('div','Loading scheduled meals…'),close=el('button','Close');
  close.onclick=()=>dialog.close();dialog.append(title,status,close);this.shadowRoot.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  const call=async(service,data,response=true)=>{const reply=await this._hass.callWS({type:'call_service',domain:'mealie',service,service_data:{config_entry_id:p.config_entry_id,...data},...(response?{return_response:true}:{})});return reply?.response??reply;};
  try{
   const raw=event.start?.date??event.start?.dateTime??event.start;
   const date=/^\d{4}-\d{2}-\d{2}$/.test(raw)?raw:localDate(raw);
   const result=await call('get_mealplan',{start_date:date,end_date:date});
   const entityType=p.calendar_meal_types?.[event.entityId]??types.find(t=>event.entityId.endsWith('_'+t));
   if(!entityType)throw Error('Configure calendar_meal_types for '+event.entityId);
   const matches=(result.mealplan||[]).filter(m=>String(m.entry_type??m.entryType).toLowerCase()===entityType&&(m.recipe?.name??m.title??'No recipe')===event.summary);
   if(!matches.length)throw Error('No matching Mealie meal plan found');
   const planId=m=>[m.mealplan_id,m.meal_plan_id,m.mealplanId,m.mealPlanId,m.id].find(v=>v!=null&&/^\d+$/.test(String(v))&&Number(v)>0);
   const missing=matches.filter(m=>planId(m)==null);
   if(missing.length)throw Error('Meal plan ID unavailable. Fields: '+Object.keys(missing[0]).join(', ')+' | ID fields: '+JSON.stringify(Object.fromEntries(Object.entries(missing[0]).filter(([k,v])=>/id/i.test(k)&&typeof v!=='object'))));
   const picker=el('select');picker.append(new Option('Select meal entry',''));for(const m of matches)picker.append(new Option((m.recipe?.name??m.title)+' — ID '+planId(m),String(planId(m))));
   if(matches.length===1)picker.value=String(planId(matches[0]));
   const dateInput=el('input');dateInput.type='date';dateInput.value=date;
   const type=el('select');for(const t of types)type.append(new Option(t,t));type.value=entityType;
   const save=el('button','Save changes'),remove=el('button','Remove meal'),controls=el('div');controls.className='controls';controls.append(picker,dateInput,type,save,remove);dialog.insertBefore(controls,close);
   status.textContent=matches.length>1?'Multiple matching meals: choose the exact meal ID.':'Edit date or meal type.';
   const mutate=async(del)=>{
    const m=matches.find(x=>String(planId(x))===picker.value);if(!m||planId(m)==null){status.textContent='Select a valid meal entry';return;}
    if(del&&!window.confirm('Remove this scheduled meal?'))return;
    if(!del&&(!dateInput.value||!type.value)){status.textContent='Date and meal type required';return;}
    save.disabled=remove.disabled=close.disabled=true;
    try{
     if(del)await call('delete_mealplan',{mealplan_id:planId(m)},false);
     else{
      const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
      const recipeUuid=r=>[r?.id,r?.recipe_id,r?.recipeId,r?.uuid].find(uuid);
      let rid=[m.recipe_id,m.recipeId,recipeUuid(m.recipe)].find(uuid);
      if(m.recipe&&!rid){const d=await call('get_recipe',{recipe_id:m.recipe.slug});rid=recipeUuid(d.recipe??d);}
      if(m.recipe&&!rid)throw Error('Cannot resolve recipe UUID');
      await call('update_mealplan',{mealplan_id:planId(m),date:dateInput.value,entry_type:type.value,...(rid?{recipe_id:String(rid)}:{note_title:m.title||event.summary,note_text:m.description||''})});
     }
     status.textContent='Meal saved. Refreshing calendar…';
     save.disabled=remove.disabled=true;
     try{if(p.calendar_entities?.length)await this._hass.callService('homeassistant','update_entity',{entity_id:p.calendar_entities});}catch(e){console.warn(e);}
     try{await this.calendar.updateEvents({preserveScroll:true,renderAfterFetch:true});const cal=this.calendar;setTimeout(()=>{if(this.isConnected&&this.calendar===cal)cal.updateEvents({preserveScroll:true,renderAfterFetch:true}).catch(console.warn);},2500);dialog.close();}catch(e){status.textContent='Meal saved; calendar refresh failed: '+e.message;}
    }catch(e){status.textContent=String(e.message||e);save.disabled=remove.disabled=false;}finally{close.disabled=false;}
   };
   save.onclick=()=>mutate(false);remove.onclick=()=>mutate(true);
  }catch(e){status.textContent=String(e.message||e);}
 }
 async schedule(recipe,date){
  if(this.saving)return;
  const p=this.mealPanel,status=this.status,mealType=this.mealType.value,hass=this._hass;
  let stage='recipe lookup',recipeId='';
  this.saving=true;
  try{
   status.textContent='Resolving '+(recipe.name||recipe.slug)+'…';
   const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
   const candidates=r=>[r?.id,r?.recipe_id,r?.recipeId,r?.uuid].filter(x=>typeof x==='string').find(x=>uuid.test(x.trim()))?.trim();
   recipeId=candidates(recipe);
   if(!recipeId){
    const reply=await hass.callWS({type:'call_service',domain:'mealie',service:'get_recipe',service_data:{config_entry_id:p.config_entry_id,recipe_id:String(recipe.slug||recipe.id).trim()},return_response:true});
    const response=reply?.response??reply;
    const detail=response?.recipe??response;
    recipeId=candidates(detail);
    if(!recipeId)throw Error('Recipe details did not contain a UUID. Fields: '+Object.keys(detail||{}).join(', '));
   }
   stage='meal creation';
   status.textContent='Scheduling '+(recipe.name||recipe.slug)+'…';
   await hass.callWS({type:'call_service',domain:'mealie',service:'set_mealplan',service_data:{config_entry_id:p.config_entry_id,date,entry_type:mealType,recipe_id:recipeId},return_response:true});
   status.textContent='Scheduled for '+date+'. Refreshing calendar…';
   const calendar=this.calendar;
   try{if(p.calendar_entities?.length)await hass.callService('homeassistant','update_entity',{entity_id:p.calendar_entities});}catch(e){console.warn('Daylight Plus entity update',e);}
   try{
    if(typeof calendar?.updateEvents!=='function')throw Error('Installed Daylight version does not expose updateEvents');
    await calendar.updateEvents({preserveScroll:true,renderAfterFetch:true});
    status.textContent='Scheduled for '+date+'. Calendar refresh requested.';
    setTimeout(async()=>{if(this.isConnected&&this.calendar===calendar){try{await calendar.updateEvents({preserveScroll:true,renderAfterFetch:true});}catch(e){console.warn('Daylight Plus follow-up refresh',e);}}},2500);
   }catch(e){status.textContent='Scheduled for '+date+'. Calendar refresh failed: '+String(e.message||e);}
  }catch(e){status.textContent='Scheduling failed ('+stage+'): '+String(e.message||e)+'\nDate: '+date+' | Meal: '+mealType+' | Recipe: '+String(recipe.slug||recipe.id||'')+' | UUID: '+(recipeId||'not resolved');}
  finally{this.saving=false;}
 }
}
if(!customElements.get('daylight-calendar-plus-card')){customElements.define('daylight-calendar-plus-card',DaylightPlus);window.customCards=window.customCards||[];window.customCards.push({type:'daylight-calendar-plus-card',name:'Daylight Calendar Plus',description:'Daylight with configurable sidebar panels',preview:false});}
