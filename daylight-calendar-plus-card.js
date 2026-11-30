// Daylight Plus: composition layer; existing Daylight resource must be loaded.
const types=['breakfast','lunch','dinner','side','dessert','snack','drink'];
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const cardHeight=v=>{if(v==null||String(v).trim()===''||String(v).trim()==='auto')return '';const raw=String(v).trim();const m=raw.match(/^(\d+(?:\.\d+)?)(px|vh|dvh|rem|em)?$/i);if(!m||Number(m[1])<=0)return null;return m[1]+(m[2]||'px').toLowerCase();};
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const eventDate=e=>{const raw=e.mealieOriginalDate||e.start?.date||e.start?.dateTime||e.start;return /^\d{4}-\d{2}-\d{2}$/.test(raw)?raw:localDate(raw);};
const mealType=(e,p)=>p.calendar_meal_types?.[e.entityId]??types.find(t=>String(e.entityId).replace(/_\d+$/,'').endsWith('_'+t))??p.default_meal_type??'dinner';
const timedMeal=(e,p)=>{const raw=e.mealieOriginalDate??e.start?.date??e.start;if(typeof raw!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(raw))return e;const day=weekdays[new Date(raw+'T12:00:00').getDay()];const time=p.meal_times?.[mealType(e,p)]?.[day];if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''))return e;const start=new Date(raw+'T'+time+':00');const end=new Date(Math.min(start.getTime()+Math.max(1,Math.min(180,Number(p.meal_duration_minutes)||30))*60000,new Date(raw+'T23:59:59').getTime()));return {...e,mealieOriginalDate:raw,start:{dateTime:start.toISOString()},end:{dateTime:end.toISOString()}};};
const localDate=d=>{const x=new Date(d);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-');};
class DaylightPlus extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});this.generation=0;}
 setConfig(c){
  if(!c.calendar)throw Error('calendar configuration is required');if(cardHeight(c.height)===null)throw Error('Height must be auto or a positive length (px, vh, dvh, rem, em)');
  this.savedWidth=null;this.config=c;this.side=c.sidebar||{};this.panels=this.side.panels||[];this.active=this.side.default_panel||this.panels[0]?.id;
  this.storageKey='daylight-plus:'+location.pathname+':'+(c.persistence_key||JSON.stringify(c.calendar.entities||[]));try{const saved=JSON.parse(localStorage.getItem(this.storageKey)||'{}');if(this.side.remember!==false){if(saved.active===null||this.panels.some(p=>p.id===saved.active))this.active=saved.active;this.savedWidth=saved.width;this.lastPanel=this.panels.some(p=>p.id===saved.lastPanel)?saved.lastPanel:null;}}catch{}this.mount();
 }
 set hass(h){this._hass=h;if(this.calendar)this.calendar.hass=h;for(const card of this.childrenCards||[])card.hass=h;}
 getCardSize(){const h=cardHeight(this.config?.height);return h?.endsWith('px')?Math.max(1,Math.ceil(parseFloat(h)/50)):6;}
 persist(){if(this.side.remember===false)return;try{localStorage.setItem(this.storageKey,JSON.stringify({active:this.active,lastPanel:this.lastPanel,width:parseFloat(this.aside.style.width)}));}catch{}}
 static getConfigElement(){return document.createElement('daylight-plus-editor');}
 static getStubConfig(){return {calendar:{entities:[]},sidebar:{position:'right',panels:[]}};}
 async mount(){
  const token=++this.generation;this.dragObserver?.disconnect();this.shadowRoot.replaceChildren();
  const css=el('style');css.textContent=':host{display:block}.layout{display:flex;gap:12px;align-items:stretch}.calendar{flex:1;min-width:0;position:relative}.reveal{position:absolute;top:45%;z-index:10;opacity:.2}.reveal:hover,.reveal:focus{opacity:1}@media(pointer:coarse){.reveal{opacity:1}}.side{color:var(--plus-text,var(--primary-text-color))}.side button{background:var(--plus-button,var(--card-background-color));color:var(--plus-text,var(--primary-text-color))}.side button[aria-pressed=true]{background:var(--plus-selected,var(--primary-color));color:var(--plus-selected-text,white)}.category-grid{display:grid;grid-template-columns:1fr;gap:6px}.category-grid button{min-height:42px;text-align:left}.meal-dialog .controls{display:grid;grid-template-columns:1fr 1fr;gap:12px}.meal-dialog .controls select:first-child{grid-column:1/-1}.meal-dialog img{width:100%;max-height:220px;object-fit:cover;border-radius:12px}.meal-dialog .close-x{position:absolute;right:12px;top:12px}.meal-dialog h3{padding-right:35px;font-size:23px}.meal-dialog .status{margin:12px 0}.side{min-width:0;box-sizing:border-box;padding:12px;overflow:auto;max-height:85vh;background:color-mix(in srgb,var(--plus-background,var(--card-background-color)) calc(var(--plus-opacity,1)*100%),transparent);border-radius:12px}.toolbar,.controls{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}button,input,select{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:8px;max-width:100%}button{cursor:pointer}button[aria-pressed=true]{background:var(--primary-color);color:var(--text-primary-color,white)}.recipe{display:block;width:100%;text-align:left;margin:5px 0;touch-action:pan-y}.status{font-size:12px;white-space:pre-wrap}.cards{display:grid;gap:8px}.resize-divider{width:8px;flex:none;cursor:col-resize;touch-action:none;background:var(--divider-color);border-radius:5px}.recipe-row{display:flex;align-items:center;gap:6px}.recipe-row .recipe{flex:1;display:flex;align-items:center;gap:8px}.recipe img{width:48px;height:48px;object-fit:cover;border-radius:6px}@media(max-width:650px){.resize-divider{display:none!important}}@media(max-width:650px){.layout{flex-direction:column!important}.side{width:100%!important;max-height:55vh}}';
  css.textContent+='.layout.fixed-height{box-sizing:border-box;min-height:0;overflow:hidden}.fixed-height>.calendar{min-height:0;display:flex;flex-direction:column;overflow:hidden}.fixed-height>.calendar>daylight-calendar-card{display:block;flex:1 1 0;min-height:0;overflow:auto}.fixed-height>.side{min-height:0;max-height:none;overflow:auto;flex-shrink:0}.fixed-height>.resize-divider{min-height:0}.fixed-height .reveal{flex:none}@media(max-width:650px){.fixed-height>.calendar{flex:1 1 0}.fixed-height>.side{flex:0 1 45%;max-height:45%;min-height:0}.fixed-height>.side[hidden]{display:none}}';
  const toolbar=el('div');toolbar.className='toolbar';this.toolbar=toolbar;
  const layout=el('div');layout.className='layout';layout.style.flexDirection=this.side.position==='left'?'row-reverse':'row';this.layout=layout;const height=cardHeight(this.config.height);if(height){layout.classList.add('fixed-height');layout.style.height=height;}
  const main=el('div');main.className='calendar';const aside=el('aside');aside.className='side';this.aside=aside;
  aside.style.width=Math.max(20,Math.min(50,this.savedWidth||parseFloat(this.side.width)||30))+'%';
  const divider=el('div');divider.className='resize-divider';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-label','Resize sidebar');divider.setAttribute('aria-orientation','vertical');this.divider=divider;
  const resize=w=>{aside.style.width=Math.max(20,Math.min(50,w))+'%';this.persist();};
  divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);e.preventDefault();};
  divider.onpointermove=e=>{if(!divider.hasPointerCapture(e.pointerId))return;const rect=layout.getBoundingClientRect();resize(100*(this.side.position==='left'?e.clientX-rect.left:rect.right-e.clientX)/rect.width);};
  divider.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();resize(parseFloat(aside.style.width)+(e.key==='ArrowRight'?1:-1)*(this.side.position==='left'?1:-1)*2);}};
  layout.append(main,divider,aside);this.shadowRoot.append(css,layout);const reveal=el('button',this.side.position==='left'?'›':'‹');reveal.className='reveal';reveal.setAttribute('aria-label','Show sidebar');reveal.style[this.side.position==='left'?'left':'right']='0';reveal.onclick=()=>{this.active=this.lastPanel||this.side.default_panel||this.panels[0]?.id;this.persist();this.showPanel();};main.append(reveal);this.reveal=reveal;
  const theme=this.side.appearance||{};for(const [key,prop] of Object.entries({selected_button_color:'--plus-selected',unselected_button_color:'--plus-button',selected_font_color:'--plus-selected-text',font_color:'--plus-text',background_color:'--plus-background'})){if(theme[key])layout.style.setProperty(prop,theme[key]);}layout.style.setProperty('--plus-opacity',String(Math.max(0,Math.min(1,Number(theme.background_opacity??1)))));
  for(const p of this.panels){const b=el('button',p.title||p.id);b.onclick=()=>{this.active=p.id;this.persist();this.showPanel();};b.dataset.panel=p.id;toolbar.append(b);}
  const hide=el('button','Hide sidebar');hide.onclick=()=>{this.lastPanel=this.active;this.active=null;this.persist();this.showPanel();};toolbar.append(hide);
  try{
   await Promise.race([customElements.whenDefined('daylight-calendar-card'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Load the original Daylight resource first')),10000))]);
   if(token!==this.generation)return;
   const calendar=document.createElement('daylight-calendar-card');calendar.setConfig({...this.config.calendar,type:'custom:daylight-calendar-card'});this.calendar=calendar;
   const entityOf=e=>e?.entityId??e?.entity_id??e?.calendarId??e?.calendar_id;
   const mealPanelFor=event=>{
    const entity=entityOf(event);
    if(typeof entity!=='string')return null;
    return this.panels.find(p=>p.type==='meal_planner'&&(p.calendar_entities?.includes(entity)||Object.hasOwn(p.calendar_meal_types||{},entity)))||
     (/^calendar\.(?:[a-z0-9_]+_)?mealie_(?:breakfast|lunch|dinner|side|dessert|snack|drink)(?:_\d+)?$/i.test(entity)&&this.panels.filter(p=>p.type==='meal_planner').length===1?this.panels.find(p=>p.type==='meal_planner'):null);
   };
   if(typeof calendar.recomputeEventState==='function'){const original=calendar.recomputeEventState.bind(calendar);calendar.recomputeEventState=(...args)=>{const result=original(...args);calendar._events=calendar._events.map(e=>{const p=mealPanelFor(e);return p?timedMeal(e,p):e;}).sort((a,b)=>calendar.getEventStartDate(a)-calendar.getEventStartDate(b));return result;};}
   const singleMeal=ev=>{const sources=ev?.sourceEvents?.length?ev.sourceEvents:[ev];if(sources.length!==1)return null;const e=sources[0],p=mealPanelFor(e);return p?{event:{...e,entityId:entityOf(e)},p}:null;};
   const route=event=>{
    const sources=event?.sourceEvents?.length?event.sourceEvents:[event];
    const matches=sources.map(e=>({e,p:mealPanelFor(e)})).filter(x=>x.p);
    if(matches.length===1&&sources.length===1){const {e,p}=matches[0];this.editMeal({...e,entityId:entityOf(e)},p).catch(err=>console.error('Daylight Plus',err));return true;}
    return false;
   };
   if(typeof calendar.showEventModal==='function'){
    const original=calendar.showEventModal.bind(calendar);
    calendar.showEventModal=(event,...args)=>{if(!route(event))return original(event,...args);};
   }
   const intercept=e=>{if(Date.now()<this.suppressMealClick){e.preventDefault();e.stopImmediatePropagation();return;}
    const node=e.composedPath().find(n=>n?.getAttribute?.('data-event'));
    if(!node)return;
    let event;try{event=JSON.parse(node.getAttribute('data-event'));}catch{return;}
    if(route(event)){this.selected=null;this.dragRecipe=null;e.preventDefault();e.stopImmediatePropagation();}
   };
   main.addEventListener('click',intercept,true);
   main.addEventListener('dblclick',intercept,true);
   main.append(calendar);if(this._hass)calendar.hass=this._hass;
   const parseNode=n=>{try{return JSON.parse(n.getAttribute('data-event'));}catch{return null;}};
   const mark=()=>{const root=calendar._root||calendar.shadowRoot||calendar;for(const n of root.querySelectorAll('[data-event]')){const ev=parseNode(n);if(singleMeal(ev))n.draggable=true;}};
   const root=calendar._root||calendar.shadowRoot||calendar;this.dragObserver?.disconnect();this.dragObserver=new MutationObserver(mark);this.dragObserver.observe(root,{childList:true,subtree:true});mark();
   main.addEventListener('dragstart',e=>{const n=e.composedPath().find(n=>n?.getAttribute?.('data-event'));const ev=n&&parseNode(n);const match=singleMeal(ev);if(!match)return;this.dragMeal=match;e.dataTransfer.setData('text/plain',ev.summary||'Meal');e.dataTransfer.effectAllowed='move';e.stopPropagation();},true);
   let pending=null;let suppressClick=0;
   main.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch')return;const n=e.composedPath().find(n=>n?.getAttribute?.('data-event'));const match=n&&singleMeal(parseNode(n));if(match)pending={...match,x:e.clientX,y:e.clientY,id:e.pointerId};},true);
   main.addEventListener('pointermove',e=>{if(!pending||pending.id!==e.pointerId)return;if(Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>8){pending.moved=true;main.setPointerCapture(e.pointerId);main.style.cursor='grabbing';}},true);
   main.addEventListener('pointerup',e=>{const drag=pending;pending=null;main.style.cursor='';if(!drag?.moved)return;const hit=this.shadowRoot.elementFromPoint?.(e.clientX,e.clientY);const node=hit?.closest?.('[data-date]')||Array.from(root.querySelectorAll('[data-date]')).find(n=>{const r=n.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;});const date=node&&this.dateFrom({composedPath:()=>[node]});suppressClick=Date.now()+400;this.suppressMealClick=suppressClick;if(date&&date!==eventDate(drag.event))this.editMeal(drag.event,drag.p,date);},true);
   main.addEventListener('pointercancel',()=>{pending=null;main.style.cursor='';},true);
   main.addEventListener('click',e=>{if(Date.now()<suppressClick){e.preventDefault();e.stopImmediatePropagation();}},true);
   main.addEventListener('dragend',()=>{this.dragMeal=null;},true);
   main.addEventListener('dragover',e=>{if((this.dragRecipe||this.dragMeal)&&this.dateFrom(e)){e.preventDefault();e.dataTransfer.dropEffect=this.dragMeal?'move':'copy';}},true);
   main.addEventListener('drop',e=>{const date=this.dateFrom(e);if(!date||(!this.dragRecipe&&!this.dragMeal))return;if(this.dragMeal){e.preventDefault();e.stopImmediatePropagation();const {event,p}=this.dragMeal;this.dragMeal=null;this.editMeal(event,p,date);return;}e.preventDefault();e.stopImmediatePropagation();const recipe=this.dragRecipe;this.dragRecipe=null;this.schedule(recipe,date);},true);
   main.addEventListener('click',e=>{const date=this.dateFrom(e);if(!date||!this.selected)return;e.preventDefault();e.stopImmediatePropagation();const recipe=this.selected;this.selected=null;this.schedule(recipe,date);},true);
  }catch(e){main.textContent=e.message;}
  if(token===this.generation)this.showPanel();
 }
 dateFrom(e){const node=e.composedPath().find(x=>x?.dataset?.date);const raw=node?.dataset.date;if(!raw)return null;if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;return Number.isNaN(Date.parse(raw))?null:localDate(raw);}
 async showPanel(){
  const token=(this.panelGeneration||0)+1;this.panelGeneration=token;this.selected=null;this.dragRecipe=null;this.childrenCards=[];this.aside.replaceChildren(this.toolbar);
  const p=this.panels.find(x=>x.id===this.active);this.aside.hidden=!p||this.side.enabled===false;this.aside.style.display=this.aside.hidden?'none':'';
  for(const b of this.toolbar.querySelectorAll('[data-panel]'))b.setAttribute('aria-pressed',String(!this.aside.hidden&&b.dataset.panel===this.active));
  this.reveal.hidden=!this.aside.hidden||this.side.enabled===false||!this.panels.length;this.divider.style.display=this.aside.hidden?'none':'';if(this.aside.hidden)return;
  if(p.type==='cards'){
   const holder=el('div');holder.className='cards';this.aside.append(holder);
   try{const helpers=await window.loadCardHelpers();if(token!==this.panelGeneration)return;for(const cfg of p.cards||[]){const card=helpers.createCardElement(cfg);this.childrenCards.push(card);if(this._hass)card.hass=this._hass;holder.append(card);}}catch(e){holder.textContent=e.message;}return;
  }
  if(p.type!=='meal_planner'){this.aside.textContent='Unsupported panel type';return;}
  this.mealPanel=p;const controls=el('div');controls.className='controls';const search=el('input');search.placeholder='Search recipes';search.type='search';const category=el('select');category.append(new Option('All categories',''));category.setAttribute('aria-label','Mealie category');
  const meal=el('select');for(const t of types)meal.append(new Option(t,t));meal.value=types.includes(p.default_meal_type)?p.default_meal_type:'dinner';this.mealType=meal;controls.append(search,category);
  const status=el('div');status.className='status';this.status=status;const list=el('div');this.aside.append(controls,status,list);
  let seq=0,timer,showAll=false;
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
   list.replaceChildren();if(!search.value.trim()&&!chosen&&!showAll){list.className='category-grid';status.textContent='Browse recipe categories';for(const option of Array.from(category.options).filter(o=>o.value)){const b=el('button',option.text);b.onclick=()=>{category.value=option.value;load();};list.append(b);}const all=el('button','All recipes');all.onclick=()=>{showAll=true;load();};list.append(all);return;}list.className='';if(chosen||showAll){const back=el('button','‹ Categories');back.onclick=()=>{search.value='';category.value='';showAll=false;load();};list.append(back);}status.textContent=recipes.length+' recipes. Drag or select a recipe, then tap a date.';
   for(const recipe of recipes){if(!recipe.id&&!recipe.slug)continue;const b=el('button',recipe.name||recipe.slug||recipe.id);b.className='recipe';b.draggable=true;b.onclick=()=>{this.selected=recipe;status.textContent='Selected '+b.textContent+' — tap a calendar date';};b.ondblclick=e=>{e.preventDefault();e.stopPropagation();this.selected=null;status.textContent='Choose a recipe or drag it onto the calendar.';this.recipeDetails(recipe,p);};b.ondragstart=e=>{this.dragRecipe=recipe;e.dataTransfer.setData('text/plain',recipe.id||recipe.slug);e.dataTransfer.effectAllowed='copy';};b.ondragend=()=>{this.dragRecipe=null;};const row=el('div');row.className='recipe-row';const img=this.recipeImage(recipe,p);if(img)b.prepend(img);else if(p.mealie_url&&recipe.slug){this._hass.callWS({type:'call_service',domain:'mealie',service:'get_recipe',service_data:{config_entry_id:p.config_entry_id,recipe_id:recipe.slug},return_response:true}).then(res=>{const d=res?.response??res;const photo=this.recipeImage(d.recipe??d,p);if(photo&&b.isConnected)b.prepend(photo);}).catch(()=>{});}const info=el('button','ⓘ');info.title='Recipe details';info.setAttribute('aria-label','Details for '+recipe.name);info.onclick=()=>this.recipeDetails(recipe,p);row.append(b,info);list.append(row);}
  }catch(e){if(id===seq&&token===this.panelGeneration)status.textContent=String(e.message||e);}};
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(load,500);};category.onchange=()=>{showAll=false;load();};const refresh=el('button','Refresh recipes');refresh.onclick=load;controls.append(refresh);load();
 }
 recipeImage(recipe,p){
  if(!p.mealie_url)return null;
  const id=[recipe.id,recipe.recipe_id,recipe.recipeId,recipe.uuid].find(v=>typeof v==='string'&&/^[0-9a-f-]{36}$/i.test(v));if(!id)return null;
  const img=el('img');img.alt='';img.loading='lazy';img.src=p.mealie_url.replace(/\/$/,'')+'/api/media/recipes/'+encodeURIComponent(id)+'/images/min-original.webp';img.onerror=()=>img.remove();return img;
 }
 async recipeDetails(recipe,p){
  const d=el('dialog');d.style.cssText='max-width:min(620px,85vw);max-height:80vh;overflow:auto;background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:12px;padding:20px';const close=el('button','Close');close.onclick=()=>d.close();const body=el('div','Loading recipe…');d.append(close,body);this.shadowRoot.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
  try{const res=await this._hass.callWS({type:'call_service',domain:'mealie',service:'get_recipe',service_data:{config_entry_id:p.config_entry_id,recipe_id:String(recipe.slug||recipe.id)},return_response:true});const data=res?.response??res;const r=data.recipe??data;body.replaceChildren(el('h2',r.name||recipe.name));const img=this.recipeImage(r,p);if(img){img.src=img.src.replace('min-original.webp','original.webp');img.style.cssText='max-width:100%;max-height:280px;object-fit:contain';body.append(img);}body.append(el('p',[r.recipe_yield??r.recipeYield,r.total_time??r.totalTime].filter(Boolean).join(' · ')),el('p',r.description||''));for(const [title,items] of [['Ingredients',r.recipe_ingredient??r.recipeIngredient??r.ingredients],['Instructions',r.recipe_instructions??r.recipeInstructions??r.instructions]]){body.append(el('h3',title));const list=el(title==='Ingredients'?'ul':'ol');for(const item of Array.isArray(items)?items:[]){const value=typeof item==='string'?item:item.display??item.text??item.note??item.title??'';list.append(el('li',value));}body.append(list);}}
  catch(e){body.textContent=String(e.message||e);}
 }
 disconnectedCallback(){this.dragObserver?.disconnect();}
 async editMeal(event,p,targetDate){
  if(this.mealDialog?.open)return;
  const dialog=el('dialog');dialog.className='meal-dialog';this.mealDialog=dialog;
  dialog.style.cssText='background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color);border-radius:14px;padding:20px;width:min(480px,85vw);max-height:85vh;overflow:auto;box-shadow:0 16px 50px #0004';
  const title=el('h3',event.summary||'Scheduled meal'),status=el('div','Loading scheduled meals…'),close=el('button','Close');
  close.onclick=()=>dialog.close();close.textContent='×';close.className='close-x';close.setAttribute('aria-label','Close meal');dialog.append(title,status,close);this.shadowRoot.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  const call=async(service,data,response=true)=>{const reply=await this._hass.callWS({type:'call_service',domain:'mealie',service,service_data:{config_entry_id:p.config_entry_id,...data},...(response?{return_response:true}:{})});return reply?.response??reply;};
  try{
   const raw=event.start?.date??event.start?.dateTime??event.start;
   const date=event.mealieOriginalDate||(/^\d{4}-\d{2}-\d{2}$/.test(raw)?raw:localDate(raw));
   const result=await call('get_mealplan',{start_date:date,end_date:date});
   const entityType=p.calendar_meal_types?.[event.entityId]??types.find(t=>event.entityId.replace(/_\d+$/,'').endsWith('_'+t));
   if(!entityType)throw Error('Configure calendar_meal_types for '+event.entityId);
   const matches=(result.mealplan||[]).filter(m=>String(m.entry_type??m.entryType).toLowerCase()===entityType&&(m.recipe?.name??m.title??'No recipe')===event.summary);
   if(!matches.length)throw Error('No matching Mealie meal plan found');
   const photoHolder=el('div');dialog.insertBefore(photoHolder,status);const showPhoto=async m=>{photoHolder.replaceChildren();if(!m?.recipe)return;let recipe=m.recipe;let img=this.recipeImage(recipe,p);if(!img&&recipe.slug&&p.mealie_url){try{const detail=await call('get_recipe',{recipe_id:recipe.slug});recipe=detail.recipe??detail;img=this.recipeImage(recipe,p);}catch{}}if(img&&dialog.open){img.src=img.src.replace('min-original.webp','original.webp');photoHolder.replaceChildren(img);}};
   const planId=m=>[m.mealplan_id,m.meal_plan_id,m.mealplanId,m.mealPlanId,m.id].find(v=>v!=null&&/^\d+$/.test(String(v))&&Number(v)>0);
   const missing=matches.filter(m=>planId(m)==null);
   if(missing.length)throw Error('Meal plan ID unavailable. Fields: '+Object.keys(missing[0]).join(', ')+' | ID fields: '+JSON.stringify(Object.fromEntries(Object.entries(missing[0]).filter(([k,v])=>/id/i.test(k)&&typeof v!=='object'))));
   const picker=el('select');picker.append(new Option('Select meal entry',''));for(const [i,m] of matches.entries())picker.append(new Option((m.recipe?.name??m.title??event.summary)+(matches.length>1?' — Entry '+(i+1):''),String(planId(m))));if(matches.length===1)picker.hidden=true;
   if(matches.length===1){picker.value=String(planId(matches[0]));showPhoto(matches[0]);}picker.onchange=()=>showPhoto(matches.find(m=>String(planId(m))===picker.value));
   const dateInput=el('input');dateInput.type='date';dateInput.value=targetDate||date;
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


class DaylightPlusEditor extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this.openSections=new Map();this.cardSelection=new Map();}
 setConfig(c){const same=JSON.stringify(c)===JSON.stringify(this.config);this.config=c;if(!same||!this.shadowRoot.firstChild)this.render();}
 set hass(h){this._hass=h;if(this.nativeEditor)this.nativeEditor.hass=h;for(const ed of this.cardEditors||[])ed.hass=h;}
 render(){
 const root=this.shadowRoot;const scroll=root.querySelector('.editor')?.scrollTop||0;root.replaceChildren();const c=this.config||{},side=c.sidebar||{};
 const style=el('style');style.textContent=':host{display:block;color:var(--primary-text-color)}.editor{display:grid;gap:12px}details{border:1px solid var(--divider-color);border-radius:12px;padding:0 12px}summary{cursor:pointer;font-weight:600;padding:15px 0}details[open]>summary{border-bottom:1px solid var(--divider-color);margin-bottom:10px}.body{padding-bottom:12px}label{display:grid;gap:6px;margin:12px 0;font-size:13px}input,select,textarea,button{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:9px;box-sizing:border-box;max-width:100%}button{cursor:pointer}button[aria-pressed=true]{background:var(--primary-color);color:var(--text-primary-color,white)}.tabs,.actions{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.cardbox{border:1px solid var(--divider-color);border-radius:10px;padding:12px}.hint{font-size:12px;color:var(--secondary-text-color)}textarea{width:100%}.week{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-items:center}.week label{display:contents}';root.append(style);
 const editor=el('div');editor.className='editor';root.append(editor);
 const section=(parent,key,title,initial=false)=>{const d=el('details');d.open=this.openSections.get(key)??initial;d.append(el('summary',title));d.ontoggle=()=>this.openSections.set(key,d.open);const body=el('div');body.className='body';d.append(body);parent.append(d);return body;};
 const field=(parent,label,value,change,options)=>{const wrap=el('label',label);const input=el(options?'select':'input');if(options)for(const o of options)input.append(new Option(o,o));input.value=value??'';input.onchange=()=>change(input.value);wrap.append(input);parent.append(wrap);return input;};
 const emit=next=>{this.config=next;this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:next},bubbles:true,composed:true}));};
 const updateSide=(k,v)=>emit({...this.config,sidebar:{...this.config.sidebar,[k]:v}});
 const updatePanel=(id,k,v)=>updateSide('panels',(this.config.sidebar?.panels||[]).map(p=>p.id===id?{...p,[k]:v}:p));
 const native=section(editor,'calendar','Daylight calendar settings',true);this.nativeEditor=null;this.cardEditors=[];
 const C=customElements.get('daylight-calendar-card');if(C?.getConfigElement)Promise.resolve(C.getConfigElement()).then(ed=>{if(!native.isConnected)return;this.nativeEditor=ed;ed.hass=this._hass;ed.setConfig({...this.config.calendar,type:'custom:daylight-calendar-card'});ed.addEventListener('config-changed',e=>{e.stopPropagation();const {type,...calendar}=e.detail.config;emit({...this.config,calendar:{...this.config.calendar,...calendar}});});native.append(ed);}).catch(e=>native.append(el('p',e.message)));else native.append(el('p','Load the original Daylight resource to configure the calendar.'));
 const layoutSettings=section(editor,'layout','Card layout');const heightInput=field(layoutSettings,'Card height (e.g. 650px, 75vh or auto)',c.height??'',v=>{const h=cardHeight(v);if(h===null){heightInput.setCustomValidity('Enter a positive height or auto');heightInput.reportValidity();return;}heightInput.setCustomValidity('');const next={...this.config};if(h)next.height=h;else delete next.height;emit(next);});heightInput.placeholder='auto';layoutSettings.append(el('p','Leave blank for automatic height. Calendar and sidebar scroll independently when a height is set.'));
 const appearance=section(editor,'appearance','Sidebar appearance');
 field(appearance,'Sidebar position',side.position||'right',v=>updateSide('position',v),['right','left']);field(appearance,'Sidebar width (%)',parseFloat(side.width)||30,v=>updateSide('width',Math.max(20,Math.min(50,Number(v)||30))+'%'));field(appearance,'Remember sidebar settings',side.remember===false?'no':'yes',v=>updateSide('remember',v==='yes'),['yes','no']);field(appearance,'Default panel',side.default_panel||side.panels?.[0]?.id,v=>updateSide('default_panel',v),(side.panels||[]).map(p=>p.id));
 for(const [key,label] of Object.entries({selected_button_color:'Selected button color',unselected_button_color:'Unselected button color',selected_font_color:'Selected font color',font_color:'Font color',background_color:'Background color',background_opacity:'Background opacity (0–1)'}))field(appearance,label,side.appearance?.[key]??'',v=>updateSide('appearance',{...this.config.sidebar?.appearance,[key]:key==='background_opacity'?Math.max(0,Math.min(1,Number(v))):v}));
 for(const p of side.panels||[]){if(p.type!=='meal_planner')continue;const body=section(editor,'meal:'+p.id,p.title||'Meal Planner');const update=(k,v)=>updatePanel(p.id,k,v);
 field(body,'Mealie URL (for images)',p.mealie_url||'',v=>update('mealie_url',v));field(body,'Mealie config entry ID',p.config_entry_id||'',v=>update('config_entry_id',v));field(body,'Default meal type',p.default_meal_type||'dinner',v=>update('default_meal_type',v),types);field(body,'Meal duration (minutes)',p.meal_duration_minutes||30,v=>update('meal_duration_minutes',Number(v)||30));field(body,'Meal calendar entities (comma separated)',(p.calendar_entities||[]).join(', '),v=>update('calendar_entities',v.split(',').map(x=>x.trim()).filter(Boolean)));
 for(const t of types){const weekly=section(body,'week:'+p.id+':'+t,t.charAt(0).toUpperCase()+t.slice(1)+' weekly times');const grid=el('div');grid.className='week';weekly.append(grid);for(const day of weekdays){const label=el('label',day),input=el('input');input.type='time';input.value=p.meal_times?.[t]?.[day]||'';input.onchange=()=>{const current=this.config.sidebar.panels.find(x=>x.id===p.id).meal_times||{};update('meal_times',{...current,[t]:{...current[t],[day]:input.value}});};label.append(input);grid.append(label);}}
 }
 const panels=section(editor,'panels','Sidebar card panels');
 const addPanel=el('button','+ Add panel');addPanel.onclick=()=>{const id='cards-'+Date.now();this.openSections.set('panel:'+id,true);updateSide('panels',[...(this.config.sidebar?.panels||[]),{id,title:'New panel',type:'cards',cards:[]}]);this.render();};panels.append(addPanel);
 for(const p of side.panels||[]){if(p.type!=='cards')continue;const body=section(panels,'panel:'+p.id,p.title||p.id);const update=(k,v)=>updatePanel(p.id,k,v);field(body,'Panel title',p.title,v=>update('title',v));const cards=p.cards||[];const index=Math.max(0,Math.min(cards.length-1,this.cardSelection.get(p.id)||0));const tabs=el('div');tabs.className='tabs';body.append(tabs);
 cards.forEach((cfg,j)=>{const tab=el('button',String(j+1));tab.title=cfg.type;tab.setAttribute('aria-pressed',String(j===index));tab.onclick=()=>{this.cardSelection.set(p.id,j);this.render();};tabs.append(tab);});
 const add=el('button','+');add.title='Add card';add.onclick=()=>{this.cardSelection.set(p.id,cards.length);update('cards',[...cards,{type:'markdown',content:'New card'}]);this.render();};tabs.append(add);if(!cards.length)continue;
 const cfg=cards[index],box=el('div');box.className='cardbox';body.append(box);const currentCards=()=>this.config.sidebar.panels.find(x=>x.id===p.id).cards||[];const updateCard=v=>{const next=[...currentCards()];next[index]=v;update('cards',next);};
 const actions=el('div');actions.className='actions';box.append(actions);for(const [label,delta] of [['←',-1],['→',1]]){const b=el('button',label);b.title=delta<0?'Move card earlier':'Move card later';b.disabled=index+delta<0||index+delta>=cards.length;b.onclick=()=>{const next=[...currentCards()];[next[index],next[index+delta]]=[next[index+delta],next[index]];this.cardSelection.set(p.id,index+delta);update('cards',next);this.render();};actions.append(b);}const remove=el('button','Remove card');remove.onclick=()=>{update('cards',currentCards().filter((_,j)=>j!==index));this.render();};actions.append(remove);
 field(box,'Card type',cfg.type,v=>{if(v.trim()&&v!==cfg.type){updateCard({...cfg,type:v.trim()});this.render();}});
 const holder=el('div');box.append(holder);const fallback=section(box,'json:'+p.id+':'+index,'JSON configuration');const raw=el('textarea');raw.value=JSON.stringify(cfg,null,2);raw.rows=6;raw.onchange=()=>{try{const v=JSON.parse(raw.value);if(!v||typeof v.type!=='string')throw Error();updateCard(v);raw.setCustomValidity('');}catch{raw.setCustomValidity('Invalid card configuration');raw.reportValidity();}};fallback.append(raw);
 Promise.resolve().then(()=>window.loadCardHelpers()).then(async helpers=>{const card=helpers.createCardElement(cfg);const ed=await card.constructor.getConfigElement?.();if(!holder.isConnected)return;if(!ed){holder.append(el('p','This card uses JSON or YAML configuration.'));return;}this.cardEditors.push(ed);ed.hass=this._hass;ed.setConfig(cfg);ed.addEventListener('config-changed',e=>{e.stopPropagation();updateCard(e.detail.config);raw.value=JSON.stringify(e.detail.config,null,2);});holder.append(ed);}).catch(()=>{if(holder.isConnected)holder.append(el('p','Use JSON or YAML to configure this card.'));});
 }
 editor.scrollTop=scroll;
 }
}
if(!customElements.get('daylight-plus-editor'))customElements.define('daylight-plus-editor',DaylightPlusEditor);
