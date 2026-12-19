/* Persistenza locale e migrazione sicura dello stato Food & Drinks. */
const DB_NAME = 'grill-glass-db';
const DB_VERSION = 3;
const ACTIVE_EVENT = 'active-event';
const ACTIVE_EVENT_META = 'active-event-id';
let dbPromise;
let saveTimer;
let saveInFlight = Promise.resolve();
let saveRevision = 0;
let lastSavedAt = 0;
let eventLibrary = [];
let eventTransition = false;

function setEventTransition(active) {
  eventTransition = active;
  const status = document.getElementById?.('saveState');
  if (status && active) { status.dataset.state = 'saving'; status.textContent = 'Operazione in corso…'; }
  else if (status?.textContent === 'Operazione in corso…') { status.dataset.state = 'saved'; status.textContent = 'Operazione terminata'; }
  document.querySelectorAll?.('.page').forEach(page => {
    page.inert = active;
    if (active) page.setAttribute('aria-busy', 'true');
    else page.removeAttribute('aria-busy');
  });
}

function normaliseDistribution(source, ids, fallback = {}) {
  const values = {};
  let total = 0;
  for (const id of ids) {
    const parsed = Number(source?.[id]);
    const value = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    values[id] = value;
    total += value;
  }
  if (!total) {
    total = ids.reduce((sum, id) => sum + num(fallback?.[id]), 0);
    if (!total) return Object.fromEntries(ids.map(id => [id, 0]));
    for (const id of ids) values[id] = num(fallback?.[id]);
  }
  const weighted = ids.map((id, index) => {
    const exact = values[id] / total * 100;
    return { id, index, value: Math.floor(exact), fraction: exact - Math.floor(exact) };
  });
  let remaining = 100 - weighted.reduce((sum, item) => sum + item.value, 0);
  [...weighted].sort((a, b) => b.fraction - a.fraction || a.index - b.index).forEach(item => {
    if (remaining > 0) {
      item.value += 1;
      remaining -= 1;
    }
  });
  return Object.fromEntries(weighted.map(item => [item.id, item.value]));
}

function equalDistribution(ids) {
  return normaliseDistribution(Object.fromEntries(ids.map(id => [id, 1])), ids);
}

function validIds(values, allowed) {
  const seen = new Set();
  return (Array.isArray(values) ? values : []).filter(value => allowed.includes(value) && !seen.has(value) && seen.add(value));
}

function validCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function normalizeGuestGroupName(value) {
  return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').slice(0, 60);
}

function normaliseFoodProfile(id, raw) {
  const fallback = DEFAULT_FOOD_PROFILES[id];
  return {
    ...copy(fallback),
    total: decimal(num(raw?.total ?? fallback.total, 0, 5), 2),
    courseMix: normaliseDistribution(raw?.courseMix, Object.keys(FOOD_COURSES), fallback.courseMix),
    excludedCategories: validIds(raw?.excludedCategories ?? raw?.excludedCategoryIds, FOOD_CATEGORIES.map(category => category.id))
  };
}

function legacyDrinkTotal(raw, id) {
  const values = [raw?.legacyDrinkProfiles?.[id], raw?.drinkProfiles?.[id], raw?.profiles?.[id]];
  return values.find(value => Number.isFinite(Number(value)));
}

function normaliseDrinkProfile(id, raw, legacyTotal) {
  const fallback = DEFAULT_DRINK_PROFILES[id];
  const value = raw && typeof raw === 'object' ? raw : {};
  return {
    ...copy(fallback),
    total: decimal(num(value.total ?? value.servings ?? legacyTotal ?? fallback.total, 0, 20), 2),
    legacyMultiplier: decimal(num(value.legacyMultiplier ?? fallback.legacyMultiplier, 0, 5), 2),
    categoryMix: normaliseDistribution(value.categoryMix ?? value.mix, DRINK_MIX_IDS, fallback.categoryMix)
  };
}

function suggestedMixFromRecords(participants, drinkProfiles) {
  const weighted = Object.fromEntries(DRINK_MIX_IDS.map(id => [id, 0]));
  for (const person of participants) {
    if (person.drinkProfile === 'none' || person.drinkProfile === 'alcoholFree') continue;
    const profile = drinkProfiles[person.drinkProfile] || drinkProfiles.moderate;
    const total = num(profile?.total, 0, 20);
    const alcoholIds = DRINK_MIX_IDS.filter(id => id !== 'nonAlcoholic');
    const mix = normaliseDistribution(profile?.categoryMix, alcoholIds, DEFAULT_DRINK_PROFILES.moderate.categoryMix);
    for (const category of alcoholIds) weighted[category] += total * mix[category];
  }
  return normaliseDistribution(weighted, DRINK_MIX_IDS, DEFAULT_DRINK_PROFILES.moderate.categoryMix);
}

function normaliseProduct(product) {
  if (!product || typeof product.name !== 'string') return null;
  return {
    id: String(product.id || cryptoId()),
    category: String(product.category || 'Varie').slice(0, 60),
    name: String(product.name).slice(0, 100),
    custom: product.custom === true || product.note === 'Prodotto personalizzato',
    base: num(product.base),
    perPerson: product.perPerson == null ? null : num(product.perPerson),
    unit: String(product.unit || 'unità').slice(0, 30),
    price: num(product.price),
    note: String(product.note || '').slice(0, 200),
    equiv: String(product.equiv || '').slice(0, 60),
    equivFactor: num(product.equivFactor),
    manual: Boolean(product.manual),
    manualQty: product.manualQty == null ? null : num(product.manualQty),
    acquired: Boolean(product.acquired)
  };
}

function normaliseRecipeOverrides(raw, customRecipes = []) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const allowed = new Set();
  [...FOOD_RECIPES, ...customRecipes].forEach(recipe => {
    recipe.ingredients.forEach((_, index) => allowed.add(recipeIngredientKey(recipe.id, index)));
  });
  const overrides = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!allowed.has(key) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const parseValue = input => (typeof input === 'number' || (typeof input === 'string' && input.trim())) ? Number(input) : NaN;
    const quantity = parseValue(value.quantity);
    const price = parseValue(value.price);
    const safe = {};
    if (Number.isFinite(quantity) && quantity >= 0 && quantity <= 1000000) safe.quantity = decimal(quantity, 4);
    if (Number.isFinite(price) && price >= 0 && price <= 1000000) safe.price = decimal(price, 2);
    if (Object.keys(safe).length) overrides[key] = safe;
  }
  return overrides;
}

function normaliseState(raw) {
  if (!raw || !Array.isArray(raw.participants) || !Array.isArray(raw.products)) return null;
  try {
    const base = defaultState(Math.max(1, Math.min(500, raw.participants.length)));
    const eventInput = raw.event && typeof raw.event === 'object' ? raw.event : {};
    base.event = {
      ...base.event,
      id: String(eventInput.id || ACTIVE_EVENT).slice(0, 100),
      title: String(eventInput.title || '').slice(0, 100),
      date: validCalendarDate(eventInput.date) ? eventInput.date : '',
      location: String(eventInput.location || '').slice(0, 120),
      country: ['IT','FR','DE','ES','PT','NL','BE','AT','IE','GB','CH','US','OTHER'].includes(eventInput.country) ? eventInput.country : 'IT',
      displayCurrency: ['EUR','GBP','CHF','USD'].includes(eventInput.displayCurrency) ? eventInput.displayCurrency : 'EUR',
      exchangeRates: Object.fromEntries(['GBP','CHF','USD'].flatMap(code => { const item = eventInput.exchangeRates?.[code]; const rate = Number(item?.rate); return Number.isFinite(rate) && rate > 0 && rate <= 100000 ? [[code, {rate, asOf: validCalendarDate(item.asOf) ? item.asOf : ''}]] : []; })),
      mapQuery: String(eventInput.mapQuery || '').slice(0, 240),
      notes: String(eventInput.notes || '').slice(0, 1000),
      budget: decimal(num(eventInput.budget, 0, 1000000), 2),
      actualCost: eventInput.actualCost == null ? null : decimal(num(eventInput.actualCost, 0, 1000000), 2),
      includeMaybe: Boolean(eventInput.includeMaybe),
      isTemplate: Boolean(eventInput.isTemplate),
      createdAt: String(eventInput.createdAt || base.event.createdAt).slice(0, 40)
    };
    base.preparation = raw.preparation && typeof raw.preparation === 'object' && !Array.isArray(raw.preparation) ? Object.fromEntries(Object.entries(raw.preparation).filter(([key, value]) => (/^task-[0-5]$/.test(key) || Object.entries(EVENT_PREPARATION).some(([type, tasks]) => tasks.some((_, index) => key === 'type-' + type + '-' + index))) && typeof value === 'boolean')) : {};
    base.preparationDates = raw.preparationDates && typeof raw.preparationDates === 'object' && !Array.isArray(raw.preparationDates) ? Object.fromEntries(Object.entries(raw.preparationDates).filter(([key, value]) => ['days','eve','day','after'].includes(key) && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value)) : {};
    base.customPreparation = Array.isArray(raw.customPreparation) ? raw.customPreparation.slice(0, 100).filter(item => item && typeof item === 'object').map(item => ({ text: String(item.text || '').slice(0, 160), phase: ['days', 'eve', 'day', 'after'].includes(item.phase) ? item.phase : 'day', done: Boolean(item.done) })).filter(item => item.text.trim()) : [];
    base.participantMode = raw.participantMode === 'separate' ? 'separate' : 'single';
    const groupsByName = new Map();
    [...(Array.isArray(raw.groups) ? raw.groups : []), ...raw.participants.map(person => person.group)].map(normalizeGuestGroupName).filter(Boolean).forEach(name => { const key = name.toLocaleLowerCase(); if (!groupsByName.has(key)) groupsByName.set(key, name); });
    base.groups = [...groupsByName.values()];
    base.foodProfiles = Object.fromEntries(Object.keys(DEFAULT_FOOD_PROFILES).map(id => [id, normaliseFoodProfile(id, raw.foodProfiles?.[id])]));
    base.drinkProfiles = Object.fromEntries(Object.keys(DEFAULT_DRINK_PROFILES).map(id => [id, normaliseDrinkProfile(id, raw.drinkProfiles?.[id], legacyDrinkTotal(raw, id))]));
    base.participants = raw.participants.map((person, index) => {
      const legacyDrink = DEFAULT_DRINK_PROFILES[person.drinkProfile] ? person.drinkProfile : (DEFAULT_DRINK_PROFILES[person.profile] ? person.profile : 'moderate');
      return {
        id: String(person.id || cryptoId()),
        name: String(person.name || ('Ospite ' + (index + 1))).slice(0, 80),
        grillProfile: DEFAULT_FOOD_PROFILES[person.grillProfile] ? person.grillProfile : 'normal',
        drinkProfile: legacyDrink,
        rsvp: ['invited', 'confirmed', 'maybe', 'declined'].includes(person.rsvp) ? person.rsvp : 'confirmed',
        group: groupsByName.get(normalizeGuestGroupName(person.group).toLocaleLowerCase()) || '',
        allergens: Array.isArray(person.allergens) ? person.allergens.filter(item => ALLERGENS.includes(item)) : [],
        lastGrillProfile: DEFAULT_FOOD_PROFILES[person.lastGrillProfile] ? person.lastGrillProfile : undefined,
        lastDrinkProfile: DEFAULT_DRINK_PROFILES[person.lastDrinkProfile] ? person.lastDrinkProfile : undefined
      };
    });
    base.products = raw.products.map(normaliseProduct).filter(Boolean);
    base.includeBaseProducts = typeof raw.includeBaseProducts === 'boolean' ? raw.includeBaseProducts : true;
    base.customDrinks = (Array.isArray(raw.customDrinks) ? raw.customDrinks : []).slice(0, 100).filter(drink => drink && /^custom-drink-[a-zA-Z0-9-]+$/.test(String(drink.id)) && String(drink.name || '').trim() && Array.isArray(drink.ingredients)).map(drink => ({ id: drink.id, name: String(drink.name).trim().slice(0, 100), category: 'Cocktail personali', emoji: '🍹', difficulty: 1, alcoholLevel: 0, ice: true, garnish: '', ingredients: drink.ingredients.slice(0, 30).filter(item => item && String(item.name || '').trim() && Number(item.ml) > 0 && Number(item.ml) <= 5000).map(item => ({ name: String(item.name).trim().slice(0, 100), ml: Number(item.ml) })) })).filter(drink => drink.ingredients.length);
    base.selected = validIds(raw.selected ?? raw.selectedDrinks, [...DRINKS, ...base.customDrinks].map(drink => drink.id));
    const legacyCocktailWeights = raw.cocktailShares ?? raw.perPerson ?? raw.drinkPerPerson ?? raw.drinkPct;
    base.cocktailShares = normaliseDistribution(legacyCocktailWeights, base.selected, equalDistribution(base.selected));
    base.perPerson = {};
    base.bottleSizes = {};
    for (const [name, value] of Object.entries(raw.bottleSizes ?? raw.customBottleSizes ?? {})) {
      const size = whole(value, 50, 10000);
      if (size >= 50 && size <= 10000) base.bottleSizes[name] = size;
    }
    const foodInput = raw.food && typeof raw.food === 'object' ? raw.food : {};
    base.customRecipes = (Array.isArray(raw.customRecipes) ? raw.customRecipes : []).slice(0, 100).filter(recipe => recipe && /^custom-[a-zA-Z0-9-]+$/.test(String(recipe.id)) && !FOOD_RECIPE_BY_ID[recipe.id] && FOOD_CATEGORY_BY_ID[recipe.category] && String(recipe.title || '').trim() && Array.isArray(recipe.ingredients)).map(recipe => ({ id: recipe.id, title: String(recipe.title).slice(0, 100), category: recipe.category, eventTypes: Object.keys(EVENT_TYPE_BY_ID), tags: [], portionWeight: 1, note: 'Ricetta personale: controlla ingredienti e allergeni.', ingredients: recipe.ingredients.slice(0, 30).filter(item => item && String(item.name || '').trim() && num(item.amount) > 0).map(item => ({ name: String(item.name).trim().slice(0, 100), amount: num(item.amount, 0, 1000), unit: String(item.unit || 'unità').slice(0, 30), price: num(item.price, 0, 100000), shoppingCategory: String(item.shoppingCategory || 'Varie').slice(0, 60) })) })).filter(recipe => recipe.ingredients.length);
    const eventType = EVENT_TYPE_BY_ID[foodInput.eventType ?? raw.eventType] ? (foodInput.eventType ?? raw.eventType) : 'barbecue';
    const eventDefaults = eventMenuDefaults(eventType);
    base.food = {
      eventType,
      activeCategoryIds: validIds(foodInput.activeCategoryIds ?? foodInput.selectedCategoryIds, FOOD_CATEGORIES.map(category => category.id)),
      selectedRecipeIds: validIds(foodInput.selectedRecipeIds ?? raw.selectedRecipeIds, [...FOOD_RECIPES, ...base.customRecipes].map(recipe => recipe.id)),
      collapsedCategoryIds: validIds(foodInput.collapsedCategoryIds, FOOD_CATEGORIES.map(category => category.id)),
      catalogCategory: FOOD_CATEGORY_BY_ID[foodInput.catalogCategory] ? foodInput.catalogCategory : 'all',
      catalogSearch: String(foodInput.catalogSearch ?? '').slice(0, 80)
    };
    if (!Array.isArray(foodInput.activeCategoryIds) && !Array.isArray(foodInput.selectedCategoryIds)) base.food.activeCategoryIds = eventDefaults.activeCategoryIds;
    const hasNewMix = raw.drinkMix && typeof raw.drinkMix === 'object';
    const legacyCocktailOnly = !hasNewMix && base.selected.length > 0;
    base.drinkMix = normaliseDistribution(hasNewMix ? raw.drinkMix : (legacyCocktailOnly ? { cocktail: 100 } : null), DRINK_MIX_IDS, suggestedMixFromRecords(base.participants, base.drinkProfiles));
    base.drinkMixManual = Boolean(raw.drinkMixManual || legacyCocktailOnly);
    const rawNonAlcoholic = raw.nonAlcoholicPerPerson;
    const validNonAlcoholic = typeof rawNonAlcoholic === 'number' || (typeof rawNonAlcoholic === 'string' && rawNonAlcoholic.trim() !== '');
    base.nonAlcoholicPerPerson = validNonAlcoholic && Number.isFinite(Number(rawNonAlcoholic)) ? decimal(num(rawNonAlcoholic, 0, 20), 1) : 2;
    base.recipeAcquired = Object.fromEntries(base.food.selectedRecipeIds.map(id => [id, Boolean(raw.recipeAcquired?.[id])]));
    base.barAcquired = raw.barAcquired && typeof raw.barAcquired === 'object' && !Array.isArray(raw.barAcquired) ? Object.fromEntries(Object.entries(raw.barAcquired).filter(([, value]) => typeof value === 'boolean')) : {};
    base.shoppingAcquired = raw.shoppingAcquired && typeof raw.shoppingAcquired === 'object' && !Array.isArray(raw.shoppingAcquired) ? Object.fromEntries(Object.entries(raw.shoppingAcquired).filter(([, value]) => typeof value === 'boolean')) : {};
    base.barPrices = raw.barPrices && typeof raw.barPrices === 'object' && !Array.isArray(raw.barPrices) ? Object.fromEntries(Object.entries(raw.barPrices).map(([key, value]) => [key, decimal(num(value, 0, 1000000), 2)])) : {};
    base.barQuantities = raw.barQuantities && typeof raw.barQuantities === 'object' && !Array.isArray(raw.barQuantities) ? Object.fromEntries(Object.entries(raw.barQuantities).filter(([key, value]) => ((key.startsWith('category:') && Object.hasOwn(BAR_SERVINGS, key.slice(9))) || (key.startsWith('ingredient:') && key.length > 11 && key.length <= 111) || /^extra:[a-zA-Z0-9-]+$/.test(key)) && typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100000)) : {};
    base.barSelections = Object.fromEntries(Object.keys(BAR_SERVINGS).map(id => [id, raw.barSelections?.[id] === true]));
    base.barProductNames = Object.fromEntries(Object.keys(BAR_SERVINGS).map(id => [id, String(raw.barProductNames?.[id] || '').trim().slice(0, 100)]));
    const extraShares = {}; const extraIds = new Set();
    base.barExtras = (Array.isArray(raw.barExtras) ? raw.barExtras : []).slice(0, 100).filter(item => { if (!item || !/^[a-zA-Z0-9-]{1,100}$/.test(String(item.id)) || !Object.hasOwn(BAR_SERVINGS, item.category) || !String(item.name || '').trim() || extraIds.has(item.id)) return false; extraIds.add(item.id); return true; }).map(item => { const id = String(item.id); const available = 100 - (extraShares[item.category] || 0); const share = whole(item.share, 0, available); extraShares[item.category] = (extraShares[item.category] || 0) + share; return { id, category: item.category, name: String(item.name).trim().slice(0, 100), share, serving: whole(item.serving || BAR_SERVINGS[item.category].serving, 10, 5000), package: whole(item.package || BAR_SERVINGS[item.category].package, 50, 10000) }; });
    base.barFormats = Object.fromEntries(Object.entries(BAR_SERVINGS).map(([id, defaults]) => {
      let serving = whole(raw.barFormats?.[id]?.serving ?? defaults.serving, 10, 5000);
      let packSize = whole(raw.barFormats?.[id]?.package ?? defaults.package, 50, 10000);
      // Schema 5 usava 20 cl / 1 l come predefinito per gli altri alcolici.
      // Aggiorna solo quella coppia legacy esatta; formati personalizzati restano invariati.
      if (id === 'other' && Number(raw.schema || 0) < 6 && serving === 200 && packSize === 1000) {
        serving = defaults.serving;
        packSize = defaults.package;
      }
      return [id, { serving, package: packSize }];
    }));
    base.recipeOverrides = normaliseRecipeOverrides(raw.recipeOverrides, base.customRecipes);
    base.leftovers = {};
    if (raw.leftovers && typeof raw.leftovers === 'object' && !Array.isArray(raw.leftovers)) {
      for (const [key, value] of Object.entries(raw.leftovers)) {
        if (!value || typeof value !== 'object') continue;
        const action = ['none', 'keep', 'freeze', 'share', 'donate'].includes(value.action) ? value.action : 'none';
        const note = String(value.note || '').slice(0, 240);
        if (action !== 'none' || note) base.leftovers[String(key).slice(0, 160)] = { action, note };
      }
    }
    base.filters = { ...base.filters, ...(raw.filters && typeof raw.filters === 'object' ? raw.filters : {}) };
    base.filters.productCat = String(base.filters.productCat || 'Tutte');
    base.filters.productSearch = String(base.filters.productSearch || '').slice(0, 80);
    base.filters.drinkCat = String(base.filters.drinkCat || 'Tutti');
    base.filters.drinkSearch = String(base.filters.drinkSearch || '').slice(0, 80);
    base.schema = EVENT_SCHEMA;
    return base;
  } catch (_) {
    return null;
  }
}

function stateSnapshot() {
  return copy(state);
}

function openDatabase() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB non disponibile'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let finished = false;
    const timer = setTimeout(() => { if (!finished) { finished = true; reject(new Error('Apertura database scaduta')); } }, 8000);
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = event => {
      if (finished) { event.target.transaction.abort(); return; }
      const database = event.target.result;
      if (event.oldVersion < 1) {
        database.createObjectStore('events', { keyPath: 'id' });
        database.createObjectStore('backups', { keyPath: 'id' });
      }
      if (event.oldVersion < 2 && !database.objectStoreNames.contains('meta')) database.createObjectStore('meta', { keyPath: 'key' });
    };
    request.onsuccess = () => {
      if (finished) { request.result.close(); return; }
      finished = true;
      clearTimeout(timer);
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        dbPromise = null;
        updateSaveStatus('Archivio aggiornato in un’altra scheda: riprova il salvataggio', 'error');
      };
      resolve(database);
    };
    request.onerror = () => { if (!finished) { finished = true; clearTimeout(timer); reject(request.error || new Error('Apertura database non riuscita')); } };
    request.onblocked = () => { if (!finished) { finished = true; clearTimeout(timer); reject(new Error('Database bloccato da un’altra scheda')); } };
  }).catch(error => { dbPromise = null; throw error; });
  return dbPromise;
}

function dbRead(store, key) {
  return openDatabase().then(database => new Promise((resolve, reject) => {
    const request = database.transaction(store, 'readonly').objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

function dbWrite(store, value) {
  return openDatabase().then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction(store, 'readwrite');
    transaction.objectStore(store).put(value);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Salvataggio annullato'));
  }));
}

async function writeActiveRecord(record) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['events', 'meta'], 'readwrite');
    transaction.objectStore('events').put(record);
    transaction.objectStore('meta').put({ key: ACTIVE_EVENT_META, value: record.id });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Salvataggio annullato'));
  });
}

function dbReadAll(store) {
  return openDatabase().then(database => new Promise((resolve, reject) => {
    const request = database.transaction(store, 'readonly').objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  }));
}

function eventLibraryItems() {
  return [...eventLibrary].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function updateEventLibraryRecord(record) {
  const index = eventLibrary.findIndex(item => item.id === record.id);
  if (index >= 0) eventLibrary[index] = record;
  else eventLibrary.push(record);
}

function updateSaveStatus(message = 'Salvato localmente', mode = 'saved') {
  const element = document.getElementById('saveState');
  if (!element) return;
  element.dataset.state = mode;
  element.textContent = message;
}

function saveBrowserSnapshot(record) {
  const metadata = { id: record.id, updatedAt: record.updatedAt };
  // Stato e metadati devono essere scritti insieme: un errore fra due scritture
  // separate potrebbe associare una data vecchia alla copia più recente.
  localStorage.setItem(KEY, JSON.stringify({ ...record.state, __snapshotMeta: metadata }));
  try { localStorage.setItem(KEY + '-snapshot-meta', JSON.stringify(metadata)); } catch (_) {}
}

function queueSave() {
  const revision = ++saveRevision;
  const pendingRecord = { id: state.event.id || ACTIVE_EVENT, schema: EVENT_SCHEMA, updatedAt: new Date().toISOString(), state: stateSnapshot() };
  updateEventLibraryRecord(pendingRecord);
  let browserSaved = false;
  try {
    saveBrowserSnapshot(pendingRecord);
    browserSaved = true;
  } catch (_) {}
  clearTimeout(saveTimer);
  updateSaveStatus('Salvataggio…', 'saving');
  saveTimer = setTimeout(() => {
    saveInFlight = saveInFlight.then(async () => {
    try {
      const record = pendingRecord;
      // Un salvataggio ritardato può riguardare l'evento appena lasciato.
      // Solo le transizioni cambiano l'evento attivo: qui aggiorniamo il suo record.
      await dbWrite('events', record);
      if (revision === saveRevision) updateEventLibraryRecord(record);
      lastSavedAt = Date.now();
      if (revision === saveRevision) updateSaveStatus(browserSaved ? 'Salvato ' + new Date(lastSavedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : 'Salvato nell’archivio · copia di recupero non disponibile', browserSaved ? 'saved' : 'error');
    } catch (_) {
      if (revision === saveRevision) updateSaveStatus(browserSaved ? 'Salvato solo nella copia locale del browser' : 'Salvataggio non riuscito: esporta un backup JSON', 'error');
    }
    });
  }, 180);
}

async function createBackup(reason) {
  try {
    const backup = { id: 'backup-' + Date.now(), reason, createdAt: new Date().toISOString(), schema: EVENT_SCHEMA, state: stateSnapshot() };
    await dbWrite('backups', backup);
    return backup;
  } catch (_) {
    return null;
  }
}

async function readLatestBackup() {
  try {
    const database = await openDatabase();
    return await new Promise((resolve, reject) => {
      const request = database.transaction('backups', 'readonly').objectStore('backups').openCursor(null, 'prev');
      request.onsuccess = () => resolve(request.result?.value || null);
      request.onerror = () => reject(request.error);
    });
  } catch (_) {
    return null;
  }
}

function eventSummary(candidate) {
  const event = candidate.event;
  const type = EVENT_TYPE_BY_ID[candidate.food.eventType]?.label;
  const identity = [event.title || 'Evento senza nome', type, event.date, event.location || event.mapQuery].filter(Boolean).join(' · ');
  const counts = candidate.participants.length + ' invitati · ' + candidate.products.length + ' prodotti · ' + candidate.food.selectedRecipeIds.length + ' ricette · ' + candidate.selected.length + ' cocktail';
  return identity + '\n' + counts;
}

function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function eventExportName(label, extension, date = state.event.date) {
  const title = state.event.title.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '');
  return ['festapp', title, date, label].filter(Boolean).join('-') + '.' + extension;
}

function exportJson() {
  const payload = { app: 'FestApp', schema: EVENT_SCHEMA, exportedAt: new Date().toISOString(), state: stateSnapshot() };
  downloadFile(eventExportName('backup', 'json', payload.exportedAt.slice(0, 10)), JSON.stringify(payload, null, 2), 'application/json');
  toast('↓ Backup JSON esportato');
}

const LIBRARY_BACKUP_LIMIT = 1000;

async function exportLibrary() {
  try {
    await persistCurrentEventNow();
    const records = await dbReadAll('events');
    if (records.length > LIBRARY_BACKUP_LIMIT) {
      toast('La libreria supera il limite di ' + LIBRARY_BACKUP_LIMIT + ' eventi per backup. Puoi esportare singoli eventi.');
      return;
    }
    const invalidCount = records.filter(record => !normaliseState(record?.state)).length;
    if (invalidCount) {
      toast('⚠️ Libreria non esportata: ' + invalidCount + ' eventi non leggibili. Esporta gli eventi accessibili singolarmente.');
      return;
    }
    const payload = { app: 'FestApp', kind: 'library', schema: EVENT_SCHEMA, exportedAt: new Date().toISOString(), events: records.map(record => record.state) };
    downloadFile('festapp-libreria-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(payload, null, 2), 'application/json');
    toast('↓ Libreria esportata: ' + records.length + ' eventi');
  } catch (_) { toast('⚠️ Esportazione libreria non riuscita'); }
}

async function importLibrary(parsed) {
  if (!Array.isArray(parsed.events) || !parsed.events.length) throw new Error('Libreria non valida');
  if (parsed.events.length > LIBRARY_BACKUP_LIMIT) {
    toast('Il backup supera il limite di ' + LIBRARY_BACKUP_LIMIT + ' eventi per importazione.');
    return;
  }
  const candidates = parsed.events.map(item => normaliseState(item));
  if (candidates.some(item => !item)) throw new Error('Evento non valido');
  const preview = candidates.slice(0, 5).map(({ event }) =>
    '• ' + [event.title || 'Evento senza nome', event.date, event.isTemplate ? 'Template' : ''].filter(Boolean).join(' · ')
  );
  if (candidates.length > preview.length) preview.push('… e altri ' + (candidates.length - preview.length));
  if (!confirm('Importare ' + candidates.length + ' eventi come nuove copie? Gli eventi esistenti saranno conservati.\n\n' + preview.join('\n'))) return;
  if (eventTransition) { toast('⚠️ Attendi il completamento dell’operazione in corso'); return; }
  setEventTransition(true);
  try {
  await persistCurrentEventNow();
  const database = await openDatabase();
  const records = candidates.map(candidate => {
    candidate.event.id = 'event-' + cryptoId();
    return { id: candidate.event.id, schema: EVENT_SCHEMA, updatedAt: new Date().toISOString(), state: candidate };
  });
  await new Promise((resolve, reject) => {
    const transaction = database.transaction('events', 'readwrite');
    records.forEach(record => transaction.objectStore('events').add(record));
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  records.forEach(updateEventLibraryRecord);
  renderAll();
  toast('✓ Importati ' + records.length + ' eventi nella libreria');
  } finally { setEventTransition(false); }
}

async function importJson(file) {
  if (!file) return;
  let text;
  try {
    text = await file.text();
  } catch (_) {
    toast('⚠️ Impossibile leggere il file');
    return;
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (_) {
    toast('⚠️ Questo file non è un JSON valido');
    return;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    toast('⚠️ Backup incompleto o non compatibile');
    return;
  }
  const isLibrary = parsed.app === 'FestApp' && parsed.kind === 'library';
  const importedStates = isLibrary && Array.isArray(parsed.events) ? parsed.events : [parsed.state];
  const versions = [parsed, ...importedStates].flatMap(item => item?.schema == null ? [] : [item.schema]);
  if (versions.some(version => !(typeof version === 'number' || typeof version === 'string' && /^\d+$/.test(version))
      || !Number.isSafeInteger(Number(version)) || Number(version) < 0)) {
    toast('⚠️ Il numero di versione del backup non è valido.');
    return;
  }
  if (versions.some(version => Number(version) > EVENT_SCHEMA)) {
    toast('⚠️ Backup di una versione più recente. Aggiorna FestApp prima di importarlo.');
    return;
  }
  if (isLibrary) {
    try { await importLibrary(parsed); } catch (_) { toast('⚠️ Libreria non valida o importazione non riuscita'); }
    return;
  }
  const candidate = normaliseState(parsed.state || parsed);
  if (!candidate) {
    toast('⚠️ Backup incompleto o non compatibile');
    return;
  }
  if (!confirm('Anteprima importazione:\n' + eventSummary(candidate) + '\n\nL’evento sarà aggiunto come nuova copia; gli eventi esistenti non verranno sovrascritti. Continuare?')) return;
  if (eventTransition) { toast('⚠️ Attendi il completamento dell’operazione in corso'); return; }
  setEventTransition(true);
  try {
    await persistCurrentEventNow();
    const database = await openDatabase();
    candidate.event.id = 'event-' + cryptoId();
    const record = { id: candidate.event.id, schema: EVENT_SCHEMA, updatedAt: new Date().toISOString(), state: candidate };
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(['events', 'meta'], 'readwrite');
      transaction.objectStore('events').add(record);
      transaction.objectStore('meta').put({ key: ACTIVE_EVENT_META, value: record.id });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Importazione annullata'));
    });
    state = candidate;
    updateEventLibraryRecord(record);
    try { saveBrowserSnapshot(record); } catch (_) {}
    renderAll();
    updateSaveStatus('Evento importato');
    toast('✓ Evento importato come nuova copia');
  } catch (_) {
    toast('⚠️ Importazione annullata: impossibile salvare la copia');
  } finally { setEventTransition(false); }
}

async function restoreLatestBackup() {
  const backup = await readLatestBackup();
  if (!backup) {
    toast('Nessun backup recuperabile trovato');
    return;
  }
  const candidate = normaliseState(backup.state);
  if (!candidate) {
    toast('⚠️ Il backup trovato non è valido');
    return;
  }
  // Il backup può riferirsi a un evento diverso da quello aperto: importarlo
  // come copia evita di sovrascrivere una versione più recente in libreria.
  await importJson({ text: async () => JSON.stringify({ app: 'FestApp', state: candidate }) });
}

async function resetEvent() {
  if (!confirm('Creare un backup e ricominciare con un nuovo evento?')) return;
  if (eventTransition) { toast('⚠️ Attendi il completamento dell’operazione in corso'); return; }
  setEventTransition(true);
  try {
    await persistCurrentEventNow();
    const backup = await createBackup('Prima del reset');
    if (!backup) throw new Error('Backup non creato');
    await activateEventCandidate(defaultState());
    renderAll();
    toast('↺ Nuovo evento creato: backup disponibile');
  } catch (_) {
    toast('⚠️ Reset annullato: impossibile creare il backup o salvare il nuovo evento');
  } finally { setEventTransition(false); }
}

async function persistCurrentEventNow() {
  clearTimeout(saveTimer);
  await saveInFlight;
  const record = { id: state.event.id || ACTIVE_EVENT, schema: EVENT_SCHEMA, updatedAt: new Date().toISOString(), state: stateSnapshot() };
  let browserSaved = false;
  try { saveBrowserSnapshot(record); browserSaved = true; } catch (_) {}
  try {
    await writeActiveRecord(record);
  } catch (error) {
    updateSaveStatus(browserSaved ? 'Archivio non disponibile: copia browser presente, esporta un JSON' : 'Salvataggio non riuscito: esporta un backup JSON', 'error');
    throw error;
  }
  updateEventLibraryRecord(record);
  return record;
}

async function activateEventCandidate(candidate) {
  if (!candidate) throw new Error('Evento non valido');
  const record = { id: candidate.event.id, schema: EVENT_SCHEMA, updatedAt: new Date().toISOString(), state: copy(candidate) };
  await writeActiveRecord(record);
  state = candidate;
  updateEventLibraryRecord(record);
  try { saveBrowserSnapshot(record); } catch (_) {}
}

async function createNewEvent() {
  if (eventTransition) return;
  setEventTransition(true);
  let created = false;
  try {
    await persistCurrentEventNow();
    await activateEventCandidate(defaultState(0));
    renderAll();
    showView('event');
    selectEventPanel('details');
    created = true;
    toast('✦ Nuovo evento creato');
  } catch (_) {
    renderAll();
    toast('⚠️ Impossibile salvare gli eventi: controlla lo spazio disponibile');
  } finally {
    setEventTransition(false);
    if (created) document.querySelector('#eventBrief [data-event-meta="title"]')?.focus();
  }
}

async function openStoredEvent(eventId) {
  if (!eventId || eventId === state.event.id || eventTransition) return;
  setEventTransition(true);
  try {
    await persistCurrentEventNow();
    const record = await dbRead('events', eventId);
    const candidate = normaliseState(record?.state);
    if (!candidate || candidate.event.id !== eventId) throw new Error('Evento non valido');
    await activateEventCandidate(candidate);
    renderAll();
    toast('✓ Evento aperto: ' + (state.event.title || 'Senza nome'));
  } catch (_) {
    renderAll();
    toast('⚠️ Impossibile aprire questo evento');
  } finally { setEventTransition(false); }
}

function clearOperationalProgress(candidate) {
  candidate.products.forEach(product => { product.acquired = false; });
  candidate.recipeAcquired = Object.fromEntries(candidate.food.selectedRecipeIds.map(id => [id, false]));
  candidate.barAcquired = {};
  candidate.shoppingAcquired = {};
  candidate.leftovers = {};
  candidate.preparation = {};
  candidate.preparationDates = {};
  candidate.customPreparation.forEach(item => { item.done = false; });
}

async function duplicateCurrentEvent(asTemplate = false) {
  if (eventTransition) return;
  setEventTransition(true);
  try {
    await persistCurrentEventNow();
    const candidate = copy(state);
    const newMeta = defaultEventMeta();
    candidate.event = {
      ...(asTemplate ? newMeta : { ...state.event, id: newMeta.id, createdAt: newMeta.createdAt }),
      title: asTemplate
        ? 'Template · ' + (state.event.title || currentEventType().label)
        : 'Copia · ' + (state.event.title || currentEventType().label),
      isTemplate: asTemplate
    };
    if (asTemplate) clearOperationalProgress(candidate);
    await activateEventCandidate(normaliseState(candidate));
    renderAll();
    toast(asTemplate ? '✓ Template locale creato' : '✓ Copia evento creata');
  } catch (_) {
    toast('⚠️ Impossibile creare la copia');
  } finally { setEventTransition(false); }
}

async function createEventFromTemplate(eventId) {
  if (eventTransition) return;
  setEventTransition(true);
  try {
    await persistCurrentEventNow();
    const record = await dbRead('events', eventId);
    const candidate = normaliseState(record?.state);
    if (!candidate) throw new Error('Template non valido');
    candidate.event = { ...defaultEventMeta(), title: 'Nuovo · ' + (candidate.event.title.replace(/^Template · /, '') || currentEventType().label) };
    clearOperationalProgress(candidate);
    await activateEventCandidate(normaliseState(candidate));
    renderAll();
    toast('✓ Nuovo evento creato dal template');
  } catch (_) {
    toast('⚠️ Impossibile usare questo template');
  } finally { setEventTransition(false); }
}

function buildDataTools() {
  const actions = document.querySelector('.topbar .actions');
  if (!actions || document.getElementById('dataTools')) return;
  const tools = document.createElement('div');
  tools.className = 'data-tools';
  tools.id = 'dataTools';
  tools.innerHTML = '<button class="btn" type="button" id="exportJsonBtn">↓ Evento</button><button class="btn" type="button" id="exportLibraryBtn">↓ Libreria</button><button class="btn" type="button" id="importJsonBtn">↑ Importa</button><input id="importJsonInput" type="file" accept="application/json,.json" hidden><button class="btn" type="button" id="restoreBackupBtn">↺ Backup</button><span class="save-state" id="saveState" role="status" aria-atomic="true" data-state="saving">Preparazione dati…</span>';
  actions.prepend(tools);
  document.getElementById('exportJsonBtn').onclick = exportJson;
  document.getElementById('exportLibraryBtn').onclick = exportLibrary;
  document.getElementById('importJsonBtn').onclick = () => document.getElementById('importJsonInput').click();
  document.getElementById('importJsonInput').onchange = event => {
    importJson(event.target.files[0]);
    event.target.value = '';
  };
  document.getElementById('restoreBackupBtn').onclick = restoreLatestBackup;
  document.getElementById('resetAllBtn').onclick = resetEvent;
  const note = document.createElement('p');
  note.className = 'data-note';
  note.textContent = 'I dati restano su questo dispositivo. IndexedDB conserva l’evento; JSON serve per spostarlo o archiviarlo.';
}

async function initialiseDataLayer() {
  buildDataTools();
  let browserState;
  let browserMeta;
  try {
    const snapshot = JSON.parse(localStorage.getItem(KEY));
    browserState = normaliseState(snapshot);
    browserMeta = snapshot?.__snapshotMeta || JSON.parse(localStorage.getItem(KEY + '-snapshot-meta'));
  } catch (_) {}
  try {
    const active = await dbRead('meta', ACTIVE_EVENT_META);
    const record = await dbRead('events', active?.value || ACTIVE_EVENT);
    const restored = normaliseState(record?.state);
    if (restored) {
      const localTime = Date.parse(browserMeta?.updatedAt || '');
      const storedTime = Date.parse(record.updatedAt || '');
      if (browserMeta?.id === restored.event.id && browserState?.event.id === restored.event.id && Number.isFinite(localTime) && Number.isFinite(storedTime) && localTime > storedTime) {
        state = browserState;
        eventLibrary = (await dbReadAll('events')).filter(item => normaliseState(item.state));
        renderAll();
        try { await persistCurrentEventNow(); updateSaveStatus('Ultime modifiche locali recuperate'); }
        catch (_) { updateSaveStatus('Modifiche locali recuperate: esporta un backup JSON', 'error'); }
        return;
      }
      state = restored;
      const records = await dbReadAll('events');
      eventLibrary = records.filter(item => normaliseState(item.state));
      if (!eventLibrary.some(item => item.id === state.event.id)) updateEventLibraryRecord({ id: state.event.id, schema: EVENT_SCHEMA, updatedAt: record.updatedAt, state: stateSnapshot() });
      renderAll();
      updateSaveStatus('Ripristinato ' + new Date(record.updatedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
      return;
    }
    await persistCurrentEventNow();
    updateSaveStatus('Dati migrati in IndexedDB');
  } catch (_) {
    let hasSnapshot = false;
    try { hasSnapshot = Boolean(normaliseState(JSON.parse(localStorage.getItem(KEY)))); } catch (_) {}
    updateSaveStatus(hasSnapshot ? 'Database non disponibile: copia browser presente, esporta un JSON' : 'Archiviazione non disponibile: esporta subito un backup JSON', 'error');
  }
}
