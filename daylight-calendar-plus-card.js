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
  layout.append(main,aside);this.shadowRoot.append(css,toolbar,layout);
  for(const p of this.panels){const b=el('button',p.title||p.id);b.onclick=()=>{this.active=p.id;this.showPanel();};b.dataset.panel=p.id;toolbar.append(b);}
  const hide=el('button','Hide sidebar');hide.onclick=()=>{this.active=null;this.showPanel();};toolbar.append(hide);
  try{
   await Promise.race([customElements.whenDefined('daylight-calendar-card'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Load the original Daylight resource first')),10000))]);
   if(token!==this.generation)return;
   const calendar=document.createElement('daylight-calendar-card');calendar.setConfig({...this.config.calendar,type:'custom:daylight-calendar-card'});this.calendar=calendar;main.append(calendar);if(this._hass)calendar.hass=this._hass;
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
  this.mealPanel=p;const controls=el('div');controls.className='controls';const search=el('input');search.placeholder='Search recipes';search.type='search';const category=el('select');category.append(new Option('All categories',''));for(const c of p.categories||[])category.append(new Option(c,c));
  const meal=el('select');for(const t of types)meal.append(new Option(t,t));meal.value=types.includes(p.default_meal_type)?p.default_meal_type:'dinner';this.mealType=meal;controls.append(search,category,meal);
  const status=el('div');status.className='status';this.status=status;const list=el('div');this.aside.append(controls,status,list);
  let seq=0,timer;
  const load=async()=>{const id=++seq;status.textContent='Loading recipes…';try{
   if(!this._hass)throw Error('Home Assistant not connected');if(!p.config_entry_id)throw Error('Set config_entry_id in the meal panel');
   const reply=await this._hass.callWS({type:'call_service',domain:'mealie',service:'get_recipes',service_data:{config_entry_id:p.config_entry_id,search_terms:[search.value,category.value].filter(Boolean).join(' '),result_limit:100},return_response:true});
   if(id!==seq||token!==this.panelGeneration)return;const response=reply?.response??reply;const payload=response?.recipes??response;const recipes=Array.isArray(payload)?payload:payload?.items;
   if(!Array.isArray(recipes))throw Error('Unexpected recipe response format; response keys: '+Object.keys(response||{}).join(', ')+'; recipe keys: '+Object.keys(payload||{}).join(', '));
   list.replaceChildren();status.textContent=recipes.length+' recipes. Drag or select a recipe, then tap a date.';
   for(const recipe of recipes){if(!recipe.id&&!recipe.slug)continue;const b=el('button',recipe.name||recipe.slug||recipe.id);b.className='recipe';b.draggable=true;b.onclick=()=>{this.selected=recipe;status.textContent='Selected '+b.textContent+' — tap a calendar date';};b.ondragstart=e=>{this.dragRecipe=recipe;e.dataTransfer.setData('text/plain',recipe.id||recipe.slug);e.dataTransfer.effectAllowed='copy';};b.ondragend=()=>{this.dragRecipe=null;};list.append(b);}
  }catch(e){if(id===seq&&token===this.panelGeneration)status.textContent=String(e.message||e);}};
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(load,500);};category.onchange=load;const refresh=el('button','Refresh recipes');refresh.onclick=load;controls.append(refresh);load();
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
