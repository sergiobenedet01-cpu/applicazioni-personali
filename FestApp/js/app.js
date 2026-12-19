let placesLibraryPromise;
function loadPlacesLibrary(key) {
  if (placesLibraryPromise) return placesLibraryPromise;
  placesLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&loading=async&libraries=places';
    script.onload = async () => { try { resolve(await google.maps.importLibrary('places')); } catch (error) { reject(error); } };
    script.onerror = () => reject(new Error('Servizio luoghi non disponibile'));
    document.head.appendChild(script);
  }).catch(error => { placesLibraryPromise = null; throw error; });
  return placesLibraryPromise;
}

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
  const rows = currentShoppingRows().map(row => (
    '<tr><td>' + esc(row.category) + '</td><td><b>' + esc(row.name) + '</b>' + (row.sourceBreakdown ? ' (' + esc(row.sourceBreakdown) + ')' : '') + '</td><td>' + fmt(row.quantity, 3) + ' ' + esc(row.unit) + '</td><td>' + (row.price ? euro(row.quantity * row.price) + (rowHasMissingPrice(row) ? ' (parziale)' : '') : 'Prezzo non inserito') + '</td><td>' + (row.acquired ? 'Acquistato' : 'Da comprare') + '</td></tr>'
  )).join('');
  const eventType = currentEventType();
  const eventName = state.event.title || 'FestApp — Evento';
  const eventDetails = [eventType.label, formatEventDate(state.event.date), state.event.location || state.event.mapQuery]
    .filter(Boolean).join(' · ');
  const shared = sharedBarIngredients();
  const sharedFood = sharedFoodBarIngredients();
  const html = '<!doctype html><html lang="it"><head><meta charset="utf-8"><title>FestApp — Lista operativa</title></head><body>' +
    '<h1>' + esc(eventName) + '</h1><p>' + esc(eventDetails) + ' · ' + planningParticipants().length + ' ospiti nei calcoli · generata il ' + new Date().toLocaleString('it-IT') + '</p>' +
    '<p>Totale stimato: ' + euro(shoppingCost()) + (missingPriceCount() || missingBarCategories().length ? ' · stima parziale' : '') + '</p>' +
    (missingBarCategories().length ? '<p>Attenzione: il piano Bar prevede ' + esc(missingBarCategories().join(', ')) + ', ma mancano le relative scelte nella spesa. Il totale non le comprende.</p>' : '') +
    (shared.length ? '<p>Nota: ' + esc(shared.join(', ')) + ' compare sia come bevanda sia negli ingredienti cocktail. Le quantità sono separate.</p>' : '') +
    (sharedFood.length ? '<p>Nota: ' + esc(sharedFood.join(', ')) + ' compare sia nel Food sia nel Bar. Le righe sono separate e possono usare unità diverse: verifica che si tratti dello stesso prodotto.</p>' : '') +
    '<h2>Lista della spesa</h2><table border="1" cellspacing="0" cellpadding="6"><tr><th>Categoria</th><th>Prodotto o ricetta</th><th>Quantità</th><th>Costo stimato</th><th>Stato</th></tr>' + rows + '</table></body></html>';
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([html], { type: 'application/msword' }));
  anchor.download = eventExportName('spesa', 'doc');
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
    custom: true,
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
  if (!confirm('Ripristinare le quantità suggerite? I prezzi inseriti saranno conservati.')) return;
  state.products.forEach(product => {
    product.manual = false;
    product.manualQty = null;
  });
  Object.keys(state.recipeOverrides).forEach(key => {
    delete state.recipeOverrides[key].quantity;
    if (!Object.keys(state.recipeOverrides[key]).length) delete state.recipeOverrides[key];
  });
  save();
  renderAll();
}

function updateEventMeta(field, value) {
  if (!['title', 'date', 'location', 'mapQuery', 'notes', 'budget', 'actualCost', 'country'].includes(field)) return;
  if (field === 'actualCost') state.event.actualCost = value === '' ? null : decimal(num(value, 0, 1000000), 2);
  else if (field === 'budget') state.event.budget = decimal(num(value, 0, 1000000), 2);
  else if (field === 'date') state.event.date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  else if (field === 'country') state.event.country = ['IT','FR','DE','ES','PT','NL','BE','AT','IE','GB','CH','US','OTHER'].includes(value) ? value : 'IT';
  else state.event[field] = String(value || '').slice(0, field === 'notes' ? 1000 : field === 'mapQuery' ? 240 : field === 'location' ? 120 : 100);
  save();
  renderOverview();
  renderPlan();
  if (field === 'mapQuery') renderEventBrief();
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
  if (origin === 'recipe') { state.shoppingAcquired[id] = acquired; save(); renderAll(); }
  else if (origin === 'bar-group') { const row = currentShoppingRows().find(item => item.origin === origin && item.id === id); if (!row) return; row.sourceIds.forEach(sourceId => { state.barAcquired[sourceId] = acquired; }); save(); renderAll(); }
  else if (origin === 'bar') { state.barAcquired[id] = acquired; save(); renderAll(); }
  else mutProduct(id, product => { product.acquired = acquired; });
}

function setCurrentShoppingAcquired(acquired) {
  currentShoppingRows().forEach(row => {
    if (row.origin === 'recipe') state.shoppingAcquired[row.id] = acquired;
    else if (row.origin === 'bar-group') row.sourceIds.forEach(id => { state.barAcquired[id] = acquired; });
    else if (row.origin === 'bar') state.barAcquired[row.id] = acquired;
    else {
      const product = state.products.find(item => item.id === row.id);
      if (product) product.acquired = acquired;
    }
  });
}

function completeFieldShopping() {
  const pending = currentShoppingRows().filter(row => !row.acquired).length;
  if (!pending) return;
  if (!confirm('Segnare come acquistate tutte le voci rimaste nell’intera lista (' + pending + ')?')) return;
  setCurrentShoppingAcquired(true);
  save();
  renderAll();
  toast('✓ Spesa sul campo completata');
}

function sharedShoppingVolumeLabels(rows) {
  return sharedFoodBarDetails(rows).map(group => group.liters === null
    ? group.name
    : group.name + ' (' + fmt(group.liters, 3) + ' L da comprare in totale se è lo stesso prodotto)');
}

async function copyShoppingList() {
  const rows = currentShoppingRows().filter(row => !row.acquired);
  if (!rows.length) return toast('Nessuna voce da comprare');
  const categories = shoppingRowsByCategory(rows);
  const shared = sharedBarIngredients(rows);
  const sharedFood = sharedShoppingVolumeLabels(rows);
  const text = ['Lista della spesa — ' + (state.event.title || 'FestApp'), ...(shared.length ? ['Nota: ' + shared.join(', ') + ' compare sia tra le bevande sia negli ingredienti cocktail; le quantità sono separate.'] : []), ...(sharedFood.length ? ['Nota: ' + sharedFood.join(', ') + ' compare sia nel Food sia nel Bar; verifica le unità e se si tratta dello stesso prodotto.'] : []), ...categories.flatMap(([category, items]) => ['', category, ...items.map(row => '□ ' + row.name + (row.sourceBreakdown ? ' (' + row.sourceBreakdown + ')' : '') + ' — ' + fmt(row.quantity, 3) + ' ' + row.unit)])].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    toast('✓ Lista copiata: incollala nella chat');
  } catch (_) {
    try {
      downloadFile(eventExportName('spesa', 'txt'), text, 'text/plain;charset=utf-8');
      toast('Appunti non disponibili. Lista scaricata come file di testo.');
    } catch (_) {
      toast('Copia e download non disponibili. Usa Stampa per condividere la lista.');
    }
  }
}

async function copyEventSummary() {
  const mapUrl = eventMapUrl(state.event.mapQuery);
  const mapLink = mapUrl ? 'Posizione: ' + mapUrl : '';
  const details = [state.event.title || 'Il mio evento', [formatEventDate(state.event.date), state.event.location].filter(Boolean).join(' · '), mapLink, planningParticipants().length + ' ospiti nei calcoli', 'Menu: ' + (selectedFoodRecipes(true).map(recipe => recipe.title).join(', ') || 'da definire'), 'Bar: ' + (barMenuNames().join(', ') || 'da definire'), 'Da acquistare: ' + currentShoppingRows().filter(row => !row.acquired).length + ' voci'].filter(Boolean).join('\n');
  try { await navigator.clipboard.writeText(details); toast('✓ Riepilogo copiato'); }
  catch (_) {
    try {
      downloadFile(eventExportName('riepilogo', 'txt'), details, 'text/plain;charset=utf-8');
      toast('Appunti non disponibili. Download del riepilogo avviato.');
    } catch (_) {
      toast('Copia e download del riepilogo non disponibili.');
    }
  }
}

function printOperationalSheets() {
  const eventName = state.event.title || 'FestApp — Evento';
  const location = state.event.location || state.event.mapQuery;
  const mapLink = eventMapUrl(state.event.mapQuery);

  const missing = currentShoppingRows().filter(row => !row.acquired);
  const remainingCost = missing.reduce((sum, row) => sum + row.quantity * row.price, 0);
  const remainingPartial = missing.some(rowHasMissingPrice) || missingBarCategories().length > 0;

  const menu = selectedFoodRecipes(true);
  const leftoverRows = Object.entries(state.leftovers).filter(([, value]) => value.action !== 'none' || value.note);
  const groupedRows = shoppingRowsByCategory(missing).flatMap(([, items]) => items);
  const rows = groupedRows.map(row => '<tr><td>' + esc(row.category) + '</td><td>' + esc(row.name) + (row.sourceBreakdown ? ' (' + esc(row.sourceBreakdown) + ')' : '') + '</td><td>' + fmt(row.quantity, 3) + ' ' + esc(row.unit) + '</td><td>□</td></tr>').join('') || '<tr><td colspan="4">Nessuna voce in sospeso.</td></tr>';
  const menuRows = menu.map(recipe => '<li>' + esc(recipe.title) + '</li>').join('') || '<li>Nessuna ricetta selezionata.</li>';
  const phaseNames = { days: 'Qualche giorno prima', eve: 'Il giorno prima', day: 'Il giorno stesso', after: 'Dopo la festa' };
  const suggestedDates = suggestedPreparationDates(state.event.date);
  const phaseOrder = Object.keys(phaseNames);
  const pending = preparationItems().filter(item => !item.done);
  const preparationRows = phaseOrder.flatMap(phase => pending.filter(item => item.phase === phase)).map(item => {
    const date = state.preparationDates[item.phase] || suggestedDates[phaseOrder.indexOf(item.phase)];
    const dateLabel = date ? ' (' + esc(formatEventDate(date)) + (state.preparationDates[item.phase] ? ', personalizzata' : ', suggerita') + ')' : '';
    return '<li>□ ' + esc(phaseNames[item.phase] || '') + dateLabel + ' — ' + esc(item.text) + '</li>';
  }).join('') || '<li>Nessun preparativo in sospeso.</li>';
  const leftoverText = leftoverRows.length ? '<h2>Promemoria avanzi salvati</h2><ul>' + leftoverRows.map(([key, value]) => '<li>' + esc(key.replace(/^.*?:/, '')) + ' — ' + esc(value.action) + (value.note ? ': ' + esc(value.note) : '') + '</li>').join('') + '</ul>' : '';
  const popup = window.open('', '_blank');
  if (!popup) {
    toast('⚠️ Consenti i popup per stampare i fogli operativi');
    return;
  }
  popup.opener = null;
  popup.document.write('<!doctype html><html lang="it"><head><meta charset="utf-8"><title>' + esc(eventName) + '</title><style>body{font:14px system-ui;margin:28px;color:#151515}h1{margin:0 0 4px}h2{margin-top:28px;border-bottom:2px solid #333;padding-bottom:5px}p{color:#555}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #bbb;padding:9px;text-align:left}th{background:#eee}@media print{@page{margin:12mm}body{margin:0}thead{display:table-header-group}tr{break-inside:avoid}h2{break-after:avoid}}</style></head><body><h1>' + esc(eventName) + '</h1><p>' + esc(currentEventType().label) + (state.event.date ? ' · ' + esc(formatEventDate(state.event.date)) : '') + (location ? ' · ' + esc(location) : '') + (mapLink ? ' · <a href="' + esc(mapLink) + '">Apri su Maps</a>' : '') + '</p><p>Ospiti nei calcoli: ' + planningParticipants().length + ' · Budget stimato: ' + euro(shoppingCost()) + (missingPriceCount() || missingBarCategories().length ? ' (stima parziale)' : '') + ' · Per persona: ' + costPerPlanningGuestLabel() + '</p><h2>Spesa da completare</h2><p>Costo residuo stimato: ' + euro(remainingCost) + (remainingPartial ? ' (stima parziale)' : '') + '</p><table><thead><tr><th>Categoria</th><th>Voce</th><th>Quantità</th><th>Fatto</th></tr></thead><tbody>' + rows + '</tbody></table><h2>Menu</h2><ul>' + menuRows + '</ul><h2>Bar</h2><p>Bevande stimate: ' + fmt(totalDrinks()) + ' · Cocktail selezionati: ' + esc(selected().map(drink => drink.name).join(', ') || 'nessuno') + '</p>' + leftoverText + '</body></html>');
  const sharedFood = sharedShoppingVolumeLabels(missing);
  popup.document.body.insertAdjacentHTML('beforeend', '<h2>Bevande scelte</h2><p>' + esc(barMenuNames().join(', ') || 'Nessuna bevanda selezionata.') + '</p>' + (missingBarCategories().length ? '<p>Attenzione: il piano Bar prevede ' + esc(missingBarCategories().join(', ')) + ', ma mancano le relative scelte nella spesa. Il totale non le comprende.</p>' : '') + (sharedBarIngredients(missing).length ? '<p>Nota: ' + esc(sharedBarIngredients(missing).join(', ')) + ' compare sia come bevanda sia negli ingredienti cocktail. Le quantità sono separate.</p>' : '') + (sharedFood.length ? '<p>Nota: ' + esc(sharedFood.join(', ')) + ' compare sia nel Food sia nel Bar. Verifica le unità e se si tratta dello stesso prodotto.</p>' : '') + '<h2>Preparativi da completare</h2><ul>' + preparationRows + '</ul>');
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
  return ['kg', 'L'].includes(unit) ? decimal(value, 3) : Math.round(value);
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

  const indexes = row.sources.map((_, index) => String(index));
  const allocation = allocateRemainder(Object.fromEntries(indexes.map((id, index) => [id, weights[index]])), indexes, Math.round(target * 10000));
  row.sources.forEach((source, index) => {
    state.recipeOverrides[source.overrideKey] = {
      ...state.recipeOverrides[source.overrideKey],
      quantity: allocation[String(index)] / 10000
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

function nextGuestIndex() {
  const names = new Set(state.participants.map(person => String(person.name || '').trim().toLocaleLowerCase()));
  let index = 1;
  while (names.has(('Ospite ' + index).toLocaleLowerCase())) index++;
  return index;
}

function renameGuestGroup(previous, requested) {
  const name = normalizeGuestGroupName(requested);
  const index = state.groups.indexOf(previous);
  if (index < 0 || !name) { toast('⚠️ Inserisci un nome per il gruppo'); return; }
  if (state.groups.some((group, i) => i !== index && group.toLocaleLowerCase() === name.toLocaleLowerCase())) { toast('⚠️ Questo gruppo esiste già'); return; }
  state.groups[index] = name;
  state.participants.forEach(person => { if (person.group === previous) person.group = name; });
  save(); renderAll(); toast('✓ Gruppo aggiornato');
}

function removeGuestGroup(name) {
  if (!state.groups.includes(name)) return;
  const count = state.participants.filter(person => person.group === name).length;
  if (!confirm('Rimuovere il gruppo «' + name + '»? ' + count + ' ospiti resteranno senza gruppo; non saranno rimossi.')) return;
  state.groups = state.groups.filter(group => group !== name);
  state.participants.forEach(person => { if (person.group === name) person.group = ''; });
  save(); renderAll(); toast('✓ Gruppo rimosso; ospiti conservati');
}

function removeParticipant(id) {
  const index = state.participants.findIndex(person => person.id === id);
  if (index < 0) return;
  const person = state.participants[index];
  if (!confirm('Rimuovere ' + person.name + ' dalla lista? Verranno rimosse anche le sue preferenze.')) return;
  state.participants.splice(index, 1);
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save(); renderAll();
}

function adjustGuests(delta) {
  if (delta < 0) {
    if (!guests()) return;
    const person = state.participants[state.participants.length - 1];
    removeParticipant(person.id);
    return;
  } else {
    state.participants.push(newParticipant(nextGuestIndex()));
  }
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
    const person = [...planningParticipants()].reverse().find(item => item[key] !== 'none');
    if (!person) {
      toast('Nessun partecipante ' + (foodArea ? 'Food' : 'al Bar'));
      return;
    }
    person[lastKey] = person[key];
    person[key] = 'none';
  } else {
    let person = planningParticipants().find(item => item[key] === 'none');
    if (!person) {
      person = newParticipant(nextGuestIndex());
      person[foodArea ? 'drinkProfile' : 'grillProfile'] = 'none';
      state.participants.push(person);
    }
    person[key] = profiles[person[lastKey]] ? person[lastKey] : standard;
  }
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save();
  renderAll();
}

function updateFoodProfileTotal(id, value) {
  const profile = state.foodProfiles[id];
  if (!profile) return;
  profile.total = decimal(num(value, 0, 5), 2);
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
  if (id === 'alcoholFree') return;
  const profile = state.drinkProfiles[id];
  if (!profile || !ALCOHOL_MIX_IDS.includes(categoryId)) return;
  profile.categoryMix = { nonAlcoholic: 0, ...rebalanceMix(normaliseDistribution(profile.categoryMix, ALCOHOL_MIX_IDS, DEFAULT_DRINK_PROFILES.moderate.categoryMix), categoryId, value, ALCOHOL_MIX_IDS) };
  if (!state.drinkMixManual) useSuggestedDrinkMix();
  save();
  renderAll();
}

function changeEventType(eventType) {
  const type = EVENT_TYPE_BY_ID[eventType];
  if (!type) return;
  if (state.food.eventType === type.id) return;
  const categories = categoriesForEventChange(type);
  state.food.eventType = type.id;
  state.food.activeCategoryIds = categories;
  state.food.collapsedCategoryIds = [];
  save();
  renderAll();
  toast('✓ ' + type.label + ' impostato · le ricette attive restano nel menu');
}

function addSuggestedMenu(index) {
  const ids = SUGGESTED_MENUS[state.food.eventType]?.[index]?.[1] || [];
  if (!ids.length) return;
  state.food.selectedRecipeIds = [...new Set([...state.food.selectedRecipeIds, ...ids])];
  ids.forEach(id => { const recipe = FOOD_RECIPES.find(item => item.id === id); if (recipe && !state.food.activeCategoryIds.includes(recipe.category)) state.food.activeCategoryIds.push(recipe.category); });
  save();
  renderAll();
  toast('✓ Menu suggerito aggiunto: puoi modificarlo');
}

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
  const recipe = foodRecipeById(recipeId);
  if (!recipe) return;
  if (state.food.selectedRecipeIds.includes(recipeId)) {
    state.food.selectedRecipeIds = state.food.selectedRecipeIds.filter(id => id !== recipeId);
    delete state.recipeAcquired[recipeId];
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

const customRecipeForm = $('customRecipeForm');
$('customRecipeCategory').innerHTML = FOOD_CATEGORIES.map(category => '<option value="' + esc(category.id) + '">' + esc(category.icon + ' ' + category.label) + '</option>').join('');
function editCustomRecipe(id) {
  const recipe = (state.customRecipes || []).find(item => item.id === id);
  if (!recipe) return;
  $('customRecipeId').value = recipe.id;
  $('customRecipeTitle').value = recipe.title;
  $('customRecipeCategory').value = recipe.category;
  $('customRecipeIngredients').value = recipe.ingredients.map(item => [item.name, item.amount, item.unit, item.price, item.shoppingCategory].join('; ')).join('\n');
  $('customRecipePanel').open = true;
  $('customRecipePanel').scrollIntoView({ behavior: motionBehavior(), block: 'center' });
  $('customRecipeTitle').focus({ preventScroll: true });
}
$('customRecipeCancel').onclick = () => { customRecipeForm.reset(); $('customRecipeId').value = ''; $('customRecipePanel').open = false; };
customRecipeForm.onsubmit = event => {
  event.preventDefault();
  const title = $('customRecipeTitle').value.trim().slice(0, 100);
  const category = $('customRecipeCategory').value;
  const lines = $('customRecipeIngredients').value.split('\n').map(line => line.trim()).filter(Boolean);
  const ingredients = lines.map(line => { const [name, amountText, unit, priceText, shoppingCategory] = line.split(';').map(part => part.trim()); const amount = Number(String(amountText || '').replace(',', '.')); const price = priceText ? Number(priceText.replace(',', '.')) : 0; return { name, amount, unit: unit || 'unità', price, shoppingCategory: shoppingCategory || 'Varie' }; });
  if (!title || !FOOD_CATEGORY_BY_ID[category] || !ingredients.length || ingredients.length > 30 || ingredients.some(item => !item.name || !Number.isFinite(item.amount) || item.amount <= 0 || item.amount > 1000 || !Number.isFinite(item.price) || item.price < 0 || item.price > 100000)) return toast('⚠️ Controlla ogni riga: nome; quantità positiva; unità; prezzo; categoria');
  if (ingredients.some(item => item.name.length > 100 || item.unit.length > 30 || item.shoppingCategory.length > 60)) return toast('⚠️ Limiti per ingrediente: nome 100, unità 30 e categoria 60 caratteri');
  const id = $('customRecipeId').value || 'custom-' + cryptoId();
  const recipe = { id, title, category, eventTypes: Object.keys(EVENT_TYPE_BY_ID), tags: [], portionWeight: 1, note: 'Ricetta personale: controlla ingredienti e allergeni.', ingredients };
  const index = state.customRecipes.findIndex(item => item.id === id);
  if (index < 0 && state.customRecipes.length >= 100) return toast('⚠️ Limite di 100 ricette personali raggiunto');
  if (index < 0) state.customRecipes.push(recipe); else {
    const remapped = remapCustomRecipeOverrides(state.customRecipes[index], recipe, state.recipeOverrides);
    if (remapped.lost && !confirm('Alcune quantità o prezzi regolati non corrispondono più agli ingredienti modificati e saranno ripristinati. Salvare la ricetta?')) return;
    state.customRecipes[index] = recipe;
    Object.keys(state.recipeOverrides).filter(key => key.startsWith(id + ':')).forEach(key => delete state.recipeOverrides[key]);
    Object.assign(state.recipeOverrides, remapped.mapped);
  }
  if (!state.food.selectedRecipeIds.includes(id)) state.food.selectedRecipeIds.push(id);
  if (!state.food.activeCategoryIds.includes(category)) state.food.activeCategoryIds.push(category);
  customRecipeForm.reset(); $('customRecipeId').value = ''; $('customRecipePanel').open = false;
  save(); renderAll(); toast('✓ Ricetta personale salvata nel menu');
};

function toggleRecipeAcquired(recipeIds, acquired) {
  recipeIds.forEach(id => {
    if (state.food.selectedRecipeIds.includes(id)) state.recipeAcquired[id] = acquired;
  });
  save();
  renderAll();
}

function addCocktailToMix(drinkId) {
  if (state.selected.includes(drinkId)) return;
  state.selected.push(drinkId);
  setCocktailShare(drinkId, Math.round(100 / state.selected.length));
}

function toggleCocktail(drinkId) {
  if (!allDrinks().some(drink => drink.id === drinkId)) return;
  if (state.selected.includes(drinkId)) {
    state.selected = state.selected.filter(id => id !== drinkId);
    delete state.cocktailShares[drinkId];
  } else {
    addCocktailToMix(drinkId);
  }
  ensureCocktailShares();
  save();
  renderAll();
}

$('customDrinkEdit').onchange = event => {
  const drink = state.customDrinks.find(item => item.id === event.target.value);
  $('customDrinkName').value = drink?.name || '';
  $('customDrinkIngredients').value = drink ? drink.ingredients.map(item => item.name + '; ' + item.ml).join('\n') : '';
};
$('customDrinkForm').onsubmit = event => {
  event.preventDefault();
  const name = $('customDrinkName').value.trim().slice(0, 100);
  const ingredients = $('customDrinkIngredients').value.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const [ingredientName, quantity] = line.split(';').map(part => part.trim());
    return { name: (ingredientName || '').slice(0, 100), ml: Number(String(quantity || '').replace(',', '.')) };
  });
  if (!name || !ingredients.length || ingredients.length > 30 || ingredients.some(item => !item.name || !Number.isFinite(item.ml) || item.ml <= 0 || item.ml > 5000)) return toast('⚠️ Inserisci ogni ingrediente come nome; quantità positiva in ml');
  const index = state.customDrinks.findIndex(item => item.id === $('customDrinkEdit').value);
  if (index < 0 && state.customDrinks.length >= 100) return toast('⚠️ Limite di 100 cocktail personali raggiunto');
  const drink = { id: index < 0 ? 'custom-drink-' + cryptoId() : state.customDrinks[index].id, name, category: 'Cocktail personali', emoji: '🍹', difficulty: 1, alcoholLevel: 0, ingredients, ice: true, garnish: '' };
  if (index < 0) state.customDrinks.push(drink); else state.customDrinks[index] = drink;
  addCocktailToMix(drink.id);
  ensureCocktailShares();
  $('customDrinkForm').reset(); $('customDrinkPanel').open = false;
  save(); renderAll(); toast('✓ Cocktail personale aggiunto al Bar');
};

function selectEventPanel(panel) {
  document.querySelectorAll('[data-event-panel]').forEach(section => { section.hidden = section.dataset.eventPanel !== panel; });
  if (panel === 'profiles') {
    const settings = document.querySelector('[data-event-panel="profiles"] .profile-settings');
    if (settings) settings.open = true;
  }
  document.querySelectorAll('[data-event-section]').forEach(button => {
    const active = button.dataset.eventSection === panel;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const next = document.querySelector('[data-event-next]');
  if (next) next.textContent = panel === 'details' ? 'Continua: Invitati →' : 'Continua: Food →';
}

function selectBarPanel(panel) {
  document.querySelectorAll('[data-bar-panel]').forEach(section => { section.hidden = section.dataset.barPanel !== panel; });
  document.querySelectorAll('[data-bar-section]').forEach(button => {
    const active = button.dataset.barSection === panel;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const next = document.querySelector?.('[data-bar-continue]');
  if (next) next.hidden = panel !== 'ingredients';
}

function showView(view) {
  const openCatalog = view === 'catalog';
  if (view === 'catalog') view = 'food';
  const previousPage = document.activeElement?.closest('.page');
  document.querySelectorAll('.page').forEach(page => {
    page.hidden = page.id !== view;
  });
  document.querySelectorAll('.nav-tab').forEach(tab => {
    const active = tab.dataset.view === view;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-current', active ? 'page' : 'false');
  });
  const index = guideSteps.findIndex(step => step.view === view);
  document.querySelectorAll('.nav-tab').forEach((tab, position) => tab.classList.toggle('visited', index >= 0 && position < index));
  $('journeyStatus').textContent = index < 0 ? 'Catalogo · fuori dal percorso' : (index + 1) + ' / ' + guideSteps.length + ' · ' + guideSteps[index].label;
  // Un pulsante dentro la pagina precedente scompare quando cambia tappa.
  if (openCatalog || previousPage?.hidden || (document.body && document.activeElement === document.body)) {
    const title = $(openCatalog ? 'foodCatalog' : view)?.querySelector('.section-title');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }
  if (openCatalog) $('foodCatalog')?.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
  else window.scrollTo({ top: 0, behavior: motionBehavior() });
}

// Il percorso usa direttamente l'evento corrente: non crea copie né resetta i dati.
const guideSteps = [
  { view: 'event', label: 'Evento', title: 'Definisci evento e invitati' },
  { view: 'food', label: 'Food', title: 'Componi il menu' },
  { view: 'drinks', label: 'Bar', title: 'Prepara le bevande' },
  { view: 'shopping', label: 'Spesa', title: 'Organizza la spesa' },
  { view: 'plan', label: 'Piano', title: 'Controlla il piano' }
];
// I controlli storici restano disponibili nella spesa, senza ingombrare la composizione del menu.
const legacyShopping = $('legacyShopping');
if (legacyShopping) $('shopping').appendChild(legacyShopping);
const legacyActions = document.querySelector('#food .section-head .actions');
if (legacyActions && legacyShopping) legacyShopping.querySelector('summary')?.after(legacyActions);
const catalogArea = document.createElement('section');
catalogArea.className = 'section';
catalogArea.id = 'foodCatalog';
catalogArea.innerHTML = '<div class="section-head"><div><h2>Esplora tutte le ricette</h2><p>Filtra, cerca e aggiungi al menu.</p></div></div>';
catalogArea.appendChild(document.querySelector('#catalog .toolbar'));
catalogArea.appendChild($('catalogGrid'));
$('food').appendChild(catalogArea);
$('food').appendChild($('foodAmounts'));
function moveGuide(index) {
  if (index < 0 || index >= guideSteps.length) return;
  showView(guideSteps[index].view);
  if (guideSteps[index].view === 'drinks') selectBarPanel('mix');
}
guideSteps.forEach((step, index) => {
  const nav = document.createElement('nav');
  nav.className = 'step-actions';
  nav.setAttribute('aria-label', 'Navigazione del percorso');
  nav.innerHTML = (index ? '<button class="btn" type="button" data-step="' + (index - 1) + '">← ' + esc(guideSteps[index - 1].label) + '</button>' : '<span></span>') + (index === 0 ? '<button class="btn warm" type="button" data-event-next>Continua: Invitati →</button>' : index < guideSteps.length - 1 ? '<button class="btn warm" type="button" data-step="' + (index + 1) + '"' + (step.view === 'drinks' ? ' data-bar-continue hidden' : '') + '>Continua: ' + esc(guideSteps[index + 1].label) + ' →</button>' : '<button class="btn" type="button" data-step="0">↺ Torna all’evento</button>');
  nav.querySelectorAll('[data-step]').forEach(button => button.onclick = () => moveGuide(Number(button.dataset.step)));
  const eventNext = nav.querySelector('[data-event-next]');
  if (eventNext) eventNext.onclick = () => {
    if (!document.querySelector('[data-event-panel="details"]').hidden) {
      selectEventPanel('guests');
      $('guests').scrollIntoView({ behavior: motionBehavior(), block: 'start' });
    } else moveGuide(1);
  };
  $(step.view).appendChild(nav);
});
$('startGuide').onclick = () => { selectEventPanel('details'); $('eventBrief').scrollIntoView({ behavior: motionBehavior(), block: 'center' }); };
document.querySelectorAll('[data-event-section]').forEach(button => button.onclick = () => selectEventPanel(button.dataset.eventSection));
document.querySelectorAll('[data-bar-section], [data-bar-go]').forEach(button => button.onclick = () => {
  const panel = button.dataset.barSection || button.dataset.barGo;
  if (panel === 'shopping') {
    showView('shopping');
    return;
  }
  selectBarPanel(panel);
  if (button.dataset.barGo) document.querySelector('[data-bar-section="' + panel + '"]')?.focus({ preventScroll: true });
  document.querySelector('.bar-shortcuts')?.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
});

$('selectAllBtn').onclick = () => {
  setCurrentShoppingAcquired(true);
  save();
  renderAll();
  toast('✓ Spesa e ricette completate');
};
$('deselectAllBtn').onclick = () => {
  setCurrentShoppingAcquired(false);
  save();
  renderAll();
};
$('resetQtyBtn').onclick = resetManualQuantities;
$('addProductBtn').onclick = openDialog;
$('includeBaseProducts').onchange = event => { state.includeBaseProducts = event.target.checked; save(); renderAll(); };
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
$('exportShoppingCsv').onclick = () => { downloadFile(eventExportName('spesa', 'csv'), shoppingCsv(), 'text/csv;charset=utf-8'); toast('↓ Lista CSV esportata'); };
$('copyEventSummary').onclick = copyEventSummary;
$('catalogDiet').onchange = renderCatalog;
$('catalogScope').onchange = renderCatalog;
$('librarySearch').oninput = renderEventLibrary;
$('libraryKind').onchange = renderEventLibrary;
$('fieldCheckAllBtn').onclick = completeFieldShopping;
$('duplicateEventBtn').onclick = () => duplicateCurrentEvent(false);
$('newEventBtn').onclick = createNewEvent;
$('newEventLibraryBtn').onclick = createNewEvent;
$('saveTemplateBtn').onclick = () => duplicateCurrentEvent(true);
$('resetAllBtn').onclick = resetEvent;
document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.onclick = () => showView(tab.dataset.view);
});
document.querySelectorAll('[data-guide]').forEach(button => { button.onclick = () => showView(button.dataset.guide); });
renderAll();
initialiseDataLayer().finally(() => {
  const app = document.querySelector('main.app');
  app.inert = false;
  app.removeAttribute('aria-busy');
  $('startupStatus').remove();
});

const journeyBar = document.querySelector('.journey');
if (journeyBar && typeof ResizeObserver === 'function') {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--journey-clearance', Math.ceil(journeyBar.getBoundingClientRect().height + 12) + 'px');
  }).observe(journeyBar);
}
