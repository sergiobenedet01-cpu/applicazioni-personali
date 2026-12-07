function $(id) {
  return document.getElementById(id);
}

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 2600);
}

function exportWord() {
  const rows = allShoppingRows().map(row => (
    '<tr><td>' + esc(row.category) + '</td><td><b>' + esc(row.name) + '</b></td><td>' + fmt(row.quantity) + ' ' + esc(row.unit) + '</td><td>' + (row.origin === 'recipe' ? 'Ricetta' : (row.acquired ? 'Acquistato' : 'Da comprare')) + '</td></tr>'
  )).join('');
  const cocktailIngredients = ingredients().map(item => (
    '<li>' + esc(item[0]) + ': ' + (item[1] / 1000).toFixed(2) + ' L · ' + Math.ceil(item[1] / bottle(item[0])) + ' bottiglie</li>'
  )).join('');
  const eventType = currentEventType();
  const html = '<!doctype html><html><head><meta charset="utf-8"><title>FestApp — Lista operativa</title></head><body>' +
    '<h1>FestApp — Party Planner</h1><p>' + esc(eventType.label) + ' · ' + guests() + ' invitati · generata il ' + new Date().toLocaleString('it-IT') + '</p>' +
    '<h2>Lista Food</h2><table border="1" cellspacing="0" cellpadding="6"><tr><th>Categoria</th><th>Prodotto o ricetta</th><th>Quantità</th><th>Stato</th></tr>' + rows + '</table>' +
    '<h2>Ingredienti cocktail</h2><ul>' + (cocktailIngredients || '<li>Nessun cocktail configurato</li>') + '</ul></body></html>';
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([html], { type: 'application/msword' }));
  anchor.download = 'Lista_Food_and_Drinks.doc';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
  toast('↓ Lista Word scaricata');
}

let dialogPreviousFocus;
function openDialog() {
  dialogPreviousFocus = document.activeElement;
  $('productDialog').classList.add('open');
  $('newName').focus();
}

function closeDialog() {
  $('productDialog').classList.remove('open');
  dialogPreviousFocus?.focus();
}

document.addEventListener('keydown', event => {
  const dialog = $('productDialog');
  if (!dialog.classList.contains('open')) return;
  if (event.key === 'Escape') { event.preventDefault(); closeDialog(); return; }
  if (event.key !== 'Tab') return;
  const controls = [...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])')];
  if (!controls.length) return;
  if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
  else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
});

function addProduct(event) {
  event.preventDefault();
  const name = $('newName').value.trim();
  if (!name) return;
  state.products.push({
    id: cryptoId(),
    name,
    category: $('newCategory').value.trim() || 'Varie',
    unit: $('newUnit').value.trim() || 'unità',
    base: num($('newBase').value),
    perPerson: num($('newPerPerson').value) || null,
    price: num($('newPrice').value),
    note: 'Prodotto personalizzato',
    equiv: $('newEquiv').value.trim(),
    equivFactor: num($('newFactor').value),
    manual: false,
    manualQty: null,
    acquired: false
  });
  save();
  event.target.reset();
  closeDialog();
  renderAll();
  toast('✓ ' + name + ' aggiunto');
}

function resetManualQuantities() {
  if (!confirm('Resettare tutte le quantità manuali e gli aggiustamenti alle ricette?')) return;
  state.products.forEach(product => {
    product.manual = false;
    product.manualQty = null;
  });
  state.recipeOverrides = {};
  save();
  renderAll();
}

function updateEventMeta(field, value) {
  if (!['title', 'date', 'location', 'notes', 'budget', 'actualCost'].includes(field)) return;
  if (field === 'actualCost') state.event.actualCost = value === '' ? null : decimal(num(value, 0, 1000000), 2);
  else if (field === 'budget') state.event.budget = decimal(num(value, 0, 1000000), 2);
  else if (field === 'date') state.event.date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  else state.event[field] = String(value || '').slice(0, field === 'notes' ? 1000 : field === 'location' ? 120 : 100);
  save();
  renderOverview();
  renderPlan();
}

function updateLeftover(key, patch) {
  if (!key) return;
  const current = state.leftovers[key] || { action: 'none', note: '' };
  const next = {
    action: ['none', 'keep', 'freeze', 'share', 'donate'].includes(patch.action) ? patch.action : current.action,
    note: patch.note == null ? current.note : String(patch.note).slice(0, 240)
  };
  if (next.action === 'none' && !next.note) delete state.leftovers[key];
  else state.leftovers[key] = next;
  save();
}

function toggleFieldShopping(origin, id, acquired) {
  if (origin === 'recipe') toggleRecipeAcquired(String(id).split(',').filter(Boolean), acquired);
  else mutProduct(id, product => { product.acquired = acquired; });
}

function completeFieldShopping() {
  allShoppingRows().filter(row => !row.acquired).forEach(row => {
    if (row.origin === 'recipe') row.recipeIds.forEach(id => { state.recipeAcquired[id] = true; });
    else {
      const product = state.products.find(item => item.id === row.id);
      if (product) product.acquired = true;
    }
  });
  save();
  renderAll();
  toast('✓ Spesa sul campo completata');
}

async function copyShoppingList() {
  const rows = allShoppingRows().filter(row => !row.acquired);
  if (!rows.length) return toast('Nessuna voce da comprare');
  const categories = [...new Set(rows.map(row => row.category))];
  const text = ['Lista della spesa — ' + (state.event.title || 'FestApp'), ...categories.flatMap(category => ['', category, ...rows.filter(row => row.category === category).map(row => '□ ' + row.name + ' — ' + fmt(row.quantity) + ' ' + row.unit)])].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    toast('✓ Lista copiata: incollala nella chat');
  } catch (_) {
    toast('⚠️ Copia non disponibile: usa Stampa per condividere la lista');
  }
}

function printOperationalSheets() {
  const eventName = state.event.title || 'FestApp — Evento';
  const missing = allShoppingRows().filter(row => !row.acquired);
  const menu = selectedFoodRecipes(true);
  const leftoverRows = Object.entries(state.leftovers).filter(([, value]) => value.action !== 'none' || value.note);
  const rows = missing.map(row => '<tr><td>' + esc(row.category) + '</td><td>' + esc(row.name) + '</td><td>' + fmt(row.quantity) + ' ' + esc(row.unit) + '</td><td>□</td></tr>').join('') || '<tr><td colspan="4">Nessuna voce in sospeso.</td></tr>';
  const menuRows = menu.map(recipe => '<li>' + esc(recipe.title) + '</li>').join('') || '<li>Nessuna ricetta selezionata.</li>';
  const leftoverText = leftoverRows.map(([key, value]) => '<li>' + esc(key.replace(/^.*?:/, '')) + ' — ' + esc(value.action) + (value.note ? ': ' + esc(value.note) : '') + '</li>').join('') || '<li>Nessun promemoria avanzi.</li>';
  const popup = window.open('', '_blank');
  if (!popup) {
    toast('⚠️ Consenti i popup per stampare i fogli operativi');
    return;
  }
  popup.opener = null;
  popup.document.write('<!doctype html><html lang="it"><head><meta charset="utf-8"><title>' + esc(eventName) + '</title><style>body{font:14px system-ui;margin:28px;color:#151515}h1{margin:0 0 4px}h2{margin-top:28px;border-bottom:2px solid #333;padding-bottom:5px}p{color:#555}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #bbb;padding:9px;text-align:left}th{background:#eee}@media print{body{margin:12mm}}</style></head><body><h1>' + esc(eventName) + '</h1><p>' + esc(currentEventType().label) + (state.event.date ? ' · ' + esc(state.event.date) : '') + (state.event.location ? ' · ' + esc(state.event.location) : '') + '</p><p>Ospiti nei calcoli: ' + planningParticipants().length + ' · Budget stimato: ' + euro(shoppingCost()) + ' · Per persona: ' + euro(costPerPlanningGuest()) + '</p><h2>Spesa e preparazioni da completare</h2><table><thead><tr><th>Categoria</th><th>Voce</th><th>Quantità</th><th>Fatto</th></tr></thead><tbody>' + rows + '</tbody></table><h2>Menu</h2><ul>' + menuRows + '</ul><h2>Bar</h2><p>Bevande stimate: ' + fmt(totalDrinks()) + ' · Cocktail selezionati: ' + esc(selected().map(drink => drink.name).join(', ') || 'nessuno') + '</p><h2>Avanzi</h2><ul>' + leftoverText + '</ul></body></html>');
  popup.document.close();
  popup.focus();
  popup.print();
}

function validRecipeOverrideInput(value, maximum) {
  if (String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= maximum ? parsed : null;
}

function recipeQuantityFromInput(value, unit) {
  return ['kg', 'L'].includes(unit) ? decimal(value, 2) : Math.round(value);
}

function recipeShoppingItem(rowId) {
  return recipeShoppingItems().find(item => item.id === rowId);
}

function updateRecipeShoppingQuantity(rowId, value) {
  const requested = validRecipeOverrideInput(value, 1000000);
  const row = recipeShoppingItem(rowId);
  if (requested == null || !row?.sources?.length) {
    toast('⚠️ Inserisci una quantità valida per la ricetta');
    renderShopping();
    return;
  }
  const target = recipeQuantityFromInput(requested, row.unit);
  let weights = row.sources.map(source => num(source.quantity));
  let totalWeight = weights.reduce((sum, quantity) => sum + quantity, 0);
  if (!totalWeight) {
    weights = row.sources.map(source => num(source.defaultQuantity));
    totalWeight = weights.reduce((sum, quantity) => sum + quantity, 0);
  }
  if (!totalWeight) {
    weights = row.sources.map(() => 1);
    totalWeight = weights.length;
  }

  let remaining = target;
  row.sources.forEach((source, index) => {
    const quantity = index === row.sources.length - 1
      ? remaining
      : decimal(target * weights[index] / totalWeight, 4);
    remaining = decimal(remaining - quantity, 4);
    state.recipeOverrides[source.overrideKey] = {
      ...state.recipeOverrides[source.overrideKey],
      quantity: Math.max(0, quantity)
    };
  });
  save();
  renderAll();
  toast('✓ Quantità ricetta aggiornata');
}

function updateRecipeShoppingPrice(rowId, value) {
  const requested = validRecipeOverrideInput(value, 1000000);
  const row = recipeShoppingItem(rowId);
  if (requested == null || !row?.sources?.length) {
    toast('⚠️ Inserisci un prezzo unitario valido');
    renderShopping();
    return;
  }
  const price = decimal(requested, 2);
  row.sources.forEach(source => {
    state.recipeOverrides[source.overrideKey] = {
      ...state.recipeOverrides[source.overrideKey],
      price
    };
  });
  save();
  renderAll();
  toast('✓ Prezzo ricetta aggiornato');
}

function setParticipantMode(mode) {
  state.participantMode = mode === 'separate' ? 'separate' : 'single';
  save();
  renderAll();
  toast(state.participantMode === 'separate' ? '↔ Partecipanti separati per Food e Bar' : '↔ Un solo totale partecipanti');
}

function newParticipant(index) {
  return { id: cryptoId(), name: 'Ospite ' + index, grillProfile: 'normal', drinkProfile: 'moderate', rsvp: 'confirmed', group: '' };
}

function clearManualQuantities() {
  state.products.forEach(product => {
    if (product.manual) {
      product.manual = false;
      product.manualQty = null;
    }
  });
}

function adjustGuests(delta) {
  if (delta < 0) {
    if (guests() <= 1) return;
    state.participants.pop();
  } else {
    state.participants.push(newParticipant(guests() + 1));
  }
  clearManualQuantities();
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save();
  renderAll();
}

function adjustArea(area, delta) {
  const foodArea = area === 'food' || area === 'grill';
  const key = foodArea ? 'grillProfile' : 'drinkProfile';
  const lastKey = foodArea ? 'lastGrillProfile' : 'lastDrinkProfile';
  const profiles = foodArea ? state.foodProfiles : state.drinkProfiles;
  const standard = foodArea ? 'normal' : 'moderate';
  if (delta < 0) {
    const person = [...state.participants].reverse().find(item => item[key] !== 'none');
    if (!person) {
      toast('Nessun partecipante ' + (foodArea ? 'Food' : 'al Bar'));
      return;
    }
    person[lastKey] = person[key];
    person[key] = 'none';
  } else {
    let person = state.participants.find(item => item[key] === 'none');
    if (!person) {
      person = newParticipant(guests() + 1);
      person[foodArea ? 'drinkProfile' : 'grillProfile'] = 'none';
      state.participants.push(person);
    }
    person[key] = profiles[person[lastKey]] ? person[lastKey] : standard;
  }
  clearManualQuantities();
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save();
  renderAll();
}

function updateFoodProfileTotal(id, value) {
  const profile = state.foodProfiles[id];
  if (!profile) return;
  profile.total = decimal(num(value, 0, 5), 2);
  clearManualQuantities();
  save();
  renderAll();
}

function updateFoodCourseMix(id, courseId, value) {
  const profile = state.foodProfiles[id];
  if (!profile || !Object.hasOwn(FOOD_COURSES, courseId)) return;
  profile.courseMix = rebalanceMix(profile.courseMix, courseId, value, Object.keys(FOOD_COURSES));
  save();
  renderAll();
}

function toggleFoodExclusion(id, categoryId, excluded) {
  const profile = state.foodProfiles[id];
  if (!profile || !FOOD_CATEGORY_BY_ID[categoryId]) return;
  profile.excludedCategories = excluded
    ? [...new Set([...profile.excludedCategories, categoryId])]
    : profile.excludedCategories.filter(item => item !== categoryId);
  clearManualQuantities();
  save();
  renderAll();
}

function updateDrinkProfileTotal(id, value) {
  const profile = state.drinkProfiles[id];
  if (!profile) return;
  profile.total = decimal(num(value, 0, 20), 2);
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save();
  renderAll();
}

function updateDrinkProfileMix(id, categoryId, value) {
  const profile = state.drinkProfiles[id];
  if (!profile || !DRINK_MIX_IDS.includes(categoryId)) return;
  profile.categoryMix = rebalanceMix(profile.categoryMix, categoryId, value, DRINK_MIX_IDS);
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save();
  renderAll();
}

function changeEventType(eventType) {
  const type = EVENT_TYPE_BY_ID[eventType];
  if (!type) return;
  if (state.food.eventType === type.id) return;
  state.food.eventType = type.id;
  state.food.activeCategoryIds = [...type.categories];
  state.food.collapsedCategoryIds = [];
  save();
  renderAll();
  toast('✓ ' + type.label + ' impostato · le ricette già scelte restano salvate');
}

const suggestedMenus = {
  barbecue: ['bruschette-pomodoro', 'hamburger-classici', 'verdure-griglia'],
  elegantDinner: ['risotto-funghi', 'salmone-limone', 'crostata-frutta'],
  apericena: ['focaccia-farcita', 'hummus-crudite', 'macedonia'],
  informalDinner: ['bruschette-pomodoro', 'pasta-verdure', 'insalata-stagionale'],
  buffet: ['focaccia-farcita', 'pasta-verdure', 'mini-piadine', 'macedonia']
};
$('addSuggestedMenu').onclick = () => {
  const ids = suggestedMenus[state.food.eventType] || [];
  state.food.selectedRecipeIds = [...new Set([...state.food.selectedRecipeIds, ...ids])];
  ids.forEach(id => { const recipe = FOOD_RECIPES.find(item => item.id === id); if (recipe && !state.food.activeCategoryIds.includes(recipe.category)) state.food.activeCategoryIds.push(recipe.category); });
  save();
  renderAll();
  toast('✓ Menu suggerito aggiunto: puoi modificarlo');
};

function toggleFoodCategory(categoryId, active) {
  if (!FOOD_CATEGORY_BY_ID[categoryId]) return;
  state.food.activeCategoryIds = active
    ? [...new Set([...state.food.activeCategoryIds, categoryId])]
    : state.food.activeCategoryIds.filter(id => id !== categoryId);
  save();
  renderAll();
}

function toggleFoodAccordion(categoryId, collapsed) {
  state.food.collapsedCategoryIds = collapsed
    ? [...new Set([...state.food.collapsedCategoryIds, categoryId])]
    : state.food.collapsedCategoryIds.filter(id => id !== categoryId);
  save();
}

function toggleFoodRecipe(recipeId) {
  const recipe = FOOD_RECIPE_BY_ID[recipeId];
  if (!recipe) return;
  if (state.food.selectedRecipeIds.includes(recipeId)) {
    state.food.selectedRecipeIds = state.food.selectedRecipeIds.filter(id => id !== recipeId);
    delete state.recipeAcquired[recipeId];
    Object.keys(state.recipeOverrides).forEach(key => {
      if (key.startsWith(recipeId + ':')) delete state.recipeOverrides[key];
    });
    toast('○ Ricetta rimossa dal menu');
  } else {
    state.food.selectedRecipeIds.push(recipeId);
    if (!state.food.activeCategoryIds.includes(recipe.category)) state.food.activeCategoryIds.push(recipe.category);
    state.recipeAcquired[recipeId] = false;
    toast('✓ ' + recipe.title + ' aggiunta al menu');
  }
  save();
  renderAll();
}

function toggleRecipeAcquired(recipeIds, acquired) {
  recipeIds.forEach(id => {
    if (state.food.selectedRecipeIds.includes(id)) state.recipeAcquired[id] = acquired;
  });
  save();
  renderAll();
}

function toggleCocktail(drinkId) {
  if (!DRINKS.some(drink => drink.id === drinkId)) return;
  if (state.selected.includes(drinkId)) {
    state.selected = state.selected.filter(id => id !== drinkId);
    delete state.cocktailShares[drinkId];
  } else {
    state.selected.push(drinkId);
    state.cocktailShares[drinkId] = 1;
  }
  ensureCocktailShares();
  save();
  renderAll();
}

function showView(view) {
  document.querySelectorAll('.page').forEach(page => {
    page.hidden = page.id !== view;
  });
  document.querySelectorAll('.nav-tab').forEach(tab => {
    const active = tab.dataset.view === view;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-current', active ? 'page' : 'false');
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Il percorso usa direttamente l'evento corrente: non crea copie né resetta i dati.
const guideSteps = [
  { view: 'food', title: 'Scegli il tipo di festa', detail: 'Scegli una scheda qui sotto. Puoi cambiarla in seguito; le ricette già scelte restano salvate.' },
  { view: 'event', title: 'Organizza evento e invitati', detail: 'Inserisci i dettagli dell’evento e indica chi partecipa. I profili determinano le stime.' },
  { view: 'food', title: 'Componi il menu', detail: 'Apri le categorie, scegli le ricette e controlla la lista base. Puoi modificare quantità e prodotti.' },
  { view: 'drinks', title: 'Prepara le bevande', detail: 'Controlla il mix e scegli le bevande adatte ai tuoi ospiti.' },
  { view: 'plan', title: 'Controlla il piano', detail: 'Rivedi segnalazioni, budget e preparativi prima della spesa.' },
  { view: 'shopping', title: 'La tua lista della spesa', detail: 'Trovi ciò che manca per categoria; puoi spuntare gli acquisti e condividere la lista.' }
];
let guideStep = -1;
const guideBar = document.createElement('section');
guideBar.className = 'panel guide-bar';
guideBar.setAttribute('aria-label', 'Percorso guidato');
guideBar.hidden = true;
document.querySelector('main.app').insertBefore(guideBar, document.querySelector('.page'));

function renderGuide() {
  if (guideStep < 0) { guideBar.hidden = true; return; }
  const step = guideSteps[guideStep];
  guideBar.hidden = false;
  guideBar.innerHTML = '<div aria-live="polite"><span class="hint">Passaggio ' + (guideStep + 1) + ' di ' + guideSteps.length + '</span><h2 tabindex="-1" id="guideHeading">' + esc(step.title) + '</h2><p>' + esc(step.detail) + '</p></div><div class="actions"><button type="button" class="btn" id="guideBack"' + (guideStep === 0 ? ' disabled' : '') + '>← Indietro</button><button type="button" class="btn warm" id="guideNext">' + (guideStep === guideSteps.length - 1 ? 'Concludi percorso' : 'Continua →') + '</button><button type="button" class="btn" id="guideExit">Esci dal percorso</button></div>';
  $('guideBack').onclick = () => moveGuide(guideStep - 1);
  $('guideNext').onclick = () => { if (guideStep === guideSteps.length - 1) { guideStep = -1; renderGuide(); toast('✓ Percorso completato'); } else moveGuide(guideStep + 1); };
  $('guideExit').onclick = () => { guideStep = -1; renderGuide(); };
}

function moveGuide(index) {
  if (index < 0 || index >= guideSteps.length) return;
  if (guideStep >= 0 && guideSteps[guideStep].view === 'event') {
    document.querySelectorAll('#eventBrief [data-event-meta]').forEach(input => updateEventMeta(input.dataset.eventMeta, input.value));
  }
  guideStep = index;
  showView(guideSteps[index].view);
  renderGuide();
  $('guideHeading').focus({ preventScroll: true });
}

$('startGuide').onclick = () => moveGuide(0);

$('selectAllBtn').onclick = () => {
  state.products.forEach(product => { product.acquired = true; });
  state.food.selectedRecipeIds.forEach(id => { state.recipeAcquired[id] = true; });
  save();
  renderAll();
  toast('✓ Spesa e ricette completate');
};
$('deselectAllBtn').onclick = () => {
  state.products.forEach(product => { product.acquired = false; });
  state.food.selectedRecipeIds.forEach(id => { state.recipeAcquired[id] = false; });
  save();
  renderAll();
};
$('resetQtyBtn').onclick = resetManualQuantities;
$('addProductBtn').onclick = openDialog;
$('dialogClose').onclick = closeDialog;
$('dialogCancel').onclick = closeDialog;
$('productDialog').onclick = event => {
  if (event.target === $('productDialog')) closeDialog();
};
$('productForm').onsubmit = addProduct;
$('exportBtn').onclick = exportWord;
$('printBtn').onclick = printOperationalSheets;
$('fieldPrintBtn').onclick = printOperationalSheets;
$('copyShoppingBtn').onclick = copyShoppingList;
$('fieldCheckAllBtn').onclick = completeFieldShopping;
$('duplicateEventBtn').onclick = () => duplicateCurrentEvent(false);
$('saveTemplateBtn').onclick = () => duplicateCurrentEvent(true);
$('resetAllBtn').onclick = resetEvent;
document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.onclick = () => { guideStep = -1; renderGuide(); showView(tab.dataset.view); };
});
document.querySelectorAll('[data-guide]').forEach(button => { button.onclick = () => showView(button.dataset.guide); });
renderAll();
initialiseDataLayer();
