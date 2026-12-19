const normalizeSearch = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const EVENT_COUNTRIES = [['IT','Italia'],['FR','Francia'],['DE','Germania'],['ES','Spagna'],['PT','Portogallo'],['NL','Paesi Bassi'],['BE','Belgio'],['AT','Austria'],['IE','Irlanda'],['GB','Regno Unito'],['CH','Svizzera'],['US','Stati Uniti'],['OTHER','Altro']];

function profileOptionMap(profiles, current) {
  return Object.entries(profiles).map(([id, profile]) => (
    '<option value="' + esc(id) + '"' + (current === id ? ' selected' : '') + '>' +
    esc(profile.icon + ' ' + profile.label) + '</option>'
  )).join('');
}

function allergenLabel(name) {
  return name === 'Latte' ? 'Latte (allergia)' : name === 'Lattosio' ? 'Lattosio (intolleranza)' : name;
}

function foodProfileImpact(profile) {
  const exclusions = profile.excludedCategories?.length
    ? 'esclude ' + profile.excludedCategories.map(id => FOOD_CATEGORY_BY_ID[id]?.label).filter(Boolean).join(', ')
    : 'tutte le categorie incluse';
  return fmt(profile.total) + ' quote Food · ' + exclusions;
}

function drinkProfileImpact(profile) {
  const mix = normaliseDistribution(profile.categoryMix, ALCOHOL_MIX_IDS, DEFAULT_DRINK_PROFILES.moderate.categoryMix);
  return fmt(profile.total) + ' bevande alcoliche stimate · ' +
    DRINK_MIX_CATEGORIES.filter(category => category.id !== 'nonAlcoholic').map(category => category.label + ' ' + mix[category.id] + '%').join(' · ');
}

function renderProfileEditor() {
  const root = $('profileEditor');
  const foodCards = Object.entries(state.foodProfiles).filter(([id]) => id !== 'none').map(([id, profile]) => {
    const exclusions = FOOD_CATEGORIES.map(category => (
      '<label class="check-chip"><input type="checkbox" data-food-exclusion="' + esc(category.id) + '" data-profile="' + esc(id) + '"' +
      (profile.excludedCategories.includes(category.id) ? ' checked' : '') + '>' + esc(category.icon + ' ' + category.label) + '</label>'
    )).join('');
    return '<article class="profile-card">' +
      '<div class="profile-card-head"><h3>' + esc(profile.icon + ' ' + profile.label) + '</h3><span class="badge">Food</span></div>' +
      '<label for="food-' + id + '-total">Quantità stimata per persona' +
      '<input id="food-' + id + '-total" type="number" min="0" max="5" step="0.05" value="' + profile.total + '" data-food-profile-total="' + esc(id) + '"></label>' +
      '<p class="hint">1 significa una quota standard; 0,7 è circa il 30% in meno e 1,35 il 35% in più.</p>' +
      '<details class="exclusion-details"><summary>Categorie escluse</summary><div class="check-chip-list">' + exclusions + '</div></details>' +
      '<p class="hint">' + esc(foodProfileImpact(profile)) + '</p>' +
    '</article>';
  }).join('');

  const drinkCards = Object.entries(state.drinkProfiles).filter(([id]) => id !== 'none').map(([id, profile]) => {
    const profileMix = normaliseDistribution(profile.categoryMix, ALCOHOL_MIX_IDS, DEFAULT_DRINK_PROFILES.moderate.categoryMix);
    const shareInputs = DRINK_MIX_CATEGORIES.filter(category => category.id !== 'nonAlcoholic').map(category => {
      const inputId = 'drink-profile-' + id + '-' + category.id;
      return '<label for="' + inputId + '">' + esc(category.icon + ' ' + category.label) +
        '<input id="' + inputId + '" type="number" min="0" max="100" step="1" value="' + profileMix[category.id] + '" data-drink-profile-mix="' + esc(category.id) + '" data-profile="' + esc(id) + '"></label>';
    }).join('');
    return '<article class="profile-card">' +
      '<div class="profile-card-head"><h3>' + esc(profile.icon + ' ' + profile.label) + '</h3><span class="badge cyan">Bevande</span></div>' +
      (id === 'alcoholFree' ? '<p class="hint">Nessuna bevanda alcolica. La scorta analcolica è calcolata separatamente.</p>' : '<label for="drink-profile-' + id + '-total">Bevande alcoliche stimate per persona' +
      '<input id="drink-profile-' + id + '-total" type="number" min="0" max="20" step="0.5" value="' + profile.total + '" data-drink-profile-total="' + esc(id) + '"></label>' +
      '<fieldset class="share-grid"><legend>Preferenze del profilo · totale 100%</legend>' + shareInputs + '</fieldset>' +
      '<p class="hint">Stima modificabile, non un invito al consumo. ' + esc(drinkProfileImpact(profile)) + '</p>') +
    '</article>';
  }).join('');

  root.innerHTML = '<div class="profile-section"><h3>🍽️ Profili Food</h3><div class="profile-card-grid">' + foodCards + '</div></div>' +
    '<div class="profile-section"><h3>🍹 Profili Bevande</h3><div class="profile-card-grid">' + drinkCards + '</div></div>';

  root.querySelectorAll('[data-food-profile-total]').forEach(input => {
    input.onchange = () => updateFoodProfileTotal(input.dataset.foodProfileTotal, input.value);
  });
  root.querySelectorAll('[data-food-course]').forEach(input => {
    input.onchange = () => updateFoodCourseMix(input.dataset.profile, input.dataset.foodCourse, input.value);
  });
  root.querySelectorAll('[data-food-exclusion]').forEach(input => {
    input.onchange = () => toggleFoodExclusion(input.dataset.profile, input.dataset.foodExclusion, input.checked);
  });
  root.querySelectorAll('[data-drink-profile-total]').forEach(input => {
    input.onchange = () => updateDrinkProfileTotal(input.dataset.drinkProfileTotal, input.value);
  });
  root.querySelectorAll('[data-drink-profile-mix]').forEach(input => {
    input.onchange = () => updateDrinkProfileMix(input.dataset.profile, input.dataset.drinkProfileMix, input.value);
  });
}

function rsvpOptions(current) {
  return [
    ['confirmed', '✓ Confermato'], ['maybe', '? Forse'], ['invited', '✉ Invitato'], ['declined', '— Assente']
  ].map(([id, label]) => '<option value="' + id + '"' + (current === id ? ' selected' : '') + '>' + label + '</option>').join('');
}

let guestGroupSettingsOpen = false;
function renderGuests() {
  const mode = state.participantMode === 'separate' ? 'separate' : 'single';
  const controls = $('audienceControls');
  document.querySelectorAll('[name="participantMode"]').forEach(input => {
    input.checked = input.value === mode;
    input.onchange = () => setParticipantMode(input.value);
  });

  if (mode === 'single') {
    controls.innerHTML = '<div class="audience-row"><div><b>Partecipanti evento</b><small>Ogni profilo decide l’impatto su Food e Bar.</small></div><button class="icon-btn" data-total="-1" aria-label="Riduci partecipanti">−</button><output>' + guests() + '</output><button class="icon-btn" data-total="1" aria-label="Aumenta partecipanti">+</button></div>';
    controls.querySelectorAll('[data-total]').forEach(button => {
      button.onclick = () => adjustGuests(Number(button.dataset.total));
    });
  } else {
    controls.innerHTML =
      '<div class="audience-row"><div><b>Food</b><small>Persone con profilo Food attivo</small></div><button class="icon-btn" data-area="food" data-delta="-1" aria-label="Riduci partecipanti Food">−</button><output>' + grillers() + '</output><button class="icon-btn" data-area="food" data-delta="1" aria-label="Aumenta partecipanti Food">+</button></div>' +
      '<div class="audience-row"><div><b>Bar</b><small>Persone con profilo Bevande attivo</small></div><button class="icon-btn" data-area="drink" data-delta="-1" aria-label="Riduci partecipanti al Bar">−</button><output>' + drinkers() + '</output><button class="icon-btn" data-area="drink" data-delta="1" aria-label="Aumenta partecipanti al Bar">+</button></div>';
    controls.querySelectorAll('[data-area]').forEach(button => {
      button.onclick = () => adjustArea(button.dataset.area, Number(button.dataset.delta));
    });
  }

  const foodStats = profileStats('food');
  const drinkStats = profileStats('drink');
  $('profileSummary').innerHTML =
    Object.entries(state.foodProfiles).filter(([id]) => foodStats[id]).map(([id, profile]) => '<span>' + esc(profile.icon + ' Food ' + profile.label + ': ' + foodStats[id]) + '</span>').join('') +
    Object.entries(state.drinkProfiles).filter(([id]) => drinkStats[id]).map(([id, profile]) => '<span>' + esc(profile.icon + ' Bar ' + profile.label + ': ' + drinkStats[id]) + '</span>').join('') ||
    '<span>Configura i profili individuali.</span>';
  const nonDrinkers = planningParticipants().filter(person => person.drinkProfile === 'alcoholFree').length;
  $('profileSummary').insertAdjacentHTML('beforeend', '<span>💧 ' + nonDrinkers + ' ospiti solo analcolici · opzioni analcoliche per tutti</span>');
  controls.insertAdjacentHTML('beforeend', '<label class="planning-toggle"><input type="checkbox" data-include-maybe' + (state.event.includeMaybe ? ' checked' : '') + '> Includi i “forse” nei calcoli <small>' + rsvpCount('confirmed') + ' confermati · ' + rsvpCount('maybe') + ' forse</small></label>');
  controls.insertAdjacentHTML('beforeend', '<div class="inline"><label>Nuovo gruppo<input id="groupName" maxlength="60" placeholder="es. Amici"></label><button class="btn" type="button" id="addGroup">＋ Crea gruppo</button></div><p class="hint">Le esigenze alimentari sono promemoria: controlla etichette e contaminazioni. «Senza lattosio» non garantisce assenza di proteine del latte: verifica sempre con l’ospite.</p>');
  $('addGroup').onclick = () => { const name = normalizeGuestGroupName($('groupName').value); if (!name) return; if (state.groups.some(group => normalizeGuestGroupName(group).toLocaleLowerCase() === name.toLocaleLowerCase())) return toast('Questo gruppo esiste già: selezionalo per gli ospiti'); state.groups.push(name); save(); renderAll(); toast('✓ Gruppo creato'); };
  if (state.groups.length) {
    const groups = document.createElement('details'); groups.className = 'guest-group-settings'; groups.open = guestGroupSettingsOpen;
    groups.innerHTML = '<summary>Gestisci gruppi · ' + state.groups.length + '</summary>' + state.groups.map(group => { const count = state.participants.filter(person => person.group === group).length; return '<div class="inline guest-group-row"><label>Nome gruppo<input maxlength="60" value="' + esc(group) + '"></label><span class="hint" data-group-count="' + esc(group) + '">' + count + (count === 1 ? ' ospite assegnato' : ' ospiti assegnati') + '</span><button class="btn" type="button" data-group-rename="' + esc(group) + '">Rinomina</button><button class="btn" type="button" data-group-remove="' + esc(group) + '">Rimuovi</button></div>'; }).join('');
    controls.appendChild(groups);
    groups.addEventListener('toggle', () => { if (groups.isConnected) guestGroupSettingsOpen = groups.open; });
    groups.querySelectorAll('[data-group-rename]').forEach(button => button.onclick = () => renameGuestGroup(button.dataset.groupRename, button.closest('.guest-group-row').querySelector('input').value));
    groups.querySelectorAll('[data-group-remove]').forEach(button => button.onclick = () => removeGuestGroup(button.dataset.groupRemove));
  }
  controls.querySelector('[data-include-maybe]').onchange = input => {
    state.event.includeMaybe = input.target.checked;
    if (!state.drinkMixManual) useSuggestedDrinkMix();
    save();
    renderAll();
  };

  $('guestEstimated').textContent = fmt(grillUnits());
  $('guestDrinkers').textContent = fmt(totalDrinks());
  $('guestConfigured').textContent = selectedFoodRecipes(true).length;
  $('estimateLabel').textContent = planningParticipants().length + ' nei calcoli · ' + grillers() + ' Food · ' + drinkers() + ' Bar';

  const warning = [];
  if (!grillUnits() && state.products.some(product => !product.manual && product.perPerson != null)) warning.push('Nessuna persona partecipa al Food: le quantità automatiche sono a zero.');
  if (!totalDrinks()) warning.push('Nessuna bevanda stimata: aggiungi partecipanti al Bar.');
  $('guestWarning').hidden = !warning.length;
  $('guestWarning').textContent = warning.join(' ');

  const list = $('participantList');
  list.innerHTML = state.participants.map((person, index) => {
    const food = foodProfile(person.grillProfile);
    const drink = drinkProfile(person.drinkProfile);
    const absent = person.rsvp === 'declined';
    return '<div class="participant"><span class="avatar">' + (index + 1) + '</span>' +
      '<input aria-label="Nome ospite ' + (index + 1) + '" value="' + esc(person.name) + '" data-name="' + esc(person.id) + '">' +
      '<select class="rsvp-' + esc(person.rsvp) + '" aria-label="RSVP di ' + esc(person.name) + '" data-rsvp="' + esc(person.id) + '">' + rsvpOptions(person.rsvp) + '</select>' +
      '<div class="participant-profile"><select aria-label="Profilo Food di ' + esc(person.name) + '" data-food-profile="' + esc(person.id) + '"' + (absent ? ' disabled' : '') + '>' + profileOptionMap(state.foodProfiles, person.grillProfile) + '</select><small>' + (absent ? 'Non incluso nei calcoli' : esc(fmt(food.total) + ' quote per persona')) + '</small></div>' +
      '<div class="participant-profile"><select aria-label="Profilo Bevande di ' + esc(person.name) + '" data-drink-profile="' + esc(person.id) + '"' + (absent ? ' disabled' : '') + '>' + profileOptionMap(state.drinkProfiles, person.drinkProfile) + '</select><small>' + (absent ? 'Preferenze conservate' : esc(person.drinkProfile === 'none' ? 'Escluso dal Bar' : person.drinkProfile === 'alcoholFree' ? 'Solo analcolici' : fmt(drink.total) + ' alcoliche stimate · analcolici a parte')) + '</small></div>' +
      '<select class="participant-group" aria-label="Gruppo di ' + esc(person.name) + '" data-group="' + esc(person.id) + '"><option value="">Nessun gruppo</option>' + state.groups.map(group => '<option value="' + esc(group) + '"' + (person.group === group ? ' selected' : '') + '>' + esc(group) + '</option>').join('') + '</select>' +
      '<details class="participant-allergens"><summary>Allergeni / intolleranze' + ((person.allergens || []).length ? ' · ' + (person.allergens || []).length : '') + '</summary><div class="check-chip-list">' + ALLERGENS.map(name => '<label class="check-chip"><input type="checkbox" data-allergen="' + esc(name) + '" data-person="' + esc(person.id) + '"' + ((person.allergens || []).includes(name) ? ' checked' : '') + '>' + esc(allergenLabel(name)) + '</label>').join('') + '</div></details>' +
      '<button class="btn participant-remove" type="button" data-remove-participant="' + esc(person.id) + '" aria-label="Rimuovi ' + esc(person.name) + '">Rimuovi ospite</button>' +
    '</div>';
  }).join('');

  list.querySelectorAll('[data-remove-participant]').forEach(button => button.onclick = () => removeParticipant(button.dataset.removeParticipant));

  list.querySelectorAll('[data-name]').forEach(input => {
    input.onchange = () => {
      const person = state.participants.find(item => item.id === input.dataset.name);
      if (!person) return;
      person.name = input.value.trim().slice(0, 100) || person.name;
      input.value = person.name;
      const row = input.closest('.participant');
      [['[data-rsvp]', 'RSVP di '], ['[data-food-profile]', 'Profilo Food di '], ['[data-drink-profile]', 'Profilo Bevande di '], ['[data-group]', 'Gruppo di '], ['[data-remove-participant]', 'Rimuovi ']].forEach(([selector, label]) => row?.querySelector(selector)?.setAttribute('aria-label', label + person.name));
      save();
    };
  });
  list.querySelectorAll('[data-food-profile]').forEach(input => {
    input.onchange = () => {
      const person = state.participants.find(item => item.id === input.dataset.foodProfile);
      if (person) person.grillProfile = input.value;
      save();
      renderAll();
    };
  });
  list.querySelectorAll('[data-drink-profile]').forEach(input => {
    input.onchange = () => {
      const person = state.participants.find(item => item.id === input.dataset.drinkProfile);
      if (person) person.drinkProfile = input.value;
      if (!state.drinkMixManual) useSuggestedDrinkMix();
      save();
      renderAll();
    };
  });
  list.querySelectorAll('[data-rsvp]').forEach(input => {
    input.onchange = () => {
      const person = state.participants.find(item => item.id === input.dataset.rsvp);
      if (person) person.rsvp = input.value;
      if (!state.drinkMixManual) useSuggestedDrinkMix();
      save();
      renderAll();
    };
  });
  list.querySelectorAll('[data-group]').forEach(input => {
    input.onchange = () => {
      const person = state.participants.find(item => item.id === input.dataset.group);
      if (person) person.group = input.value.trim().slice(0, 60);
      save();
      controls.querySelectorAll('[data-group-count]').forEach(output => {
        const count = state.participants.filter(item => item.group === output.dataset.groupCount).length;
        output.textContent = count + (count === 1 ? ' ospite assegnato' : ' ospiti assegnati');
      });
    };
  });
  list.querySelectorAll('[data-allergen]').forEach(input => { input.onchange = () => { const person = state.participants.find(item => item.id === input.dataset.person); if (!person) return; const values = person.allergens || []; person.allergens = input.checked ? [...new Set([...values, input.dataset.allergen])] : values.filter(value => value !== input.dataset.allergen); const summary = input.closest('details')?.querySelector('summary'); if (summary) summary.textContent = 'Allergeni / intolleranze' + (person.allergens.length ? ' · ' + person.allergens.length : ''); save(); renderFoodMenu(); renderDrinkMix(); }; });
}

let openEventTypeGroups = null;
let eventTypeGroupsEventId = null;
function renderEventType() {
  const eventType = currentEventType();
  if (!openEventTypeGroups || eventTypeGroupsEventId !== state.event.id) {
    openEventTypeGroups = new Set([eventType.group]);
    eventTypeGroupsEventId = state.event.id;
  }
  const select = $('eventType');
  select.innerHTML = EVENT_TYPES.map(type => '<option value="' + type.id + '"' + (type.id === eventType.id ? ' selected' : '') + '>' + esc(type.icon + ' ' + type.label) + '</option>').join('');
  select.onchange = () => changeEventType(select.value);
  $('eventTypeDescription').textContent = eventType.description;
  $('eventTypeCards').innerHTML = EVENT_TYPE_GROUPS.map(([group, label]) => '<details class="event-type-group" data-event-group="' + esc(group) + '"' + (openEventTypeGroups.has(group) ? ' open' : '') + '><summary>' + esc(label) + (eventType.group === group ? ' · ' + esc(eventType.label) : '') + '</summary><div class="event-type-group-grid">' + EVENT_TYPES.filter(type => type.group === group).map(type => '<button type="button" class="event-type-card" data-event-type="' + esc(type.id) + '" aria-pressed="' + (type.id === eventType.id) + '"><span class="event-icon" aria-hidden="true">' + esc(type.icon) + '</span><b>' + esc(type.label) + '</b><small>' + esc(type.description) + '</small></button>').join('') + '</div></details>').join('');
  $('eventTypeCards').querySelectorAll('[data-event-group]').forEach(section => section.addEventListener('toggle', () => { if (!section.isConnected) return; if (section.open) openEventTypeGroups.add(section.dataset.eventGroup); else openEventTypeGroups.delete(section.dataset.eventGroup); }));
  $('eventTypeCards').querySelectorAll('[data-event-type]').forEach(button => { button.onclick = () => changeEventType(button.dataset.eventType); });

  const activeRecipes = selectedFoodRecipes(true);
  const storedButInactive = selectedFoodRecipes(false).length - activeRecipes.length;
  $('foodPlanSummary').innerHTML =
    '<span class="badge">' + state.food.activeCategoryIds.length + ' categorie attive</span>' +
    '<span class="badge cyan">' + activeRecipes.length + ' ricette nel piano</span>' +
    (storedButInactive ? '<span class="badge warn">' + storedButInactive + ' scelte conservate in categorie disattivate</span>' : '') +
    '<span class="hint">Budget ricette ' + euro(recipeCost()) + '</span>';
}

function recipeCard(recipe, compact = false) {
  const selectedRecipe = state.food.selectedRecipeIds.includes(recipe.id);
  const inactive = selectedRecipe && !state.food.activeCategoryIds.includes(recipe.category);
  const category = FOOD_CATEGORY_BY_ID[recipe.category];
  const compatible = recipeMatchesEvent(recipe);
  return '<article class="recipe-card category-' + esc(category.id) + (selectedRecipe ? ' selected' : '') + (compatible ? '' : ' muted-card') + '">' +
    '<div class="recipe-card-head"><span class="recipe-icon">' + esc(category.icon) + '</span><span class="badge">' + esc(category.label) + '</span></div>' +
    '<h3>' + esc(recipe.title) + '</h3>' +
    '<p class="recipe-tags">' + recipe.tags.map(tag => '<span>' + esc(tag) + '</span>').join('') + '</p>' +
    (compact ? '' : '<p class="hint">' + esc(recipe.note) + '</p>') +
    '<p class="recipe-ingredients">' + recipe.ingredients.map(ingredient => esc(ingredient.name)).join(' · ') + '</p>' +
    (inactive ? '<p class="hint">Selezione conservata: la categoria è disattivata e non contribuisce alla spesa.</p><button class="btn" type="button" data-enable-food-category="' + esc(recipe.category) + '">Attiva categoria</button>' : '') +
    (recipe.id.startsWith('custom-') ? '<button class="btn" type="button" data-edit-recipe="' + esc(recipe.id) + '">✎ Modifica ricetta</button>' : '') +
    '<button class="btn ' + (selectedRecipe ? 'primary' : '') + '" type="button" data-food-recipe="' + esc(recipe.id) + '" aria-pressed="' + selectedRecipe + '">' + (inactive ? 'Rimuovi selezione' : selectedRecipe ? '✓ Nel menu' : '＋ Aggiungi al menu') + '</button>' +
  '</article>';
}

function bindRecipeButtons(root) {
  root.querySelectorAll('[data-enable-food-category]').forEach(button => { button.onclick = () => toggleFoodCategory(button.dataset.enableFoodCategory, true); });
  root.querySelectorAll('[data-edit-recipe]').forEach(button => { button.onclick = () => editCustomRecipe(button.dataset.editRecipe); });
  root.querySelectorAll('[data-food-recipe]').forEach(button => {
    button.onclick = () => {
      const id = button.dataset.foodRecipe;
      const focused = document.activeElement === button;
      toggleFoodRecipe(id);
      if (!focused) return;
      const replacement = [...root.querySelectorAll('[data-food-recipe]')].find(item => item.dataset.foodRecipe === id);
      (replacement || $('catalogSearch')).focus({ preventScroll: true });
    };
  });
}

function renderFoodMenu() {
  const selectedMenu = selectedFoodRecipes(true);
  const suggestions = $('suggestedMenus');
  const preferPlant = hasDietaryProfile('vegan') || hasDietaryProfile('vegetarian');
  const menuSuggestions = (SUGGESTED_MENUS[state.food.eventType] || []).map(([title, ids], index) => ({ title, ids, index, plant: ids.length > 0 && ids.every(id => FOOD_RECIPE_BY_ID[id]?.tags.includes('vegan')) }));
  if (preferPlant) menuSuggestions.sort((a, b) => Number(b.plant) - Number(a.plant) || a.index - b.index);
  suggestions.innerHTML = menuSuggestions.map(({title, ids, index, plant}) => {
    const activeCount = ids.filter(id => selectedMenu.some(recipe => recipe.id === id)).length;
    const complete = ids.length > 0 && activeCount === ids.length;
    return '<article class="panel"><h3>' + esc(title) + '</h3>' + (preferPlant && plant ? '<p class="hint">🌱 In evidenza per le preferenze Food degli ospiti. Verifica ingredienti e necessità individuali.</p>' : '') + '<p class="hint">' + esc(ids.map(id => FOOD_RECIPE_BY_ID[id]?.title || id).join(' · ')) + '</p><p class="hint">' + activeCount + ' di ' + ids.length + ' già nel menu attivo</p><button class="btn" type="button" data-suggested-menu="' + index + '"' + (complete ? ' disabled' : '') + '>' + (complete ? '✓ Già nel menu' : '＋ Aggiungi al menu') + '</button></article>';
  }).join('');
  suggestions.querySelectorAll('[data-suggested-menu]').forEach(button => button.onclick = () => addSuggestedMenu(Number(button.dataset.suggestedMenu)));
  const sensitivities = ALLERGENS.map(name => ({ name, count: planningParticipants().filter(person => person.grillProfile !== 'none' && (person.allergens || []).includes(name)).length })).filter(item => item.count);
  const hints = allergenIngredientHints();
  $('foodAllergenNotice').innerHTML = sensitivities.length ? '<aside class="allergen-notice"><b>⚠️ Esigenze alimentari degli ospiti Food</b><p>' + sensitivities.map(item => esc(allergenLabel(item.name)) + ' · ' + item.count).join(' &nbsp; ') + '</p>' + (hints.length ? '<p><b>Possibili ingredienti da controllare:</b> ' + hints.map(item => esc(item.recipe + ' · ' + item.ingredient + ' (' + item.allergen + ')')).join('; ') + '.</p>' : '') + '<small>Il confronto riguarda solo alcune parole negli ingredienti Food selezionati; non controlla le bevande e può non trovare allergeni nascosti o contaminazioni. L’assenza di segnalazioni non indica sicurezza: controlla cibi, bevande, etichette e preparazione con gli ospiti prima di servire.</small><p><button class="btn" type="button" data-open-guests>Rivedi gli invitati</button></p></aside>' : '';
  $('foodAllergenNotice').querySelector('[data-open-guests]')?.addEventListener('click', () => { showView('event'); selectEventPanel('guests'); $('guests').scrollIntoView({ behavior: motionBehavior() }); });
  $('menuOverview').innerHTML = selectedMenu.length ? '<div class="menu-selected">' + selectedMenu.map(recipe => '<span>' + esc(FOOD_CATEGORY_BY_ID[recipe.category].icon + ' ' + recipe.title) + '</span>').join('') + '</div><p class="hint">' + selectedMenu.length + ' ricette attive. Potrai regolare le dosi e controllare i prezzi nella spesa.</p>' : '<p class="hint">Il menu è ancora vuoto. Scegli una proposta qui sotto o usa il menu suggerito.</p>';
  const controls = $('foodCategoryControls');
  controls.innerHTML = FOOD_CATEGORIES.map(category => {
    const active = state.food.activeCategoryIds.includes(category.id);
    return '<label class="menu-category-toggle category-' + esc(category.id) + '"><input type="checkbox" data-food-category="' + esc(category.id) + '"' + (active ? ' checked' : '') + '><span>' + esc(category.icon) + '</span><b>' + esc(category.label) + '</b></label>';
  }).join('');
  controls.querySelectorAll('[data-food-category]').forEach(input => {
    input.onchange = () => toggleFoodCategory(input.dataset.foodCategory, input.checked);
  });

  const root = $('foodRecipeAccordions');
  root.innerHTML = activeFoodCategories().map(category => {
    const recipes = recipesForCategory(category.id, true);
    const selectedCount = selectedFoodRecipes(true).filter(recipe => recipe.category === category.id).length;
    const isOpen = !state.food.collapsedCategoryIds.includes(category.id);
    return '<details class="recipe-accordion category-' + esc(category.id) + '" data-accordion-category="' + esc(category.id) + '"' + (isOpen ? ' open' : '') + '>' +
      '<summary><span>' + esc(category.icon + ' ' + category.label) + '</span><span class="hint">' + selectedCount + ' selezionate · ' + fmt(foodUnitsForCategory(category.id)) + ' quote</span></summary>' +
      '<div class="recipe-grid">' + (recipes.length ? recipes.map(recipe => recipeCard(recipe)).join('') : '<div class="empty">Nessuna proposta per questo tipo di evento.</div>') + '</div>' +
    '</details>';
  }).join('') || '<div class="empty">Seleziona almeno una categoria per comporre il menu.</div>';
  root.querySelectorAll('[data-accordion-category]').forEach(details => {
    details.ontoggle = () => toggleFoodAccordion(details.dataset.accordionCategory, !details.open);
  });
  bindRecipeButtons(root);
}

function renderCatalog() {
  const categorySelect = $('catalogCategory');
  categorySelect.innerHTML = '<option value="all">Tutte le categorie</option>' + FOOD_CATEGORIES.map(category => '<option value="' + category.id + '"' + (state.food.catalogCategory === category.id ? ' selected' : '') + '>' + esc(category.icon + ' ' + category.label) + '</option>').join('');
  categorySelect.onchange = () => {
    state.food.catalogCategory = categorySelect.value;
    save();
    renderCatalog();
  };
  const search = $('catalogSearch');
  search.value = state.food.catalogSearch;
  search.oninput = () => {
    state.food.catalogSearch = search.value.slice(0, 80);
    renderCatalog();
  };
  const query = normalizeSearch(state.food.catalogSearch.trim());
  const diet = $('catalogDiet').value;
  const scope = $('catalogScope').value;
  const recipes = allFoodRecipes().filter(recipe => {
    const categoryMatch = state.food.catalogCategory === 'all' || recipe.category === state.food.catalogCategory;
    const searchable = normalizeSearch([recipe.title, recipe.tags.join(' '), FOOD_CATEGORY_BY_ID[recipe.category].label, recipe.ingredients.map(item => item.name).join(' ')].join(' '));
    const dietMatch = diet === 'all' || recipe.tags.includes(diet) || (diet === 'vegetarian' && recipe.tags.includes('vegan'));
    const scopeMatch = scope === 'all' || (scope === 'compatible' && recipeMatchesEvent(recipe)) || (scope === 'selected' && state.food.selectedRecipeIds.includes(recipe.id));
    return categoryMatch && dietMatch && scopeMatch && (!query || searchable.includes(query));
  });
  $('catalogVisible').textContent = recipes.length + ' di ' + allFoodRecipes().length + ' ricette';
  const grid = $('catalogGrid');
  grid.innerHTML = recipes.map(recipe => recipeCard(recipe, true)).join('') || '<div class="empty">🔍 Nessuna ricetta trovata. <button class="btn" type="button" data-reset-catalog>Ripristina filtri</button></div>';
  grid.querySelector('[data-reset-catalog]')?.addEventListener('click', () => {
    state.food.catalogCategory = 'all';
    state.food.catalogSearch = '';
    $('catalogDiet').value = 'all';
    $('catalogScope').value = 'all';
    save();
    renderCatalog();
    search.focus();
  });
  bindRecipeButtons(grid);
}

function renderProducts() {
  $('includeBaseProducts').checked = state.includeBaseProducts;
  const categories = productCategories();
  const category = $('productCategory');
  category.innerHTML = ['Tutte', ...categories].map(item => '<option' + (state.filters.productCat === item ? ' selected' : '') + '>' + esc(item) + '</option>').join('');
  $('productSearch').value = state.filters.productSearch;
  const query = state.filters.productSearch.toLowerCase();
  const items = state.products.filter(product => (
    (state.filters.productCat === 'Tutte' || product.category === state.filters.productCat) &&
    (!query || (product.name + ' ' + product.category + ' ' + product.note).toLowerCase().includes(query))
  ));
  $('productVisible').textContent = items.length + ' di ' + state.products.length + ' prodotti';
  const list = $('productList');
  list.innerHTML = items.length ? categories.filter(item => items.some(product => product.category === item)).map(item => {
    const rows = items.filter(product => product.category === item);
    return '<section class="category"><h3>' + esc(item) + ' <span class="hint">' + rows.filter(product => product.acquired).length + '/' + rows.length + ' acquistati</span></h3><div class="scroll"><table><thead><tr><th>Prodotto</th><th>Per persona</th><th>Consigliata</th><th>Da acquistare</th><th>Prezzo</th><th>Costo</th><th>✓</th></tr></thead><tbody>' +
      rows.map(product => '<tr class="' + (product.acquired ? 'acquired' : '') + '">' +
        '<td><span class="product-name">' + esc(product.name) + '</span><span class="note">' + esc(product.note || '') + '</span></td>' +
        '<td>' + (product.perPerson != null ? '<input class="number pp" data-id="' + esc(product.id) + '" type="number" min="0" step="' + productStep(product) + '" value="' + product.perPerson + '"> ' + esc(product.unit) : '—') + '</td>' +
        '<td><b>' + fmt(rec(product)) + ' ' + esc(product.unit) + '</b><span class="note">' + esc(equiv(product, rec(product))) + '</span></td>' +
        '<td><button class="icon-btn qminus" data-id="' + esc(product.id) + '" aria-label="Riduci ' + esc(product.name) + '">−</button> <input class="number actual" data-id="' + esc(product.id) + '" type="number" min="0" step="' + productStep(product) + '" value="' + qty(product) + '"> <button class="icon-btn qplus" data-id="' + esc(product.id) + '" aria-label="Aumenta ' + esc(product.name) + '">+</button>' + (product.manual ? '<span class="manual"> MANUALE</span>' : '') + '</td>' +
        '<td><input class="price" data-id="' + esc(product.id) + '" type="number" min="0" step=".01" value="' + num(product.price) + '"></td>' +
        '<td><b>' + euro(qty(product) * num(product.price)) + '</b></td>' +
        '<td><input class="bought" data-id="' + esc(product.id) + '" type="checkbox"' + (product.acquired ? ' checked' : '') + ' aria-label="Acquistato ' + esc(product.name) + '"></td>' +
      '</tr>').join('') + '</tbody></table></div></section>';
  }).join('') : '<div class="empty">🔍 Nessun prodotto trovato.</div>';

  category.onchange = event => {
    state.filters.productCat = event.target.value;
    save();
    renderProducts();
  };
  $('productSearch').oninput = event => {
    state.filters.productSearch = event.target.value;
    renderProducts();
  };
  list.querySelectorAll('.pp').forEach(input => input.onchange = () => mutProduct(input.dataset.id, product => { product.perPerson = num(input.value); }));
  list.querySelectorAll('.actual').forEach(input => input.onchange = () => mutProduct(input.dataset.id, product => { product.manual = true; product.manualQty = num(input.value); }));
  list.querySelectorAll('.price').forEach(input => input.onchange = () => mutProduct(input.dataset.id, product => { product.price = num(input.value); }));
  list.querySelectorAll('.bought').forEach(input => input.onchange = () => mutProduct(input.dataset.id, product => { product.acquired = input.checked; }));
  list.querySelectorAll('.qminus,.qplus').forEach(button => {
    button.onclick = () => mutProduct(button.dataset.id, product => {
      product.manual = true;
      product.manualQty = Math.max(0, decimal(qty(product) + (button.classList.contains('qplus') ? 1 : -1) * productStep(product), 2));
    });
  });
  renderShopping();
}

function mutProduct(id, callback) {
  const product = state.products.find(item => item.id === id);
  if (!product) return;
  callback(product);
  save();
  renderAll();
}

function renderShopping() {
  const amounts = allShoppingRows().filter(row => row.origin === 'recipe');
  const rows = currentShoppingRows();
  const amountsRoot = $('foodAmountsList');
  amountsRoot.innerHTML = amounts.length ? amounts.map(row => '<div class="food-amount-row"><div><b>' + esc(row.name) + '</b><small>' + esc(row.category) + ' · ' + esc(row.unit) + '</small></div><label>Quantità<input type="number" min="0" step="' + (['kg', 'L'].includes(row.unit) ? '.001' : '1') + '" value="' + row.quantity + '" data-food-qty="' + esc(row.id) + '"></label><label>Prezzo / ' + esc(row.unit) + '<input type="number" min="0" step=".01" value="' + num(row.price) + '" data-food-price="' + esc(row.id) + '"></label><button class="btn" type="button" data-food-reset="' + esc(row.id) + '">Ripristina quantità e prezzo</button></div>').join('') : '<div class="empty">Scegli una ricetta per vedere quantità e prezzi stimati.</div>';
  amountsRoot.querySelectorAll('[data-food-qty]').forEach(input => input.onchange = () => updateRecipeShoppingQuantity(input.dataset.foodQty, input.value));
  amountsRoot.querySelectorAll('[data-food-price]').forEach(input => input.onchange = () => updateRecipeShoppingPrice(input.dataset.foodPrice, input.value));
  amountsRoot.querySelectorAll('[data-food-reset]').forEach(button => button.onclick = () => { const row = recipeShoppingItem(button.dataset.foodReset); if (!row) return; row.sources.forEach(source => delete state.recipeOverrides[source.overrideKey]); save(); renderAll(); toast('↺ Stima ripristinata'); });
  const total = rows.length;
  const done = rows.filter(row => row.acquired).length;
  const percent = total ? Math.round(done / total * 100) : 0;
  $('purchaseProgress').textContent = done + '/' + total + ' · ' + percent + '% · ' + euro(shoppingCost()) + (missingPriceCount() || missingBarCategories().length ? ' · stima parziale' : ' · stima');
  $('purchaseBar').style.width = percent + '%';
  $('shoppingMeta').textContent = total + ' righe · ' + (total - done) + ' da completare';
  $('shoppingBody').innerHTML = rows.map(row => {
    const recipeRow = row.origin === 'recipe';
    const status = row.origin === 'recipe'
      ? '<input type="checkbox" data-shopping-row="' + esc(row.id) + '"' + (row.acquired ? ' checked' : '') + ' aria-label="Acquistato ' + esc(row.name) + '">'
      : '<span class="status ' + (row.acquired ? 'done' : '') + '">' + (row.acquired ? '✓ Acquistato' : 'Da comprare') + '</span>';
    const quantity = recipeRow
      ? '<input class="number actual recipe-quantity" data-recipe-row="' + esc(row.id) + '" type="number" min="0" step="' + (['kg', 'L'].includes(row.unit) ? '.001' : '1') + '" value="' + row.quantity + '" aria-label="Quantità ricetta ' + esc(row.name) + '"> ' + esc(row.unit) + (row.hasQuantityOverride ? '<span class="manual"> MANUALE</span>' : '')
      : fmt(row.quantity, 3) + ' ' + esc(row.unit) + (row.sourceBreakdown ? '<span class="note">' + esc(row.sourceBreakdown) + '</span>' : '') + (row.possibleConsolidatedQuantity != null ? '<span class="note">Possibili ' + row.possibleConsolidatedQuantity + ' confezioni riunendo i fabbisogni; la stima usa ancora ' + row.quantity + '.</span>' : '');
    const price = recipeRow
      ? '<input class="price recipe-price" data-recipe-row="' + esc(row.id) + '" type="number" min="0" step=".01" value="' + num(row.price) + '" aria-label="Prezzo unitario ricetta ' + esc(row.name) + '">' + (row.hasPriceOverride ? '<span class="manual"> MANUALE</span>' : '') + '<span class="note">€/unità · ' + euro(row.quantity * row.price) + (rowHasMissingPrice(row) ? ' parziali · prezzo mancante per alcune quantità' : ' stimati') + '</span>'
      : row.origin === 'bar-group' ? '<input class="price" data-bar-group-price="' + esc(row.id) + '" type="number" min="0" step=".01" value="' + num(row.price) + '" aria-label="Prezzo confezione ' + esc(row.name) + '"><span class="note">€/confezione · bevande e cocktail</span>' : row.origin === 'bar' ? '<input class="price" data-bar-price="' + esc(row.id) + '" type="number" min="0" step=".01" value="' + num(row.price) + '" aria-label="Prezzo bottiglia ' + esc(row.name) + '"><span class="note">€/bottiglia</span>' : euro(row.quantity * row.price);
    return '<tr><td>' + esc(row.category) + '</td><td><b>' + esc(row.name) + '</b></td><td>' + (recipeRow ? 'Ricetta' : row.origin === 'bar-group' ? 'Bar · bevande e cocktail' : row.origin === 'bar' ? 'Bar' : 'Lista base') + '</td><td>' + quantity + '</td><td>' + price + '</td><td>' + status + '</td></tr>';
  }).join('');
  $('shoppingBody').querySelectorAll('[data-shopping-row]').forEach(input => { input.onchange = () => toggleFieldShopping('recipe', input.dataset.shoppingRow, input.checked); });
  $('shoppingBody').querySelectorAll('[data-bar-price]').forEach(input => { input.onchange = () => { state.barPrices[input.dataset.barPrice] = decimal(num(input.value, 0, 1000000), 2); save(); renderAll(); }; });
  $('shoppingBody').querySelectorAll('[data-bar-group-price]').forEach(input => { input.onchange = () => { const row = currentShoppingRows().find(item => item.origin === 'bar-group' && item.id === input.dataset.barGroupPrice); if (!row) return; row.sourceIds.forEach(id => { state.barPrices[id] = decimal(num(input.value, 0, 1000000), 2); }); save(); renderAll(); }; });
  $('shoppingBody').querySelectorAll('[data-recipe-ids]').forEach(input => {
    input.onchange = () => toggleRecipeAcquired(input.dataset.recipeIds.split(',').filter(Boolean), input.checked);
  });
  $('shoppingBody').querySelectorAll('.recipe-quantity').forEach(input => {
    input.onchange = () => updateRecipeShoppingQuantity(input.dataset.recipeRow, input.value);
  });
  $('shoppingBody').querySelectorAll('.recipe-price').forEach(input => {
    input.onchange = () => updateRecipeShoppingPrice(input.dataset.recipeRow, input.value);
  });
}

function renderDrinkMix() {
  const totals = drinkCategoryTotals();
  const mix = effectiveDrinkMix();
  const units = { beer: 'porzioni di birra', wine: 'calici di vino', cocktail: 'cocktail', other: 'porzioni di altri alcolici' };
  const quantityLabel = (id, total) => {
    const average = drinkCategoryAverage(id);
    const primaryServing = state.barFormats?.[id]?.serving || BAR_SERVINGS[id]?.serving;
    const extras = state.barSelections[id] ? state.barExtras.filter(item => item.category === id && item.share > 0) : [];
    const primaryShare = 100 - extras.reduce((sum, item) => sum + item.share, 0);
    const servingSizes = new Set(extras.map(item => item.serving));
    if (primaryServing && primaryShare > 0) servingSizes.add(primaryServing);
    const [serving] = servingSizes;
    const format = servingSizes.size > 1 ? ' · formati misti' : serving ? ' da ' + fmt(serving / 10, 1) + ' cl' : '';
    return fmt(total) + ' ' + units[id] + format + (average == null ? '' : ' · media ' + fmt(average) + ' a persona');
  };
  const root = $('drinkMix');
  const updatePreview = rows => { const output = root.querySelector('[data-live-buy]'); if (output) output.textContent = barShoppingPreview(rows).join(' · ') || 'Seleziona bevande o cocktail per vedere le confezioni previste.'; };
  root.innerHTML = DRINK_MIX_CATEGORIES.filter(category => category.id !== 'nonAlcoholic').map(category => {
    const percentage = mix[category.id];
    return '<div class="mix-category-row"><div><b>' + esc(category.icon + ' ' + category.label) + '</b><small data-mix-quantity="' + esc(category.id) + '">' + quantityLabel(category.id, totals[category.id]) + '</small></div><input type="range" min="0" max="100" step="1" value="' + percentage + '" data-drink-mix="' + esc(category.id) + '" aria-label="Percentuale ' + esc(category.label) + '"><label class="percent-input" for="mix-' + category.id + '"><span class="sr-only">Percentuale ' + esc(category.label) + '</span><input id="mix-' + category.id + '" type="number" min="0" max="100" step="1" value="' + percentage + '" data-drink-mix="' + esc(category.id) + '">%</label></div>';
  }).join('');
  root.querySelectorAll('[data-drink-mix]').forEach(input => {
    input.oninput = () => {
      if (input.type !== 'range') return;
      setDrinkMix(input.dataset.drinkMix, input.value);
      const current = effectiveDrinkMix(); const quantities = drinkCategoryTotals();
      root.querySelectorAll('[data-drink-mix]').forEach(control => { control.value = current[control.dataset.drinkMix]; });
      root.querySelectorAll('[data-mix-quantity]').forEach(output => { const id = output.dataset.mixQuantity; output.textContent = quantityLabel(id, quantities[id]); });
      root.querySelectorAll('[data-bar-portion-count]').forEach(output => { output.textContent = fmt(quantities[output.dataset.barPortionCount]) + ' porzioni'; });
      const currentRows = barShoppingRows();
      root.querySelectorAll('[data-bar-quantity]').forEach(control => {
        const row = currentRows.find(item => item.id === control.dataset.barQuantity);
        const detail = control.closest('.bar-choice')?.querySelector('small');
        if (row) {
          if (detail) detail.textContent = row.equivalence + ' · suggerite ' + row.suggestedQuantity + ' ' + row.unit + (row.manualQuantity ? ' · quantità impostata da te' : ' · stima automatica');
          if (!row.manualQuantity) control.value = row.quantity;
        } else {
          if (detail) detail.textContent = 'Nessuna porzione prevista con questa ripartizione';
          if (!Object.hasOwn(state.barQuantities, control.dataset.barQuantity)) control.value = 0;
        }
      });
      updatePreview(currentRows);
    };
    input.onchange = () => {
      const id = input.dataset.drinkMix;
      const focused = document.activeElement === input;
      if (input.value.trim() === '') {
        input.value = effectiveDrinkMix()[id];
        return;
      }
      setDrinkMix(id, input.value);
      save();
      renderAll();
      if (focused) root.querySelector('input[type="' + input.type + '"][data-drink-mix="' + id + '"]')?.focus({ preventScroll: true });
    };
  });
  root.insertAdjacentHTML('beforeend', '<div class="bar-selections"><label>💧 Porzioni analcoliche per partecipante al Bar <input type="number" min="0" max="20" step="0.1" value="' + esc(state.nonAlcoholicPerPerson ?? 2) + '" data-nonalcoholic-per-person></label><p class="hint">Scorta aggiuntiva: ' + fmt(nonAlcoholicServings()) + ' porzioni per ' + drinkers() + ' partecipanti. Modifica la stima secondo l’evento.</p></div><div class="bar-live-preview"><b>🛒 Confezioni nel tuo Bar</b><p data-live-buy></p><small>La previsione mostra separatamente bevande e ingredienti; la spesa può riunire le voci compatibili. Le quantità manuali restano invariate. Le nuove voci vengono aggiunte al dettaglio quando rilasci il cursore.</small></div>');
  root.querySelector('[data-nonalcoholic-per-person]').onchange = event => {
    const raw = event.target.value.trim();
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < 0 || value > 20) { toast('⚠️ Inserisci un valore tra 0 e 20'); renderDrinkMix(); return; }
    const focused = document.activeElement === event.target;
    state.nonAlcoholicPerPerson = decimal(value, 1);
    save();
    renderAll();
    if (focused) root.querySelector('[data-nonalcoholic-per-person]')?.focus({ preventScroll: true });
  };
  updatePreview();
  $('mixTotal').textContent = (drinkServings() ? '100% · ' + fmt(drinkServings()) + ' bevande alcoliche stimate' : 'Nessuna bevanda alcolica stimata') + ' + ' + fmt(nonAlcoholicServings()) + ' porzioni analcoliche';
  const alcoholFreeGuests = planningParticipants().filter(person => person.drinkProfile === 'alcoholFree').length;
  const excludedGuests = planningParticipants().filter(person => person.drinkProfile === 'none').length;
  $('mixSuggestion').textContent = (state.drinkMixManual ? 'Mix personalizzato. ' : 'Mix suggerito dai profili. ') + 'Il 100% ripartisce soltanto le bevande alcoliche. La scorta analcolica è aggiuntiva e modificabile. ' + alcoholFreeGuests + ' ospiti bevono solo analcolici; ' + excludedGuests + ' non partecipano al Bar. Le medie del mix si riferiscono agli ospiti con profilo alcolico; la scorta analcolica è per tutti i partecipanti al Bar.';
  const choices = document.createElement('div');
  choices.className = 'bar-selections';
  const fitCount = planningParticipants().filter(person => person.drinkProfile === 'fit').length;
  const barSensitivities = ALLERGENS.map(name => ({ name, count: planningParticipants().filter(person => person.drinkProfile !== 'none' && (person.allergens || []).includes(name)).length })).filter(item => item.count);
  choices.innerHTML = '<h3>Bevande da acquistare</h3><p class="hint">Seleziona le categorie da includere. Le porzioni sono ipotesi modificabili; scegli i prodotti effettivi prima della spesa.</p>' + (fitCount ? '<p class="hint">🍋 ' + fitCount + ' ospiti preferiscono opzioni leggere o senza zuccheri: puoi scegliere acqua o mixer senza zuccheri. Controlla sempre l’etichetta del prodotto.</p>' : '') + Object.entries(BAR_SERVINGS).map(([id, definition]) => { const format = state.barFormats?.[id] || definition; return '<div class="bar-choice"><label><input type="checkbox" data-bar-choice="' + id + '"' + (state.barSelections?.[id] ? ' checked' : '') + '> ' + esc(definition.label) + '</label><span data-bar-portion-count="' + esc(id) + '">' + fmt(totals[id]) + ' porzioni</span><label>ml per porzione<input type="number" min="10" max="5000" data-bar-format="serving" data-category="' + id + '" value="' + format.serving + '"></label><label>ml per confezione<input type="number" min="50" max="10000" data-bar-format="package" data-category="' + id + '" value="' + format.package + '"></label></div>'; }).join('');
  root.appendChild(choices);
  if (barSensitivities.length) choices.insertAdjacentHTML('afterbegin', '<aside class="allergen-notice"><b>⚠️ Esigenze degli ospiti Bar</b><p>' + barSensitivities.map(item => esc(allergenLabel(item.name)) + ' · ' + item.count).join(' &nbsp; ') + '</p><small>Le bevande e i cocktail non sono verificati per allergeni o contaminazioni. Controlla ingredienti, etichette e preparazione con gli ospiti.</small></aside>');
  Object.entries(BAR_SERVINGS).forEach(([id, definition], index) => {
    const section = choices.querySelectorAll('.bar-choice')[index];
    const name = state.barProductNames?.[id] || '';
    const presets = BAR_PRODUCT_PRESETS[id] || [];
    const custom = name && !presets.includes(name);
    const editor = document.createElement('div'); editor.className = 'inline';
    editor.innerHTML = '<label>Bevanda per questa categoria<select data-bar-product="' + esc(id) + '"><option value="">' + esc(definition.label) + ' (generico)</option>' + presets.map(item => '<option value="' + esc(item) + '"' + (name === item ? ' selected' : '') + '>' + esc(item) + '</option>').join('') + '<option value="__custom__"' + (custom ? ' selected' : '') + '>Nome personale…</option></select></label><label>Nome personale<input maxlength="100" data-bar-custom="' + esc(id) + '" value="' + esc(custom ? name : '') + '"' + (custom ? '' : ' hidden') + ' placeholder="Nome della bevanda"></label>';
    section.appendChild(editor);
    const extras = state.barExtras.filter(item => item.category === id);
    const remaining = 100 - extras.reduce((sum, item) => sum + item.share, 0);
    const extraEditor = document.createElement('div'); extraEditor.className = 'bar-selections';
    extraEditor.innerHTML = '<p class="hint">Prodotto principale: ' + remaining + '% della categoria.</p>' + extras.map(item => '<div class="inline"><b>' + esc(item.name) + '</b><label>Quota %<input type="number" min="0" max="100" step="1" data-extra-share="' + esc(item.id) + '" value="' + item.share + '"></label><label>ml per porzione<input type="number" min="10" max="5000" data-extra-serving="' + esc(item.id) + '" value="' + item.serving + '"></label><label>ml per confezione<input type="number" min="50" max="10000" data-extra-package="' + esc(item.id) + '" value="' + item.package + '"></label><button type="button" class="btn" data-extra-remove="' + esc(item.id) + '">Rimuovi</button></div>').join('') + '<div class="inline"><label>Altra bevanda<input maxlength="100" data-extra-name="' + esc(id) + '" placeholder="es. Acqua frizzante"></label><button type="button" class="btn" data-extra-add="' + esc(id) + '">＋ Aggiungi</button></div>';
    const extraDetails = document.createElement('details');
    extraDetails.className = 'bar-extra-details';
    extraDetails.open = extras.length > 0;
    extraDetails.innerHTML = '<summary>＋ Aggiungi o ripartisci altre bevande' + (extras.length ? ' · ' + extras.length : '') + '</summary>';
    extraDetails.appendChild(extraEditor);
    section.appendChild(extraDetails);
  });
  const setBarProductName = (id, name) => { const clean = name.trim().slice(0, 100); if ((state.barProductNames[id] || '') !== clean) { state.barProductNames[id] = clean; state.barPrices['category:' + id] = 0; state.barAcquired['category:' + id] = false; } save(); renderAll(); };
  choices.querySelectorAll('[data-bar-product]').forEach(select => select.onchange = () => { if (select.value === '__custom__') { const input = choices.querySelector('[data-bar-custom="' + select.dataset.barProduct + '"]'); input.hidden = false; input.focus(); return; } setBarProductName(select.dataset.barProduct, select.value); });
  choices.querySelectorAll('[data-bar-custom]').forEach(input => input.onchange = () => setBarProductName(input.dataset.barCustom, input.value));
  choices.insertAdjacentHTML('beforeend', '<p class="hint">Ripartisci ogni categoria tra i prodotti: la quota restante va al prodotto principale. Controlla formati e prezzi.</p>');
  choices.querySelectorAll('[data-extra-add]').forEach(button => button.onclick = () => { const id = button.dataset.extraAdd; const input = choices.querySelector('[data-extra-name="' + id + '"]'); const name = input.value.trim().slice(0, 100); const used = state.barExtras.filter(item => item.category === id).reduce((sum, item) => sum + item.share, 0); if (!name || used >= 100 || state.barExtras.length >= 100) return toast('⚠️ Inserisci un nome e lascia una quota disponibile'); const format = state.barFormats[id] || BAR_SERVINGS[id]; state.barExtras.push({id:cryptoId(),category:id,name,share:Math.min(25, 100-used),serving:format.serving,package:format.package}); state.barSelections[id] = true; save(); renderAll(); });
  choices.querySelectorAll('[data-extra-share]').forEach(input => input.onchange = () => { const item = state.barExtras.find(entry => entry.id === input.dataset.extraShare); const value = Number(input.value); const used = state.barExtras.filter(entry => entry.category === item.category && entry !== item).reduce((sum, entry) => sum + entry.share, 0); if (input.value.trim() === '' || !Number.isInteger(value) || value < 0 || value + used > 100) { toast('⚠️ Le quote della categoria non possono superare il 100%'); renderAll(); return; } item.share = value; save(); renderAll(); });
  for (const field of ['serving', 'package']) choices.querySelectorAll('[data-extra-' + field + ']').forEach(input => input.onchange = () => { const item = state.barExtras.find(entry => entry.id === input.dataset['extra' + field[0].toUpperCase() + field.slice(1)]); item[field] = whole(input.value, field === 'serving' ? 10 : 50, field === 'serving' ? 5000 : 10000); save(); renderAll(); });
  choices.querySelectorAll('[data-extra-remove]').forEach(button => button.onclick = () => { const id = button.dataset.extraRemove; state.barExtras = state.barExtras.filter(item => item.id !== id); delete state.barPrices['extra:' + id]; delete state.barQuantities['extra:' + id]; delete state.barAcquired['extra:' + id]; save(); renderAll(); });
  const amounts = allShoppingRows().filter(row => row.origin === 'bar' && (row.id.startsWith('category:') || row.id.startsWith('extra:')));
  const fineTune = document.createElement('div'); fineTune.className = 'bar-selections';
  fineTune.innerHTML = '<h3>Quantità da acquistare</h3><p class="hint">La stima arrotonda alle confezioni intere. Puoi correggerla e tornare alla proposta in qualsiasi momento.</p>' + (amounts.map(row => '<div class="bar-choice"><div><b>' + esc(row.name) + '</b><small>' + esc(row.equivalence) + ' · suggerite ' + row.suggestedQuantity + ' ' + esc(row.unit) + (row.manualQuantity ? ' · quantità impostata da te' : ' · stima automatica') + '</small></div><label>Confezioni<input type="number" min="0" max="100000" step="1" data-bar-quantity="' + esc(row.id) + '" value="' + row.quantity + '"></label><label>Prezzo per confezione (€)<input type="number" min="0" max="1000000" step="0.01" data-bar-edit-price="' + esc(row.id) + '" value="' + num(row.price) + '"></label><button class="btn" type="button" data-bar-reset="' + esc(row.id) + '"' + (row.manualQuantity ? '' : ' disabled') + '>Ripristina stima</button></div>').join('') || '<p class="hint">Seleziona una categoria con porzioni previste per vedere le confezioni.</p>');
  choices.appendChild(fineTune);
  choices.querySelectorAll('[data-bar-choice]').forEach(input => input.onchange = () => { state.barSelections[input.dataset.barChoice] = input.checked; save(); renderAll(); });
  choices.querySelectorAll('[data-bar-format]').forEach(input => input.onchange = () => { const id = input.dataset.category; const definition = BAR_SERVINGS[id]; state.barFormats[id] = { serving: state.barFormats[id]?.serving || definition.serving, package: state.barFormats[id]?.package || definition.package, [input.dataset.barFormat]: whole(input.value, input.dataset.barFormat === 'serving' ? 10 : 50, input.dataset.barFormat === 'serving' ? 5000 : 10000) }; save(); renderAll(); });
  fineTune.querySelectorAll('[data-bar-quantity]').forEach(input => input.onchange = () => { const value = Number(input.value); if (input.value.trim() === '' || !Number.isInteger(value) || value < 0 || value > 100000) { toast('⚠️ Inserisci un numero intero di confezioni'); renderAll(); return; } state.barQuantities[input.dataset.barQuantity] = value; save(); renderAll(); });
  fineTune.querySelectorAll('[data-bar-edit-price]').forEach(input => input.onchange = () => { state.barPrices[input.dataset.barEditPrice] = decimal(num(input.value, 0, 1000000), 2); save(); renderAll(); });
  fineTune.querySelectorAll('[data-bar-reset]').forEach(button => button.onclick = () => { delete state.barQuantities[button.dataset.barReset]; save(); renderAll(); });
  $('suggestedMixBtn').onclick = () => {
    useSuggestedDrinkMix();
    save();
    renderAll();
    toast('↺ Mix aggiornato dai profili');
  };
}

function renderDrinks() {
  const editor = $('customDrinkEdit');
  const editing = editor.value;
  editor.innerHTML = '<option value="">Nuovo cocktail</option>' + (state.customDrinks || []).map(drink => '<option value="' + esc(drink.id) + '">' + esc(drink.name) + '</option>').join('');
  editor.value = editing;
  const categories = ['Tutti', ...new Set(allDrinks().map(drink => drink.category))];
  const select = $('drinkCategory');
  select.innerHTML = categories.map(category => '<option' + (state.filters.drinkCat === category ? ' selected' : '') + '>' + esc(category) + '</option>').join('');
  $('drinkSearch').value = state.filters.drinkSearch;
  const query = normalizeSearch(state.filters.drinkSearch.trim());
  const items = allDrinks().filter(drink => (
    (state.filters.drinkCat === 'Tutti' || drink.category === state.filters.drinkCat) &&
    (!query || normalizeSearch([drink.name, drink.category, ...drink.ingredients.map(item => item.name)].join(' ')).includes(query))
  ));
  $('drinkSelected').textContent = items.length + ' cocktail trovati · ' + state.selected.length + ' nel Bar';
  const grid = $('drinkGrid');
  grid.innerHTML = items.map(drink => {
    const selectedDrink = state.selected.includes(drink.id);
    return '<button class="drink ' + (selectedDrink ? 'selected' : '') + '" type="button" data-drink="' + esc(drink.id) + '" aria-pressed="' + selectedDrink + '"><span class="selected-mark">✓</span><span class="emoji">' + esc(drink.emoji) + '</span><b>' + esc(drink.name) + '</b><small>' + esc(drink.category) + ' · ' + '★'.repeat(drink.difficulty) + '☆'.repeat(3 - drink.difficulty) + '</small><div class="recipe"><strong>Ricetta</strong>' + drink.ingredients.map(ingredient => '<div><span>' + esc(ingredient.name) + '</span><span>' + ingredient.ml + ' ml</span></div>').join('') + '<div>' + (drink.ice ? '🧊 Ghiaccio' : 'Senza ghiaccio') + (drink.garnish ? ' · ' + esc(drink.garnish) : '') + '</div></div></button>';
  }).join('') || '<div class="empty">Nessun cocktail trovato. <button class="btn" type="button" data-reset-drinks>Ripristina filtri</button></div>';
  select.onchange = event => {
    state.filters.drinkCat = event.target.value;
    save();
    renderDrinks();
  };
  $('drinkSearch').oninput = event => {
    state.filters.drinkSearch = event.target.value;
    renderDrinks();
  };
  grid.querySelector('[data-reset-drinks]')?.addEventListener('click', () => {
    state.filters.drinkCat = 'Tutti';
    state.filters.drinkSearch = '';
    save();
    renderDrinks();
    $('drinkSearch').focus();
  });
  grid.querySelectorAll('[data-drink]').forEach(button => {
    button.onclick = () => {
      const id = button.dataset.drink;
      const focused = document.activeElement === button;
      toggleCocktail(id);
      if (!focused) return;
      const replacement = [...grid.querySelectorAll('[data-drink]')].find(item => item.dataset.drink === id);
      (replacement || $('drinkSearch')).focus({ preventScroll: true });
    };
  });
}

function renderMixer() {
  const cocktails = selected();
  const cocktailTotal = drinkCategoryTotals().cocktail;
  $('mixerMeta').textContent = fmt(cocktailTotal) + ' cocktail dal mix · ' + cocktails.length + ' ricette. Quando aggiungi una ricetta, riceve una quota iniziale; puoi regolarla qui.';
  const root = $('mixerList');
  root.innerHTML = cocktails.length ? cocktails.map(drink => (
    '<div class="mix-row"><span>' + esc(drink.emoji) + '</span><div><b>' + esc(drink.name) + '</b><span class="note">' + cocktailShare(drink.id) + '% della quota cocktail</span></div><div class="range-control"><input type="range" min="0" max="100" step="1" value="' + cocktailShare(drink.id) + '" data-cocktail-share="' + esc(drink.id) + '" aria-label="Ripartizione ' + esc(drink.name) + '"><b>' + cocktailShare(drink.id) + '%</b></div><output>' + fmt(mixCount(drink)) + ' cocktail</output><button class="icon-btn remove-mix" type="button" data-remove-cocktail="' + esc(drink.id) + '" aria-label="Rimuovi ' + esc(drink.name) + '">×</button></div>'
  )).join('') : '<div class="empty">🎚️ Seleziona un cocktail: verrà ripartita soltanto la quota cocktail già prevista dal mix.</div>';
  root.querySelectorAll('[data-cocktail-share]').forEach(input => {
    input.oninput = () => {
      setCocktailShare(input.dataset.cocktailShare, input.value);
      root.querySelectorAll('[data-cocktail-share]').forEach(control => {
        const id = control.dataset.cocktailShare;
        const drink = cocktails.find(item => item.id === id);
        const share = cocktailShare(id);
        const row = control.closest('.mix-row');
        control.value = share;
        control.setAttribute('aria-valuetext', share + '% della quota cocktail');
        row.querySelector('.note').textContent = share + '% della quota cocktail';
        control.nextElementSibling.textContent = share + '%';
        row.querySelector('output').textContent = fmt(mixCount(drink)) + ' cocktail';
      });
      const preview = $('drinkMix').querySelector('[data-live-buy]');
      if (preview) preview.textContent = barShoppingPreview().join(' · ') || 'Seleziona bevande o cocktail per vedere le confezioni previste.';
    };
    input.onchange = () => {
      setCocktailShare(input.dataset.cocktailShare, input.value);
      save();
      renderAll();
    };
  });
  root.querySelectorAll('[data-remove-cocktail]').forEach(button => {
    button.onclick = () => toggleCocktail(button.dataset.removeCocktail);
  });
}

function renderDrinkResults() {
  const categoryTotals = drinkCategoryTotals();
  const drinks = selected();
  $('drinkBars').innerHTML = '<div class="bar-row"><span>💧 Scorta analcolica</span><div></div><b>' + fmt(categoryTotals.nonAlcoholic) + ' porzioni a parte</b></div>' + DRINK_MIX_CATEGORIES.filter(category => category.id !== 'nonAlcoholic').map(category => (
    '<div class="bar-row"><span>' + esc(category.icon + ' ' + category.label) + '</span><div class="bar-bg"><div class="bar" style="width:' + effectiveDrinkMix()[category.id] + '%"></div></div><b>' + effectiveDrinkMix()[category.id] + '% · ' + fmt(categoryTotals[category.id]) + '</b></div>'
  )).join('') + (drinks.length ? drinks.map(drink => '<div class="bar-row nested"><span>' + esc(drink.emoji + ' ' + drink.name) + '</span><div class="bar-bg"><div class="bar" style="width:' + cocktailShare(drink.id) + '%"></div></div><b>' + cocktailShare(drink.id) + '% · ' + fmt(mixCount(drink)) + '</b></div>').join('') : '');

  const foodStats = profileStats('food');
  const drinkStats = profileStats('drink');
  $('profileBars').innerHTML =
    '<div class="hint">Food</div>' + Object.entries(state.foodProfiles).filter(([id]) => foodStats[id]).map(([id, profile]) => '<div class="bar-row"><span>' + esc(profile.icon + ' ' + profile.label) + '</span><div class="bar-bg"><div class="bar" style="width:' + (grillUnits() ? foodStats[id] * profile.total / grillUnits() * 100 : 0) + '%"></div></div><b>' + foodStats[id] + ' · ' + fmt(profile.total) + '×</b></div>').join('') +
    '<div class="hint profile-bar-title">Bevande alcoliche per profilo</div>' + Object.entries(state.drinkProfiles).filter(([id]) => drinkStats[id] && !['none', 'alcoholFree'].includes(id)).map(([id, profile]) => '<div class="bar-row"><span>' + esc(profile.icon + ' ' + profile.label) + '</span><div class="bar-bg"><div class="bar" style="width:' + (drinkServings() ? drinkStats[id] * profile.total / drinkServings() * 100 : 0) + '%"></div></div><b>' + drinkStats[id] + ' · ' + fmt(profile.total) + '</b></div>').join('');

  const ingredientShopping = allShoppingRows().filter(row => row.origin === 'bar' && row.category === 'Ingredienti bar');
  $('ingredientList').innerHTML = ingredientShopping.length ? ingredientShopping.map(row => (
    '<div class="bar-choice"><div><b>' + esc(row.name) + '</b><small>' + esc(row.equivalence) + ' · suggerite ' + row.suggestedQuantity + ' confezioni</small></div><label>Formato ml<input type="number" min="50" max="10000" step="50" value="' + bottle(row.name) + '" data-bottle="' + esc(row.name) + '"></label><label>Confezioni<input type="number" min="0" max="100000" step="1" value="' + row.quantity + '" data-ingredient-quantity="' + esc(row.name) + '"></label><label>Prezzo per confezione (€)<input type="number" min="0" max="1000000" step="0.01" value="' + num(row.price) + '" data-ingredient-price="' + esc(row.name) + '"></label><button class="btn" type="button" data-ingredient-reset="' + esc(row.name) + '"' + (row.manualQuantity ? '' : ' disabled') + '>Ripristina stima</button></div>'
  )).join('') : '<div class="empty">Gli ingredienti compariranno dopo aver selezionato cocktail e quota cocktail.</div>';
  $('ingredientList').querySelectorAll('[data-bottle]').forEach(input => {
    input.onchange = () => {
      state.bottleSizes[input.dataset.bottle] = whole(input.value, 50, 10000);
      save();
      renderAll();
    };
  });
  $('ingredientList').querySelectorAll('[data-ingredient-quantity]').forEach(input => input.onchange = () => { const value = Number(input.value); if (input.value.trim() === '' || !Number.isInteger(value) || value < 0 || value > 100000) { toast('⚠️ Inserisci un numero intero di confezioni'); renderAll(); return; } state.barQuantities['ingredient:' + input.dataset.ingredientQuantity] = value; save(); renderAll(); });
  $('ingredientList').querySelectorAll('[data-ingredient-price]').forEach(input => input.onchange = () => { state.barPrices[input.dataset.ingredientPrice] = decimal(num(input.value, 0, 1000000), 2); save(); renderAll(); });
  $('ingredientList').querySelectorAll('[data-ingredient-reset]').forEach(button => button.onclick = () => { delete state.barQuantities['ingredient:' + button.dataset.ingredientReset]; save(); renderAll(); });
  $('bottleGrid').innerHTML = ingredientShopping.map(row => (
    '<div class="bottle"><span>' + esc(row.name) + '</span><b>' + row.quantity + '×</b><small>' + esc(row.equivalence) + ' · ' + bottle(row.name) + ' ml</small></div>'
  )).join('');
}

function renderEventBrief() {
  const root = $('eventBrief');
  if (!root) return;
  root.innerHTML =
    '<label>Nome evento<input data-event-meta="title" maxlength="100" placeholder="es. Grigliata di sabato" value="' + esc(state.event.title) + '"></label>' +
    '<label>Data<input data-event-meta="date" type="date" value="' + esc(state.event.date) + '"></label>' +
    '<label>Paese dell’evento<select data-event-meta="country">' + EVENT_COUNTRIES.map(([id, name]) => '<option value="' + id + '"' + (state.event.country === id ? ' selected' : '') + '>' + esc(name) + '</option>').join('') + '</select><small>Per ora i prezzi sono solo in euro e non si adattano al paese.</small></label>' +
    '<label>Luogo indicativo · facoltativo<input data-event-meta="location" maxlength="120" placeholder="es. Terrazza, Milano" value="' + esc(state.event.location) + '"></label>' +
    '<label>Indirizzo per la mappa · facoltativo<input data-event-meta="mapQuery" maxlength="240" placeholder="Cerca un indirizzo o luogo" value="' + esc(state.event.mapQuery || '') + '"></label>' +
    '<label>Budget obiettivo (€) · facoltativo<input data-event-meta="budget" type="number" min="0" max="1000000" step="0.01" value="' + num(state.event.budget) + '"></label>' +
    '<label class="event-notes">Note organizzative · facoltative<textarea data-event-meta="notes" maxlength="1000" placeholder="Orari, contatti, promemoria…">' + esc(state.event.notes) + '</textarea></label>';
  root.querySelectorAll('[data-event-meta]').forEach(input => {
    input.onchange = () => updateEventMeta(input.dataset.eventMeta, input.value);
  });
  const currency = state.event.displayCurrency || 'EUR';
  const rate = state.event.exchangeRates?.[currency];
  const suggestedCurrency = { GB: 'GBP', CH: 'CHF', US: 'USD' }[state.event.country];
  const currencyPanel = document.createElement('details'); currencyPanel.className = 'event-currency'; currencyPanel.open = currency !== 'EUR';
  currencyPanel.innerHTML = '<summary>🌍 Equivalente indicativo in altra valuta · facoltativo</summary><p class="hint">Prezzi e budget restano in euro. Puoi visualizzare un equivalente usando un tuo tasso: non è un prezzo locale né un cambio aggiornato automaticamente.</p><label>Valuta di confronto<select data-display-currency>' + [['EUR','Solo euro'],['GBP','Sterlina britannica · GBP'],['CHF','Franco svizzero · CHF'],['USD','Dollaro statunitense · USD']].map(([id, label]) => '<option value="' + id + '"' + (currency === id ? ' selected' : '') + '>' + esc(label) + '</option>').join('') + '</select></label>' + (currency === 'EUR' ? '' : '<label>Quante unità ' + currency + ' per 1 euro?<input type="number" min="0.000001" max="100000" step="any" data-exchange-rate value="' + (rate?.rate || '') + '" placeholder="Inserisci il tuo tasso"></label><label>Data del tasso · facoltativa<input type="date" data-exchange-date value="' + esc(rate?.asOf || '') + '"></label>');
  if (suggestedCurrency && suggestedCurrency !== currency) {
    currencyPanel.open = true;
    currencyPanel.insertAdjacentHTML('beforeend', '<button class="btn" type="button" data-use-market-currency>Usa ' + suggestedCurrency + ' come valuta di confronto</button>');
    currencyPanel.querySelector('[data-use-market-currency]').onclick = () => {
      state.event.displayCurrency = suggestedCurrency;
      save();
      renderAll();
      document.querySelector('[data-exchange-rate]')?.focus();
    };
  }
  root.appendChild(currencyPanel);
  currencyPanel.querySelector('[data-display-currency]').onchange = event => { state.event.displayCurrency = event.target.value; save(); renderAll(); };
  currencyPanel.querySelector('[data-exchange-rate]')?.addEventListener('change', event => { const raw = event.target.value.trim(); const value = Number(raw); if (!raw) delete state.event.exchangeRates[currency]; else if (!Number.isFinite(value) || value <= 0 || value > 100000) { toast('⚠️ Inserisci un tasso positivo valido'); renderEventBrief(); return; } else state.event.exchangeRates[currency] = {rate:value, asOf:state.event.exchangeRates[currency]?.asOf || ''}; save(); renderAll(); });
  currencyPanel.querySelector('[data-exchange-date]')?.addEventListener('change', event => { if (!state.event.exchangeRates[currency]) { toast('Inserisci prima il tasso'); event.target.value = ''; return; } state.event.exchangeRates[currency].asOf = event.target.value; save(); renderPlan(); });
  const placesKey = document.querySelector('meta[name="festapp-google-maps-key"]')?.content.trim();
  if (placesKey) {
    const search = document.createElement('div'); search.className = 'event-map';
    search.innerHTML = '<button class="btn" type="button" data-enable-places>Cerca con suggerimenti Google</button><p class="hint">Attivando la ricerca, ciò che digiti viene inviato a Google. Puoi sempre inserire un luogo manualmente.</p><div data-places-widget></div>';
    root.appendChild(search);
    search.querySelector('[data-enable-places]').onclick = async event => {
      const button = event.currentTarget; button.disabled = true;
      try {
        const { PlaceAutocompleteElement } = await loadPlacesLibrary(placesKey);
        const widget = new PlaceAutocompleteElement();
        widget.setAttribute('aria-label', 'Cerca un luogo con Google');
        search.querySelector('[data-places-widget]').appendChild(widget);
        widget.addEventListener('gmp-select', async ({ placePrediction }) => {
          try {
            const place = placePrediction.toPlace();
            await place.fetchFields({ fields: ['displayName', 'formattedAddress'] });
            const name = place.displayName || ''; const address = place.formattedAddress || '';
            const query = [name, address].filter(Boolean).join(', ');
            if (!query) throw new Error('Luogo senza indirizzo');
            updateEventMeta('mapQuery', query);
            toast('✓ Luogo aggiunto: controlla il punto sulla mappa');
          } catch (_) { toast('⚠️ Impossibile ottenere il luogo: inseriscilo manualmente'); }
        });
        button.remove();
      } catch (_) { button.disabled = false; toast('⚠️ Suggerimenti non disponibili: usa il campo manuale'); }
    };
  }
  {
    const query = encodeURIComponent((state.event.mapQuery || '').trim());
    const mapUrl = eventMapUrl(state.event.mapQuery);
    const map = document.createElement('div');
    map.className = 'event-map';
    map.innerHTML = '<div class="actions">' + (query ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(mapUrl) + '">Apri su Maps ↗</a><button type="button" class="btn" data-copy-map>Copia posizione</button>' : '') + '<button type="button" class="btn" data-show-map>Mostra mappa</button></div><p class="hint" data-map-message>' + (query ? 'Mostra la posizione indicata sulla mappa.' : 'Per visualizzare la mappa, inserisci prima un indirizzo o un luogo preciso nel campo dedicato.') + '</p><div data-map-preview></div>';
    root.appendChild(map);
    const copyButton = map.querySelector('[data-copy-map]');
    if (copyButton) copyButton.onclick = async () => { try { await navigator.clipboard.writeText(mapUrl); toast('✓ Link posizione copiato'); } catch (_) { toast('⚠️ Copia non disponibile: apri Maps e copia il link'); } };
    map.querySelector('[data-show-map]').onclick = () => { if (!query) { map.querySelector('[data-map-message]').textContent = 'Inserisci prima un indirizzo o un luogo preciso nel campo dedicato.'; return; } map.querySelector('[data-map-preview]').innerHTML = '<iframe title="Mappa del luogo" loading="lazy" referrerpolicy="no-referrer" src="https://maps.google.com/maps?q=' + query + '&amp;output=embed"></iframe>'; };
  }
}

function renderPlan() {
  const phases = {days:'Qualche giorno prima',eve:'Il giorno prima',day:'Il giorno stesso',after:'Dopo la festa'};
  const progressItems = preparationItems();
  const suggested = progressItems.filter(item => item.id);
  $('preparationList').innerHTML = Object.entries(phases).map(([phase, label]) => '<section class="task-phase"><h3 tabindex="-1" id="prep-phase-' + phase + '">' + esc(label) + '</h3>' + suggested.filter(item => item.phase === phase).map(item =>
    '<label class="task-row"><input type="checkbox" data-preparation="' + esc(item.id) + '"' +
    (item.done ? ' checked' : '') + '><span>' + esc(item.text) +
    (item.id.startsWith('type-') ? ' · suggerito per ' + esc(currentEventType().label) : '') + '</span></label>'
  ).join('') + state.customPreparation.map((item, index) => item.phase !== phase ? '' : '<div class="custom-task"><label class="task-row"><input type="checkbox" data-custom-check="' + index + '"' + (item.done ? ' checked' : '') + '><span class="sr-only">Completata</span></label><input aria-label="Modifica attività" maxlength="160" data-custom-text="' + index + '" value="' + esc(item.text) + '"><select aria-label="Quando" data-custom-phase="' + index + '">' + Object.entries(phases).map(([key, name]) => '<option value="' + key + '"' + (key === phase ? ' selected' : '') + '>' + esc(name) + '</option>').join('') + '</select><button type="button" class="btn" data-custom-delete="' + index + '" aria-label="Elimina ' + esc(item.text) + '">×</button></div>').join('') + '</section>').join('');
  const taskTotal = progressItems.length;
  const taskDone = progressItems.filter(item => item.done).length;
  const date = state.event.date ? new Date(state.event.date + 'T12:00:00') : null;
  const dates = suggestedPreparationDates(state.event.date);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const phaseKeys = Object.keys(phases);
  const overdueItems = progressItems.filter(item => {
    const due = state.preparationDates[item.phase] || dates[phaseKeys.indexOf(item.phase)];
    return !item.done && due && new Date(due + 'T12:00:00') < today;
  });
  const overdueTasks = overdueItems.length;
  // Confronta i giorni di calendario anche quando cambia l’ora legale.
  const dayIndex = day => Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000;
  const daysUntil = dates.length ? dayIndex(date) - dayIndex(today) : null;
  let dateNote = 'Aggiungi una data alla scheda evento per vedere i giorni suggeriti.';
  if (daysUntil === 0) dateNote = 'L’evento è oggi. Controlla cosa resta da fare.';
  else if (daysUntil === 1) dateNote = 'L’evento è domani. Le date dei preparativi sono modificabili.';
  else if (daysUntil > 1) dateNote = 'Mancano ' + daysUntil + ' giorni all’evento. Le date dei preparativi sono modificabili.';
  else if (daysUntil < 0) dateNote = 'La data dell’evento è trascorsa. Puoi usare la scaletta come promemoria.';
  $('preparationProgress').innerHTML = '<div class="preparation-progress"><b>' + taskDone + ' di ' + taskTotal + ' completate</b><progress max="' + taskTotal + '" value="' + taskDone + '" aria-label="Avanzamento preparativi"></progress></div><div class="prep-timeline">' + ['Preparazione', 'Vigilia', 'Festa', 'Dopo'].map((label, index) => { const phase = Object.keys(phases)[index]; const chosen = state.preparationDates[phase] || dates[index] || ''; const overdue = overdueItems.filter(item => item.phase === phase).length; const items = progressItems.filter(item => item.phase === phase); const done = items.filter(item => item.done).length; const pending = items.length - done; const isToday = chosen && dayIndex(new Date(chosen + 'T12:00:00')) === dayIndex(today); return '<div class="' + (overdue ? 'phase-overdue' : isToday ? 'phase-today' : '') + '"><label><b>' + esc(label) + '</b><input type="date" aria-label="Data ' + esc(label) + '" data-preparation-date="' + phase + '" value="' + esc(chosen) + '"></label><span>' + (state.preparationDates[phase] ? 'Data personalizzata' : (chosen ? 'Data suggerita' : 'Data da definire')) + '</span>' + (items.length ? '<progress max="' + items.length + '" value="' + done + '" aria-label="Avanzamento ' + esc(label) + '"></progress>' : '') + (pending ? '<small>' + pending + ' da fare' + (overdue ? ' · data trascorsa' : isToday ? ' · oggi' : '') + '</small>' : '') + (items.length ? '<button type="button" class="btn" data-preparation-jump="' + phase + '">Vai alle attività</button>' : '') + (state.preparationDates[phase] ? '<button type="button" class="btn" data-preparation-date-reset="' + phase + '">Usa suggerimento</button>' : '') + '</div>'; }).join('') + '</div><p class="hint">' + esc(dateNote) + ' Cambiare una data riguarda tutta la fase.</p>';
  $('preparationProgress').querySelectorAll('[data-preparation-jump]').forEach(button => button.onclick = () => {
    const title = $('prep-phase-' + button.dataset.preparationJump);
    title?.focus({ preventScroll: true });
    title?.scrollIntoView({ behavior: motionBehavior(), block: 'center' });
  });
  $('preparationProgress').querySelectorAll('[data-preparation-date]').forEach(input => input.onchange = () => { if (input.value) state.preparationDates[input.dataset.preparationDate] = input.value; else delete state.preparationDates[input.dataset.preparationDate]; save(); renderAll(); });
  $('preparationProgress').querySelectorAll('[data-preparation-date-reset]').forEach(button => button.onclick = () => { delete state.preparationDates[button.dataset.preparationDateReset]; save(); renderAll(); });
  const savePreparationCheck = (input, selector) => {
    const focused = document.activeElement === input;
    save();
    renderAll();
    if (focused) $('preparationList').querySelector(selector)?.focus({ preventScroll: true });
  };
  $('preparationList').querySelectorAll('[data-preparation]').forEach(input => input.onchange = () => {
    const id = input.dataset.preparation;
    state.preparation[id] = input.checked;
    savePreparationCheck(input, '[data-preparation="' + id + '"]');
  });
  const custom = $('preparationList');
  const form = document.createElement('div');
  form.className = 'task-form';
  form.innerHTML = '<label>Nuova attività<input id="newTaskText" maxlength="160" placeholder="Es. Preparare la playlist"></label><label>Quando<select id="newTaskPhase"><option value="days">Qualche giorno prima</option><option value="eve">Il giorno prima</option><option value="day">Il giorno stesso</option><option value="after">Dopo la festa</option></select></label><button type="button" class="btn warm" id="addTask">＋ Aggiungi</button>';
  custom.appendChild(form);
  custom.querySelectorAll('[data-custom-check]').forEach(input => input.onchange = () => {
    const index = Number(input.dataset.customCheck);
    state.customPreparation[index].done = input.checked;
    savePreparationCheck(input, '[data-custom-check="' + index + '"]');
  });
  custom.querySelectorAll('[data-custom-text]').forEach(input => input.onchange = () => { if (input.value.trim()) state.customPreparation[Number(input.dataset.customText)].text = input.value.trim().slice(0, 160); save(); renderAll(); });
  custom.querySelectorAll('[data-custom-phase]').forEach(input => input.onchange = () => { state.customPreparation[Number(input.dataset.customPhase)].phase = input.value; save(); renderAll(); });
  custom.querySelectorAll('[data-custom-delete]').forEach(button => button.onclick = () => { state.customPreparation.splice(Number(button.dataset.customDelete), 1); save(); renderAll(); });
  $('addTask').onclick = () => { const text = $('newTaskText').value.trim(); if (!text || state.customPreparation.length >= 100) return; state.customPreparation.push({text: text.slice(0, 160), phase: $('newTaskPhase').value, done: false}); save(); renderAll(); };
  const checks = planChecks();
  const pendingTasks = taskTotal - taskDone;
  const remainingRows = currentShoppingRows().filter(row => !row.acquired);
  const dateAction = state.event.date ? '' : '<small><button class="btn" type="button" data-plan-date>Imposta data</button></small>';
  const mapUrl = eventMapUrl(state.event.mapQuery);
  const mapAction = mapUrl
    ? '<small><a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(mapUrl) + '">Apri su Maps ↗</a></small>'
    : '';
  $('dayBrief').innerHTML = '<div class="day-brief-grid"><div><span>Quando e dove</span><b>' + esc([formatEventDate(state.event.date) || 'Data da definire', state.event.location || state.event.mapQuery || 'Luogo da definire'].join(' · ')) + '</b>' + mapAction + dateAction + '</div><div><span>Ospiti pianificati</span><b>' + planningParticipants().length + '</b></div><div><span>Menu e bar</span><b>' + selectedFoodRecipes(true).length + ' ricette Food</b><small>' + esc(barMenuNames().join(' · ') || 'Bevande da definire') + '</small></div><div><span>Ancora da fare</span><b>' + remainingRows.length + ' voci spesa · ' + pendingTasks + ' attività</b>' + (overdueTasks ? '<small>' + overdueTasks + ' con data già trascorsa</small>' : '') + '<small class="actions"><button type="button" class="btn" data-plan-shopping>Apri spesa</button><button type="button" class="btn" data-plan-tasks>Vai ai preparativi</button></small></div></div>';
  $('dayBrief').querySelector('[data-plan-date]')?.addEventListener('click', () => {
    showView('event');
    selectEventPanel('details');
    document.querySelector('[data-event-meta="date"]')?.focus();
  });
  $('dayBrief').querySelector('[data-plan-shopping]').onclick = () => showView('shopping');
  $('dayBrief').querySelector('[data-plan-tasks]').onclick = () => {
    const title = $('preparationProgress').parentElement.querySelector('h2');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    title.scrollIntoView({ behavior: motionBehavior(), block: 'center' });
  };
  $('planCheckMeta').textContent = checks.length ? checks.length + ' segnali' : 'Tutto in ordine';
  $('planChecks').innerHTML = checks.length ? checks.map(check =>
    '<div class="plan-check ' + esc(check.level) + '"><span>' + (check.level === 'good' ? '✓' : check.level === 'warn' ? '!' : 'i') + '</span><p>' + esc(check.text) + (check.action ? ' <button class="btn" type="button" data-check-view="' + esc(check.view) + '" data-check-target="' + esc(check.target || '') + '">' + esc(check.action) + '</button>' : '') + '</p></div>'
  ).join('') : '<div class="empty">✓ Nessuna anomalia rilevata nel piano attuale.</div>';
  $('planChecks').querySelectorAll('[data-check-view]').forEach(button => button.onclick = () => { showView(button.dataset.checkView); if (button.dataset.checkView === 'event') selectEventPanel(button.dataset.checkTarget === 'guests' ? 'guests' : 'details'); if (button.dataset.checkView === 'drinks') selectBarPanel(button.dataset.checkTarget === 'barCocktails' ? 'cocktails' : 'mix'); if (button.dataset.checkTarget) $(button.dataset.checkTarget)?.scrollIntoView({ behavior: motionBehavior(), block: 'start' }); });
  const budget = num(state.event.budget);
  const difference = budgetDifference();
  const missingPrices = missingPriceCount();
  const missingBar = missingBarCategories();
  const partialEstimate = missingPrices > 0 || missingBar.length > 0;
  const estimateGaps = [missingPrices ? missingPrices + ' voci senza prezzo' : '', missingBar.length ? 'Bar non ancora completo: ' + missingBar.join(', ') : ''].filter(Boolean).join(' · ');
  const foreign = foreignEstimate(shoppingCost());
  $('budgetSummary').innerHTML =
    (budget ? '<div class="budget-meter"><span>' + (partialEstimate ? 'Stima parziale' : 'Stima') + ' rispetto al budget: ' + Math.round(shoppingCost() / budget * 100) + '%</span><progress max="100" value="' + Math.min(100, Math.round(shoppingCost() / budget * 100)) + '" aria-label="Percentuale stimata del budget"></progress></div>' : '') +
    '<div><span>Stimato' + (partialEstimate ? ' · parziale' : '') + '</span><b>' + euro(shoppingCost()) + '</b>' + (estimateGaps ? '<small>' + esc(estimateGaps) + '</small>' : '') + '</div>' +
    (state.event.actualCost == null ? '' : '<div><span>Spesa effettiva</span><b>' + euro(state.event.actualCost) + '</b><small>Differenza dalla stima: ' + (state.event.actualCost - shoppingCost() >= 0 ? '+' : '−') + euro(Math.abs(state.event.actualCost - shoppingCost())) + '</small></div>') +
    (foreign ? '<div><span>Equivalente indicativo' + (partialEstimate ? ' · parziale' : '') + '</span><b>' + esc(foreign) + '</b><small>Tasso inserito manualmente' + (state.event.exchangeRates[state.event.displayCurrency].asOf ? ' · ' + esc(state.event.exchangeRates[state.event.displayCurrency].asOf) : ' · data non indicata') + '; non è un prezzo locale.</small></div>' : '') +
    '<div><span>Per ospite' + (partialEstimate ? ' · parziale' : '') + '</span><b>' + costPerPlanningGuestLabel() + '</b><small>' + (planningParticipants().length ? planningParticipants().length + ' nei calcoli' : 'Aggiungi ospiti ai calcoli') + '</small></div>' +
    '<div><span>' + (budget ? (difference >= 0 ? (partialEstimate ? 'Margine provvisorio' : 'Margine stimato') : (partialEstimate ? 'Oltre budget almeno' : 'Oltre budget stimato')) : 'Budget obiettivo') + '</span><b class="' + (budget && difference < 0 ? 'negative' : '') + '">' + (budget ? euro(Math.abs(difference)) : '—') + '</b><small>' + (budget ? 'su ' + euro(budget) + (partialEstimate ? ' · stima incompleta' : '') : 'Impostalo nella scheda evento') + '</small></div>';

  const rows = allShoppingRows();
  const actions = [['none', 'Nessuna azione'], ['keep', 'Conserva'], ['freeze', 'Congela'], ['share', 'Condividi'], ['donate', 'Dona']];
  $('leftoversList').innerHTML = rows.length ? rows.map(row => {
    const key = row.origin + ':' + row.id;
    const saved = state.leftovers[key] || { action: 'none', note: '' };
    return '<div class="leftover-row"><div><b>' + esc(row.name) + '</b><small>' + esc(row.category) + ' · ' + fmt(row.quantity, 3) + ' ' + esc(row.unit) + '</small></div><select data-leftover-action="' + esc(key) + '" aria-label="Azione avanzi per ' + esc(row.name) + '">' + actions.map(([id, label]) => '<option value="' + id + '"' + (saved.action === id ? ' selected' : '') + '>' + label + '</option>').join('') + '</select><input data-leftover-note="' + esc(key) + '" maxlength="240" placeholder="Nota facoltativa" value="' + esc(saved.note) + '"></div>';
  }).join('') : '<div class="empty">Aggiungi prodotti o ricette per pianificare gli avanzi.</div>';
  $('leftoversList').querySelectorAll('[data-leftover-action]').forEach(input => input.onchange = () => updateLeftover(input.dataset.leftoverAction, { action: input.value }));
  $('leftoversList').querySelectorAll('[data-leftover-note]').forEach(input => input.onchange = () => updateLeftover(input.dataset.leftoverNote, { note: input.value }));

  renderEventLibrary();
}

function renderEventLibrary() {
  const query = normalizeSearch($('librarySearch').value.trim());
  const kind = $('libraryKind').value;

  const library = eventLibraryItems().filter(record => {
    const event = record.state.event;
    if (kind !== 'all' && (kind === 'template') !== Boolean(event?.isTemplate)) return false;
    const type = EVENT_TYPE_BY_ID[record.state.food?.eventType];
    return [event?.title, event?.location, event?.mapQuery, event?.date, formatEventDate(event?.date), type?.label]
      .some(value => normalizeSearch(String(value || '')).includes(query));
  });
  $('eventLibrary').innerHTML = library.length ? library.map(record => {
    const meta = record.state.event || {};
    const active = record.id === state.event.id;
    const type = EVENT_TYPE_BY_ID[record.state.food?.eventType];
    const subtitle = [meta.isTemplate ? 'Template' : '', type?.label,
      formatEventDate(meta.date) || 'Senza data', meta.location || meta.mapQuery].filter(Boolean).join(' · ');

    return '<article class="library-item' + (active ? ' active' : '') + '"><div><b>' + esc(meta.title || 'Evento senza nome') + '</b><small>' + esc(subtitle) + '</small></div><div class="inline">' +
      (active ? '<span class="badge cyan">Aperto</span>' : '<button class="btn" type="button" data-open-event="' + esc(record.id) + '">Apri</button>') +
      (meta.isTemplate ? '<button class="btn" type="button" data-use-template="' + esc(record.id) + '">Usa</button>' : '') + '</div></article>';
  }).join('') : '<div class="empty">' + (query || kind !== 'all' ? 'Nessuna corrispondenza. <button class="btn" type="button" data-reset-library>Mostra tutta la libreria</button>' : 'La libreria si popola quando salvi o duplichi un evento.') + '</div>';
  $('eventLibrary').querySelector('[data-reset-library]')?.addEventListener('click', () => {
    $('librarySearch').value = '';
    $('libraryKind').value = 'all';
    renderEventLibrary();
    $('librarySearch').focus();
  });
  $('eventLibrary').querySelectorAll('[data-open-event]').forEach(button => button.onclick = () => openStoredEvent(button.dataset.openEvent));
  $('eventLibrary').querySelectorAll('[data-use-template]').forEach(button => button.onclick = () => createEventFromTemplate(button.dataset.useTemplate));
}

const closedShoppingCategories = new Map();
const shoppingCategoryIcons = { 'Carne':'🥩', 'Pesce':'🐟', 'Contorni':'🥬', 'Frutta':'🍓', 'Antipasti':'🫒', 'Pane':'🥖', 'Dolci':'🍰', 'Formaggi':'🧀', 'Salumi':'🥓', 'Bevande':'🥤', 'Ingredienti bar':'🍸', 'Dispensa':'🥫', 'Salse':'🥣', 'Legumi':'🫘', 'Primi':'🍝', 'Uova':'🥚', 'Ghiaccio':'🧊', 'Varie':'🧺' };
function renderFieldShopping() {
  const rows = currentShoppingRows();
  const remaining = rows.filter(row => !row.acquired);
  $('fieldCheckAllBtn').disabled = remaining.length === 0;
  const done = rows.length - remaining.length;
  const percent = rows.length ? Math.round(done / rows.length * 100) : 0;
  $('fieldProgress').innerHTML = '<div><b>Avanzamento spesa</b><span>' + done + ' / ' + rows.length + ' voci · ' + percent + '%</span></div><progress max="100" value="' + percent + '" aria-label="Avanzamento spesa"></progress>';
  const categoryCount = new Set(remaining.map(row => row.category)).size;
  const remainingCost = remaining.reduce((sum, row) => sum + row.quantity * row.price, 0);
  const missingPrice = remaining.filter(rowHasMissingPrice).length;
  const missingBar = missingBarCategories().length;
  const shared = sharedBarIngredients(rows);
  const sharedFood = sharedFoodBarIngredients(rows);
  $('fieldShoppingSummary').innerHTML = '<b>' + remaining.length + ' voci da completare</b><span>' + categoryCount + ' categorie · ' + euro(remainingCost) + ' stimati' + (missingPrice ? ' · stima parziale: ' + missingPrice + ' senza prezzo' : '') + (missingBar ? ' · attenzione: ' + missingBar + ' categorie o ricette Bar previste non sono ancora in lista' : '') + '</span>' + (shared.length ? '<small>🛒 ' + esc(shared.join(', ')) + ' compare sia come bevanda sia negli ingredienti cocktail. Le quantità sono separate: considera entrambi i fabbisogni quando acquisti.</small>' : '') + (sharedFood.length ? '<small>🍽️🍹 ' + esc(sharedFood.join(', ')) + ' compare sia nel Food sia nel Bar: le righe restano separate e possono usare unità diverse. Verifica che si tratti dello stesso prodotto.</small>' : '');
  if (sharedFood.length) {
    $('fieldShoppingSummary').insertAdjacentHTML('beforeend', '<details><summary>Confronta le quantità Food e Bar</summary>' + sharedFoodBarDetails(rows).map(group => '<p><b>' + esc(group.name) + '</b><br>' + [...group.food.map(row => ({...row, sourceLabel: 'Food'})), ...group.bar.map(row => ({...row, sourceLabel: 'Bar'}))].map(row => esc(row.sourceLabel) + ': ' + fmt(row.quantity, 3) + ' ' + esc(row.unit) + (row.acquired ? ' · acquistato' : ' · da comprare')).join('<br>') + (group.liters === null ? '' : '<br>Volume totale se è lo stesso prodotto: ' + fmt(group.liters, 3) + ' L · da comprare: ' + fmt(group.remainingLiters, 3) + ' L') + '</p>').join('') + '<small>Controlla prodotto e unità: quantità, prezzi e spunte restano separati.</small></details>');
  }
  const country = state.event.country;
  const market = EVENT_COUNTRIES.find(([id]) => id === country)?.[1] || 'Altro paese';
  $('fieldShoppingSummary').insertAdjacentHTML('beforeend', '<small>Paese: ' + esc(market) + ' · Prezzi indicativi in euro, modificabili. La stima non usa prezzi locali.</small>');
  const equivalent = remaining.length && foreignEstimate(remainingCost);
  if (equivalent) {
    $('fieldShoppingSummary').insertAdjacentHTML('beforeend', '<small>Equivalente da acquistare' + (missingPrice || missingBar ? ' · stima parziale' : '') + ': ' + esc(equivalent) + ' · tasso manuale impostato nell’evento.</small>');
  }
  const search = $('fieldShoppingSearch');
  if (search.dataset.eventId !== state.event.id) {
    search.value = '';
    search.dataset.eventId = state.event.id;
  }
  const query = normalizeSearch(search.value.trim());
  const visibleRows = remaining.filter(row => normalizeSearch(row.name + ' ' + row.category).includes(query));
  search.oninput = renderFieldShopping;
  $('fieldShoppingMatches').textContent = query ? visibleRows.length + ' di ' + remaining.length + ' voci da comprare' : '';
  $('fieldCheckAllBtn').textContent = query ? '✓ Segna intera lista' : '✓ Segna tutto';


  const root = $('fieldShoppingList');
  if (!closedShoppingCategories.has(state.event.id)) closedShoppingCategories.set(state.event.id, new Set());
  const closed = closedShoppingCategories.get(state.event.id);
  root.innerHTML = visibleRows.length ? shoppingRowsByCategory(visibleRows).map(([category, rows]) => {
    return '<details class="field-category" data-shopping-category="' + esc(category) + '"' + (query || !closed.has(category) ? ' open' : '') + '><summary><span>' + esc((shoppingCategoryIcons[category] || '🧺') + ' ' + category) + '</span><b>' + rows.length + '</b></summary>' + rows.map(row =>
      '<label class="field-row"><input type="checkbox" data-field-origin="' + esc(row.origin) + '" data-field-id="' + esc(row.id) + '"><span class="field-check" aria-hidden="true">✓</span><span><b>' + esc(row.name) + '</b><small>' + fmt(row.quantity, 3) + ' ' + esc(row.unit) + (row.sourceBreakdown ? ' · ' + esc(row.sourceBreakdown) : '') + (row.price ? ' · ' + euro(row.quantity * row.price) : '') + (row.possibleConsolidatedQuantity != null ? ' · potrebbero bastare ' + row.possibleConsolidatedQuantity + ' confezioni riunendo i fabbisogni; la lista non cambia automaticamente' : '') + '</small></span></label>'
    ).join('') + '</details>';
  }).join('') : (remaining.length ? '<div class="empty">Nessun prodotto corrisponde alla ricerca. <button class="btn" type="button" data-clear-shopping-search>Azzera ricerca</button></div>' : '<div class="empty">✓ Nessuna voce da acquistare o preparare.</div>');
  root.querySelector('[data-clear-shopping-search]')?.addEventListener('click', () => {
    search.value = '';
    renderFieldShopping();
    search.focus();
  });
  root.querySelectorAll('[data-shopping-category]').forEach(section => section.addEventListener('toggle', () => { if (!section.isConnected || query) return; if (section.open) closed.delete(section.dataset.shoppingCategory); else closed.add(section.dataset.shoppingCategory); }));
  const completed = rows.filter(row => row.acquired);
  $('fieldCompletedCount').textContent = '(' + completed.length + ')';
  const completedRoot = $('fieldCompletedList');
  completedRoot.innerHTML = completed.length ? completed.map(row => '<label class="field-row acquired"><input type="checkbox" data-field-origin="' + esc(row.origin) + '" data-field-id="' + esc(row.id) + '" checked><span class="field-check" aria-hidden="true">✓</span><span><b>' + esc(row.name) + '</b><small>' + esc(row.category) + ' · ' + fmt(row.quantity, 3) + ' ' + esc(row.unit) + (row.origin === 'bar-group' ? ' · bevande e cocktail' : '') + '</small></span></label>').join('') : '<div class="empty">Nessun acquisto segnato.</div>';
  for (const list of [root, completedRoot]) {
    const inputs = [...list.querySelectorAll('[data-field-origin]')];
    inputs.forEach((input, index) => input.onchange = () => {
      const restoreFocus = document.activeElement === input;
      toggleFieldShopping(input.dataset.fieldOrigin, input.dataset.fieldId, input.checked);
      if (!restoreFocus) return;
      const remaining = [...list.querySelectorAll('[data-field-origin]')].filter(control => !control.closest('details:not([open])'));
      const next = remaining[Math.min(index, remaining.length - 1)];
      (next || (query ? search : $('copyShoppingBtn'))).focus({ preventScroll: true });
    });
  }
}

function renderOverview() {
  const eventSelect = $('eventSelect');
  const events = eventLibraryItems().filter(record => !record.state.event?.isTemplate);
  if (!events.some(record => record.id === state.event.id) && !state.event.isTemplate) events.unshift({id: state.event.id, state});
  eventSelect.innerHTML = events.map(record => '<option value="' + esc(record.id) + '"' + (record.id === state.event.id ? ' selected' : '') + '>' + esc((record.state.event.title || 'Evento senza nome') + (record.state.event.date ? ' · ' + record.state.event.date : '')) + '</option>').join('');
  if (state.event.isTemplate) eventSelect.insertAdjacentHTML('beforeend', '<option value="' + esc(state.event.id) + '" selected>' + esc(state.event.title || 'Template') + ' · template</option>');
  eventSelect.onchange = () => openStoredEvent(eventSelect.value);
  const ingredientRows = ingredients();
  const bottles = allShoppingRows().filter(row => row.origin === 'bar' && row.category === 'Ingredienti bar').reduce((sum, row) => sum + row.quantity, 0);
  $('ovGuests').textContent = state.participantMode === 'separate' ? grillers() + ' / ' + drinkers() : planningParticipants().length;
  $('ovCost').textContent = euro(shoppingCost());
  $('ovDrinks').textContent = fmt(totalDrinks());
  $('ovBottles').textContent = currentShoppingRows().filter(row => !row.acquired).length;
  $('heroTitle').textContent = state.event.title || 'Una bella serata inizia qui.';
  const next = planChecks().filter(check => check.level !== 'good');
  const action = nextPlanningAction();
  $('homeNext').innerHTML = '<button class="btn warm next-action" type="button">' + esc(action.label) + ' →</button>' + (next.length ? '<div class="next-list">' + next.slice(0, 3).map((check, index) => '<div class="next-item"><span class="next-number">' + String(index + 1).padStart(2, '0') + '</span><span>' + esc(check.text) + '</span></div>').join('') + '</div>' : '<div class="next-empty">✦ Tutto sotto controllo. Il tuo piano non presenta segnalazioni.</div>');
  $('homeNext').querySelector('.next-action').onclick = () => { showView(action.view); if (action.view === 'event') selectEventPanel(action.target === 'guests' ? 'guests' : 'details'); if (action.view === 'drinks') selectBarPanel(action.target === 'barCocktails' ? 'cocktails' : 'mix'); if (action.target) $(action.target)?.scrollIntoView({ behavior: motionBehavior(), block: 'center' }); };
}

function renderAll() {
  renderEventBrief();
  renderGuests();
  renderProfileEditor();
  renderEventType();
  renderFoodMenu();
  renderCatalog();
  renderProducts();
  renderShopping();
  renderDrinkMix();
  renderDrinks();
  renderMixer();
  renderDrinkResults();
  renderPlan();
  renderFieldShopping();
  renderOverview();
}
