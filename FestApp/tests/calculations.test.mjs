import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = file => readFileSync(resolve(root, file), 'utf8');

/**
 * L'app usa script classici nel browser. Questo sandbox mantiene lo stesso
 * ordine di caricamento, evitando dipendenze di test o un browser fittizio.
 */
function sandbox() {
  const values = new Map();
  const context = vm.createContext({
    Array,
    Boolean,
    Date,
    Error,
    Intl,
    JSON,
    Map,
    Math,
    Number,
    Object,
    RegExp,
    Set,
    String,
    structuredClone,
    console,
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value)
    },
    document: { createElement: () => ({ textContent: '', innerHTML: '' }) },
    window: {}
  });

  for (const file of [
    'js/formatters.js',
    'data/defaults.js',
    'data/food-drinks.js',
    'js/storage.js',
    'js/state.js',
    'js/calculations.js'
  ]) {
    vm.runInContext(source(file), context, { filename: file });
  }
  return context;
}

function evaluate(context, expression) {
  return JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, context));
}

test('testo inserito è sicuro anche negli attributi HTML', () => {
  const context = sandbox();
  context.inputText = `Festa "amici" & <ospiti> 'speciali'`;
  assert.equal(vm.runInContext('esc(inputText)', context), 'Festa &quot;amici&quot; &amp; &lt;ospiti&gt; &#39;speciali&#39;');
});

test('arrotondamento confezioni non aggiunge una confezione per errori decimali', () => {
  const context = sandbox();
  const result = evaluate(context, `({exact:ceilUnits(0.01 * 70 / 0.7), above:ceilUnits(1.00001), tiny:ceilUnits(1e-18), zero:ceilUnits(0)})`);
  assert.deepEqual(result, {exact:1, above:2, tiny:1, zero:0});
});

test('navigazione senza animazione quando è richiesto movimento ridotto', () => {
  const context = sandbox();
  vm.runInContext(`window.matchMedia = () => ({matches:true});`, context);
  assert.equal(vm.runInContext('motionBehavior()', context), 'auto');
  vm.runInContext(`window.matchMedia = () => ({matches:false});`, context);
  assert.equal(vm.runInContext('motionBehavior()', context), 'smooth');
});

test('navigazione non dipende dal pulsante catalogo rimosso', () => {
  assert.doesNotMatch(source('js/app.js'), /querySelector\(['"]\.catalog-link['"]\)/);
});

test('collegamento catalogo apre Food e porta alla sezione delle ricette', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function showView('), app.indexOf('// Il percorso usa direttamente', app.indexOf('function showView('))), context);
  vm.runInContext(`
    globalThis.guideSteps = [{view:'food',label:'Food'}]; globalThis.scrolledToCatalog = false;
    document.querySelectorAll = () => []; window.scrollTo = () => {};
    globalThis.catalogFocused = false;
    globalThis.$ = id => id === 'foodCatalog' ? {
      querySelector: () => ({focus: () => { catalogFocused = true; }}),
      scrollIntoView: () => { scrolledToCatalog = true; }
    } : {textContent:''};
    showView('catalog');
  `, context);
  assert.equal(vm.runInContext('scrolledToCatalog', context), true);
  assert.equal(vm.runInContext('catalogFocused', context), true);
});

test('spostamento controlli spesa seleziona la lista base e mantiene il riepilogo per primo', () => {
  const context = sandbox();
  const app = source('js/app.js');
  const start = app.indexOf('const legacyShopping =');
  const end = app.indexOf('const catalogArea =', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(`
    globalThis.moves = []; globalThis.legacy = {querySelector: selector => selector === 'summary' ? {after: node => moves.push(['after-summary',node.name])} : null};
    globalThis.$ = id => id === 'legacyShopping' ? legacy : {appendChild: node => moves.push([id,node === legacy])};
    document.querySelector = () => ({name:'actions'});
  `, context);
  vm.runInContext(app.slice(start, end), context);
  assert.deepEqual(evaluate(context, 'moves'), [['shopping',true],['after-summary','actions']]);
});

test('categorie Food volutamente vuote restano vuote, gli eventi storici ricevono i valori predefiniti', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const saved = defaultState(1); saved.food.activeCategoryIds = [];
    const restored = normaliseState(saved);
    const legacy = defaultState(1); delete legacy.food.activeCategoryIds;
    return { selected: restored.food.activeCategoryIds, defaults: normaliseState(legacy).food.activeCategoryIds };
  })()`);
  assert.deepEqual(result.selected, []);
  assert.ok(result.defaults.includes('meat'));
});

test('paese evento si conserva nel backup e valori non riconosciuti tornano al valore iniziale', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.country = 'CH';
    const restored = normaliseState(JSON.parse(JSON.stringify(state)));
    const invalid = copy(restored); invalid.event.country = 'not-a-country';
    return {country:restored.event.country, fallback:normaliseState(invalid).event.country};
  })()`);
  assert.deepEqual(result, {country:'CH', fallback:'IT'});
});

test('equivalente estero usa solo un tasso manuale e conserva gli importi in euro', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.budget = 100; state.event.displayCurrency = 'CHF';
    const missing = foreignEstimate(100);
    state.event.exchangeRates = {CHF:{rate:0.95,asOf:'2026-12-09'},GBP:{rate:0.85,asOf:''}};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return {missing,converted:foreignEstimate(100),budget:state.event.budget,rate:state.event.exchangeRates.CHF,other:state.event.exchangeRates.GBP};
  })()`);
  assert.equal(result.missing, null);
  assert.match(result.converted, /95/);
  assert.equal(result.budget, 100);
  assert.deepEqual(result.rate, {rate:0.95,asOf:'2026-12-09'});
  assert.equal(result.other.rate, 0.85);
});

test('date importate accettano solo giorni reali anche per i tassi manuali', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.date = '2026-02-30';
    state.event.exchangeRates = {GBP:{rate:0.85,asOf:'2025-02-29'},CHF:{rate:0.95,asOf:'2024-02-29'}};
    const restored = normaliseState(state);
    return {date:restored.event.date, bad:restored.event.exchangeRates.GBP.asOf, leap:restored.event.exchangeRates.CHF.asOf};
  })()`);
  assert.deepEqual(result, {date:'', bad:'', leap:'2024-02-29'});
});

test('ogni evento ha proposte valide e una proposta vegetale', () => {
  const context = sandbox();
  const result = evaluate(context, `EVENT_TYPES.map(type => ({id:type.id, menus:SUGGESTED_MENUS[type.id].map(([title, ids]) => ({title, ids:ids.map(id => ({id, found:Boolean(FOOD_RECIPE_BY_ID[id]), vegan:Boolean(FOOD_RECIPE_BY_ID[id]?.tags.includes('vegan'))}))}))}))`);
  for (const event of result) {
    assert.ok(event.menus.length >= 2, event.id);
    assert.ok(event.menus.every(menu => menu.ids.length && menu.ids.every(item => item.found)), event.id);
    assert.ok(event.menus.some(menu => menu.ids.every(item => item.vegan)), event.id);
  }
});

test('le proposte ereditate non chiamano cena un pranzo o pranzo una cena', () => {
  const context = sandbox();
  const mismatches = evaluate(context, `EVENT_TYPES.filter(type => type.catalogBase && (type.group === 'lunch' || type.group === 'dinner')).flatMap(type => SUGGESTED_MENUS[type.id].filter(([title]) => type.group === 'lunch' ? /\\bcena\\b/i.test(title) : /\\bpranzo\\b/i.test(title)).map(([title]) => type.id + ': ' + title))`);
  assert.deepEqual(mismatches, []);
});

test('aggiungere un menu conserva le scelte e porta gli ingredienti nella spesa', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function addSuggestedMenu('), app.indexOf('function toggleFoodCategory(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.food.eventType = 'mexicanNight';
    state.food.activeCategoryIds = ['appetizers'];
    state.food.selectedRecipeIds = ['caprese'];
    globalThis.save = () => {}; globalThis.renderAll = () => {}; globalThis.toast = () => {};
    addSuggestedMenu(0); addSuggestedMenu(0);
    const restored = normaliseState(JSON.parse(JSON.stringify(state))); state = restored;
    return { selected: state.food.selectedRecipeIds, active: selectedFoodRecipes(true).map(recipe => recipe.id), shopping: recipeShoppingItems().map(row => row.name) };
  })()`);
  assert.ok(result.active.includes('caprese'));
  assert.ok(result.active.includes('guacamole'));
  assert.equal(result.selected.filter(id => id === 'guacamole').length, 1);
  assert.ok(result.shopping.includes('Nachos'));
});

test('ricetta selezionata resta visibile anche se non suggerita per il tipo evento', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => { state = defaultState(1); state.food.eventType = 'barbecue'; state.food.selectedRecipeIds = ['hummus-crudite']; return recipesForCategory('vegan', true).some(recipe => recipe.id === 'hummus-crudite'); })()`);
  assert.equal(result, true);
});

test('ricetta selezionata in categoria disattiva è riconoscibile e riattivabile', () => {
  const context = sandbox();
  const ui = source('js/render/ui.js');
  vm.runInContext(ui.slice(ui.indexOf('function recipeCard('), ui.indexOf('function bindRecipeButtons(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.selectedRecipeIds = ['caprese']; state.food.activeCategoryIds = [];
    const inactive = recipeCard(FOOD_RECIPE_BY_ID.caprese);
    state.food.activeCategoryIds = ['appetizers'];
    return {inactive, active:recipeCard(FOOD_RECIPE_BY_ID.caprese)};
  })()`);
  assert.ok(result.inactive.includes('non contribuisce alla spesa'));
  assert.ok(result.inactive.includes('data-enable-food-category="appetizers"'));
  assert.ok(!result.active.includes('non contribuisce alla spesa'));
});

test('i pannelli Bar mostrano solo la sezione scelta e aggiornano i pulsanti', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function selectBarPanel('), app.indexOf('function showView(')), context);
  const result = evaluate(context, `(() => {
    const panels = ['mix','cocktails','ingredients'].map(id => ({dataset:{barPanel:id},hidden:false}));
    const buttons = ['mix','cocktails','ingredients'].map(id => ({dataset:{barSection:id},classList:{toggle:()=>{}},setAttribute(key,value){this[key]=value;}}));
    document.querySelectorAll = selector => selector === '[data-bar-panel]' ? panels : buttons;
    selectBarPanel('cocktails');
    return {hidden:panels.map(panel => panel.hidden), pressed:buttons.map(button => button['aria-pressed'])};
  })()`);
  assert.deepEqual(result, {hidden:[true,false,true], pressed:['false','true','false']});
});

test('aprire Profili mostra direttamente le impostazioni evento', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function selectEventPanel('), app.indexOf('function selectBarPanel(')), context);
  const result = evaluate(context, `(() => {
    const panels = ['details','guests','profiles'].map(id => ({dataset:{eventPanel:id},hidden:false}));
    const settings = {open:false}; const next = {};
    document.querySelectorAll = selector => selector === '[data-event-panel]' ? panels : [];
    document.querySelector = selector => selector.includes('.profile-settings') ? settings : next;
    selectEventPanel('profiles');
    return {hidden:panels.map(panel => panel.hidden), open:settings.open, next:next.textContent};
  })()`);
  assert.deepEqual(result, {hidden:[true,true,false], open:true, next:'Continua: Food →'});
});

test('le tipologie derivate usano le ricette compatibili della tipologia base', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.eventType = 'springLunch';
    const compatible = FOOD_RECIPES.find(recipe => recipe.eventTypes.includes('summer'));
    const suggested = new Set(SUGGESTED_MENUS.springLunch.flatMap(([, ids]) => ids));
    const other = FOOD_RECIPES.find(recipe => !recipe.eventTypes.includes('summer') && !recipe.eventTypes.includes('springLunch') && !suggested.has(recipe.id));
    return {compatible:recipeMatchesEvent(compatible), other:recipeMatchesEvent(other), listed:recipesForCategory(compatible.category,true).some(recipe => recipe.id === compatible.id)};
  })()`);
  assert.deepEqual(result, {compatible:true, other:false, listed:true});
});

test('ogni ricetta suggerita risulta compatibile con la propria tipologia', () => {
  const context = sandbox();
  const missing = evaluate(context, `(() => {
    state = defaultState(1);
    return EVENT_TYPES.flatMap(type => {
      state.food.eventType = type.id;
      return SUGGESTED_MENUS[type.id].flatMap(([, ids]) => ids.filter(id => !recipeMatchesEvent(FOOD_RECIPE_BY_ID[id])).map(id => type.id + ':' + id));
    });
  })()`);
  assert.deepEqual(missing, []);
});

test('preparativi delle nuove tipologie conservano gli indici precedenti e aggiungono attività specifiche', () => {
  const context = sandbox();
  const result = evaluate(context, `EVENT_TYPES.filter(type => type.catalogBase).map(type => ({
    id:type.id, base:EVENT_PREPARATION[type.catalogBase], tasks:EVENT_PREPARATION[type.id]
  }))`);
  for (const type of result) {
    assert.deepEqual(type.tasks.slice(0, type.base.length), type.base, type.id);
    assert.ok(type.tasks.length > type.base.length, type.id);
  }
});

test('cambio tipologia conserva le categorie delle ricette attive senza riattivare quelle disattivate', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.eventType = 'buffet';
    state.food.activeCategoryIds = ['fish']; state.food.selectedRecipeIds = ['salmone-limone','burger-ceci'];
    const categories = categoriesForEventChange(EVENT_TYPE_BY_ID.drinksParty);
    state.food.eventType = 'drinksParty'; state.food.activeCategoryIds = categories;
    return {categories, active:selectedFoodRecipes(true).map(recipe => recipe.id), shopping:allShoppingRows().some(row => row.name === 'Salmone')};
  })()`);
  assert.ok(result.categories.includes('fish'));
  assert.ok(!result.categories.includes('vegan'));
  assert.deepEqual(result.active, ['salmone-limone']);
  assert.equal(result.shopping, true);
});

test('gruppi storici con maiuscole e spazi diversi vengono riconciliati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.groups = ['Amici', 'AMICI', 'Famiglia'];
    state.participants[0].group = ' amici '; state.participants[1].group = 'FAMIGLIA';
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return {groups:state.groups, assigned:state.participants.map(person => person.group)};
  })()`);
  assert.deepEqual(result.groups, ['Amici', 'Famiglia']);
  assert.deepEqual(result.assigned, ['Amici', 'Famiglia']);
});

test('gruppi con spazi interni e accenti equivalenti mantengono le assegnazioni', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.groups = ['Caffè amici', 'CAFFE\u0300  AMICI'];
    state.participants[0].group = 'Caffè amici'; state.participants[1].group = 'CAFFE\u0300  AMICI';
    const restored = normaliseState(state);
    return {groups:restored.groups, people:restored.participants.map(person => person.group)};
  })()`);
  assert.deepEqual(result, {groups:['Caffè amici'], people:['Caffè amici','Caffè amici']});
});

test('rimozione ospite selezionato rispetta annullamento e conserva gli altri', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function removeParticipant('), app.indexOf('function adjustGuests(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.participants[0].name='Anna'; state.participants[1].name='Luca';
    const id = state.participants[0].id; globalThis.save = () => {}; globalThis.renderAll = () => {};
    globalThis.confirm = () => false; removeParticipant(id); const cancelled = state.participants.map(person => person.name);
    globalThis.confirm = () => true; removeParticipant(id); return {cancelled, remaining:state.participants.map(person => person.name)};
  })()`);
  assert.deepEqual(result, {cancelled:['Anna','Luca'], remaining:['Luca']});
});

test('ospite assente non incide sui calcoli e mantiene i profili per un futuro ritorno', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.participants[0].grillProfile = 'heavy'; state.participants[0].drinkProfile = 'alcoholFree';
    state.participants[0].rsvp = 'declined'; state = normaliseState(JSON.parse(JSON.stringify(state)));
    const absent = {food:grillUnits(), bar:drinkServings(), foodProfile:state.participants[0].grillProfile, drinkProfile:state.participants[0].drinkProfile};
    state.participants[0].rsvp = 'confirmed'; return {absent, returned:{food:grillUnits(),bar:totalDrinks()}};
  })()`);
  assert.deepEqual(result.absent, {food:0,bar:0,foodProfile:'heavy',drinkProfile:'alcoholFree'});
  assert.ok(result.returned.food > 0);
  assert.ok(result.returned.bar > 0);
});

test('contatori Food e Bar modificano i partecipanti pianificati, non gli assenti', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function adjustArea('), app.indexOf('function updateFoodProfileTotal(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.participants[0].rsvp = 'confirmed'; state.participants[1].rsvp = 'declined';
    state.participants[0].drinkProfile = 'moderate'; state.participants[1].drinkProfile = 'heavy';
    globalThis.save = () => {}; globalThis.renderAll = () => {}; globalThis.toast = () => {};
    adjustArea('drink', -1); const afterDecrease = state.participants.map(person => person.drinkProfile);
    adjustArea('drink', 1); return {afterDecrease, afterIncrease:state.participants.map(person => person.drinkProfile)};
  })()`);
  assert.deepEqual(result.afterDecrease, ['none', 'heavy']);
  assert.deepEqual(result.afterIncrease, ['moderate', 'heavy']);
});

test('nuovi invitati non riutilizzano un nome automatico già presente', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function nextGuestIndex('), app.indexOf('function removeParticipant(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(3);
    state.participants[0].name = 'Ospite 1'; state.participants[1].name = ' OSPITE 3 '; state.participants[2].name = 'Sergio';
    const first = nextGuestIndex(); state.participants.push({name:'Ospite ' + first});
    return [first, nextGuestIndex()];
  })()`);
  assert.deepEqual(result, [2, 4]);
});

test('gruppi rinominati aggiornano gli ospiti; rimozione conserva le persone', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function renameGuestGroup('), app.indexOf('function removeParticipant(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.groups = ['Amici', 'Famiglia'];
    state.participants[0].group = 'Amici'; state.participants[1].group = 'Famiglia';
    globalThis.save = () => {}; globalThis.renderAll = () => {}; globalThis.toast = () => {};
    globalThis.confirm = () => false; renameGuestGroup('Amici', 'famiglia');
    const duplicate = [...state.groups];
    renameGuestGroup('Amici', 'Colleghi'); removeGuestGroup('Colleghi');
    const cancelled = state.participants[0].group;
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    const restored = {groups:[...state.groups], people:state.participants.map(person => person.group)};
    globalThis.confirm = () => true; removeGuestGroup('Colleghi');
    return {duplicate, cancelled, restored, groups:state.groups, people:state.participants.map(person => person.group)};
  })()`);
  assert.deepEqual(result, {duplicate:['Amici','Famiglia'],cancelled:'Colleghi',restored:{groups:['Colleghi','Famiglia'],people:['Colleghi','Famiglia']},groups:['Famiglia'],people:['','Famiglia']});
});

test('profilo non partecipa non contribuisce anche con dati storici anomali', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.participants[0].grillProfile = 'none'; state.participants[0].drinkProfile = 'none';
    state.foodProfiles.none.total = 3; state.drinkProfiles.none.total = 9; state.drinkProfiles.none.legacyMultiplier = 2;
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return {food:grillUnits(), foodCategory:foodUnitsForCategory('meat'), legacy:foodUnitsForLegacyProduct({category:'Carne'}), bar:drinkServings(), drinkUnits:drinkUnits(), savedFood:state.foodProfiles.none.total};
  })()`);
  assert.deepEqual(result, {food:0,foodCategory:0,legacy:0,bar:0,drinkUnits:0,savedFood:3});
});

test('promemoria allergeni segnala ingredienti riconoscibili solo per ospiti Food pianificati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.food.activeCategoryIds = ['appetizers']; state.food.selectedRecipeIds = ['caprese'];
    state.participants[0].allergens = ['Latte']; state.participants[1].allergens = ['Latte']; state.participants[1].rsvp = 'declined';
    const active = allergenIngredientHints(); state.participants[0].grillProfile = 'none';
    return {active, withoutFood:allergenIngredientHints()};
  })()`);
  assert.ok(result.active.some(item => item.allergen === 'Latte' && item.ingredient === 'Mozzarella'));
  assert.deepEqual(result.withoutFood, []);
});

test('latte e lattosio sono promemoria distinti e sopravvivono al backup', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.participants[0].allergens = ['Latte']; state.participants[1].allergens = ['Lattosio'];
    state.food.activeCategoryIds = ['appetizers']; state.food.selectedRecipeIds = ['caprese'];
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return {guests:state.participants.map(person => person.allergens), hints:allergenIngredientHints().map(item => item.allergen)};
  })()`);
  assert.deepEqual(result.guests, [['Latte'], ['Lattosio']]);
  assert.ok(result.hints.includes('Latte'));
  assert.ok(result.hints.includes('Lattosio'));
});

test('preparativi specifici conservano le spunte anche cambiando tipologia', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.preparation = {'task-0':true, 'type-barbecue-0':true, 'type-beach-1':true, 'type-beach-9':true};
    state.food.eventType = 'beach'; state = normaliseState(JSON.parse(JSON.stringify(state)));
    return state.preparation;
  })()`);
  assert.deepEqual(result, {'task-0':true, 'type-barbecue-0':true, 'type-beach-1':true});
});

test('date personalizzate valide si conservano nel backup e si azzerano nel template', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.preparationDates = {days:'2027-05-04',eve:'2027-02-30',unknown:'2027-05-01'};
    const restored = normaliseState(JSON.parse(JSON.stringify(state))); const before = copy(restored.preparationDates);
    clearOperationalProgress(restored); return {before,after:restored.preparationDates};
  })()`);
  assert.deepEqual(result, {before:{days:'2027-05-04'},after:{}});
});

test('preparativi riuniscono attività comuni, specifiche e personali con stato', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.eventType = 'beach';
    state.preparation = {'task-0':true, 'type-beach-0':true};
    state.customPreparation = [{text:'Portare le lanterne',phase:'day',done:false}];
    return preparationItems();
  })()`);
  assert.equal(result.length, 9);
  assert.equal(result.find(item => item.id === 'task-0').done, true);
  assert.equal(result.find(item => item.id === 'type-beach-0').done, true);
  assert.equal(result.find(item => item.text === 'Portare le lanterne').done, false);
});

test('controlli piano indicano la sezione e non dichiarano completati i preparativi', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.title = ''; state.food.selectedRecipeIds = [];
    state.products = [{id:'custom-1',custom:true,name:'Candela',category:'Varie',unit:'unità',base:1,perPerson:null,price:1,acquired:true}];
    return planChecks();
  })()`);
  assert.ok(result.some(check => check.view === 'event' && check.target === 'eventBrief'));
  assert.ok(result.some(check => check.view === 'food'));
  assert.ok(result.some(check => check.level === 'good' && check.text.includes('spesa')));
  assert.ok(result.every(check => check.level !== 'good' || !check.text.includes('preparazioni')));
});

test('spesa spuntata non nasconde le categorie Bar ancora mancanti', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.includeBaseProducts = false;
    state.products = [{id:'custom-1',custom:true,name:'Candela',category:'Varie',unit:'unità',base:1,perPerson:null,price:1,acquired:true}];
    state.barSelections = {}; state.selected = [];
    return planChecks().filter(item => item.level === 'good').map(item => item.text);
  })()`);
  assert.ok(result.some(text => text.includes('attualmente presenti') && text.includes('non sono ancora in lista')));
});

test('festa drink senza Food porta al Bar senza falsi avvisi dietetici', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.title = 'Drink'; state.food.eventType = 'drinksParty';
    state.participants[0].grillProfile = 'vegan'; state.food.selectedRecipeIds = [];
    state.drinkMix = {nonAlcoholic:100,beer:0,wine:0,cocktail:0,other:0}; state.barSelections = {};
    return {action:nextPlanningAction(), checks:planChecks().map(item => item.text)};
  })()`);
  assert.equal(result.action.view, 'drinks');
  assert.ok(result.checks.every(text => !text.includes('ricetta vegana')));
});

test('piano indirizza alla scelta cocktail quando il mix li prevede senza ricette', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.title = 'Festa'; state.food.eventType = 'drinksParty';
    state.drinkMix = {nonAlcoholic:0, beer:0, wine:0, cocktail:100, other:0}; state.selected = [];
    const check = planChecks().find(item => item.target === 'barCocktails');
    return {view:check?.view, action:check?.action, target:nextPlanningAction().target};
  })()`);
  assert.deepEqual(result, {view:'drinks', action:'Scegli cocktail', target:'barCocktails'});
});

test('superamento budget con prezzi mancanti viene segnalato come minimo', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.event.budget = 1;
    state.products = [
      {id:'a',custom:true,name:'Prezzo noto',category:'Varie',unit:'unità',base:1,perPerson:null,price:3},
      {id:'b',custom:true,name:'Prezzo mancante',category:'Varie',unit:'unità',base:1,perPerson:null,price:0}
    ];
    return planChecks().map(check => check.text);
  })()`);
  assert.ok(result.some(text => text.includes('almeno')));
  assert.ok(result.some(text => text.includes('stima parziale')));
});

test('ricetta personale selezionata e dose modificata sopravvivono al backup', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.customRecipes = [{id:'custom-test1', title:'Insalata personale', category:'appetizers', ingredients:[{name:'Pomodori', amount:0.2, unit:'kg', price:4, shoppingCategory:'Contorni'}]}];
    state.food.selectedRecipeIds = ['custom-test1']; state.recipeOverrides = {'custom-test1:0':{quantity:0.7}};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return { title: selectedFoodRecipes(true)[0].title, row: recipeShoppingItems()[0].quantity, overrides: state.recipeOverrides };
  })()`);
  assert.equal(result.title, 'Insalata personale');
  assert.equal(result.row, 0.7);
  assert.equal(result.overrides['custom-test1:0'].quantity, 0.7);
});

test('modifica ricetta conserva regolazioni degli ingredienti riconosciuti anche se riordinati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const previous = {id:'custom-1',ingredients:[{name:'Pane',unit:'kg',shoppingCategory:'Pane',price:4},{name:'Pomodori',unit:'kg',shoppingCategory:'Verdure',price:5}]};
    const next = {id:'custom-1',ingredients:[{name:'Pomodori',unit:'kg',shoppingCategory:'Verdure',price:7},{name:'Pane',unit:'kg',shoppingCategory:'Pane',price:4}]};
    const overrides = {'custom-1:0':{quantity:2,price:8},'custom-1:1':{quantity:3,price:6}};
    const reordered = remapCustomRecipeOverrides(previous,next,overrides);
    const removed = remapCustomRecipeOverrides(previous,{...next,ingredients:[next.ingredients[0]]},overrides);
    return {reordered,removed};
  })()`);
  assert.deepEqual(result.reordered, {mapped:{'custom-1:1':{quantity:2,price:8},'custom-1:0':{quantity:3}},lost:0});
  assert.equal(result.removed.lost, 1);
});

test('prezzo mancante su parte di un ingrediente aggregato rende parziale il budget', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.food.activeCategoryIds = ['appetizers'];
    state.customRecipes = [
      {id:'custom-a',title:'A',category:'appetizers',portionWeight:1,ingredients:[{name:'Ingrediente condiviso',amount:1,unit:'kg',price:4,shoppingCategory:'Varie'}]},
      {id:'custom-b',title:'B',category:'appetizers',portionWeight:1,ingredients:[{name:'Ingrediente condiviso',amount:1,unit:'kg',price:0,shoppingCategory:'Varie'}]}
    ];
    state.food.selectedRecipeIds = ['custom-a','custom-b'];
    const row = allShoppingRows().find(item => item.name === 'Ingrediente condiviso');
    return {price:row.price, missing:rowHasMissingPrice(row), count:missingPriceCount(), cost:shoppingCost()};
  })()`);
  assert.ok(result.price > 0);
  assert.equal(result.missing, true);
  assert.equal(result.count, 1);
  assert.ok(result.cost > 0);
});

test('cocktail personale sopravvive al backup e genera ingredienti per la spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.customDrinks = [{id:'custom-drink-test', name:'Drink personale', ingredients:[{name:'Sciroppo speciale', ml:40}]}];
    state.selected = ['custom-drink-test']; state.cocktailShares = {'custom-drink-test':100};
    state.drinkMix = {nonAlcoholic:0, beer:0, wine:0, cocktail:100, other:0};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return {selected: selected().map(item => item.name), ingredients: ingredients(), rows: allShoppingRows().filter(row => row.name === 'Sciroppo speciale')};
  })()`);
  assert.deepEqual(result.selected, ['Drink personale']);
  assert.ok(result.ingredients.some(item => item[0] === 'Sciroppo speciale' && item[1] > 0));
  assert.equal(result.rows.length, 1);
});

test('ingredienti con nomi simili non condividono identificatore o spunta', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.activeCategoryIds = ['appetizers'];
    const r = R('collision-test', 'Prova', 'appetizers', ['barbecue'], [], 1, [['A-B', 1, 'kg', 1, 'Varie'], ['A B', 1, 'kg', 1, 'Varie'], ['Unico', 1, 'kg', 1, 'Varie']]);
    FOOD_RECIPE_BY_ID[r.id] = r; state.food.selectedRecipeIds = [r.id];
    state.shoppingAcquired['recipe-varie-a-b-kg'] = true;
    state.shoppingAcquired['recipe-varie-unico-kg'] = true;
    return allShoppingRows().filter(row => row.origin === 'recipe').map(row => ({id: row.id, name: row.name, acquired: row.acquired}));
  })()`);
  assert.equal(new Set(result.map(row => row.id)).size, 3);
  assert.equal(result.find(row => row.name === 'A-B').acquired, false);
  assert.equal(result.find(row => row.name === 'A B').acquired, false);
  assert.equal(result.find(row => row.name === 'Unico').acquired, true);
});

test('solo categorie Bar selezionate generano confezioni con formati modificabili', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = { nonAlcoholic: 25, beer: 50, wine: 25, cocktail: 0, other: 0 };
    state.barSelections = { beer: true, wine: false };
    state.barFormats = { beer: { serving: 330, package: 660 } };
    state = normaliseState(state);
    return allShoppingRows().filter(row => row.origin === 'bar').map(row => ({ id: row.id, quantity: row.quantity, unit: row.unit }));
  })()`);
  assert.deepEqual(result, [{ id: 'category:beer', quantity: 3, unit: 'confezioni da 660 ml' }]);
});

test('migrazione schema 5 aggiorna solo il formato legacy predefinito degli altri alcolici', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const legacy = stateSnapshot();
    legacy.schema = 5;
    legacy.barFormats.other = {serving: 200, package: 1000};
    const custom = JSON.parse(JSON.stringify(legacy));
    custom.barFormats.other = {serving: 150, package: 750};
    const migrated = normaliseState(legacy);
    const preserved = normaliseState(custom);
    return {schema: migrated.schema, migrated: migrated.barFormats.other, preserved: preserved.barFormats.other};
  })()`);
  assert.equal(result.schema, 6);
  assert.deepEqual(result.migrated, {serving: 40, package: 700});
  assert.deepEqual(result.preserved, {serving: 150, package: 750});
});

test('il piano segnala le categorie Bar stimate ma non incluse nella spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:50,beer:50,wine:0,cocktail:0,other:0};
    state.barSelections = {beer:true};
    const before = planChecks().map(check => check.text);
    state.barSelections.nonAlcoholic = true;
    const after = planChecks().map(check => check.text);
    return {before,after};
  })()`);
  assert.ok(result.before.some(text => text.includes('scorta analcolica non è inclusa')));
  assert.ok(result.after.every(text => !text.includes('scorta analcolica non è inclusa')));
});

test('nome della bevanda selezionata resta nel backup e compare nella spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    state.barSelections = {beer:true}; state.barProductNames = {beer:'Birra senza glutine'};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return allShoppingRows().find(row => row.id === 'category:beer').name;
  })()`);
  assert.equal(result, 'Birra senza glutine');
});

test('riepilogo Bar comprende bevande selezionate e cocktail con quota effettiva', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:0,beer:50,wine:0,cocktail:50,other:0};
    state.barSelections = {beer:true}; state.barProductNames = {beer:'Birra chiara'};
    state.selected = ['gin-tonic']; state.cocktailShares = {'gin-tonic':100};
    return barMenuNames();
  })()`);
  assert.ok(result.includes('Birra chiara'));
  assert.ok(result.includes('Gin Tonic'));
  assert.ok(!result.includes('Gin'));
});

test('bevande nella stessa categoria ripartiscono le porzioni e si salvano separatamente', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    state.barSelections = {beer:true}; state.barProductNames = {beer:'Birra chiara'};
    state.barExtras = [{id:'test-extra',category:'beer',name:'Birra rossa',share:25,serving:330,package:660}];
    state.barPrices = {'category:beer':1, 'extra:test-extra':2}; state.barQuantities = {'extra:test-extra':3};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    return allShoppingRows().filter(row => row.origin === 'bar').map(row => ({id:row.id,name:row.name,quantity:row.quantity,price:row.price,equivalence:row.equivalence}));
  })()`);
  assert.equal(result.length, 2);
  assert.match(result.find(row => row.id === 'category:beer').equivalence, /75%/);
  const extra = result.find(row => row.id === 'extra:test-extra');
  assert.match(extra.equivalence, /25%/);
  assert.equal(extra.quantity, 3);
  assert.equal(extra.price, 2);
});

test('anteprima Bar riflette il mix e distingue quantità manuali', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    state.barSelections = {beer:true}; state.barProductNames = {beer:'Birra chiara'};
    const automatic = barShoppingPreview(); state.barQuantities = {'category:beer':3};
    const manual = barShoppingPreview(); return {automatic,manual};
  })()`);
  assert.ok(result.automatic.some(text => text.includes('Birra chiara') && !text.includes('manuale')));
  assert.ok(result.manual.some(text => text.includes('3 confezioni') && text.includes('quantità manuale')));
});

test('quantità manuale Bar resta nel backup e si ripristina alla stima', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    state.barSelections = {beer:true}; state.barQuantities = {'category:beer':7,'category:wine':-1};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    const manual = allShoppingRows().find(row => row.id === 'category:beer');
    delete state.barQuantities['category:beer'];
    const reset = allShoppingRows().find(row => row.id === 'category:beer');
    return {manual:manual.quantity, suggested:manual.suggestedQuantity, reset:reset.quantity, flag:reset.manualQuantity, invalid:state.barQuantities['category:wine']};
  })()`);
  assert.equal(result.manual, 7);
  assert.equal(result.reset, result.suggested);
  assert.equal(result.flag, false);
  assert.equal(result.invalid, undefined);
});

test('ingredienti cocktail mantengono quantità e prezzo manuali in spesa e backup', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.drinkMix = {nonAlcoholic:0,beer:0,wine:0,cocktail:100,other:0};
    state.selected = ['gin-tonic']; state.cocktailShares = {'gin-tonic':100};
    state.barQuantities = {'ingredient:Gin':3}; state.barPrices = {'Gin':12};
    state = normaliseState(JSON.parse(JSON.stringify(state)));
    const row = allShoppingRows().find(item => item.origin === 'bar' && item.name === 'Gin');
    delete state.barQuantities['ingredient:Gin'];
    const reset = allShoppingRows().find(item => item.origin === 'bar' && item.name === 'Gin');
    return {quantity:row.quantity,price:row.price,manual:row.manualQuantity,reset:reset.quantity,suggested:reset.suggestedQuantity};
  })()`);
  assert.equal(result.quantity, 3);
  assert.equal(result.price, 12);
  assert.equal(result.manual, true);
  assert.equal(result.reset, result.suggested);
});

test('un cambio evento fallito lascia aperto e intatto l’evento corrente', async () => {
  const context = sandbox();
  vm.runInContext(`state = defaultState(1); state.event.title = 'Originale'; globalThis.toast = () => {}; globalThis.renderAll = () => {}; globalThis.persistCurrentEventNow = async () => {}; globalThis.dbRead = async () => { const candidate = defaultState(2); candidate.event.id = 'altro-evento'; return {state: candidate}; }; globalThis.writeActiveRecord = async () => { throw new Error('disco pieno'); };`, context);
  const originalId = vm.runInContext('state.event.id', context);
  await vm.runInContext("openStoredEvent('altro-evento')", context);
  assert.equal(vm.runInContext('state.event.id', context), originalId);
  assert.equal(vm.runInContext('state.event.title', context), 'Originale');
  assert.equal(vm.runInContext('eventTransition', context), false);
});

test('duplicare un evento conserva dettagli e avanzamento creando una copia indipendente', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Festa originale'; state.event.date = '2027-06-05'; state.event.location = 'Terrazza'; state.event.budget = 500;
    state.participants[0].name = 'Anna'; state.preparation = {'task-0':true}; state.preparationDates = {days:'2027-06-01'};
    state.shoppingAcquired = {'test':true}; globalThis.originalSnapshot = stateSnapshot();
    globalThis.toast = () => {}; globalThis.renderAll = () => {}; globalThis.persistCurrentEventNow = async () => {};
    globalThis.activateEventCandidate = async candidate => { state = candidate; };
  `, context);
  const originalId = vm.runInContext('state.event.id', context);
  await vm.runInContext('duplicateCurrentEvent(false)', context);
  const result = evaluate(context, `({event:state.event,person:state.participants[0].name,preparation:state.preparation,dates:state.preparationDates,shopping:state.shoppingAcquired})`);
  assert.notEqual(result.event.id, originalId);
  assert.equal(result.event.title, 'Copia · Festa originale');
  assert.equal(result.event.date, '2027-06-05');
  assert.equal(result.event.location, 'Terrazza');
  assert.equal(result.event.budget, 500);
  assert.equal(result.person, 'Anna');
  assert.equal(result.preparation['task-0'], true);
  assert.equal(result.dates.days, '2027-06-01');
  assert.equal(result.shopping.test, true);
  vm.runInContext("state.participants[0].name = 'Nuovo nome'", context);
  assert.equal(vm.runInContext('originalSnapshot.participants[0].name', context), 'Anna');
});

test('salvataggio ritardato aggiorna il vecchio evento senza riattivarlo', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Primo';
    globalThis.oldId = state.event.id;
    globalThis.clearTimeout = () => {};
    globalThis.setTimeout = callback => { globalThis.pendingCallback = callback; return 1; };
    globalThis.updateSaveStatus = () => {};
    globalThis.writes = [];
    globalThis.dbWrite = async (store, record) => writes.push({store, id:record.id, title:record.state.event.title});
    globalThis.writeActiveRecord = async () => { throw new Error('Un salvataggio ritardato non deve cambiare evento attivo'); };
    queueSave(); state = defaultState(1); state.event.title = 'Secondo'; pendingCallback();
  `, context);
  await vm.runInContext('saveInFlight', context);
  const writes = evaluate(context, 'writes');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].store, 'events');
  assert.equal(writes[0].id, vm.runInContext('oldId', context));
  assert.equal(writes[0].title, 'Primo');
  assert.equal(vm.runInContext('state.event.title', context), 'Secondo');
});

test('apertura database bloccata oltre il limite non usa una connessione tardiva', async () => {
  const context = sandbox();
  vm.runInContext(`
    globalThis.request = {result:{close:() => { globalThis.closed = true; }}};
    globalThis.indexedDB = {open:() => request}; window.indexedDB = indexedDB;
    globalThis.setTimeout = callback => { globalThis.expire = callback; return 1; }; globalThis.clearTimeout = () => {};
    globalThis.opening = openDatabase();
  `, context);
  const opening = vm.runInContext('opening', context);
  vm.runInContext('expire()', context);
  await assert.rejects(opening, /scaduta/);
  vm.runInContext('request.onsuccess()', context);
  assert.equal(vm.runInContext('closed', context), true);
});

test('il database ritenta dopo un errore e riapre dopo un cambio versione', async () => {
  const context = sandbox();
  vm.runInContext(`
    globalThis.requests = [];
    globalThis.indexedDB = {open:() => { const request = {}; requests.push(request); return request; }}; window.indexedDB = indexedDB;
    globalThis.setTimeout = () => 1; globalThis.clearTimeout = () => {};
    globalThis.updateSaveStatus = () => {};
    globalThis.first = openDatabase();
    requests[0].error = new Error('temporaneo'); requests[0].onerror();
  `, context);
  await assert.rejects(vm.runInContext('first', context), /temporaneo/);
  vm.runInContext(`
    globalThis.second = openDatabase();
    requests[1].result = {close:() => { globalThis.closed = true; }}; requests[1].onsuccess();
  `, context);
  await vm.runInContext('second', context);
  vm.runInContext('requests[1].result.onversionchange(); globalThis.third = openDatabase();', context);
  assert.equal(vm.runInContext('closed', context), true);
  assert.equal(vm.runInContext('requests.length', context), 3);
  vm.runInContext('requests[2].result = {close:() => {}}; requests[2].onsuccess()', context);
  await vm.runInContext('third', context);
});

test('salvataggio immediato conserva la copia browser e segnala errore se il database fallisce', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Modifiche da proteggere';
    globalThis.clearTimeout = () => {};
    globalThis.writeActiveRecord = async () => { throw new Error('archivio indisponibile'); };
    globalThis.updateSaveStatus = (message, mode) => { globalThis.status = { message, mode }; };
  `, context);
  await assert.rejects(vm.runInContext('persistCurrentEventNow()', context), /archivio indisponibile/);
  assert.equal(vm.runInContext('JSON.parse(localStorage.getItem(KEY)).event.title', context), 'Modifiche da proteggere');
  assert.equal(vm.runInContext('status.mode', context), 'error');
  assert.match(vm.runInContext('status.message', context), /copia browser presente/);
});

test('un salvataggio precedente non dichiara salvata una modifica ancora in attesa', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Prima';
    globalThis.callbacks = []; globalThis.setTimeout = callback => { callbacks.push(callback); return callbacks.length; }; globalThis.clearTimeout = () => {};
    globalThis.updateSaveStatus = (message, mode) => { globalThis.status = { message, mode }; };
    globalThis.dbWrite = () => new Promise(resolve => { globalThis.finishWrite = resolve; });
    queueSave(); callbacks[0]();
  `, context);
  await Promise.resolve();
  vm.runInContext("state.event.title = 'Dopo'; queueSave(); finishWrite();", context);
  await vm.runInContext('saveInFlight', context);
  assert.equal(vm.runInContext('status.mode', context), 'saving');
  assert.equal(vm.runInContext('eventLibrary[0].state.event.title', context), 'Dopo');
});

test('il fallimento di un vecchio salvataggio non nasconde quello più recente in attesa', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1);
    globalThis.callbacks = []; globalThis.setTimeout = callback => { callbacks.push(callback); return callbacks.length; }; globalThis.clearTimeout = () => {};
    globalThis.updateSaveStatus = (message, mode) => { globalThis.status = { message, mode }; };
    globalThis.dbWrite = () => new Promise((resolve, reject) => { globalThis.failWrite = reject; });
    queueSave(); callbacks[0]();
  `, context);
  await Promise.resolve();
  vm.runInContext("state.event.title = 'Modifica recente'; queueSave(); failWrite(new Error('errore precedente'));", context);
  await vm.runInContext('saveInFlight', context);
  assert.equal(vm.runInContext('status.mode', context), 'saving');
  assert.equal(vm.runInContext('eventLibrary[0].state.event.title', context), 'Modifica recente');
});

test('salvataggio archivio riuscito segnala se manca la copia locale di recupero', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1);
    globalThis.setTimeout = callback => { globalThis.pendingCallback = callback; return 1; }; globalThis.clearTimeout = () => {};
    globalThis.updateSaveStatus = (message, mode) => { globalThis.status = { message, mode }; };
    globalThis.dbWrite = async () => {};
    localStorage.setItem = () => { throw new Error('spazio insufficiente'); };
    queueSave(); pendingCallback();
  `, context);
  await vm.runInContext('saveInFlight', context);
  assert.equal(vm.runInContext('status.mode', context), 'error');
  assert.match(vm.runInContext('status.message', context), /Salvato nell’archivio.*copia di recupero non disponibile/);
});

test('avvio recupera copia locale più recente dello stesso evento', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Modifiche recenti';
    const old = stateSnapshot(); old.event.title = 'Versione precedente';
    saveBrowserSnapshot({id:state.event.id,updatedAt:'2026-01-02T10:00:00.000Z',state:stateSnapshot()});
    globalThis.buildDataTools = () => {}; globalThis.renderAll = () => {}; globalThis.updateSaveStatus = () => {};
    globalThis.dbRead = async (store) => store === 'meta' ? {value:old.event.id} : {id:old.event.id,state:old,updatedAt:'2026-01-01T10:00:00.000Z'};
    globalThis.dbReadAll = async () => [];
    globalThis.persistCurrentEventNow = async () => { globalThis.savedTitle = state.event.title; };
  `, context);
  await vm.runInContext('initialiseDataLayer()', context);
  assert.equal(vm.runInContext('state.event.title', context), 'Modifiche recenti');
  assert.equal(vm.runInContext('savedTitle', context), 'Modifiche recenti');
});

test('copia browser conserva metadati coerenti anche se la scrittura legacy fallisce', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Ultima modifica';
    const previous = stateSnapshot(); previous.event.title = 'Precedente';
    const write = localStorage.setItem;
    localStorage.setItem = (key, value) => { if (key.endsWith('-snapshot-meta')) throw new Error('spazio insufficiente'); write(key, value); };
    saveBrowserSnapshot({id:state.event.id,updatedAt:'2026-01-02T10:00:00.000Z',state:stateSnapshot()});
    globalThis.buildDataTools = () => {}; globalThis.renderAll = () => {}; globalThis.updateSaveStatus = () => {};
    globalThis.dbRead = async store => store === 'meta' ? {value:previous.event.id} : {id:previous.event.id,state:previous,updatedAt:'2026-01-01T10:00:00.000Z'};
    globalThis.dbReadAll = async () => [];
    globalThis.persistCurrentEventNow = async () => { globalThis.savedTitle = state.event.title; };
  `, context);
  await vm.runInContext('initialiseDataLayer()', context);
  assert.equal(vm.runInContext('savedTitle', context), 'Ultima modifica');
});

test('avvio non sostituisce un evento con una copia locale di un altro', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); state.event.title = 'Altro evento';
    saveBrowserSnapshot({id:state.event.id,updatedAt:'2026-01-02T10:00:00.000Z',state:stateSnapshot()});
    const stored = defaultState(1); stored.event.title = 'Evento attivo';
    globalThis.buildDataTools = () => {}; globalThis.renderAll = () => {}; globalThis.updateSaveStatus = () => {};
    globalThis.dbRead = async (store) => store === 'meta' ? {value:stored.event.id} : {id:stored.event.id,state:stored,updatedAt:'2026-01-01T10:00:00.000Z'};
    globalThis.dbReadAll = async () => [];
  `, context);
  await vm.runInContext('initialiseDataLayer()', context);
  assert.equal(vm.runInContext('state.event.title', context), 'Evento attivo');
});

test('reset fallito conserva evento corrente e rilascia il blocco', async () => {
  const context = sandbox();
  vm.runInContext(`state = defaultState(1); state.event.title = 'Originale'; globalThis.confirm = () => true; globalThis.toast = () => {}; globalThis.renderAll = () => {}; globalThis.persistCurrentEventNow = async () => {}; globalThis.createBackup = async () => ({ id: 'backup' }); globalThis.writeActiveRecord = async () => { throw new Error('disco pieno'); };`, context);
  const originalId = vm.runInContext('state.event.id', context);
  await vm.runInContext('resetEvent()', context);
  assert.equal(vm.runInContext('state.event.id', context), originalId);
  assert.equal(vm.runInContext('state.event.title', context), 'Originale');
  assert.equal(vm.runInContext('eventTransition', context), false);
});

test('durante una transizione evento i campi sono bloccati e tornano disponibili dopo un errore', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1);
    globalThis.page = {inert:false, setAttribute:() => {}, removeAttribute:() => {}};
    document.querySelectorAll = () => [page];
    globalThis.toast = () => {}; globalThis.renderAll = () => {};
    globalThis.persistCurrentEventNow = () => new Promise((resolve, reject) => { globalThis.fail = reject; });
    globalThis.changing = createNewEvent();
  `, context);
  assert.equal(vm.runInContext('page.inert', context), true);
  vm.runInContext("fail(new Error('errore'))", context);
  await vm.runInContext('changing', context);
  assert.equal(vm.runInContext('page.inert', context), false);
  assert.equal(vm.runInContext('eventTransition', context), false);
});

test('il nome del nuovo evento riceve il focus dopo lo sblocco', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1);
    globalThis.page = {inert:false, setAttribute:() => {}, removeAttribute:() => {}};
    document.querySelectorAll = () => [page];
    document.querySelector = () => ({focus:() => { globalThis.focusedWhileInert = page.inert; }});
    globalThis.toast = () => {}; globalThis.renderAll = () => {}; globalThis.showView = () => {}; globalThis.selectEventPanel = () => {};
    globalThis.persistCurrentEventNow = async () => {};
    globalThis.activateEventCandidate = async candidate => { state = candidate; };
  `, context);
  await vm.runInContext('createNewEvent()', context);
  assert.equal(vm.runInContext('focusedWhileInert', context), false);
});

test('un import non inizia durante un cambio evento', async () => {
  const context = sandbox();
  vm.runInContext(`state = defaultState(1); eventTransition = true; globalThis.confirm = () => true; globalThis.toast = () => {}; globalThis.persistCurrentEventNow = async () => { throw new Error('non deve essere chiamato'); }; globalThis.backupText = JSON.stringify({ app: 'FestApp', state: stateSnapshot() });`, context);
  const originalId = vm.runInContext('state.event.id', context);
  await vm.runInContext('importJson({ text: async () => backupText })', context);
  assert.equal(vm.runInContext('state.event.id', context), originalId);
  assert.equal(vm.runInContext('eventTransition', context), true);
});

test('i prodotti personalizzati restano nella spesa senza attivare la lista grigliata', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.products.push({ id: 'custom-1', name: 'Candeline', category: 'Varie', unit: 'unità', base: 1, price: 2, custom: true });
    state = normaliseState(state);
    return allShoppingRows().filter(row => row.origin === 'product').map(row => row.name);
  })()`);
  assert.deepEqual(result, ['Candeline']);
});

test('azioni su tutta la spesa non modificano prodotti nascosti', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function setCurrentShoppingAcquired('), app.indexOf('function sharedShoppingVolumeLabels(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.includeBaseProducts = false;
    state.products = [
      {id:'hidden',name:'Costine',category:'Carne',unit:'kg',base:1,perPerson:null,price:1,acquired:true,custom:false},
      {id:'visible',name:'Candeline',category:'Varie',unit:'unità',base:1,perPerson:null,price:1,acquired:false,custom:true}
    ];
    let confirmed = false;
    let saves = 0;
    globalThis.confirm = () => confirmed;
    globalThis.save = () => { saves++; };
    globalThis.renderAll = () => {};
    globalThis.toast = () => {};
    completeFieldShopping();
    const cancelled = state.products.map(product => product.acquired);
    confirmed = true;
    completeFieldShopping();
    const checked = state.products.map(product => product.acquired);
    setCurrentShoppingAcquired(false); return {cancelled,saves,checked,after:state.products.map(product => product.acquired)};
  })()`);
  assert.deepEqual(result, {cancelled:[true,false],saves:1,checked:[true,true],after:[true,false]});
});

test('quantità zero resta regolabile ma non compare nella spesa corrente', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.activeCategoryIds = ['appetizers']; state.food.selectedRecipeIds = ['caprese'];
    state.recipeOverrides = {'caprese:0':{quantity:0}};
    return {all:allShoppingRows().filter(row => row.origin === 'recipe').map(row => ({name:row.name,quantity:row.quantity})),shopping:currentShoppingRows().map(row => row.name)};
  })()`);
  assert.ok(result.all.some(row => row.name === 'Pomodori' && row.quantity === 0));
  assert.ok(!result.shopping.includes('Pomodori'));
  assert.ok(result.shopping.includes('Mozzarella'));
});

test('piccole quantità Food positive non spariscono per arrotondamento', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.customRecipes = [{id:'custom-spezie',title:'Spezie',category:'appetizers',eventTypes:['barbecue'],tags:[],portionWeight:1,ingredients:[{name:'Spezie',amount:0.001,unit:'kg',price:0,shoppingCategory:'Dispensa'}]}];
    state.food.activeCategoryIds = ['appetizers']; state.food.selectedRecipeIds = ['custom-spezie'];
    const suggested = recipeShoppingItems()[0].quantity;
    state.recipeOverrides = {'custom-spezie:0':{quantity:0}};
    return {suggested, zero:recipeShoppingItems()[0].quantity};
  })()`);
  assert.equal(result.suggested, 0.001);
  assert.equal(result.zero, 0);
});

test('CSV spesa conserva quantità e segnala prezzi incompleti proteggendo le celle di testo', () => {
  const context = sandbox();
  const result = evaluate(context, `shoppingCsv([{category:'Varie',name:'=formula; "test"',origin:'product',quantity:1.125,unit:'kg',price:2,acquired:false,missingPrice:true}])`);
  assert.ok(result.startsWith('\uFEFF'));
  assert.ok(result.includes(`"'=formula; ""test"""`));
  assert.ok(result.includes('1,125'));
  assert.ok(result.includes('Lista prodotti'));
  assert.ok(result.includes('Prezzo mancante o parziale'));
  assert.ok(result.includes(';2,25;'));
});

test('costo per ospite non inventa un divisore quando nessuno partecipa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.participants.forEach(person => { person.rsvp = 'declined'; });
    return { count: planningParticipants().length, cost: costPerPlanningGuest(), label: costPerPlanningGuestLabel() };
  })()`);
  assert.deepEqual(result, { count: 0, cost: null, label: '—' });
});

test('date suggerite dei preparativi rispettano oggi e mantengono le feste trascorse', () => {
  const context = sandbox();
  const result = evaluate(context, `({
    near: suggestedPreparationDates('2026-12-10', new Date('2026-12-09T12:00:00')),
    past: suggestedPreparationDates('2026-12-01', new Date('2026-12-09T12:00:00')),
    invalid: suggestedPreparationDates('2026-02-30')
  })`);
  assert.deepEqual(result.near, ['2026-12-09', '2026-12-09', '2026-12-10', '2026-12-11']);
  assert.deepEqual(result.past, ['2026-11-28', '2026-11-30', '2026-12-01', '2026-12-02']);
  assert.deepEqual(result.invalid, []);
});

test('ripartizione quantità manuale conserva il totale anche con molte ricette', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function validRecipeOverrideInput('), app.indexOf('function updateRecipeShoppingPrice(')), context);
  vm.runInContext(`
    state = defaultState(1);
    globalThis.recipeShoppingItems = () => [{id:'row', unit:'kg', sources:Array.from({length:200}, (_, index) => ({overrideKey:'source-' + index, quantity:1, defaultQuantity:1}))}];
    globalThis.save = () => {}; globalThis.renderAll = () => {}; globalThis.toast = () => {};
    updateRecipeShoppingQuantity('row', 0.01);
  `, context);
  const quantities = evaluate(context, 'Object.values(state.recipeOverrides).map(item => item.quantity)');
  assert.equal(quantities.length, 200);
  assert.equal(Math.round(quantities.reduce((sum, quantity) => sum + quantity, 0) * 10000), 100);
});

test('import non trasforma valori nulli o booleani in quantità e prezzi manuali', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    const recipe = FOOD_RECIPES.find(item => item.ingredients.length >= 2);
    const first = recipeIngredientKey(recipe.id, 0), second = recipeIngredientKey(recipe.id, 1);
    state.recipeOverrides = {[first]:{quantity:null,price:false}, [second]:{quantity:0,price:'0'}};
    const restored = normaliseState(state);
    return {invalid:restored.recipeOverrides[first] || null, zero:restored.recipeOverrides[second]};
  })()`);
  assert.equal(result.invalid, null);
  assert.deepEqual(result.zero, {quantity:0, price:0});
});

test('ogni tipologia offre una proposta vegetale composta da ricette etichettate vegane', () => {
  const context = sandbox();
  const missing = evaluate(context, `EVENT_TYPES.filter(type => !(SUGGESTED_MENUS[type.id] || []).some(([, ids]) => ids.length && ids.every(id => FOOD_RECIPE_BY_ID[id]?.tags.includes('vegan')))).map(type => type.id)`);
  assert.deepEqual(missing, []);
});

test('aggiungere cocktail assegna una quota utile e mantiene la somma al 100%', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function addCocktailToMix('), app.indexOf("$('customDrinkEdit').onchange")), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.selected = []; state.cocktailShares = {};
    const ids = DRINKS.slice(0, 3).map(drink => drink.id);
    addCocktailToMix(ids[0]); addCocktailToMix(ids[1]);
    const two = ids.slice(0, 2).map(id => state.cocktailShares[id]);
    addCocktailToMix(ids[2]);
    return {two, three:ids.map(id => state.cocktailShares[id])};
  })()`);
  assert.deepEqual(result.two, [50, 50]);
  assert.equal(result.three.reduce((sum, value) => sum + value, 0), 100);
  assert.ok(result.three.every(value => value >= 33));
});

test('menu Bar conserva le scelte anche se non ci sono quantità da comprare', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.participants.forEach(person => { person.rsvp = 'declined'; });
    state.barSelections.beer = true; state.barProductNames.beer = 'Birra personale';
    state.barQuantities['category:beer'] = 0;
    state.selected = [DRINKS[0].id];
    return {names:barMenuNames(), rows:currentShoppingRows().filter(row => row.origin === 'bar')};
  })()`);
  assert.ok(result.names.includes('Birra personale'));
  assert.ok(result.names.length >= 2);
  assert.equal(result.rows.length, 0);
});

test('anteprima Bar spiega uno zero manuale senza aggiungerlo alla spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.drinkMix = {nonAlcoholic:0, beer:100, wine:0, cocktail:0, other:0};
    state.barSelections.beer = true;
    state.barQuantities['category:beer'] = 0;
    return {preview:barShoppingPreview(), rows:currentShoppingRows().filter(row => row.id === 'category:beer')};
  })()`);
  assert.ok(result.preview.some(text => text.includes('escluso manualmente dalla spesa')));
  assert.equal(result.rows.length, 0);
});

test('la spesa riconosce una bevanda usata anche come ingrediente cocktail', () => {
  const context = sandbox();
  const result = evaluate(context, `sharedBarIngredients([
    {origin:'bar',category:'Bevande',name:'Acqua tonica'},
    {origin:'bar',category:'Ingredienti bar',name:'ACQUA  TONICA'},
    {origin:'bar',category:'Ingredienti bar',name:'Gin'}
  ])`);
  assert.deepEqual(result, ['Acqua tonica']);
});

test('la spesa segnala gli ingredienti comuni fra Food e Bar anche se le unità differiscono', () => {
  const context = sandbox();
  const result = evaluate(context, `sharedFoodBarIngredients([
    {origin:'recipe',name:'Limone',unit:'unità'},
    {origin:'bar',name:'LIMONE',unit:'confezioni da 1000 ml'},
    {origin:'bar-group',name:'Gin',unit:'confezioni da 700 ml'}
  ])`);
  assert.deepEqual(result, ['Limone']);
});

test('spesa aggrega bevanda e ingrediente compatibili preservando costo e spunte', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function toggleFieldShopping('), app.indexOf('function completeFieldShopping(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.drinkMix = {nonAlcoholic:0,beer:0,wine:0,cocktail:100,other:0};
    state.barSelections = {nonAlcoholic:true}; state.barProductNames.nonAlcoholic = 'Acqua tonica';
    state.selected = ['gin-tonic']; state.cocktailShares = {'gin-tonic':100};
    state.barPrices['category:nonAlcoholic'] = 2; state.barPrices['Acqua Tonica'] = 2;
    globalThis.save = () => {}; globalThis.renderAll = () => {};
    const raw = allShoppingRows().filter(row => row.name.toLowerCase() === 'acqua tonica');
    const group = currentShoppingRows().find(row => row.origin === 'bar-group');
    const expectedCost = raw.reduce((sum,row) => sum + row.quantity * row.price,0);
    const csv = shoppingCsv([group]);
    toggleFieldShopping(group.origin, group.id, true);
    const restored = currentShoppingRows().find(row => row.origin === 'bar-group');
    const saved = normaliseState(JSON.parse(JSON.stringify(state))); state = saved;
    const reopened = currentShoppingRows().find(row => row.origin === 'bar-group');
    const persisted = reopened.acquired;
    toggleFieldShopping(reopened.origin, reopened.id, false);
    return {raw:raw.length, quantity:group.quantity, optimized:group.possibleConsolidatedQuantity, groupCost:group.quantity * group.price, expectedCost, csv, acquired:restored.acquired, persisted, unchecked:group.sourceIds.map(id => state.barAcquired[id]), afterPurchase:restored.possibleConsolidatedQuantity};
  })()`);
  assert.equal(result.raw, 2);
  assert.equal(result.quantity, 2);
  assert.equal(result.optimized, 1);
  assert.equal(result.groupCost, result.expectedCost);
  assert.ok(result.csv.includes('Bar: bevande e cocktail'));
  assert.ok(result.csv.includes('bevande: 1 · cocktail: 1'));
  assert.equal(result.acquired, true);
  assert.equal(result.persisted, true);
  assert.deepEqual(result.unchecked, [false,false]);
  assert.equal(result.afterPurchase, null);
});

test('avviso prodotti Bar condivisi include righe riunite accanto a formati separati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const merged = {origin:'bar-group', category:'Bevande', name:'Acqua tonica'};
    const separate = {origin:'bar', category:'Bevande', name:' acqua   tonica '};
    return { onlyMerged: sharedBarIngredients([merged]), withSeparate: sharedBarIngredients([merged, separate]) };
  })()`);
  assert.deepEqual(result.onlyMerged, []);
  assert.deepEqual(result.withSeparate, ['Acqua tonica']);
});

test('confronto Food e Bar conserva unità, quantità e stato delle righe', () => {
  const context = sandbox();
  const result = evaluate(context, `sharedFoodBarDetails([
    {origin:'recipe', name:'Acqua tonica', quantity:0.5, unit:'L', acquired:false},
    {origin:'bar-group', name:' ACQUA  TONICA ', quantity:2, packageMl:1000, unit:'confezioni da 1000 ml', acquired:true},
    {origin:'bar', name:'Acqua tonica', quantity:1, packageMl:500, unit:'confezioni da 500 ml', acquired:false}
  ])`);
  assert.equal(result.length, 1);
  assert.equal(result[0].liters, 3);
  assert.equal(result[0].remainingLiters, 1);
  assert.deepEqual(result[0].food.map(row => [row.quantity, row.unit, row.acquired]), [[0.5, 'L', false]]);
  assert.deepEqual(result[0].bar.map(row => [row.quantity, row.unit, row.acquired]), [[2, 'confezioni da 1000 ml', true], [1, 'confezioni da 500 ml', false]]);
});

test('spesa lascia separate le righe Bar con prezzi o stati diversi', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.drinkMix = {nonAlcoholic:0,beer:0,wine:0,cocktail:100,other:0};
    state.barSelections = {nonAlcoholic:true}; state.barProductNames.nonAlcoholic = 'Acqua tonica';
    state.selected = ['gin-tonic']; state.cocktailShares = {'gin-tonic':100};
    state.barPrices['category:nonAlcoholic'] = 2; state.barPrices['Acqua Tonica'] = 3;
    const differentPrices = currentShoppingRows().filter(row => row.name.toLowerCase() === 'acqua tonica').length;
    state.barPrices['Acqua Tonica'] = 2; state.barAcquired['Acqua Tonica'] = true;
    const differentStates = currentShoppingRows().filter(row => row.name.toLowerCase() === 'acqua tonica').length;
    state.barAcquired['Acqua Tonica'] = false; state.barFormats.nonAlcoholic = {serving:250,package:1000};
    return {differentPrices, differentStates, differentFormats:currentShoppingRows().filter(row => row.name.toLowerCase() === 'acqua tonica').length};
  })()`);
  assert.deepEqual(result, {differentPrices:2,differentStates:2,differentFormats:2});
});

test('quantità manuali non ricevono un suggerimento automatico di riduzione', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.drinkMix = {nonAlcoholic:0,beer:0,wine:0,cocktail:100,other:0};
    state.barSelections = {nonAlcoholic:true}; state.barProductNames.nonAlcoholic = 'Acqua tonica';
    state.selected = ['gin-tonic']; state.cocktailShares = {'gin-tonic':100};
    state.barQuantities['category:nonAlcoholic'] = 1;
    return currentShoppingRows().find(row => row.origin === 'bar-group').possibleConsolidatedQuantity;
  })()`);
  assert.equal(result, null);
});

test('una quantità Bar manuale resta in spesa quando la stima scende a zero', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.barSelections = {beer:true};
    state.barQuantities['category:beer'] = 3;
    state.participants[0].drinkProfile = 'alcoholFree';
    const restored = normaliseState(JSON.parse(JSON.stringify(state))); state = restored;
    const item = currentShoppingRows().find(row => row.id === 'category:beer');
    state.barSelections.beer = false;
    return {quantity:item?.quantity, suggested:item?.suggestedQuantity, manual:item?.manualQuantity, hidden:!currentShoppingRows().some(row => row.id === 'category:beer')};
  })()`);
  assert.deepEqual(result, {quantity:3, suggested:0, manual:true, hidden:true});
});

test('il riepilogo Bar include un prodotto con quota zero ma quantità manuale', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.barSelections = {beer:true};
    state.barProductNames.beer = 'Birra principale';
    state.barExtras = [{id:'special',category:'beer',name:'Birra speciale',share:100,serving:330,package:330}];
    state.barQuantities['category:beer'] = 2;
    return {names:barMenuNames(), shopping:currentShoppingRows().map(row => row.name)};
  })()`);
  assert.ok(result.names.includes('Birra principale'));
  assert.ok(result.shopping.includes('Birra principale'));
});

test('il mix segnala le categorie Bar previste ma non inserite in spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.drinkMix = { nonAlcoholic: 0, beer: 50, wine: 0, cocktail: 50, other: 0 };
    state.barSelections = { beer: false };
    state.selected = [];
    const missing = missingBarCategories();
    state.barSelections.beer = true;
    return { missing, after: missingBarCategories() };
  })()`);
  assert.equal(result.missing.length, 3);
  assert.equal(result.after.length, 2);
  assert.ok(result.after.includes('cocktail'));
});

test('import singolo aggiunge una copia anche se il backup ha lo stesso ID di un evento esistente', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1);
    state.event.title = 'Originale';
    globalThis.confirm = () => true;
    globalThis.toast = () => {};
    globalThis.renderAll = () => {};
    globalThis.persistCurrentEventNow = async () => {};
    globalThis.imported = [];
    globalThis.openDatabase = async () => ({ transaction: () => {
      const tx = { objectStore: name => ({ add: record => imported.push(record), put: () => {} }) };
      Promise.resolve().then(() => tx.oncomplete());
      return tx;
    }});
    globalThis.backupText = JSON.stringify({ app: 'FestApp', state: stateSnapshot() });
  `, context);
  const originalId = vm.runInContext('state.event.id', context);
  await vm.runInContext('importJson({ text: async () => backupText })', context);
  assert.notEqual(vm.runInContext('state.event.id', context), originalId);
  assert.equal(vm.runInContext('imported.length', context), 1);
  assert.equal(vm.runInContext('state.event.title', context), 'Originale');
});

test('spunta singolo ingrediente e prezzo bar sopravvivono al salvataggio', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.food.activeCategoryIds = ['appetizers'];
    state.food.selectedRecipeIds = ['bruschette-pomodoro'];
    state.selected = ['gin-tonic']; state.cocktailShares = { 'gin-tonic': 100 };
    state.drinkMix = { nonAlcoholic: 50, beer: 0, wine: 0, cocktail: 50, other: 0 };
    const food = allShoppingRows().filter(row => row.origin === 'recipe');
    state.shoppingAcquired[food[0].id] = true;
    state.barPrices.Gin = 14.5;
    state = normaliseState(state);
    return { flags: allShoppingRows().filter(row => row.origin === 'recipe').map(row => row.acquired), price: allShoppingRows().find(row => row.origin === 'bar' && row.name === 'Gin').price };
  })()`);
  assert.equal(result.flags.filter(Boolean).length, 1);
  assert.ok(result.flags.length > 1);
  assert.equal(result.price, 14.5);
});

test('profilo solo analcolici e ingredienti cocktail restano separati nella spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.participants[0].drinkProfile = 'alcoholFree';
    state.participants[1].drinkProfile = 'moderate';
    state.drinkMix = { nonAlcoholic: 50, beer: 0, wine: 0, cocktail: 50, other: 0 };
    state.selected = ['gin-tonic']; state.cocktailShares = { 'gin-tonic': 100 };
    const restored = normaliseState(state);
    const bar = allShoppingRows().filter(row => row.origin === 'bar');
    return { profile: restored.participants[0].drinkProfile, names: bar.map(row => row.name).sort(), prices: bar.map(row => row.price) };
  })()`);
  assert.equal(result.profile, 'alcoholFree');
  assert.deepEqual(result.names, ['Acqua Tonica', 'Gin']);
  assert.ok(result.prices.every(price => price === 0));
});

test('importazione libreria crea copie indipendenti senza sostituire eventi esistenti', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1);
    globalThis.confirm = () => true;
    globalThis.toast = () => {};
    globalThis.renderAll = () => {};
    globalThis.persistCurrentEventNow = async () => {};
    globalThis.records = [];
    globalThis.openDatabase = async () => ({ transaction: () => {
      const tx = { objectStore: () => ({ add: record => records.push(record) }) };
      Promise.resolve().then(() => tx.oncomplete());
      return tx;
    }});
    globalThis.payload = { events: [defaultState(1), defaultState(2)] };
    payload.events[0].event.title = 'Prima';
    payload.events[1].event.title = 'Seconda';
  `, context);
  const original = vm.runInContext('state.event.id', context);
  await vm.runInContext('importLibrary(payload)', context);
  const result = evaluate(context, 'records.map(record => ({id: record.id, title: record.state.event.title, guests: record.state.participants.length}))');
  assert.deepEqual(result.map(item => item.title), ['Prima', 'Seconda']);
  assert.deepEqual(result.map(item => item.guests), [1, 2]);
  assert.notEqual(result[0].id, result[1].id);
  assert.ok(result.every(item => item.id !== original));
  assert.equal(vm.runInContext('state.event.id', context), original);
});

test('esportazione libreria non omette record non leggibili senza avviso', async () => {
  const context = sandbox();
  vm.runInContext(`
    state = defaultState(1); globalThis.messages = []; globalThis.downloads = [];
    globalThis.toast = message => messages.push(message); globalThis.downloadFile = (...args) => downloads.push(args);
    globalThis.persistCurrentEventNow = async () => {};
    globalThis.dbReadAll = async () => [{state:stateSnapshot()},{state:{broken:true}}];
  `, context);
  await vm.runInContext('exportLibrary()', context);
  assert.equal(evaluate(context, 'downloads').length, 0);
  assert.ok(evaluate(context, 'messages').some(message => message.includes('non leggibili')));
});

test('il catalogo ampliato ha ricette valide e distinte in ogni categoria', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => ({
    count: FOOD_RECIPES.length,
    unique: new Set(FOOD_RECIPES.map(recipe => recipe.id)).size,
    counts: FOOD_CATEGORIES.map(category => FOOD_RECIPES.filter(recipe => recipe.category === category.id).length),
    valid: FOOD_RECIPES.every(recipe => FOOD_CATEGORY_BY_ID[recipe.category] && recipe.eventTypes.length && recipe.eventTypes.every(id => EVENT_TYPE_BY_ID[id]) && recipe.ingredients.length && recipe.ingredients.every(item => item.name && item.unit && item.amount > 0))
  }))()`);
  assert.ok(result.count >= 80);
  assert.equal(result.unique, result.count);
  assert.ok(result.counts.every(count => count >= 5));
  assert.equal(result.valid, true);
});

test('nuove proposte internazionali entrano nei menu a tema e nella spesa senza prezzi inventati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    const ids = ['falafel-pita-tahina','tacos-patate-dolci','bowl-tofu-sesamo','cavolfiore-tabbouleh','shakshuka-con-pane'];
    const valid = ids.map(id => FOOD_RECIPE_BY_ID[id]).every(Boolean);
    const allPriceless = ids.every(id => FOOD_RECIPE_BY_ID[id].ingredients.every(item => item.price === 0));
    const menuLinks = SUGGESTED_MENUS.mexicanNight.some(([, recipes]) => recipes.includes('tacos-patate-dolci'))
      && SUGGESTED_MENUS.asianNight.some(([, recipes]) => recipes.includes('bowl-tofu-sesamo'));
    state.food.activeCategoryIds = ['vegan','vegetarian'];
    state.food.selectedRecipeIds = ids;
    return {valid, allPriceless, menuLinks, shopping:currentShoppingRows().some(row => row.name === 'Tahina')};
  })()`);
  assert.deepEqual(result, {valid:true, allPriceless:true, menuLinks:true, shopping:true});
});

test('i distillati partono da una dose da 4 cl e il catalogo Bar copre le famiglie principali', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.drinkMix = {nonAlcoholic:0,beer:0,wine:0,cocktail:0,other:100};
    state.barSelections.other = true;
    const row = currentShoppingRows().find(item => item.id === 'category:other');
    return {serving:BAR_SERVINGS.other.serving, package:BAR_SERVINGS.other.package, requiredMl:row.requiredMl, units:row.quantity,
      catalog:Object.fromEntries(Object.entries(BAR_PRODUCT_PRESETS).map(([id, items]) => [id, items.length]))};
  })()`);
  assert.equal(result.serving, 40);
  assert.equal(result.package, 700);
  assert.equal(result.requiredMl, 160);
  assert.equal(result.units, 1);
  assert.ok(result.catalog.nonAlcoholic >= 18);
  assert.ok(result.catalog.beer >= 10);
  assert.ok(result.catalog.wine >= 8);
  assert.ok(result.catalog.other >= 12);
});

test('i nuovi cocktail internazionali entrano nel mixer e generano ingredienti in spesa', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.drinkMix = {nonAlcoholic:0,beer:0,wine:0,cocktail:100,other:0};
    state.selected = ['bellini']; state.cocktailShares = {'bellini':100};
    return {count:DRINKS.length, drink:selected()[0]?.name, portions:mixCount(selected()[0]), ingredients:ingredients(), rows:currentShoppingRows().filter(row => row.origin === 'bar').map(row => [row.name,row.requiredMl,row.packageMl])};
  })()`);
  assert.ok(result.count >= 30);
  assert.equal(result.drink, 'Bellini');
  assert.equal(result.portions, 4);
  assert.deepEqual(result.ingredients, [['Prosecco',400],['Purea di pesca bianca',200]]);
  assert.ok(result.rows.some(row => row[0] === 'Prosecco' && row[1] === 400));
});

test('le ricette vegane e vegetariane soddisfano i controlli dietetici', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    state.participants[0].grillProfile = 'vegan';
    state.food.activeCategoryIds = ['vegan'];
    state.food.selectedRecipeIds = ['burger-ceci'];
    return { vegan: hasRecipeTag('vegano'), warnings: planChecks().map(check => check.text) };
  })()`);
  assert.equal(result.vegan, true);
  assert.ok(!result.warnings.some(text => text.includes('nessuna ricetta vegana')));
});

test('preparativi sopravvivono alla normalizzazione e si azzerano nei template', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const saved = defaultState(2);
    saved.preparation = { 'task-0': true, 'task-2': false, 'unknown': true };
    const restored = normaliseState(saved);
    const before = { ...restored.preparation };
    clearOperationalProgress(restored);
    return { before, after: restored.preparation };
  })()`);
  assert.deepEqual(result, { before: { 'task-0': true, 'task-2': false }, after: {} });
});

test('spesa effettiva e attività personali si conservano, il template azzera le spunte', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const saved = defaultState(2);
    saved.event.actualCost = 73.45;
    saved.customPreparation = [{ text: 'Prenota tavoli', phase: 'days', done: true }];
    const restored = normaliseState(JSON.parse(JSON.stringify(saved)));
    const before = structuredClone(restored.customPreparation);
    clearOperationalProgress(restored);
    return { cost: restored.event.actualCost, before, after: restored.customPreparation };
  })()`);
  assert.deepEqual(result, { cost: 73.45, before: [{ text: 'Prenota tavoli', phase: 'days', done: true }], after: [{ text: 'Prenota tavoli', phase: 'days', done: false }] });
});

test('importazione JSON null: errore leggibile senza sostituire i dati', async () => {
  const context = sandbox();
  vm.runInContext("state = defaultState(2); globalThis.messages = []; globalThis.toast = message => messages.push(message)", context);
  await vm.runInContext("importJson({ text: async () => 'null' })", context);
  assert.match(vm.runInContext('messages[0]', context), /non compatibile/);
  assert.equal(vm.runInContext('state.participants.length', context), 2);
});

test('backup futuri vengono respinti prima di conferme o scritture', async () => {
  const context = sandbox();
  await vm.runInContext(`(async () => {
    state = defaultState(2);
    globalThis.messages = [];
    globalThis.toast = message => messages.push(message);
    globalThis.confirm = () => { throw new Error('conferma inattesa'); };
    const future = {...stateSnapshot(), schema: EVENT_SCHEMA + 1};
    for (const payload of [
      {app:'FestApp', schema:EVENT_SCHEMA + 1, state:stateSnapshot()},
      {app:'FestApp', kind:'library', schema:EVENT_SCHEMA + 1, events:[stateSnapshot()]},
      {app:'FestApp', kind:'library', schema:EVENT_SCHEMA, events:[stateSnapshot(), future]}
    ]) {
      await importJson({text: async () => JSON.stringify(payload)});
    }
  })()`, context);
  assert.equal(vm.runInContext('messages.length', context), 3);
  assert.ok(vm.runInContext("messages.every(message => message.includes('versione più recente'))", context));
  assert.equal(vm.runInContext('state.participants.length', context), 2);
});

test('regressione barbecue: prodotti legacy mantengono pesi e arrotondamenti', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.participants[0].grillProfile = 'heavy';
    state.participants[0].drinkProfile = 'moderate';
    state.participants[1].grillProfile = 'normal';
    state.participants[1].drinkProfile = 'heavy';
    const salsicce = state.products.find(product => product.name === 'Salsicce');
    const acqua = state.products.find(product => product.name === 'Acqua naturale');
    return {
      eventType: currentEventType().id,
      grillUnits: grillUnits(),
      legacyDrinkUnits: drinkUnits(),
      salsicce: rec(salsicce),
      acqua: rec(acqua)
    };
  })()`);

  assert.deepEqual(result, {
    eventType: 'barbecue',
    grillUnits: 2.35,
    legacyDrinkUnits: 2.5,
    salsicce: 5,
    acqua: 1.5
  });
});

test('normaliseState migra uno stato precedente a Food & Drinks senza perdere dati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    const migrated = normaliseState({
      participants: [
        { id: 'old-1', name: 'Ada', profile: 'heavy' },
        { id: 'old-2', name: 'Bia', grillProfile: 'vegetarian', drinkProfile: 'light' }
      ],
      products: [{
        id: 'manual-product', category: 'Carne', name: 'Salsicce', base: 14,
        perPerson: 2, unit: 'unità', price: 1.1, manual: true,
        manualQty: 3, acquired: true
      }],
      selectedDrinks: ['spritz-aperol', 'gin-tonic', 'non-esistente'],
      drinkPerPerson: { 'spritz-aperol': 2, 'gin-tonic': 1 },
      customBottleSizes: { Test: 700 },
      foodProfiles: {
        normal: {
          total: 1.25,
          courseMix: { starter: 10, main: 70, side: 20 },
          excludedCategories: ['meat', 'inesistente']
        }
      },
      drinkProfiles: {
        moderate: {
          total: 5,
          categoryMix: { nonAlcoholic: 30, beer: 30, wine: 20, cocktail: 20, other: 0 }
        }
      },
      eventType: 'apericena',
      selectedRecipeIds: ['focaccia-farcita', 'non-esistente']
    });
    return {
      schema: migrated.schema,
      participants: migrated.participants,
      food: migrated.food,
      foodProfile: migrated.foodProfiles.normal,
      drinkProfile: migrated.drinkProfiles.moderate,
      selected: migrated.selected,
      cocktailShares: migrated.cocktailShares,
      drinkMix: migrated.drinkMix,
      drinkMixManual: migrated.drinkMixManual,
      bottleSizes: migrated.bottleSizes,
      product: migrated.products[0],
      idempotent: JSON.stringify(migrated) === JSON.stringify(normaliseState(migrated))
    };
  })()`);

  assert.equal(result.schema, 6);
  assert.deepEqual(result.participants.map(person => ({
    id: person.id,
    grillProfile: person.grillProfile,
    drinkProfile: person.drinkProfile
  })), [
    { id: 'old-1', grillProfile: 'normal', drinkProfile: 'heavy' },
    { id: 'old-2', grillProfile: 'vegetarian', drinkProfile: 'light' }
  ]);
  assert.equal(result.food.eventType, 'apericena');
  assert.deepEqual(result.food.selectedRecipeIds, ['focaccia-farcita']);
  assert.ok(result.food.activeCategoryIds.includes('aperitivo'));
  assert.deepEqual(result.foodProfile.courseMix, { starter: 10, main: 70, side: 20 });
  assert.deepEqual(result.foodProfile.excludedCategories, ['meat']);
  assert.equal(result.foodProfile.total, 1.25);
  assert.equal(result.drinkProfile.total, 5);
  assert.deepEqual(result.selected, ['spritz-aperol', 'gin-tonic']);
  assert.deepEqual(result.cocktailShares, { 'spritz-aperol': 67, 'gin-tonic': 33 });
  assert.deepEqual(result.drinkMix, {
    nonAlcoholic: 0,
    beer: 0,
    wine: 0,
    cocktail: 100,
    other: 0
  });
  assert.equal(result.drinkMixManual, true);
  assert.deepEqual(result.bottleSizes, { Test: 700 });
  assert.deepEqual(result.product, {
    id: 'manual-product',
    category: 'Carne',
    name: 'Salsicce',
    custom: false,
    base: 14,
    perPerson: 2,
    unit: 'unità',
    price: 1.1,
    note: '',
    equiv: '',
    equivFactor: 0,
    manual: true,
    manualQty: 3,
    acquired: true
  });
  assert.equal(result.idempotent, true);
});

test('il mixer resta al 100% e non modifica il totale derivato dai profili', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.participants[0].drinkProfile = 'moderate';
    state.participants[1].drinkProfile = 'light';
    state.drinkMix = { nonAlcoholic: 25, beer: 25, wine: 25, cocktail: 25, other: 0 };
    const before = totalDrinks();
    setDrinkMix('cocktail', 40);
    const rebalanced = { ...state.drinkMix };
    const totals = drinkCategoryTotals();
    const after = totalDrinks();
    setDrinkMix('cocktail', 100);
    return {
      before,
      after,
      rebalanced,
      rebalancedTotal: Object.values(rebalanced).reduce((sum, value) => sum + value, 0),
      totals,
      finalMix: state.drinkMix,
      finalTotal: Object.values(state.drinkMix).reduce((sum, value) => sum + value, 0),
      manual: state.drinkMixManual
    };
  })()`);

  assert.equal(result.before, 10);
  assert.equal(result.after, 10);
  assert.deepEqual(result.rebalanced, {
    nonAlcoholic: 0,
    beer: 30,
    wine: 30,
    cocktail: 40,
    other: 0
  });
  assert.equal(result.rebalancedTotal, 100);
  assert.deepEqual(result.totals, {
    nonAlcoholic: 4,
    beer: 1.8,
    wine: 1.8,
    cocktail: 2.4,
    other: 0
  });
  assert.deepEqual(result.finalMix, {
    nonAlcoholic: 0,
    beer: 0,
    wine: 0,
    cocktail: 100,
    other: 0
  });
  assert.equal(result.finalTotal, 100);
  assert.equal(result.manual, true);
});

test('la scorta analcolica è separata dal mix anche per ospiti solo analcolici', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.participants[0].drinkProfile = 'alcoholFree'; state.participants[1].drinkProfile = 'moderate';
    state.drinkProfiles.alcoholFree.total = 3; state.drinkProfiles.alcoholFree.categoryMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    state.drinkMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    const restored = effectiveDrinkMix(); const before = drinkCategoryTotals();
    setDrinkMix('cocktail', 100); const adjusted = effectiveDrinkMix(); const after = drinkCategoryTotals();
    return {restored, before, adjusted, after, sum:Object.values(adjusted).reduce((a,b)=>a+b,0)};
  })()`);
  assert.equal(result.restored.nonAlcoholic, 0);
  assert.equal(result.before.nonAlcoholic, 4);
  assert.equal(result.after.nonAlcoholic, 4);
  assert.equal(result.sum, 100);
});

test('solo analcolici genera scorta separata senza bevande alcoliche', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.participants.forEach(person => { person.drinkProfile = 'alcoholFree'; });
    state.barSelections = { nonAlcoholic: true };
    const categories = drinkCategoryTotals();
    return {categories, total:totalDrinks(), rows:currentShoppingRows().filter(row => row.origin === 'bar')};
  })()`);
  assert.equal(result.categories.nonAlcoholic, 4);
  assert.equal(result.categories.beer + result.categories.wine + result.categories.cocktail + result.categories.other, 0);
  assert.equal(result.total, 4);
  assert.ok(result.rows.some(row => row.id === 'category:nonAlcoholic'));
});

test('profilo storico senza quote alcoliche mostra la stessa ripartizione usata dal suggerimento', () => {
  const context = sandbox();
  const ui = source('js/render/ui.js');
  vm.runInContext(ui.slice(ui.indexOf('function drinkProfileImpact('), ui.indexOf('function renderProfileEditor(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.drinkProfiles.moderate.categoryMix = {nonAlcoholic:100,beer:0,wine:0,cocktail:0,other:0};
    const profile = state.drinkProfiles.moderate;
    return {text:drinkProfileImpact(profile), mix:suggestedMixFromRecords(planningParticipants(), state.drinkProfiles)};
  })()`);
  assert.ok(result.text.includes('Birra ' + result.mix.beer + '%'));
  assert.ok(result.text.includes('Vino ' + result.mix.wine + '%'));
  assert.ok(result.text.includes('Cocktail ' + result.mix.cocktail + '%'));
});

test('scorta analcolica personalizzata resta separata e sopravvive al backup', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.nonAlcoholicPerPerson = 1.5;
    state.barSelections = {nonAlcoholic:true};
    const restored = normaliseState(JSON.parse(JSON.stringify(state)));
    state = restored;
    const before = drinkCategoryTotals(); setDrinkMix('cocktail', 100);
    return {setting:state.nonAlcoholicPerPerson, before, after:drinkCategoryTotals(), shopping:currentShoppingRows().find(row => row.id === 'category:nonAlcoholic')?.quantity};
  })()`);
  assert.equal(result.setting, 1.5);
  assert.equal(result.before.nonAlcoholic, 3);
  assert.equal(result.after.nonAlcoholic, 3);
  assert.equal(result.shopping, 1);
});

test('import della scorta distingue zero esplicito da valori mancanti o non validi', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1);
    return [undefined, null, '', false, '0', 0, '1.5'].map(value => {
      const backup = JSON.parse(JSON.stringify(state)); backup.nonAlcoholicPerPerson = value;
      return normaliseState(backup).nonAlcoholicPerPerson;
    });
  })()`);
  assert.deepEqual(result, [2,2,2,2,0,0,1.5]);
});

test('il piano segnala una scorta analcolica a zero solo se ci sono partecipanti al Bar', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.nonAlcoholicPerPerson = 0;
    const active = planChecks().some(item => item.text.includes('scorta analcolica è impostata a zero'));
    state.participants[0].drinkProfile = 'none';
    return {active, excluded:planChecks().some(item => item.text.includes('scorta analcolica è impostata a zero'))};
  })()`);
  assert.deepEqual(result, {active:true, excluded:false});
});

test('il piano distingue la scorta analcolica dalle quote del mix alcolico', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.drinkMix = {nonAlcoholic:0, beer:100, wine:0, cocktail:0, other:0};
    state.barSelections = {beer:true, nonAlcoholic:false};
    return planChecks().map(item => item.text);
  })()`);
  assert.ok(result.some(text => text.includes('scorta analcolica non è inclusa')));
  assert.ok(!result.some(text => text.includes('mix prevede Analcolici')));
});

test('ripartizioni decimali rispettano il totale delle bevande e dei cocktail', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.drinkProfiles.moderate.total = 1.5;
    state.drinkMix = {nonAlcoholic:34,beer:33,wine:0,cocktail:33,other:0};
    state.selected = ['gin-tonic','mojito','negroni']; state.cocktailShares = {'gin-tonic':34,'mojito':33,'negroni':33};
    const categories = drinkCategoryTotals(); const cocktails = selected().map(mixCount);
    return {total:totalDrinks(),categorySum:Math.round(Object.values(categories).reduce((a,b)=>a+b,0)*100),cocktailTotal:Math.round(categories.cocktail*100),cocktailSum:Math.round(cocktails.reduce((a,b)=>a+b,0)*100)};
  })()`);
  assert.equal(result.categorySum, Math.round(result.total * 100));
  assert.equal(result.cocktailSum, result.cocktailTotal);
});

test('media Bar esclude chi non partecipa e non divide per zero', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2); state.participants[0].drinkProfile = 'moderate'; state.participants[1].drinkProfile = 'alcoholFree';
    state.drinkMix = {nonAlcoholic:0,beer:100,wine:0,cocktail:0,other:0};
    const average = drinkCategoryAverage('beer'); const soft = drinkCategoryAverage('nonAlcoholic'); state.participants[0].drinkProfile = 'none';
    return {average, soft, noBar:drinkCategoryAverage('beer')};
  })()`);
  assert.equal(result.average, 4);
  assert.equal(result.soft, 2);
  assert.equal(result.noBar, null);
});

test('ricette e lista della spesa sono derivate, aggregate e non mutano i prodotti base', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.food.eventType = 'apericena';
    state.food.activeCategoryIds = ['appetizers', 'sides'];
    state.food.selectedRecipeIds = ['bruschette-pomodoro', 'insalata-stagionale'];
    const productsBefore = JSON.stringify(state.products);
    const first = recipeShoppingItems();
    const second = recipeShoppingItems();
    const rows = allShoppingRows();
    const pomodorini = first.find(item => item.name === 'Pomodorini');
    return {
      productsUntouched: productsBefore === JSON.stringify(state.products),
      productsLength: state.products.length,
      first,
      second,
      recipeRows: rows.filter(row => row.origin === 'recipe').length,
      pomodorini,
      recipeCost: recipeCost(),
      shoppingCost: shoppingCost()
    };
  })()`);

  assert.equal(result.productsUntouched, true);
  assert.deepEqual(result.first, result.second);
  assert.equal(result.recipeRows, result.first.length);
  assert.deepEqual({
    id: result.pomodorini.id,
    category: result.pomodorini.category,
    name: result.pomodorini.name,
    unit: result.pomodorini.unit,
    quantity: result.pomodorini.quantity,
    estimatedCost: result.pomodorini.estimatedCost,
    recipes: result.pomodorini.recipes,
    price: result.pomodorini.price,
    sourceCount: result.pomodorini.sources.length,
    hasQuantityOverride: result.pomodorini.hasQuantityOverride,
    hasPriceOverride: result.pomodorini.hasPriceOverride
  }, {
    id: 'recipe-v2-%5B%22Contorni%22%2C%22Pomodorini%22%2C%22kg%22%5D',
    category: 'Contorni',
    name: 'Pomodorini',
    unit: 'kg',
    quantity: 0.48,
    estimatedCost: 2.16,
    recipes: ['bruschette-pomodoro', 'insalata-stagionale'],
    price: 4.5,
    sourceCount: 2,
    hasQuantityOverride: false,
    hasPriceOverride: false
  });
  assert.ok(result.recipeCost > 0);
  assert.ok(result.shoppingCost >= result.recipeCost);
  assert.ok(result.productsLength > 0);
});

test('gli override ricetta sono persistibili, validati e applicati prima dell’aggregazione', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.food.eventType = 'apericena';
    state.food.activeCategoryIds = ['appetizers'];
    state.food.selectedRecipeIds = ['bruschette-pomodoro'];
    state.recipeOverrides = {
      'bruschette-pomodoro:1': { quantity: 0.5, price: 6.2 },
      'inesistente:0': { quantity: 99 },
      'bruschette-pomodoro:2': { quantity: -1, price: 'no' }
    };
    const migrated = normaliseState(state);
    state = migrated;
    const pomodorini = recipeShoppingItems().find(item => item.name === 'Pomodorini');
    return {
      overrides: state.recipeOverrides,
      pomodorini: {
        quantity: pomodorini.quantity,
        price: pomodorini.price,
        hasQuantityOverride: pomodorini.hasQuantityOverride,
        hasPriceOverride: pomodorini.hasPriceOverride
      },
      catalogStillIntact: FOOD_RECIPE_BY_ID['bruschette-pomodoro'].ingredients[1].amount === 0.16
    };
  })()`);

  assert.deepEqual(result.overrides, { 'bruschette-pomodoro:1': { quantity: 0.5, price: 6.2 } });
  assert.deepEqual(result.pomodorini, {
    quantity: 0.5,
    price: 6.2,
    hasQuantityOverride: true,
    hasPriceOverride: true
  });
  assert.equal(result.catalogStillIntact, true);
});

test('un profilo Food che esclude una categoria non contribuisce a quella categoria', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.participants[0].grillProfile = 'normal';
    state.participants[1].grillProfile = 'vegetarian';
    state.foodProfiles.vegetarian.excludedCategories = ['meat'];
    const salsicce = state.products.find(product => product.name === 'Salsicce');
    return {
      foodTotal: grillUnits(),
      meatUnits: foodUnitsForCategory('meat'),
      vegetarianUnits: foodUnitsForCategory('vegetarian'),
      salsicce: rec(salsicce)
    };
  })()`);

  assert.deepEqual(result, {
    foodTotal: 2,
    meatUnits: 1,
    vegetarianUnits: 2,
    salsicce: 2
  });
});

test('cambiare il profilo Food conserva le quantità manuali dei prodotti', () => {
  const context = sandbox();
  const app = source('js/app.js');
  const start = app.indexOf('function updateFoodProfileTotal(');
  const end = app.indexOf('function updateFoodCourseMix(', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(app.slice(start, end), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.products = [{id:'manual-test',name:'Test',category:'Varie',unit:'unità',base:2,perPerson:2,price:1,manual:true,manualQty:7}];
    globalThis.save = () => {}; globalThis.renderAll = () => {};
    updateFoodProfileTotal('normal', 1.5);
    return {manual:state.products[0].manual, quantity:qty(state.products[0]), profile:state.foodProfiles.normal.total};
  })()`);
  assert.deepEqual(result, {manual:true,quantity:7,profile:1.5});
});

test('ripristinare quantità conserva i prezzi personalizzati', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function resetManualQuantities('), app.indexOf('function updateEventMeta(')), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.products[0].manual = true; state.products[0].manualQty = 7;
    state.recipeOverrides = {'caprese:0':{quantity:2,price:8},'caprese:1':{quantity:3}};
    globalThis.confirm = () => true; globalThis.save = () => {}; globalThis.renderAll = () => {};
    resetManualQuantities(); return {manual:state.products[0].manual, overrides:state.recipeOverrides};
  })()`);
  assert.deepEqual(result, {manual:false, overrides:{'caprese:0':{price:8}}});
});

test('rimuovere e riaggiungere una ricetta conserva le regolazioni', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function toggleFoodRecipe('), app.indexOf('const customRecipeForm', app.indexOf('function toggleFoodRecipe('))), context);
  const result = evaluate(context, `(() => {
    state = defaultState(1); state.food.selectedRecipeIds = ['caprese']; state.recipeOverrides = {'caprese:0':{quantity:2,price:8}};
    globalThis.toast = () => {}; globalThis.save = () => {}; globalThis.renderAll = () => {};
    toggleFoodRecipe('caprese'); toggleFoodRecipe('caprese'); return state.recipeOverrides;
  })()`);
  assert.deepEqual(result, {'caprese:0':{quantity:2,price:8}});
});

test('RSVP, budget e controlli piano usano solo gli ospiti pianificati', () => {
  const context = sandbox();
  const result = evaluate(context, `(() => {
    state = defaultState(2);
    state.participants[0].rsvp = 'confirmed';
    state.participants[1].rsvp = 'maybe';
    state.event.includeMaybe = false;
    state.event.budget = 0.01;
    state.includeBaseProducts = true;
    state.products = [{ id: 'budget-test', category: 'Varie', name: 'Test', base: 1, perPerson: null, unit: 'unità', price: 100, manual: true, manualQty: 1, acquired: false }];
    state.food.selectedRecipeIds = [];
    const confirmedOnly = { guests: planningParticipants().length, food: grillUnits(), drinks: drinkServings() };
    state.event.includeMaybe = true;
    const withMaybe = { guests: planningParticipants().length, food: grillUnits(), drinks: drinkServings() };
    return { confirmedOnly, withMaybe, budgetDifference: budgetDifference(), checks: planChecks().map(item => item.text) };
  })()`);

  assert.deepEqual(result.confirmedOnly, { guests: 1, food: 1, drinks: 4 });
  assert.deepEqual(result.withMaybe, { guests: 2, food: 2, drinks: 8 });
  assert.ok(result.budgetDifference < 0);
  assert.ok(result.checks.some(text => text.includes('menu Food')));
});

test('il foglio operativo include la mappa e ordina i preparativi rimanenti per fase', () => {
  const context = sandbox();
  const app = source('js/app.js');
  vm.runInContext(app.slice(app.indexOf('function sharedShoppingVolumeLabels('), app.indexOf('function validRecipeOverrideInput(')), context);
  const output = evaluate(context, `(() => {
    state = defaultState(1);
    state.event.mapQuery = 'Via A & B';
    state.preparationDates.days = '2027-01-21';
    state.customPreparation = [
      {phase:'after', text:'Ultima attività', done:false},
      {phase:'days', text:'Prima attività', done:false},
      {phase:'day', text:'Già fatta', done:true}
    ];
    let html = '';
    let printed = false;
    window.open = () => ({
      document: {write: value => { html += value; }, body: {insertAdjacentHTML: (_, value) => { html += value; }}, close() {}},
      focus() {},
      print() { printed = true; }
    });
    printOperationalSheets();
    return { html, printed };
  })()`);
  assert.ok(output.printed);
  assert.match(output.html, /query=Via%20A%20%26%20B/);
  assert.ok(output.html.includes('21/01/2027, personalizzata'));
  assert.match(output.html, /Prima attività[\s\S]*Ultima attività/);
  assert.doesNotMatch(output.html, /Già fatta/);
});

test('passare tra due eventi conserva menu, bevande e preparativi di ciascuno', async () => {
  const context = sandbox();
  await vm.runInContext(`(async () => {
    const records = new Map();
    globalThis.clearTimeout = () => {};
    globalThis.toast = message => { if (message.includes('Impossibile')) throw new Error(message); };
    globalThis.renderAll = () => {};
    globalThis.writeActiveRecord = async record => { records.set(record.id, structuredClone(record)); };
    globalThis.dbRead = async (_, id) => structuredClone(records.get(id));
    state = defaultState(1);
    state.event.id = 'event-a';
    state.food.selectedRecipeIds = ['caprese'];
    state.barProductNames.wine = 'Rosso A';
    state.barSelections.wine = true;
    state.barAcquired['category:wine'] = true;
    state.preparation['task-0'] = true;
    const second = defaultState(2);
    second.event.id = 'event-b';
    second.food.selectedRecipeIds = ['guacamole'];
    second.barProductNames.wine = 'Bianco B';
    second.barSelections.wine = true;
    second.barAcquired['category:wine'] = false;
    await writeActiveRecord({id: second.event.id, state: second});
    await openStoredEvent('event-b');
    state.preparation['task-1'] = true;
    await openStoredEvent('event-a');
    globalThis.reopenedA = stateSnapshot();
    await openStoredEvent('event-b');
    globalThis.reopenedB = stateSnapshot();
  })()`, context);
  assert.deepEqual(evaluate(context, 'reopenedA.food.selectedRecipeIds'), ['caprese']);
  assert.deepEqual(evaluate(context, 'reopenedB.food.selectedRecipeIds'), ['guacamole']);
  assert.equal(vm.runInContext('reopenedA.barProductNames.wine', context), 'Rosso A');
  assert.equal(vm.runInContext('reopenedB.barProductNames.wine', context), 'Bianco B');
  assert.deepEqual(evaluate(context, 'reopenedA.preparation'), {'task-0': true});
  assert.deepEqual(evaluate(context, 'reopenedB.preparation'), {'task-1': true});
  assert.equal(vm.runInContext("reopenedA.barAcquired['category:wine']", context), true);
  assert.equal(vm.runInContext("reopenedB.barAcquired['category:wine']", context), false);
});

test('all’avvio i metadati senza copia non sovrascrivono l’archivio', async () => {
  const context = sandbox();
  await vm.runInContext(`(async () => {
    state = defaultState(1);
    state.event.title = 'Stato provvisorio';
    const stored = stateSnapshot();
    stored.event.title = 'Evento in archivio';
    localStorage.setItem(KEY + '-snapshot-meta', JSON.stringify({
      id: stored.event.id, updatedAt: '2026-01-03T10:00:00.000Z'
    }));
    globalThis.buildDataTools = () => {};
    globalThis.renderAll = () => {};
    globalThis.updateSaveStatus = () => {};
    globalThis.dbRead = async store => store === 'meta' ? {value:stored.event.id} :
      {id:stored.event.id, state:stored, updatedAt:'2026-01-02T10:00:00.000Z'};
    globalThis.dbReadAll = async () => [];
    await initialiseDataLayer();
  })()`, context);
  assert.equal(vm.runInContext('state.event.title', context), 'Evento in archivio');
});

test('il backup con un numero di versione non valido si ferma prima della conferma', async () => {
  const context = sandbox();
  await vm.runInContext(`(async () => {
    state = defaultState(1);
    state.event.title = 'Evento aperto';
    globalThis.messages = [];
    globalThis.toast = message => messages.push(message);
    globalThis.confirm = () => { throw new Error('Conferma inattesa'); };
    const payload = {app:'FestApp', schema:{version:5}, state:stateSnapshot()};
    await importJson({text: async () => JSON.stringify(payload)});
  })()`, context);
  assert.match(vm.runInContext('messages[0]', context), /versione del backup non è valido/);
  assert.equal(vm.runInContext('state.event.title', context), 'Evento aperto');
});
