function allDrinks() { return [...DRINKS, ...(state.customDrinks || [])]; }

function selected() {
  return state.selected.map(id => allDrinks().find(drink => drink.id === id)).filter(Boolean);
}

function foodProfile(id) {
  return state.foodProfiles[id] || state.foodProfiles.normal || DEFAULT_FOOD_PROFILES.normal;
}

function drinkProfile(id) {
  return state.drinkProfiles[id] || state.drinkProfiles.moderate || DEFAULT_DRINK_PROFILES.moderate;
}

function guests() {
  return state.participants.length;
}

function planningParticipants() {
  return state.participants.filter(person => person.rsvp === 'confirmed' || (state.event.includeMaybe && person.rsvp === 'maybe'));
}

function rsvpCount(status) {
  return state.participants.filter(person => person.rsvp === status).length;
}

function grillers() {
  return planningParticipants().filter(person => person.grillProfile !== 'none').length;
}

function drinkers() {
  return planningParticipants().filter(person => person.drinkProfile !== 'none').length;
}

function grillUnits() {
  return decimal(planningParticipants().reduce((sum, person) => sum + (person.grillProfile === 'none' ? 0 : num(foodProfile(person.grillProfile).total, 0, 5)), 0), 2);
}

function drinkUnits() {
  return decimal(planningParticipants().reduce((sum, person) => sum + (person.drinkProfile === 'none' ? 0 : num(drinkProfile(person.drinkProfile).legacyMultiplier, 0, 5)), 0), 2);
}

function drinkServings() {
  return decimal(planningParticipants().reduce((sum, person) => sum + (['none', 'alcoholFree'].includes(person.drinkProfile) ? 0 : num(drinkProfile(person.drinkProfile).total, 0, 20)), 0), 2);
}

function nonAlcoholicServings() { return decimal(drinkers() * num(state.nonAlcoholicPerPerson ?? 2, 0, 20), 2); }
const ALCOHOL_MIX_IDS = DRINK_MIX_IDS.filter(id => id !== 'nonAlcoholic');

function estimate() {
  return drinkServings();
}

function profileStats(area) {
  const profiles = area === 'food' || area === 'grill' ? DEFAULT_FOOD_PROFILES : DEFAULT_DRINK_PROFILES;
  const key = area === 'food' || area === 'grill' ? 'grillProfile' : 'drinkProfile';
  return Object.fromEntries(Object.keys(profiles).map(id => [id, planningParticipants().filter(person => person[key] === id).length]));
}

function costPerPlanningGuest() {
  const count = planningParticipants().length;
  return count ? decimal(shoppingCost() / count, 2) : null;
}

function costPerPlanningGuestLabel() {
  const amount = costPerPlanningGuest();
  return amount == null ? '—' : euro(amount);
}

function budgetDifference() {
  return Math.round((num(state.event.budget) - shoppingCost()) * 100) / 100;
}

function foreignEstimate(amount) {
  const code = state.event.displayCurrency;
  const info = state.event.exchangeRates?.[code];
  if (!['GBP', 'CHF', 'USD'].includes(code) || !info || !Number.isFinite(info.rate) || info.rate <= 0) return null;
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: code }).format(num(amount) * info.rate);
}

function hasDietaryProfile(profileId) {
  return planningParticipants().some(person => person.grillProfile === profileId);
}

function hasRecipeTag(tag) {
  const aliases = { vegetariano: 'vegetarian', vegano: 'vegan' };
  return selectedFoodRecipes(true).some(recipe => recipe.tags.some(item => [tag, aliases[tag]].includes(String(item).toLowerCase())));
}

function allergenIngredientHints() {
  const patterns = {
    'Glutine': /\b(farina|pane|pasta|farro|orzo|bulgur|cous cous|pangrattato)\b/i,
    'Latte': /\b(latte|mozzarella|ricotta|burro|yogurt|panna|formaggio|besciamella)\b/i,
    'Lattosio': /\b(latte|mozzarella|ricotta|burro|yogurt|panna|formaggio|besciamella|lattosio)\b/i,
    'Uova': /\buov[ao]\b/i, 'Pesce': /\b(salmone|tonno|merluzzo|orata|pesce)\b/i,
    'Crostacei': /\b(gamberi|gamberetti|scampi|crostacei)\b/i, 'Molluschi': /\b(calamari|cozze|vongole|molluschi)\b/i,
    'Arachidi': /\b(arachidi|noccioline)\b/i, 'Soia': /\b(soia|tofu)\b/i,
    'Frutta a guscio': /\b(noci|mandorle|nocciole|pistacchi|anacardi)\b/i,
    'Sedano': /\bsedano\b/i, 'Senape': /\bsenape\b/i, 'Sesamo': /\b(sesamo|tahina)\b/i,
    'Lupini': /\blupin[io]\b/i, 'Solfiti': /\bsolfit[io]\b/i
  };
  const relevant = new Set(planningParticipants().filter(person => person.grillProfile !== 'none').flatMap(person => person.allergens || []));
  return selectedFoodRecipes(true).flatMap(recipe => recipe.ingredients.flatMap(ingredient => [...relevant].filter(name => patterns[name]?.test(ingredient.name)).map(name => ({ allergen: name, recipe: recipe.title, ingredient: ingredient.name }))));
}

function missingBarCategories() {
  const totals = drinkCategoryTotals();
  const missing = Object.entries(BAR_SERVINGS).filter(([id]) => totals[id] > 0 && !state.barSelections?.[id]).map(([, category]) => category.label);
  if (totals.cocktail > 0 && !state.selected.length) missing.push('cocktail');
  return missing;
}

function planChecks() {
  const checks = [];
  const rows = currentShoppingRows();
  if (!state.event.title.trim()) checks.push({ level: 'info', view: 'event', target: 'eventBrief', action: 'Apri evento', text: 'Dai un nome all’evento: comparirà nei fogli operativi e nella libreria.' });
  if (!planningParticipants().length) checks.push({ level: 'warn', view: 'event', target: 'guests', action: 'Apri invitati', text: 'Non ci sono ospiti confermati per i calcoli. Conferma almeno una persona o includi i “forse”.' });
  if (!selectedFoodRecipes(true).length && state.food.eventType !== 'drinksParty') checks.push({ level: 'warn', view: 'food', action: 'Apri Food', text: 'Il menu Food non contiene ancora ricette attive.' });
  if (selectedFoodRecipes(true).length && hasDietaryProfile('vegetarian') && !hasRecipeTag('vegetariano') && !hasRecipeTag('vegano')) checks.push({ level: 'warn', view: 'food', action: 'Controlla Food', text: 'Ci sono ospiti vegetariani ma nessuna ricetta vegetariana o vegana selezionata.' });
  if (selectedFoodRecipes(true).length && hasDietaryProfile('vegan') && !hasRecipeTag('vegano')) checks.push({ level: 'warn', view: 'food', action: 'Controlla Food', text: 'Ci sono ospiti vegani ma nessuna ricetta vegana selezionata.' });
  if (drinkCategoryTotals().cocktail > 0 && !state.selected.length) checks.push({ level: 'warn', view: 'drinks', target: 'barCocktails', action: 'Scegli cocktail', text: 'Il mix prevede cocktail, ma non è stata selezionata alcuna ricetta cocktail.' });
  const missingDrinkCategories = Object.entries(BAR_SERVINGS).filter(([id]) => id !== 'nonAlcoholic' && drinkCategoryTotals()[id] > 0 && !state.barSelections?.[id]).map(([, category]) => category.label);
  if (missingDrinkCategories.length) checks.push({ level: 'warn', view: 'drinks', action: 'Controlla Bar', text: 'Il mix prevede ' + missingDrinkCategories.join(', ') + ', ma queste categorie non sono incluse nella spesa. Selezionale oppure modifica il mix.' });
  if (nonAlcoholicServings() > 0 && !state.barSelections?.nonAlcoholic) checks.push({ level: 'info', view: 'drinks', action: 'Controlla Bar', text: 'La scorta analcolica non è inclusa nella spesa: verifica che la scelta sia intenzionale.' });
  if (drinkers() > 0 && nonAlcoholicServings() === 0) checks.push({ level: 'info', view: 'drinks', action: 'Controlla Bar', text: 'La scorta analcolica è impostata a zero: verifica che la scelta sia intenzionale.' });
  if (rows.some(rowHasMissingPrice)) checks.push({ level: 'info', view: 'shopping', action: 'Controlla prezzi', text: 'Alcuni articoli non hanno un prezzo: il budget è una stima parziale.' });
  if (state.event.budget > 0 && budgetDifference() < 0) checks.push({ level: 'warn', view: 'shopping', action: 'Apri spesa', text: 'Il costo stimato supera il budget obiettivo di ' + (rows.some(rowHasMissingPrice) || missingBarCategories().length ? 'almeno ' : '') + euro(Math.abs(budgetDifference())) + '.' });
  if (rows.length && rows.every(row => row.acquired)) checks.push({ level: 'good', text: 'Tutte le voci attualmente presenti nella spesa sono segnate come acquistate.' + (missingBarCategories().length ? ' Alcune scelte Bar previste non sono ancora in lista.' : '') });
  return checks;
}

function nextPlanningAction() {
  const first = planChecks().find(check => check.level !== 'good' && check.view);
  return first ? { label: first.action, view: first.view, target: first.target } : { label: 'Controlla la spesa', view: 'shopping' };
}

function foodUnitsForCategory(categoryId) {
  const category = FOOD_CATEGORY_BY_ID[categoryId];
  if (!category) return 0;
  return decimal(planningParticipants().reduce((sum, person) => {
    if (person.grillProfile === 'none') return sum;
    const profile = foodProfile(person.grillProfile);
    if (profile.excludedCategories?.includes(categoryId)) return sum;
    return sum + num(profile.total, 0, 5);
  }, 0), 2);
}

function foodUnitsForLegacyProduct(product) {
  const categoryId = LEGACY_PRODUCT_CATEGORY[product.category];
  return decimal(planningParticipants().reduce((sum, person) => {
    if (person.grillProfile === 'none') return sum;
    const profile = foodProfile(person.grillProfile);
    if (categoryId && profile.excludedCategories?.includes(categoryId)) return sum;
    return sum + num(profile.total, 0, 5);
  }, 0), 2);
}

function isDrinkProduct(product) {
  return /^(Bevande|Alcolici)$/i.test(product.category);
}

function rec(product) {
  const units = isDrinkProduct(product) ? drinkUnits() : foodUnitsForLegacyProduct(product);
  const quantity = product.perPerson != null
    ? num(product.perPerson) * units
    : num(product.base) / 7 * units;
  if (['kg', 'L'].includes(product.unit)) return decimal(quantity, 2);
  return Math.max(units ? 1 : 0, ceilUnits(quantity));
}

function qty(product) {
  return product.manual ? num(product.manualQty) : rec(product);
}

function equiv(product, quantity) {
  return product.equiv && product.equivFactor
    ? '≈ ' + fmt(quantity * product.equivFactor) + ' ' + product.equiv
    : '';
}

function productStep(product) {
  return ['kg', 'L'].includes(product.unit) ? 0.1 : (product.unit === 'bicchieri' ? 0.5 : 1);
}

function productCategories() {
  return [...new Set(state.products.map(product => product.category))];
}

function currentEventType() {
  return EVENT_TYPE_BY_ID[state.food.eventType] || EVENT_TYPE_BY_ID.barbecue;
}

function recipeMatchesEvent(recipe) {
  const type = currentEventType();
  return recipe.eventTypes.includes(type.id) || Boolean(type.catalogBase && recipe.eventTypes.includes(type.catalogBase)) || (SUGGESTED_MENUS[type.id] || []).some(([, ids]) => ids.includes(recipe.id));
}

function categoriesForEventChange(type) {
  return [...new Set([...type.categories, ...selectedFoodRecipes(true).map(recipe => recipe.category)])];
}

function suggestedPreparationDates(eventDate, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate || '')) return [];
  const date = new Date(eventDate + 'T12:00:00');
  if (Number.isNaN(date.getTime())) return [];
  const format = day => [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
  if (format(date) !== eventDate) return [];
  const today = new Date(now); today.setHours(12, 0, 0, 0);
  return [-3, -1, 0, 1].map((offset, index) => {
    const day = new Date(date); day.setDate(day.getDate() + offset);
    return format(date >= today && index < 2 && day < today ? today : day);
  });
}

function preparationItems() {
  const common = [
    ['days', 'Definisci menu e invitati'], ['days', 'Controlla attrezzatura e spazio'],
    ['eve', 'Fai la spesa'], ['eve', 'Prepara ciò che puoi in sicurezza'],
    ['day', 'Prepara tavola e bevande'], ['after', 'Gestisci avanzi e riordino']
  ].map(([phase, text], index) => ({ id: 'task-' + index, phase, text, done: Boolean(state.preparation['task-' + index]) }));
  const specific = (EVENT_PREPARATION[state.food.eventType] || EVENT_PREPARATION[currentEventType().catalogBase] || []).map(([phase, text], index) => {
    const id = 'type-' + state.food.eventType + '-' + index;
    return { id, phase, text, done: Boolean(state.preparation[id]) };
  });
  return [...common, ...specific, ...state.customPreparation.map(item => ({ phase: item.phase, text: item.text, done: item.done }))];
}

function activeFoodCategories() {
  return FOOD_CATEGORIES.filter(category => state.food.activeCategoryIds.includes(category.id));
}

function allFoodRecipes() { return [...FOOD_RECIPES, ...(state.customRecipes || [])]; }
function foodRecipeById(id) { return FOOD_RECIPE_BY_ID[id] || (state.customRecipes || []).find(recipe => recipe.id === id); }

function remapCustomRecipeOverrides(previous, next, overrides) {
  const identity = item => [item.name, item.unit, item.shoppingCategory].map(value => String(value || '').trim().toLocaleLowerCase()).join('\u0000');
  const oldKeys = previous.ingredients.map(identity); const newKeys = next.ingredients.map(identity);
  const unchangedOrder = oldKeys.length === newKeys.length && oldKeys.every((key, index) => key === newKeys[index]);
  const mapped = {}; let lost = 0;
  previous.ingredients.forEach((ingredient, oldIndex) => {
    const saved = overrides[recipeIngredientKey(previous.id, oldIndex)];
    if (!saved) return;
    const key = oldKeys[oldIndex];
    const newIndex = unchangedOrder ? oldIndex : (oldKeys.filter(item => item === key).length === 1 && newKeys.filter(item => item === key).length === 1 ? newKeys.indexOf(key) : -1);
    if (newIndex < 0) { lost++; return; }
    const adjustment = { ...saved };
    if (num(ingredient.price) !== num(next.ingredients[newIndex].price)) delete adjustment.price;
    if (Object.keys(adjustment).length) mapped[recipeIngredientKey(next.id, newIndex)] = adjustment;
  });
  return { mapped, lost };
}
function selectedFoodRecipes(activeOnly = false) {
  return state.food.selectedRecipeIds
    .map(id => foodRecipeById(id))
    .filter(Boolean)
    .filter(recipe => !activeOnly || state.food.activeCategoryIds.includes(recipe.category));
}

function recipesForCategory(categoryId, activeOnly = false) {
  return allFoodRecipes().filter(recipe => {
    const visibleForEvent = recipeMatchesEvent(recipe) || state.food.selectedRecipeIds.includes(recipe.id);
    return recipe.category === categoryId && (!activeOnly || visibleForEvent);
  });
}

function recipeFoodUnits(recipe) {
  const siblings = selectedFoodRecipes(true).filter(item => item.category === recipe.category);
  const totalWeight = siblings.reduce((sum, item) => sum + num(item.portionWeight, 0, 100), 0);
  if (!totalWeight) return 0;
  return foodUnitsForCategory(recipe.category) * num(recipe.portionWeight, 0, 100) / totalWeight;
}

function recipeShoppingItems() {
  const grouped = new Map();
  for (const recipe of selectedFoodRecipes(true)) {
    const units = recipeFoodUnits(recipe);
    recipe.ingredients.forEach((ingredient, ingredientIndex) => {
      const parts = [ingredient.shoppingCategory, ingredient.name, ingredient.unit];
      const key = JSON.stringify(parts);
      const legacyKey = parts.join('|');
      const current = grouped.get(key) || {
        id: 'recipe-v2-' + encodeURIComponent(key),
        legacyId: 'recipe-' + legacyKey.replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
        category: ingredient.shoppingCategory,
        name: ingredient.name,
        unit: ingredient.unit,
        quantity: 0,
        estimatedCost: 0,
        recipes: [],
        sources: []
      };
      const overrideKey = recipeIngredientKey(recipe.id, ingredientIndex);
      const override = state.recipeOverrides?.[overrideKey] || {};
      const defaultQuantity = num(ingredient.amount) * units;
      const savedQuantity = Number(override.quantity);
      const quantity = Number.isFinite(savedQuantity) && savedQuantity >= 0 ? savedQuantity : defaultQuantity;
      const defaultPrice = num(ingredient.price);
      const savedPrice = Number(override.price);
      const price = Number.isFinite(savedPrice) && savedPrice >= 0 ? savedPrice : defaultPrice;
      current.quantity += quantity;
      current.estimatedCost += quantity * price;
      if (!current.recipes.includes(recipe.id)) current.recipes.push(recipe.id);
      current.sources.push({
        overrideKey,
        recipeId: recipe.id,
        ingredientIndex,
        defaultQuantity,
        quantity,
        defaultPrice,
        price,
        hasQuantityOverride: Number.isFinite(savedQuantity) && savedQuantity >= 0,
        hasPriceOverride: Number.isFinite(savedPrice) && savedPrice >= 0
      });
      grouped.set(key, current);
    });
  }
  const groupedItems = [...grouped.values()];
  const legacyCounts = new Map();
  groupedItems.forEach(item => legacyCounts.set(item.legacyId, (legacyCounts.get(item.legacyId) || 0) + 1));
  return groupedItems.map(item => {
    const quantity = ['kg', 'L'].includes(item.unit)
      ? ceilUnits(item.quantity * 1000) / 1000
      : ceilUnits(item.quantity);
    return {
      ...item,
      legacyIdUnambiguous: legacyCounts.get(item.legacyId) === 1,
      quantity,
      price: item.quantity ? decimal(item.estimatedCost / item.quantity, 2) : 0,
      hasQuantityOverride: item.sources.some(source => source.hasQuantityOverride),
      hasPriceOverride: item.sources.some(source => source.hasPriceOverride),
      missingPrice: item.sources.some(source => source.quantity > 0 && !source.price)
    };
  });
}

function recipeCost() {
  return recipeShoppingItems().reduce((sum, item) => sum + item.quantity * item.price, 0);
}

function allShoppingRows() {
  return [
    ...state.products.filter(product => state.includeBaseProducts || product.custom === true || product.note === 'Prodotto personalizzato').map(product => ({
      origin: 'product',
      id: product.id,
      category: product.category,
      name: product.name,
      unit: product.unit,
      quantity: qty(product),
      price: num(product.price),
      perPerson: product.perPerson,
      acquired: product.acquired,
      equivalence: equiv(product, qty(product))
    })),
    ...recipeShoppingItems().map(item => ({
      origin: 'recipe',
      id: item.id,
      recipeIds: item.recipes,
      recipeSources: item.sources,
      category: item.category,
      name: item.name,
      unit: item.unit,
      quantity: item.quantity,
      price: item.price,
      hasQuantityOverride: item.hasQuantityOverride,
      hasPriceOverride: item.hasPriceOverride,
      missingPrice: item.missingPrice,
      perPerson: null,
      acquired: Object.hasOwn(state.shoppingAcquired || {}, item.id) ? state.shoppingAcquired[item.id] : item.legacyIdUnambiguous && Object.hasOwn(state.shoppingAcquired || {}, item.legacyId) ? state.shoppingAcquired[item.legacyId] : item.recipes.every(id => state.recipeAcquired[id]),
      equivalence: 'Ricetta selezionata'
    })),
    ...barShoppingRows()
  ];
}

function barShoppingRows() {
  const categoryTotals = drinkCategoryTotals();
  return [
    ...Object.entries(BAR_SERVINGS).filter(([id]) => state.barSelections?.[id]).flatMap(([id, definition]) => {
      const format = state.barFormats?.[id] || definition;
      const extras = (state.barExtras || []).filter(item => item.category === id);
      const primaryShare = Math.max(0, 100 - extras.reduce((sum, item) => sum + item.share, 0));
      const products = [{ id: 'category:' + id, name: state.barProductNames?.[id] || definition.label, share: primaryShare, ...format }, ...extras.map(item => ({ ...item, id: 'extra:' + item.id }))];
      return products.filter(product => (product.share > 0 && categoryTotals[id] > 0) || Number.isInteger(state.barQuantities?.[product.id])).map(product => {
        const servings = categoryTotals[id] * product.share / 100;
        const requiredMl = servings * product.serving;
        const suggestedQuantity = ceilUnits(requiredMl / product.package);
        const manualQuantity = state.barQuantities?.[product.id];
        return { origin: 'bar', id: product.id, category: 'Bevande', name: product.name, unit: 'confezioni da ' + product.package + ' ml', requiredMl, packageMl: product.package, quantity: Number.isInteger(manualQuantity) ? manualQuantity : suggestedQuantity, suggestedQuantity, manualQuantity: Number.isInteger(manualQuantity), price: num(state.barPrices?.[product.id]), acquired: Boolean(state.barAcquired?.[product.id]), equivalence: fmt(servings) + ' porzioni da ' + product.serving + ' ml · ' + fmt(requiredMl / 1000, 3) + ' L previsti · ' + product.share + '% della categoria' };
      });
    }),
    ...ingredients().filter(([, ml]) => ml > 0).map(([name, ml]) => {
      const suggestedQuantity = ceilUnits(ml / bottle(name));
      const manualQuantity = state.barQuantities?.['ingredient:' + name];
      return { origin: 'bar', id: name, category: 'Ingredienti bar', name, unit: 'confezioni da ' + bottle(name) + ' ml', requiredMl: ml, packageMl: bottle(name),
        quantity: Number.isInteger(manualQuantity) ? manualQuantity : suggestedQuantity, suggestedQuantity, manualQuantity: Number.isInteger(manualQuantity), price: num(state.barPrices?.[name]), acquired: Boolean(state.barAcquired?.[name]),
        equivalence: (ml / 1000).toFixed(2) + ' L stimati' };
    })
  ];
}

function shoppingCost() {
  return allShoppingRows().reduce((sum, item) => sum + item.quantity * item.price, 0);
}

function currentShoppingRows() {
  const rows = allShoppingRows().filter(row => row.quantity > 0);
  const groups = new Map();
  const nameKey = value => String(value || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  rows.filter(row => row.origin === 'bar' && ['Bevande', 'Ingredienti bar'].includes(row.category)).forEach(row => {
    const key = JSON.stringify([nameKey(row.name), row.unit, row.price, row.acquired]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });
  const replacements = new Map();
  for (const members of groups.values()) {
    if (!members.some(row => row.category === 'Bevande') || !members.some(row => row.category === 'Ingredienti bar')) continue;
    const ids = members.map(row => row.id).sort();
    const quantity = members.reduce((sum, row) => sum + row.quantity, 0);
    const optimized = members.every(row => !row.manualQuantity && !row.acquired) ? ceilUnits(members.reduce((sum, row) => sum + row.requiredMl, 0) / members[0].packageMl) : quantity;
    const breakdown = members.map(row => (row.category === 'Bevande' ? 'bevande' : 'cocktail') + ': ' + fmt(row.quantity, 3)).join(' · ');
    const combined = { ...members[0], id: 'bar-group:' + encodeURIComponent(JSON.stringify(ids)), origin: 'bar-group', category: 'Bevande', quantity, sourceIds: ids, sourceBreakdown: breakdown, possibleConsolidatedQuantity: optimized < quantity ? optimized : null, equivalence: 'Bevande e cocktail · quantità delle confezioni sommate' };
    members.forEach(row => replacements.set(row, combined));
  }
  const emitted = new Set();
  return rows.flatMap(row => {
    const combined = replacements.get(row);
    if (!combined) return [row];
    if (emitted.has(combined)) return [];
    emitted.add(combined);
    return [combined];
  });
}

function sharedBarIngredients(rows = currentShoppingRows()) {
  const normalize = value => String(value || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const products = new Map();
  rows.filter(row => row.origin === 'bar-group' || (row.origin === 'bar' && ['Bevande', 'Ingredienti bar'].includes(row.category))).forEach(row => {
    const key = normalize(row.name);
    if (!products.has(key)) products.set(key, { name: row.name, drinks: false, cocktail: false, count: 0 });
    const product = products.get(key);
    product.count++;
    product.drinks ||= row.origin === 'bar-group' || row.category === 'Bevande';
    product.cocktail ||= row.origin === 'bar-group' || row.category === 'Ingredienti bar';
  });
  return [...products.values()].filter(product => product.count > 1 && product.drinks && product.cocktail).map(product => product.name);
}

function sharedFoodBarIngredients(rows = currentShoppingRows()) {
  return sharedFoodBarDetails(rows).map(group => group.name);
}

function sharedFoodBarDetails(rows = currentShoppingRows()) {
  const normalize = value => String(value || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const products = new Map();
  rows.filter(row => row.origin === 'recipe' || ['bar', 'bar-group'].includes(row.origin)).forEach(row => {
    const key = normalize(row.name);
    if (!products.has(key)) products.set(key, { name: row.name, food: [], bar: [] });
    products.get(key)[row.origin === 'recipe' ? 'food' : 'bar'].push(row);
  });
  return [...products.values()].filter(group => group.food.length && group.bar.length).map(group => {
    const comparable = group.food.every(row => row.unit === 'L')
      && group.bar.every(row => Number.isFinite(row.packageMl) && row.packageMl > 0);
    if (!comparable) return { ...group, liters: null, remainingLiters: null };
    const volumes = [
      ...group.food.map(row => ({ liters: row.quantity, acquired: row.acquired })),
      ...group.bar.map(row => ({ liters: row.quantity * row.packageMl / 1000, acquired: row.acquired }))
    ];
    const liters = volumes.reduce((sum, row) => sum + row.liters, 0);
    const remainingLiters = volumes.reduce((sum, row) => sum + (row.acquired ? 0 : row.liters), 0);
    return { ...group, liters, remainingLiters };
  });
}

function shoppingRowsByCategory(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.category)) groups.set(row.category, []);
    groups.get(row.category).push(row);
  }
  return [...groups];
}

function shoppingCsv(rows = currentShoppingRows()) {
  const cell = value => {
    let text = String(value ?? '');
    if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const number = value => String(decimal(value, 2)).replace('.', ',');
  const headers = ['Categoria', 'Prodotto', 'Origine', 'Quantità', 'Unità', 'Prezzo unitario EUR', 'Costo stimato EUR', 'Stato', 'Nota prezzo'];
  const origins = { recipe: 'Food', product: 'Lista prodotti', bar: 'Bar', 'bar-group': 'Bar: bevande e cocktail' };
  const lines = rows.map(row => [cell(row.category), cell(row.name), cell(origins[row.origin] || row.origin), String(row.quantity).replace('.', ','), cell(row.unit), row.price && !rowHasMissingPrice(row) ? number(row.price) : '', row.price ? number(row.quantity * row.price) : '', cell(row.acquired ? 'Acquistato' : 'Da comprare'), cell((rowHasMissingPrice(row) ? 'Prezzo mancante o parziale' : 'Stima indicativa') + (row.sourceBreakdown ? ' · ' + row.sourceBreakdown : ''))].join(';'));
  return '\uFEFF' + [headers.map(cell).join(';'), ...lines].join('\r\n');
}

function barMenuNames() {
  const beverages = Object.entries(BAR_SERVINGS).filter(([id]) => state.barSelections?.[id]).flatMap(([id, definition]) => {
    const extras = (state.barExtras || []).filter(item => item.category === id);
    const primaryShare = 100 - extras.reduce((sum, item) => sum + item.share, 0);
    return [...(primaryShare > 0 || state.barQuantities?.['category:' + id] > 0 ? [state.barProductNames?.[id] || definition.label] : []), ...extras.filter(item => item.share > 0 || state.barQuantities?.['extra:' + item.id] > 0).map(item => item.name)];
  });
  const cocktails = selected().map(drink => drink.name);
  return [...new Set([...beverages, ...cocktails])];
}

function barShoppingPreview(rows = barShoppingRows()) {
  return rows.filter(row => row.quantity > 0 || row.manualQuantity).map(row => row.name + ': ' + fmt(row.quantity, 3) + ' ' + row.unit + (row.manualQuantity ? (row.quantity ? ' (quantità manuale)' : ' (escluso manualmente dalla spesa)') : '') + (row.acquired && row.quantity > 0 ? ' · acquistato' : ''));
}

function rowHasMissingPrice(row) { return row.quantity > 0 && (row.missingPrice || !row.price); }

function missingPriceCount() { return currentShoppingRows().filter(rowHasMissingPrice).length; }

function cocktailShare(drinkId) {
  return num(state.cocktailShares[drinkId], 0, 100);
}

function effectiveDrinkMix() {
  return { nonAlcoholic: 0, ...normaliseDistribution(state.drinkMix, ALCOHOL_MIX_IDS, DEFAULT_DRINK_PROFILES.moderate.categoryMix) };
}

function drinkCategoryTotals() {
  const total = drinkServings();
  const mix = effectiveDrinkMix();
  const hundredths = allocateRemainder(mix, ALCOHOL_MIX_IDS, Math.round(total * 100));
  return { nonAlcoholic: nonAlcoholicServings(), ...Object.fromEntries(ALCOHOL_MIX_IDS.map(id => [id, hundredths[id] / 100])) };
}

function drinkCategoryAverage(categoryId) {
  const people = categoryId === 'nonAlcoholic' ? drinkers()
    : planningParticipants().filter(person => !['none', 'alcoholFree'].includes(person.drinkProfile)).length;
  return people ? decimal(num(drinkCategoryTotals()[categoryId]) / people, 2) : null;
}

function totalDrinks() {
  return drinkServings() + nonAlcoholicServings();
}

function mixCount(drink) {
  if (!state.selected.includes(drink.id)) return 0;
  const amounts = allocateRemainder(state.cocktailShares, state.selected, Math.round(drinkCategoryTotals().cocktail * 100));
  return (amounts[drink.id] || 0) / 100;
}

function bottle(name) {
  return num(state.bottleSizes[name] || BOTTLES[name] || 700, 50, 10000);
}

function ingredients() {
  const output = {};
  selected().forEach(drink => {
    drink.ingredients.forEach(ingredient => {
      output[ingredient.name] = (output[ingredient.name] || 0) + ingredient.ml * mixCount(drink);
    });
  });
  return Object.entries(output).sort((a, b) => b[1] - a[1]);
}

function allocateRemainder(weights, ids, amount) {
  const total = ids.reduce((sum, id) => sum + num(weights[id]), 0);
  const source = total ? weights : Object.fromEntries(ids.map(id => [id, 1]));
  const divisor = total || ids.length;
  const allocation = ids.map((id, index) => {
    const exact = num(source[id]) / divisor * amount;
    return { id, index, value: Math.floor(exact), fraction: exact - Math.floor(exact) };
  });
  let remaining = amount - allocation.reduce((sum, item) => sum + item.value, 0);
  [...allocation].sort((a, b) => b.fraction - a.fraction || a.index - b.index).forEach(item => {
    if (remaining > 0) {
      item.value += 1;
      remaining -= 1;
    }
  });
  return Object.fromEntries(allocation.map(item => [item.id, item.value]));
}

function rebalanceMix(current, changedId, requested, ids) {
  const value = whole(requested, 0, 100);
  const others = ids.filter(id => id !== changedId);
  const result = { [changedId]: value, ...allocateRemainder(current, others, 100 - value) };
  return Object.fromEntries(ids.map(id => [id, result[id] || 0]));
}

function setDrinkMix(categoryId, value) {
  if (!ALCOHOL_MIX_IDS.includes(categoryId)) return;
  state.drinkMix = { nonAlcoholic: 0, ...rebalanceMix(effectiveDrinkMix(), categoryId, value, ALCOHOL_MIX_IDS) };
  state.drinkMixManual = true;
}

function useSuggestedDrinkMix() {
  state.drinkMix = suggestedMixFromRecords(planningParticipants(), state.drinkProfiles);
  state.drinkMixManual = false;
}

function ensureCocktailShares() {
  state.cocktailShares = normaliseDistribution(state.cocktailShares, state.selected, equalDistribution(state.selected));
}

function setCocktailShare(drinkId, value) {
  if (!state.selected.includes(drinkId)) return;
  if (state.selected.length === 1) {
    state.cocktailShares = { [drinkId]: 100 };
    return;
  }
  state.cocktailShares = rebalanceMix(state.cocktailShares, drinkId, value, state.selected);
}
