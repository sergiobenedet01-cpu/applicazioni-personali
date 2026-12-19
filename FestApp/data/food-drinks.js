/* Configurazione centrale di Food & Drinks. I valori sono stime modificabili,
   non prescrizioni nutrizionali o di consumo. */
const FOOD_COURSES = {
  starter: { label: 'Antipasti e aperitivo', baseline: 25 },
  main: { label: 'Portate principali', baseline: 50 },
  side: { label: 'Contorni, pane e dessert', baseline: 25 }
};
const EVENT_SCHEMA = 6;
const ALLERGENS = ['Glutine','Crostacei','Uova','Pesce','Arachidi','Soia','Latte','Lattosio','Frutta a guscio','Sedano','Senape','Sesamo','Solfiti','Lupini','Molluschi'];

const FOOD_CATEGORIES = [
  ['appetizers', '🥨', 'Antipasti', 'starter'],
  ['aperitivo', '🫒', 'Aperitivo e finger food', 'starter'],
  ['firstCourses', '🍝', 'Primi', 'main'],
  ['meat', '🥩', 'Carne', 'main'],
  ['poultry', '🍗', 'Pollo e avicolo', 'main'],
  ['fish', '🐟', 'Pesce', 'main'],
  ['vegetarian', '🥗', 'Vegetariano', 'main'],
  ['vegan', '🌱', 'Vegano', 'main'],
  ['sides', '🥦', 'Contorni', 'side'],
  ['breadSauces', '🥖', 'Pane e salse', 'side'],
  ['cheeseColdCuts', '🧀', 'Formaggi e salumi', 'starter'],
  ['dessert', '🍰', 'Dessert', 'side'],
  ['fruit', '🍓', 'Frutta', 'side']
].map(([id, icon, label, course]) => ({ id, icon, label, course }));

const FOOD_CATEGORY_BY_ID = Object.fromEntries(FOOD_CATEGORIES.map(category => [category.id, category]));
const LEGACY_PRODUCT_CATEGORY = {
  Carne: 'meat', Antipasti: 'appetizers', Contorni: 'sides', Pane: 'breadSauces',
  Salse: 'breadSauces', Dolci: 'dessert', Ghiaccio: 'sides',
  'Materiale usa e getta': 'sides', Varie: 'sides'
};

const DEFAULT_FOOD_PROFILES = {
  none: { icon: '🚫', label: 'Non partecipa', total: 0, courseMix: { starter: 34, main: 33, side: 33 }, excludedCategories: [] },
  light: { icon: '🥗', label: 'Leggero', total: 0.7, courseMix: { starter: 30, main: 40, side: 30 }, excludedCategories: [] },
  normal: { icon: '🔥', label: 'Normale', total: 1, courseMix: { starter: 25, main: 50, side: 25 }, excludedCategories: [] },
  heavy: { icon: '🍖', label: 'Abbondante', total: 1.35, courseMix: { starter: 20, main: 60, side: 20 }, excludedCategories: [] },
  vegetarian: { icon: '🌱', label: 'Vegetariano', total: 1, courseMix: { starter: 25, main: 45, side: 30 }, excludedCategories: ['meat', 'poultry', 'fish'] },
  vegan: { icon: '🌿', label: 'Vegano', total: 1, courseMix: { starter: 30, main: 40, side: 30 }, excludedCategories: ['meat', 'poultry', 'fish', 'cheeseColdCuts'] }
};

const DRINK_MIX_CATEGORIES = [
  { id: 'nonAlcoholic', icon: '💧', label: 'Analcolici', responsible: 'Acqua e opzioni analcoliche restano sempre disponibili.' },
  { id: 'beer', icon: '🍺', label: 'Birra' },
  { id: 'wine', icon: '🍷', label: 'Vino' },
  { id: 'cocktail', icon: '🍸', label: 'Cocktail' },
  { id: 'other', icon: '✨', label: 'Altri alcolici' }
];
const DRINK_MIX_IDS = DRINK_MIX_CATEGORIES.map(category => category.id);
const BAR_SERVINGS = {
  nonAlcoholic: { label: 'Analcolici assortiti', serving: 250, package: 1500 },
  beer: { label: 'Birra', serving: 330, package: 330 },
  wine: { label: 'Vino', serving: 150, package: 750 },
  other: { label: 'Altri alcolici', serving: 40, package: 700 }
};
const BAR_PRODUCT_PRESETS = {
  nonAlcoholic: ['Acqua naturale','Acqua frizzante','Cola','Cola senza zuccheri','Limonata','Aranciata','Gassosa','Chinotto','Tè freddo al limone','Tè freddo alla pesca','Succo d’arancia','Succo di mela','Succo di frutta assortito','Acqua tonica','Acqua tonica senza zuccheri','Ginger beer analcolica','Birra analcolica','Kombucha'],
  beer: ['Birra chiara','Birra lager','Birra pilsner','Birra weiss','Birra IPA','Birra ambrata','Birra rossa','Birra scura','Birra analcolica','Birra senza glutine','Birra artigianale'],
  wine: ['Vino bianco','Vino rosso','Vino rosato','Vino frizzante','Prosecco','Spumante','Champagne','Bollicine analcoliche'],
  other: ['Gin','Vodka','Rum bianco','Rum scuro','Tequila','Whisky','Bourbon','Amaro','Vermouth','Limoncello','Grappa','Sidro alcolico','Spritz pronto']
};

const DEFAULT_DRINK_PROFILES = {
  none: { icon: '🚫', label: 'Non partecipa al Bar', total: 0, legacyMultiplier: 0, categoryMix: { nonAlcoholic: 100, beer: 0, wine: 0, cocktail: 0, other: 0 } },
  light: { icon: '🍋', label: 'Leggero', total: 2, legacyMultiplier: 0.65, categoryMix: { nonAlcoholic: 50, beer: 25, wine: 15, cocktail: 10, other: 0 } },
  alcoholFree: { icon: '🧃', label: 'Solo analcolici', total: 3, legacyMultiplier: 0.75, categoryMix: { nonAlcoholic: 100, beer: 0, wine: 0, cocktail: 0, other: 0 } },
  moderate: { icon: '🍸', label: 'Moderato', total: 4, legacyMultiplier: 1, categoryMix: { nonAlcoholic: 30, beer: 30, wine: 20, cocktail: 20, other: 0 } },
  heavy: { icon: '🥃', label: 'Bevitore', total: 7, legacyMultiplier: 1.5, categoryMix: { nonAlcoholic: 20, beer: 35, wine: 20, cocktail: 20, other: 5 } }
  ,fit: { icon: '🍋', label: 'Leggero e zero zuccheri', total: 3, legacyMultiplier: 0.8, categoryMix: { nonAlcoholic: 55, beer: 5, wine: 15, cocktail: 25, other: 0 } }
};

/* Tuple compatibili con i controlli precedenti; i coefficienti vivono sopra. */
const GRILL_PROFILE = Object.fromEntries(Object.entries(DEFAULT_FOOD_PROFILES).map(([id, profile]) => [id, [profile.icon, profile.label, profile.total]]));
const DRINK_PROFILE = Object.fromEntries(Object.entries(DEFAULT_DRINK_PROFILES).map(([id, profile]) => [id, [profile.icon, profile.label, profile.legacyMultiplier]]));

const EVENT_TYPES = [
  { id: 'barbecue', icon: '🔥', label: 'Grigliata', description: 'Carni, opzioni vegetali, contorni e tavola condivisa.', categories: ['appetizers', 'meat', 'poultry', 'vegetarian', 'sides', 'breadSauces', 'dessert'] },
  { id: 'elegantDinner', icon: '🍽️', label: 'Cena elegante', description: 'Portate ordinate, primi, secondi e dessert.', categories: ['appetizers', 'firstCourses', 'meat', 'fish', 'vegetarian', 'sides', 'dessert', 'fruit'] },
  { id: 'apericena', icon: '🥂', label: 'Apericena', description: 'Finger food, taglieri, focacce e piccoli dessert.', categories: ['aperitivo', 'appetizers', 'vegetarian', 'vegan', 'cheeseColdCuts', 'breadSauces', 'dessert', 'fruit'] },
  { id: 'informalDinner', icon: '🍲', label: 'Pranzo o cena informale', description: 'Menu semplice, flessibile e conviviale.', categories: ['appetizers', 'firstCourses', 'meat', 'poultry', 'vegetarian', 'sides', 'breadSauces', 'dessert'] },
  { id: 'buffet', icon: '🍱', label: 'Buffet', description: 'Scelte modulari e facili da servire in autonomia.', categories: ['aperitivo', 'appetizers', 'firstCourses', 'meat', 'fish', 'vegetarian', 'vegan', 'sides', 'cheeseColdCuts', 'dessert', 'fruit'] },
  { id: 'summer', icon: '☀️', label: 'Cena estiva', description: 'Piatti freschi, colori e una tavola all’aperto.', categories: ['appetizers','firstCourses','fish','vegetarian','vegan','sides','dessert','fruit'] },
  { id: 'winter', icon: '❄️', label: 'Cena invernale', description: 'Una serata raccolta con piatti caldi e conviviali.', categories: ['appetizers','firstCourses','meat','poultry','vegetarian','sides','dessert'] },
  { id: 'drinksParty', icon: '🍹', label: 'Festa drink', description: 'Bevande protagoniste, con qualche snack facoltativo.', categories: ['aperitivo','appetizers','fruit'] },
  { id: 'beach', icon: '🏖️', label: 'Aperitivo in spiaggia', description: 'Drink, frutta e proposte pratiche da condividere.', categories: ['aperitivo','appetizers','vegan','fruit'] }
];
const EVENT_TYPE_GROUPS = [
  ['shared', '🔥 Occasioni conviviali'], ['lunch', '☀️ Pranzi'], ['dinner', '🌙 Cene'], ['theme', '🌍 Serate a tema'], ['drinks', '🥂 Aperitivi e drink']
];
const EVENT_GROUP_BY_ID = { barbecue:'shared', buffet:'shared', informalDinner:'shared', elegantDinner:'dinner', summer:'dinner', winter:'dinner', apericena:'drinks', drinksParty:'drinks', beach:'drinks' };
EVENT_TYPES.forEach(type => { type.group = EVENT_GROUP_BY_ID[type.id]; });
[
  ['casualLunch','🥗','Pranzo informale','Un pranzo semplice da condividere.','lunch','informalDinner'],
  ['elegantLunch','🍽️','Pranzo elegante','Portate curate e un servizio tranquillo.','lunch','elegantDinner'],
  ['springLunch','🌷','Pranzo di primavera','Erbe, verdure e piatti freschi di stagione.','lunch','summer'],
  ['summerLunch','☀️','Pranzo estivo','Piatti freschi e convivialità all’aperto.','lunch','summer'],
  ['autumnLunch','🍂','Pranzo autunnale','Sapori avvolgenti e piatti da condividere.','lunch','winter'],
  ['winterLunch','❄️','Pranzo invernale','Piatti caldi per una tavola raccolta.','lunch','winter'],
  ['springDinner','🌼','Cena primaverile','Una cena leggera con sapori di primavera.','dinner','summer'],
  ['autumnDinner','🍁','Cena autunnale','Una serata conviviale dai sapori autunnali.','dinner','winter'],
  ['mexicanNight','🌮','Serata messicana','Nachos, salse e piatti da condividere ispirati al Messico.','theme','apericena'],
  ['asianNight','🥢','Serata orientale','Piatti e sapori ispirati alle cucine asiatiche.','theme','informalDinner']
].forEach(([id, icon, label, description, group, catalogBase]) => {
  const base = EVENT_TYPES.find(type => type.id === catalogBase);
  EVENT_TYPES.push({id, icon, label, description, group, catalogBase, categories:[...base.categories]});
});
const EVENT_TYPE_BY_ID = Object.fromEntries(EVENT_TYPES.map(type => [type.id, type]));
const EVENT_PREPARATION = {
  barbecue: [['days', 'Controlla griglia, combustibile e utensili'], ['day', 'Prepara zone separate per alimenti crudi e cotti']],
  elegantDinner: [['days', 'Pianifica il servizio delle portate e la disposizione della tavola'], ['day', 'Prepara stoviglie e controlla i tempi di servizio']],
  apericena: [['eve', 'Organizza vassoi e preparazioni da servire fredde'], ['day', 'Allestisci un punto bevande e i finger food']],
  informalDinner: [['days', 'Controlla posti a sedere e stoviglie'], ['day', 'Organizza tempi di cottura e servizio']],
  buffet: [['days', 'Organizza tavoli, vassoi e utensili per il servizio'], ['day', 'Etichetta le preparazioni e verifica le esigenze degli ospiti']],
  summer: [['days', 'Prevedi ombra, acqua e spazio al fresco'], ['day', 'Organizza il servizio mantenendo freschi gli alimenti']],
  winter: [['days', 'Controlla spazio al coperto e posti per i cappotti'], ['day', 'Organizza i tempi per servire le pietanze calde']],
  drinksParty: [['days', 'Controlla bicchieri, apribottiglie e attrezzatura per i drink'], ['day', 'Prepara ghiaccio, guarnizioni e alternative analcoliche']],
  beach: [['days', 'Verifica regole del luogo e organizza il trasporto'], ['day', 'Prepara borse termiche, acqua e sacchi per raccogliere i rifiuti']]
};
const EXTRA_EVENT_PREPARATION = {
  casualLunch: [['days', 'Verifica posti a sedere e orario di arrivo degli ospiti']],
  elegantLunch: [['eve', 'Organizza stoviglie e ordine delle portate']],
  springLunch: [['days', 'Controlla meteo e alternativa al coperto per il pranzo']],
  summerLunch: [['days', 'Prepara ombra, acqua e spazio per tenere fresche le bevande']],
  autumnLunch: [['days', 'Prevedi un piano al coperto e spazio per giacche e ombrelli']],
  winterLunch: [['eve', 'Pianifica i tempi di cottura per servire i piatti caldi']],
  springDinner: [['days', 'Controlla meteo e illuminazione se prevedi uno spazio esterno']],
  autumnDinner: [['eve', 'Organizza il servizio dei piatti caldi e lo spazio al coperto']],
  mexicanNight: [['eve', 'Prepara ciotole separate per nachos e salse e verifica le preferenze degli ospiti']],
  asianNight: [['days', 'Controlla stoviglie e utensili necessari per le ricette scelte']]
};
Object.entries(EXTRA_EVENT_PREPARATION).forEach(([id, extra]) => {
  const base = EVENT_TYPE_BY_ID[id]?.catalogBase;
  EVENT_PREPARATION[id] = [...(EVENT_PREPARATION[base] || []), ...extra];
});

const R = (id, title, category, eventTypes, tags, portionWeight, ingredients) => ({
  id, title, category, eventTypes, tags, portionWeight,
  note: 'Quantità indicative: verifica e adatta in base agli invitati e alle abitudini reali.',
  ingredients: ingredients.map(([name, amount, unit, price = 0, shoppingCategory = 'Ricette']) => ({ name, amount, unit, price, shoppingCategory }))
});

const FOOD_RECIPES = [
  R('caprese', 'Caprese al basilico', 'appetizers', ['elegantDinner', 'informalDinner', 'buffet'], ['vegetarian'], 1, [['Pomodori', 0.18, 'kg', 4, 'Contorni'], ['Mozzarella', 0.1, 'kg', 12, 'Formaggi'], ['Basilico', 0.01, 'mazzetto', 1.5, 'Dispensa']]),
  R('couscous-verdure', 'Cous cous alle verdure', 'firstCourses', ['informalDinner', 'buffet'], ['vegan'], 1, [['Cous cous', 0.09, 'kg', 4, 'Primi'], ['Verdure', 0.2, 'kg', 4, 'Contorni']]),
  R('pasta-pomodoro', 'Pasta al pomodoro', 'firstCourses', ['elegantDinner', 'informalDinner', 'buffet'], ['vegan'], 1, [['Pasta', 0.1, 'kg', 2.5, 'Primi'], ['Passata', 0.15, 'kg', 2, 'Dispensa']]),
  R('insalata-ceci', 'Insalata di ceci e verdure', 'vegan', ['apericena', 'informalDinner', 'buffet'], ['vegan'], 1, [['Ceci cotti', 0.16, 'kg', 4, 'Legumi'], ['Pomodori', 0.12, 'kg', 4, 'Contorni'], ['Cetrioli', 0.08, 'kg', 3, 'Contorni']]),
  R('funghi-griglia', 'Funghi alla griglia', 'sides', ['barbecue', 'informalDinner', 'buffet'], ['vegan', 'grill'], 1, [['Funghi', 0.2, 'kg', 9, 'Contorni'], ['Olio evo', 0.02, 'L', 9, 'Dispensa']]),
  R('yogurt-frutta', 'Bicchierini yogurt e frutta', 'dessert', ['elegantDinner', 'apericena', 'informalDinner', 'buffet'], ['vegetarian', 'dessert'], 1, [['Yogurt', 0.15, 'kg', 5, 'Dolci'], ['Frutta fresca', 0.12, 'kg', 6, 'Frutta']]),
  R('bruschette-pomodoro', 'Bruschette al pomodoro', 'appetizers', ['barbecue', 'apericena', 'informalDinner', 'buffet'], ['vegetarian', 'finger food'], 1, [['Pane rustico', 0.12, 'kg', 3.5, 'Pane'], ['Pomodorini', 0.16, 'kg', 4.5, 'Contorni'], ['Olio evo', 0.03, 'L', 9, 'Dispensa']]),
  R('olive-aromatiche', 'Olive aromatiche', 'appetizers', ['barbecue', 'apericena', 'informalDinner', 'buffet'], ['vegan', 'finger food'], 0.7, [['Olive miste', 0.12, 'kg', 8, 'Antipasti'], ['Erbe aromatiche', 0.01, 'mazzetto', 1.5, 'Dispensa']]),
  R('tagliere-italiano', 'Tagliere misto', 'cheeseColdCuts', ['apericena', 'buffet'], ['salumi', 'formaggi'], 1, [['Formaggi misti', 0.11, 'kg', 18, 'Formaggi'], ['Salumi misti', 0.1, 'kg', 22, 'Salumi'], ['Grissini', 0.08, 'kg', 7, 'Pane']]),
  R('focaccia-farcita', 'Focaccia farcita', 'aperitivo', ['apericena', 'buffet'], ['finger food', 'vegetarian option'], 1, [['Focaccia', 0.18, 'kg', 8, 'Pane'], ['Verdure grigliate', 0.12, 'kg', 6, 'Contorni'], ['Formaggio spalmabile', 0.05, 'kg', 12, 'Formaggi']]),
  R('pasta-verdure', 'Pasta alle verdure', 'firstCourses', ['elegantDinner', 'informalDinner', 'buffet'], ['vegetarian'], 1, [['Pasta', 0.11, 'kg', 2.5, 'Primi'], ['Verdure di stagione', 0.2, 'kg', 4.5, 'Contorni'], ['Parmigiano', 0.02, 'kg', 18, 'Formaggi']]),
  R('risotto-funghi', 'Risotto ai funghi', 'firstCourses', ['elegantDinner', 'informalDinner'], ['vegetarian'], 1, [['Riso', 0.09, 'kg', 4, 'Primi'], ['Funghi', 0.15, 'kg', 10, 'Contorni'], ['Brodo vegetale', 0.25, 'L', 2, 'Dispensa']]),
  R('costine-erbe', 'Costine alle erbe', 'meat', ['barbecue'], ['grill', 'meat'], 1, [['Costine', 0.42, 'kg', 13, 'Carne'], ['Erbe aromatiche', 0.02, 'mazzetto', 1.5, 'Dispensa']]),
  R('hamburger-classici', 'Hamburger alla piastra', 'meat', ['barbecue', 'informalDinner', 'buffet'], ['grill', 'meat'], 1, [['Hamburger di manzo', 0.22, 'kg', 14, 'Carne'], ['Pane burger', 1, 'unità', 0.7, 'Pane'], ['Insalata', 0.05, 'kg', 4, 'Contorni']]),
  R('spiedini-pollo', 'Spiedini di pollo', 'poultry', ['barbecue', 'informalDinner', 'buffet'], ['grill', 'poultry'], 1, [['Pollo', 0.24, 'kg', 11, 'Carne'], ['Peperoni', 0.08, 'kg', 4, 'Contorni'], ['Zucchine', 0.08, 'kg', 3.5, 'Contorni']]),
  R('salmone-limone', 'Salmone al limone', 'fish', ['elegantDinner', 'buffet'], ['fish'], 1, [['Salmone', 0.2, 'kg', 24, 'Pesce'], ['Limoni', 0.08, 'kg', 3, 'Contorni'], ['Erbe aromatiche', 0.02, 'mazzetto', 1.5, 'Dispensa']]),
  R('spiedini-gamberi', 'Spiedini di gamberi', 'fish', ['barbecue', 'elegantDinner', 'buffet'], ['fish', 'grill'], 0.9, [['Gamberi', 0.18, 'kg', 28, 'Pesce'], ['Limoni', 0.06, 'kg', 3, 'Contorni']]),
  R('verdure-griglia', 'Verdure alla griglia', 'vegetarian', ['barbecue', 'elegantDinner', 'apericena', 'informalDinner', 'buffet'], ['vegetarian', 'grill'], 1, [['Zucchine', 0.16, 'kg', 3.5, 'Contorni'], ['Peperoni', 0.16, 'kg', 4, 'Contorni'], ['Melanzane', 0.15, 'kg', 3.5, 'Contorni']]),
  R('polpette-lenticchie', 'Polpette di lenticchie', 'vegetarian', ['apericena', 'informalDinner', 'buffet'], ['vegetarian', 'finger food'], 1, [['Lenticchie cotte', 0.18, 'kg', 4.5, 'Legumi'], ['Pane grattugiato', 0.04, 'kg', 3, 'Dispensa'], ['Uova', 0.2, 'unità', 0.45, 'Uova']]),
  R('hummus-crudite', 'Hummus e crudité', 'vegan', ['apericena', 'buffet', 'informalDinner'], ['vegan', 'finger food'], 1, [['Ceci cotti', 0.15, 'kg', 4, 'Legumi'], ['Tahina', 0.025, 'kg', 14, 'Dispensa'], ['Carote', 0.1, 'kg', 2, 'Contorni'], ['Sedano', 0.08, 'kg', 2.5, 'Contorni']]),
  R('mini-piadine', 'Mini piadine vegetali', 'vegan', ['apericena', 'buffet'], ['vegan', 'finger food'], 0.8, [['Piadine', 0.8, 'unità', 0.65, 'Pane'], ['Verdure grigliate', 0.12, 'kg', 6, 'Contorni'], ['Crema di ceci', 0.06, 'kg', 6, 'Legumi']]),
  R('patate-rosmarino', 'Patate al rosmarino', 'sides', ['barbecue', 'elegantDinner', 'informalDinner', 'buffet'], ['vegetarian'], 1, [['Patate', 0.22, 'kg', 2, 'Contorni'], ['Rosmarino', 0.02, 'mazzetto', 1.5, 'Dispensa']]),
  R('insalata-stagionale', 'Insalata stagionale', 'sides', ['barbecue', 'elegantDinner', 'apericena', 'informalDinner', 'buffet'], ['vegan'], 1, [['Insalata mista', 0.12, 'kg', 5, 'Contorni'], ['Pomodorini', 0.08, 'kg', 4.5, 'Contorni'], ['Semi misti', 0.015, 'kg', 16, 'Dispensa']]),
  R('pane-salse', 'Pane, salse e condimenti', 'breadSauces', ['barbecue', 'apericena', 'informalDinner', 'buffet'], ['shared'], 1, [['Pane', 0.11, 'kg', 3.5, 'Pane'], ['Salsa barbecue', 0.05, 'L', 5, 'Salse'], ['Maionese', 0.04, 'L', 4, 'Salse']]),
  R('tiramisu-bicchiere', 'Tiramisù al bicchiere', 'dessert', ['elegantDinner', 'apericena', 'informalDinner', 'buffet'], ['dessert'], 1, [['Mascarpone', 0.07, 'kg', 12, 'Dolci'], ['Savoiardi', 0.06, 'kg', 8, 'Dolci'], ['Caffè', 0.07, 'L', 8, 'Dispensa']]),
  R('crostata-frutta', 'Crostata alla frutta', 'dessert', ['elegantDinner', 'apericena', 'informalDinner', 'buffet'], ['dessert'], 1, [['Pasta frolla', 0.08, 'kg', 7, 'Dolci'], ['Crema pasticcera', 0.06, 'kg', 9, 'Dolci'], ['Frutta fresca', 0.14, 'kg', 6, 'Frutta']]),
  R('macedonia', 'Macedonia fresca', 'fruit', ['elegantDinner', 'apericena', 'buffet'], ['vegan', 'dessert'], 1, [['Frutta di stagione', 0.2, 'kg', 5, 'Frutta'], ['Menta', 0.01, 'mazzetto', 1.5, 'Dispensa']]),
  R('spiedini-frutta', 'Spiedini di frutta', 'fruit', ['apericena', 'buffet'], ['vegan', 'finger food'], 0.8, [['Frutta di stagione', 0.18, 'kg', 5, 'Frutta'], ['Limoni', 0.03, 'kg', 3, 'Contorni']])
];
// Proposte aggiuntive: quantità per quota e prezzi indicativi modificabili nella spesa.
const EXTRA_RECIPES = [
  ['uova-ripiene','Uova ripiene alle erbe','appetizers',['vegetarian'],[['Uova',1,'unità',0.4,'Uova'],['Maionese',0.03,'kg',5,'Salse']]],
  ['crostini-funghi','Crostini ai funghi','appetizers',['vegetarian'],[['Pane',0.1,'kg',4,'Pane'],['Funghi',0.12,'kg',9,'Contorni']]],
  ['involtini-zucchine','Involtini di zucchine e ricotta','appetizers',['vegetarian'],[['Zucchine',0.15,'kg',4,'Contorni'],['Ricotta',0.08,'kg',10,'Formaggi']]],
  ['pomodorini-ripieni','Pomodorini ripieni','appetizers',['vegetarian'],[['Pomodorini',0.15,'kg',5,'Contorni'],['Formaggio spalmabile',0.06,'kg',12,'Formaggi']]],
  ['mini-tramezzini','Mini tramezzini','aperitivo',['finger food'],[['Pane per tramezzini',0.1,'kg',8,'Pane'],['Prosciutto cotto',0.06,'kg',18,'Salumi'],['Formaggio',0.04,'kg',14,'Formaggi']]],
  ['sfoglie-pesto','Sfogliatine al pesto','aperitivo',['vegetarian','finger food'],[['Pasta sfoglia',0.1,'kg',8,'Dispensa'],['Pesto',0.04,'kg',15,'Salse']]],
  ['popcorn-speziati','Popcorn speziati','aperitivo',['vegan'],[['Mais per popcorn',0.05,'kg',4,'Dispensa'],['Spezie',0.005,'kg',25,'Dispensa']]],
  ['mini-pizze','Pizzette al pomodoro','aperitivo',['vegetarian','finger food'],[['Base per pizza',0.12,'kg',5,'Pane'],['Passata',0.06,'kg',2,'Dispensa'],['Mozzarella',0.05,'kg',12,'Formaggi']]],
  ['lasagne-ragu','Lasagne al ragù','firstCourses',['meat'],[['Lasagne',0.1,'kg',5,'Primi'],['Ragù',0.15,'kg',12,'Carne'],['Besciamella',0.08,'kg',5,'Dispensa']]],
  ['pasta-pesto','Pasta al pesto','firstCourses',['vegetarian'],[['Pasta',0.1,'kg',3,'Primi'],['Pesto',0.05,'kg',15,'Salse']]],
  ['riso-freddo','Insalata di riso','firstCourses',['vegetarian'],[['Riso',0.09,'kg',4,'Primi'],['Verdure',0.14,'kg',5,'Contorni'],['Mais',0.05,'kg',4,'Dispensa']]],
  ['gnocchi-sugo','Gnocchi al pomodoro','firstCourses',['vegetarian'],[['Gnocchi',0.2,'kg',5,'Primi'],['Passata',0.12,'kg',2,'Dispensa']]],
  ['salsiccia-griglia','Salsiccia alla griglia','meat',['meat','grill'],[['Salsiccia',0.24,'kg',12,'Carne']]],
  ['tagliata-rucola','Tagliata con rucola','meat',['meat'],[['Manzo',0.23,'kg',25,'Carne'],['Rucola',0.04,'kg',12,'Contorni']]],
  ['polpette-sugo','Polpette al sugo','meat',['meat'],[['Macinato',0.2,'kg',14,'Carne'],['Passata',0.1,'kg',2,'Dispensa'],['Pane grattugiato',0.03,'kg',4,'Dispensa']]],
  ['spiedini-manzo','Spiedini di manzo e verdure','meat',['meat','grill'],[['Manzo',0.2,'kg',20,'Carne'],['Peperoni',0.1,'kg',4,'Contorni']]],
  ['pollo-limone','Pollo al limone','poultry',['poultry'],[['Pollo',0.23,'kg',11,'Carne'],['Limoni',0.06,'kg',3,'Contorni']]],
  ['alette-bbq','Alette barbecue','poultry',['poultry','grill'],[['Alette di pollo',0.3,'kg',8,'Carne'],['Salsa barbecue',0.04,'kg',7,'Salse']]],
  ['tacchino-erbe','Tacchino alle erbe','poultry',['poultry'],[['Tacchino',0.22,'kg',13,'Carne'],['Erbe aromatiche',0.01,'mazzetto',2,'Dispensa']]],
  ['pollo-yogurt','Bocconcini di pollo allo yogurt','poultry',['poultry'],[['Pollo',0.22,'kg',11,'Carne'],['Yogurt',0.07,'kg',5,'Dolci']]],
  ['orata-forno','Orata al forno','fish',['fish'],[['Orata',0.3,'kg',18,'Pesce'],['Limoni',0.05,'kg',3,'Contorni']]],
  ['tonno-sesamo','Tonno al sesamo','fish',['fish'],[['Tonno fresco',0.2,'kg',28,'Pesce'],['Semi di sesamo',0.015,'kg',15,'Dispensa']]],
  ['calamari-griglia','Calamari alla griglia','fish',['fish','grill'],[['Calamari',0.22,'kg',20,'Pesce'],['Limoni',0.05,'kg',3,'Contorni']]],
  ['merluzzo-pomodoro','Merluzzo al pomodoro','fish',['fish'],[['Merluzzo',0.22,'kg',16,'Pesce'],['Pomodorini',0.1,'kg',5,'Contorni']]],
  ['frittata-verdure','Frittata alle verdure','vegetarian',['vegetarian'],[['Uova',2,'unità',0.4,'Uova'],['Verdure',0.15,'kg',4,'Contorni']]],
  ['parmigiana-melanzane','Parmigiana di melanzane','vegetarian',['vegetarian'],[['Melanzane',0.25,'kg',4,'Contorni'],['Passata',0.12,'kg',2,'Dispensa'],['Mozzarella',0.08,'kg',12,'Formaggi']]],
  ['halloumi-griglia','Formaggio alla griglia','vegetarian',['vegetarian','grill'],[['Halloumi',0.15,'kg',20,'Formaggi'],['Limoni',0.03,'kg',3,'Contorni']]],
  ['torta-salata','Torta salata spinaci e ricotta','vegetarian',['vegetarian'],[['Pasta sfoglia',0.1,'kg',8,'Dispensa'],['Spinaci',0.12,'kg',5,'Contorni'],['Ricotta',0.08,'kg',10,'Formaggi']]],
  ['burger-ceci','Burger di ceci','vegan',['vegan'],[['Ceci cotti',0.18,'kg',4,'Legumi'],['Pane grattugiato',0.04,'kg',4,'Dispensa']]],
  ['tofu-marinato','Tofu marinato alla piastra','vegan',['vegan','grill'],[['Tofu',0.18,'kg',12,'Proteine vegetali'],['Salsa di soia',0.02,'L',8,'Salse']]],
  ['tabbouleh','Tabbouleh alle erbe','vegan',['vegan'],[['Bulgur',0.08,'kg',5,'Primi'],['Pomodori',0.12,'kg',4,'Contorni'],['Prezzemolo',0.02,'mazzetto',2,'Dispensa']]],
  ['peperoni-riso','Peperoni ripieni di riso','vegan',['vegan'],[['Peperoni',0.2,'kg',4,'Contorni'],['Riso',0.08,'kg',4,'Primi'],['Passata',0.08,'kg',2,'Dispensa']]],
  ['carote-forno','Carote al forno','sides',['vegan'],[['Carote',0.2,'kg',3,'Contorni'],['Olio evo',0.015,'L',9,'Dispensa']]],
  ['cavolfiore-speziato','Cavolfiore speziato','sides',['vegan'],[['Cavolfiore',0.22,'kg',4,'Contorni'],['Spezie',0.005,'kg',25,'Dispensa']]],
  ['pomodori-gratinati','Pomodori gratinati','sides',['vegan'],[['Pomodori',0.2,'kg',4,'Contorni'],['Pane grattugiato',0.03,'kg',4,'Dispensa']]],
  ['fagiolini-limone','Fagiolini al limone','sides',['vegan'],[['Fagiolini',0.2,'kg',6,'Contorni'],['Limoni',0.03,'kg',3,'Contorni']]],
  ['guacamole','Guacamole e nachos','breadSauces',['vegan'],[['Avocado',0.12,'kg',8,'Contorni'],['Lime',0.04,'kg',5,'Contorni'],['Nachos',0.08,'kg',10,'Antipasti']]],
  ['salsa-yogurt','Salsa yogurt ed erbe','breadSauces',['vegetarian'],[['Yogurt',0.1,'kg',5,'Dolci'],['Erbe aromatiche',0.01,'mazzetto',2,'Dispensa']]],
  ['pane-aglio','Pane all’aglio','breadSauces',['vegetarian'],[['Pane',0.12,'kg',4,'Pane'],['Burro',0.02,'kg',12,'Dispensa'],['Aglio',0.01,'kg',8,'Dispensa']]],
  ['salsa-pomodoro','Salsa fresca al pomodoro','breadSauces',['vegan'],[['Pomodori',0.12,'kg',4,'Contorni'],['Basilico',0.01,'mazzetto',2,'Dispensa']]],
  ['tagliere-formaggi','Selezione di formaggi','cheeseColdCuts',['vegetarian'],[['Formaggi misti',0.14,'kg',20,'Formaggi'],['Miele',0.02,'kg',12,'Dispensa']]],
  ['prosciutto-melone','Prosciutto e melone','cheeseColdCuts',['salumi'],[['Prosciutto crudo',0.08,'kg',25,'Salumi'],['Melone',0.18,'kg',4,'Frutta']]],
  ['bresaola-rucola','Bresaola e rucola','cheeseColdCuts',['salumi'],[['Bresaola',0.09,'kg',30,'Salumi'],['Rucola',0.04,'kg',12,'Contorni']]],
  ['mozzarella-pomodorini','Mozzarelline e pomodorini','cheeseColdCuts',['vegetarian'],[['Mozzarelline',0.12,'kg',13,'Formaggi'],['Pomodorini',0.12,'kg',5,'Contorni']]],
  ['brownies','Brownies al cioccolato','dessert',['dessert'],[['Cioccolato',0.06,'kg',15,'Dolci'],['Farina',0.04,'kg',2,'Dispensa'],['Uova',0.3,'unità',0.4,'Uova']]],
  ['panna-cotta','Panna cotta ai frutti rossi','dessert',['dessert'],[['Panna',0.12,'L',8,'Dolci'],['Frutti rossi',0.07,'kg',14,'Frutta']]],
  ['gelato-biscotti','Gelato e biscotti','dessert',['dessert'],[['Gelato',0.15,'kg',12,'Dolci'],['Biscotti',0.04,'kg',8,'Dolci']]],
  ['mousse-cioccolato','Mousse al cioccolato','dessert',['dessert'],[['Cioccolato',0.06,'kg',15,'Dolci'],['Panna',0.1,'L',8,'Dolci']]],
  ['anguria-fresca','Anguria a fette','fruit',['vegan'],[['Anguria',0.3,'kg',3,'Frutta']]],
  ['ananas-menta','Ananas e menta','fruit',['vegan'],[['Ananas',0.2,'kg',5,'Frutta'],['Menta',0.01,'mazzetto',2,'Dispensa']]],
  ['fragole-limone','Fragole al limone','fruit',['vegan'],[['Fragole',0.18,'kg',9,'Frutta'],['Limoni',0.03,'kg',3,'Contorni']]],
  ['frutta-griglia','Pesche alla griglia','fruit',['vegan','grill'],[['Pesche',0.2,'kg',5,'Frutta']]],
  ['farro-verdure-spezie','Farro con verdure e spezie','firstCourses',['vegan'],[['Farro secco',0.08,'kg',0,'Primi'],['Melanzane',0.12,'kg',0,'Contorni'],['Carote',0.1,'kg',0,'Contorni'],['Ceci cotti',0.08,'kg',0,'Legumi'],['Spezie',0.003,'kg',0,'Dispensa']]],
  ['polpette-melanzane','Polpette di melanzane','appetizers',['vegetarian','finger food'],[['Melanzane',0.2,'kg',0,'Contorni'],['Pane grattugiato',0.04,'kg',0,'Dispensa'],['Uova',0.25,'unità',0,'Uova'],['Formaggio grattugiato',0.02,'kg',0,'Formaggi']]],
  ['falafel-ceci','Falafel di ceci ed erbe','vegan',['vegan','finger food'],[['Ceci secchi',0.09,'kg',0,'Legumi'],['Cipolla',0.04,'kg',0,'Contorni'],['Prezzemolo',0.01,'mazzetto',0,'Dispensa'],['Spezie',0.003,'kg',0,'Dispensa']]],
  ['lenticchie-pomodoro','Insalata di lenticchie e pomodori','vegan',['vegan'],[['Lenticchie cotte',0.16,'kg',0,'Legumi'],['Pomodori',0.13,'kg',0,'Contorni'],['Cipolla',0.03,'kg',0,'Contorni'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['crostini-ricotta-limone','Crostini ricotta e limone','appetizers',['vegetarian','finger food'],[['Pane',0.08,'kg',0,'Pane'],['Ricotta',0.07,'kg',0,'Formaggi'],['Limoni',0.02,'kg',0,'Frutta']]],
  ['frittelle-mais','Frittelle di mais e cipollotto','aperitivo',['vegetarian','finger food'],[['Mais',0.1,'kg',0,'Dispensa'],['Farina',0.04,'kg',0,'Dispensa'],['Uova',0.25,'unità',0,'Uova'],['Cipollotto',0.03,'kg',0,'Contorni']]],
  ['lasagne-zucchine','Lasagne alle zucchine','firstCourses',['vegetarian'],[['Lasagne',0.09,'kg',0,'Primi'],['Zucchine',0.18,'kg',0,'Contorni'],['Besciamella',0.08,'kg',0,'Dispensa'],['Formaggio grattugiato',0.025,'kg',0,'Formaggi']]],
  ['gnocchi-funghi','Gnocchi ai funghi','firstCourses',['vegetarian'],[['Gnocchi',0.2,'kg',0,'Primi'],['Funghi',0.13,'kg',0,'Contorni'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['maiale-erbe','Arista alle erbe','meat',['meat'],[['Arista di maiale',0.22,'kg',0,'Carne'],['Erbe aromatiche',0.01,'mazzetto',0,'Dispensa'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['pollo-paprika','Pollo alla paprika','poultry',['poultry'],[['Pollo',0.22,'kg',0,'Carne'],['Paprika',0.003,'kg',0,'Dispensa'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['pesce-cartoccio','Pesce al cartoccio con pomodorini','fish',['fish'],[['Filetti di pesce',0.22,'kg',0,'Pesce'],['Pomodorini',0.1,'kg',0,'Contorni'],['Limoni',0.04,'kg',0,'Frutta']]],
  ['torta-spinaci-feta','Torta di spinaci e feta','vegetarian',['vegetarian'],[['Pasta sfoglia',0.09,'kg',0,'Dispensa'],['Spinaci',0.15,'kg',0,'Contorni'],['Feta',0.07,'kg',0,'Formaggi']]],
  ['insalata-lenticchie-carote','Lenticchie e carote arrosto','vegan',['vegan'],[['Lenticchie cotte',0.16,'kg',0,'Legumi'],['Carote',0.15,'kg',0,'Contorni'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['melanzane-arrosto','Melanzane arrosto alle erbe','sides',['vegan'],[['Melanzane',0.2,'kg',0,'Contorni'],['Erbe aromatiche',0.01,'mazzetto',0,'Dispensa'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['crema-fagioli','Crema di fagioli e rosmarino','breadSauces',['vegan'],[['Fagioli cotti',0.14,'kg',0,'Legumi'],['Rosmarino',0.005,'mazzetto',0,'Dispensa'],['Olio evo',0.015,'L',0,'Dispensa']]],
  ['bicchierini-ricotta-frutti','Bicchierini ricotta e frutti rossi','dessert',['vegetarian','dessert'],[['Ricotta',0.1,'kg',0,'Formaggi'],['Frutti rossi',0.08,'kg',0,'Frutta'],['Biscotti',0.025,'kg',0,'Dolci']]],
  ['pasta-fredda-ceci-olive','Pasta fredda con ceci e olive','firstCourses',['vegan'],[['Pasta corta',0.08,'kg',0,'Primi'],['Ceci cotti',0.1,'kg',0,'Legumi'],['Pomodorini',0.1,'kg',0,'Contorni'],['Olive',0.025,'kg',0,'Dispensa'],['Olio evo',0.01,'L',0,'Dispensa']]],
  ['salsa-fagioli-mais','Insalata di fagioli neri e mais','vegan',['vegan','finger food'],[['Fagioli neri cotti',0.1,'kg',0,'Legumi'],['Mais',0.06,'kg',0,'Dispensa'],['Cipollotto',0.025,'kg',0,'Contorni'],['Lime',0.25,'unità',0,'Frutta'],['Olio evo',0.01,'L',0,'Dispensa']]],
  ['carote-menta-cumino','Carote, menta e cumino','sides',['vegan'],[['Carote',0.15,'kg',0,'Contorni'],['Menta',0.005,'mazzetto',0,'Dispensa'],['Cumino',0.001,'kg',0,'Dispensa'],['Limone',0.25,'unità',0,'Frutta'],['Olio evo',0.01,'L',0,'Dispensa']]],
  ['spiedini-pollo-limone','Spiedini di pollo, limone e yogurt','poultry',['poultry','grill'],[['Pollo',0.18,'kg',0,'Carne'],['Yogurt',0.04,'kg',0,'Formaggi'],['Limone',0.25,'unità',0,'Frutta'],['Menta',0.005,'mazzetto',0,'Dispensa'],['Cumino',0.001,'kg',0,'Dispensa']]],
  ['anguria-feta-menta','Anguria e feta alla menta','cheeseColdCuts',['vegetarian'],[['Anguria',0.18,'kg',0,'Frutta'],['Feta',0.05,'kg',0,'Formaggi'],['Menta',0.005,'mazzetto',0,'Dispensa'],['Olio evo',0.01,'L',0,'Dispensa']]],
  ['crema-peperoni-noci','Crema di peperoni e noci','breadSauces',['vegan'],[['Peperoni',0.1,'kg',0,'Contorni'],['Noci',0.02,'kg',0,'Dispensa'],['Olio evo',0.01,'L',0,'Dispensa'],['Limone',0.2,'unità',0,'Frutta'],['Cumino',0.001,'kg',0,'Dispensa']]]
];
// Nuove ispirazioni internazionali: composizioni originali con dosi orientative,
// senza prezzi automatici; controllare ingredienti ed etichette per ogni ospite.
FOOD_RECIPES.push(
  R('shakshuka-con-pane','Shakshuka con pane','vegetarian',['asianNight','buffet','informalDinner','winterLunch','winter'],['vegetarian'],1,[['Pomodori pelati',0.18,'kg',0,'Contorni'],['Uova',1,'unità',0,'Uova'],['Peperoni',0.06,'kg',0,'Contorni'],['Cipolla',0.04,'kg',0,'Contorni'],['Cumino e paprika',0.003,'kg',0,'Dispensa'],['Pane',0.05,'kg',0,'Pane']]),
  R('falafel-pita-tahina','Pita con falafel e tahina','vegan',['apericena','drinksParty','beach','buffet','informalDinner'],['vegan','finger food'],1,[['Falafel',0.12,'kg',0,'Legumi'],['Pane pita',1,'unità',0,'Pane'],['Tahina',0.015,'kg',0,'Dispensa'],['Cetriolo',0.05,'kg',0,'Contorni'],['Limone',0.15,'unità',0,'Frutta']]),
  R('tacos-patate-dolci','Tacos di patate dolci e fagioli','vegan',['mexicanNight','apericena','buffet','informalDinner'],['vegan','finger food'],1,[['Patate dolci',0.16,'kg',0,'Contorni'],['Tortillas di mais',2,'unità',0,'Pane'],['Fagioli neri cotti',0.07,'kg',0,'Legumi'],['Avocado',0.04,'kg',0,'Contorni'],['Lime',0.2,'unità',0,'Frutta']]),
  R('bowl-tofu-sesamo','Bowl di tofu, riso e sesamo','vegan',['asianNight','buffet','informalDinner'],['vegan'],1,[['Tofu',0.12,'kg',0,'Dispensa'],['Riso',0.07,'kg',0,'Primi'],['Carote',0.06,'kg',0,'Contorni'],['Cetriolo',0.05,'kg',0,'Contorni'],['Semi di sesamo',0.006,'kg',0,'Dispensa'],['Salsa di soia',0.015,'L',0,'Dispensa']]),
  R('cavolfiore-tabbouleh','Tabbouleh di cavolfiore e ceci','vegan',['apericena','drinksParty','beach','buffet','summer','summerLunch'],['vegan','gluten free'],1,[['Cavolfiore',0.12,'kg',0,'Contorni'],['Ceci cotti',0.08,'kg',0,'Legumi'],['Prezzemolo',0.015,'mazzetto',0,'Dispensa'],['Pomodori',0.08,'kg',0,'Contorni'],['Limone',0.2,'unità',0,'Frutta'],['Olio evo',0.01,'L',0,'Dispensa']])
);
// Ispirazioni consultate: BBC Good Food, ricette di kimchi jeon, tofu teriyaki,
// involtini di carta di riso e falafel/tabbouleh. Composizioni e dosi sotto sono
// originali e orientative; prezzi non precompilati e ingredienti da verificare.
// https://www.bbcgoodfood.com/recipes/spicy-kimchi-pancake-kimchi-jeon
// https://www.bbcgoodfood.com/recipes/teriyaki-tofu
// https://www.bbcgoodfood.com/recipes/ponzu-tofu-poke-bowl
// https://www.bbcgoodfood.com/recipes/falafel-tabbouleh-lemon-yogurt
FOOD_RECIPES.push(
  R('frittelle-kimchi','Frittelle coreane al kimchi','aperitivo',['asianNight','apericena','buffet','drinksParty'],['finger food','piccante'],0.85,[['Kimchi',0.07,'kg',0,'Dispensa'],['Farina',0.045,'kg',0,'Dispensa'],['Cipollotto',0.02,'kg',0,'Contorni'],['Gochujang',0.008,'kg',0,'Dispensa'],['Olio per cottura',0.012,'L',0,'Dispensa']] ),
  R('bowl-tofu-teriyaki-broccoli','Bowl tofu teriyaki e broccoli','vegan',['asianNight','informalDinner','buffet','winterLunch'],['vegan'],1,[['Tofu',0.12,'kg',0,'Proteine vegetali'],['Broccoli',0.15,'kg',0,'Contorni'],['Riso',0.075,'kg',0,'Primi'],['Salsa teriyaki',0.025,'L',0,'Salse'],['Cipollotto',0.02,'kg',0,'Contorni']] ),
  R('involtini-riso-tofu','Involtini freschi di riso e tofu','aperitivo',['asianNight','apericena','drinksParty','beach','summer'],['finger food'],1,[['Carta di riso',2,'unità',0,'Dispensa'],['Tofu',0.06,'kg',0,'Proteine vegetali'],['Carote',0.04,'kg',0,'Contorni'],['Cetriolo',0.04,'kg',0,'Contorni'],['Insalata',0.025,'kg',0,'Contorni'],['Burro di arachidi',0.012,'kg',0,'Dispensa'],['Salsa hoisin',0.012,'L',0,'Salse'],['Menta',0.004,'mazzetto',0,'Dispensa']] ),
  R('bowl-quinoa-ponzu-edamame','Bowl estiva ponzu, quinoa ed edamame','vegan',['asianNight','buffet','summer','summerLunch','beach'],['vegan'],1,[['Quinoa cotta',0.12,'kg',0,'Primi'],['Tofu',0.1,'kg',0,'Proteine vegetali'],['Edamame',0.06,'kg',0,'Legumi'],['Ravanelli',0.04,'kg',0,'Contorni'],['Carote',0.05,'kg',0,'Contorni'],['Salsa ponzu',0.012,'L',0,'Salse'],['Semi di sesamo',0.004,'kg',0,'Dispensa']] )
);
const EXTRA_EVENT_TYPES = {
  appetizers: ['barbecue','elegantDinner','apericena','informalDinner','buffet'], aperitivo: ['apericena','buffet'],
  firstCourses: ['elegantDinner','informalDinner','buffet'], meat: ['barbecue','informalDinner','buffet'],
  poultry: ['barbecue','informalDinner','buffet'], fish: ['barbecue','elegantDinner','informalDinner','buffet'],
  vegetarian: ['barbecue','elegantDinner','apericena','informalDinner','buffet'], vegan: ['apericena','informalDinner','buffet'],
  sides: ['barbecue','elegantDinner','informalDinner','buffet'], breadSauces: ['barbecue','apericena','informalDinner','buffet'],
  cheeseColdCuts: ['apericena','buffet'], dessert: ['barbecue','elegantDinner','apericena','informalDinner','buffet'], fruit: ['elegantDinner','apericena','buffet']
};
FOOD_RECIPES.push(...EXTRA_RECIPES.map(([id, title, category, tags, ingredients]) => R(id, title, category, EXTRA_EVENT_TYPES[category], tags, 1, ingredients)));
FOOD_RECIPES.forEach(recipe => {
  if (recipe.eventTypes.includes('buffet') && ['appetizers','firstCourses','fish','vegetarian','vegan','sides','dessert','fruit'].includes(recipe.category)) recipe.eventTypes.push('summer');
  if (recipe.eventTypes.includes('informalDinner') && ['appetizers','firstCourses','meat','poultry','vegetarian','sides','dessert'].includes(recipe.category)) recipe.eventTypes.push('winter');
  if (recipe.eventTypes.includes('apericena') && ['aperitivo','appetizers','fruit'].includes(recipe.category)) recipe.eventTypes.push('drinksParty');
  if (recipe.eventTypes.includes('apericena') && ['aperitivo','appetizers','vegan','fruit'].includes(recipe.category)) recipe.eventTypes.push('beach');
});
const FOOD_RECIPE_BY_ID = Object.fromEntries(FOOD_RECIPES.map(recipe => [recipe.id, recipe]));
const SUGGESTED_MENUS = {
  barbecue: [['🔥 Griglia classica', ['bruschette-pomodoro','hamburger-classici','verdure-griglia']], ['🌱 Griglia vegetale', ['hummus-crudite','tofu-marinato','funghi-griglia']]],
  elegantDinner: [['🍽️ Cena di mare', ['risotto-funghi','salmone-limone','crostata-frutta']], ['🌱 Cena vegetale', ['hummus-crudite','peperoni-riso','fragole-limone']]],
  apericena: [['🥂 Apericena conviviale', ['focaccia-farcita','mini-piadine','macedonia']], ['🌱 Aperitivo vegetale', ['olive-aromatiche','hummus-crudite','guacamole']]],
  informalDinner: [['🍝 Cena di tutti i giorni', ['bruschette-pomodoro','pasta-verdure','insalata-stagionale']], ['🌱 Cena vegetale', ['insalata-ceci','pasta-pomodoro','carote-forno']]],
  buffet: [['🍱 Buffet assortito', ['focaccia-farcita','pasta-verdure','mini-piadine','macedonia']], ['🌱 Buffet vegetale', ['hummus-crudite','couscous-verdure','insalata-ceci','spiedini-frutta']]],
  summer: [['☀️ Tavola fresca', ['caprese','riso-freddo','macedonia']], ['🌱 Estate vegetale', ['hummus-crudite','tabbouleh','anguria-fresca']]],
  winter: [['❄️ Cena d’inverno', ['crostini-funghi','risotto-funghi','brownies']], ['🌱 Inverno vegetale', ['hummus-crudite','peperoni-riso','cavolfiore-speziato']]],
  drinksParty: [['🍹 Drink e stuzzichini', ['olive-aromatiche','mini-pizze','macedonia']], ['🌱 Snack vegetali', ['olive-aromatiche','popcorn-speziati','guacamole']]],
  beach: [['🏖️ Aperitivo in spiaggia', ['mini-pizze','spiedini-frutta','anguria-fresca']], ['🌱 Spiaggia vegetale', ['hummus-crudite','tabbouleh','spiedini-frutta']]]
};
const ADDITIONAL_MENU_SUGGESTIONS = {
  barbecue: ['🐟 Griglia di mare', ['bruschette-pomodoro','calamari-griglia','verdure-griglia','frutta-griglia']],
  elegantDinner: ['🍄 Cena autunnale', ['crostini-funghi','risotto-funghi','tagliata-rucola','panna-cotta']],
  apericena: ['🧀 Taglieri e bocconi', ['tagliere-formaggi','mini-tramezzini','sfoglie-pesto','bicchierini-ricotta-frutti']],
  informalDinner: ['🍝 Tavola italiana', ['caprese','lasagne-ragu','insalata-stagionale','fragole-limone']],
  buffet: ['🥪 Buffet da condividere', ['mini-tramezzini','torta-salata','riso-freddo','spiedini-frutta']],
  summer: ['🍉 Pranzo leggero', ['prosciutto-melone','riso-freddo','fagiolini-limone','anguria-fresca']],
  winter: ['🍲 Tavola calda', ['crostini-funghi','lasagne-ragu','carote-forno','mousse-cioccolato']],
  drinksParty: ['🍿 Serata snack', ['popcorn-speziati','guacamole','mini-pizze','ananas-menta']],
  beach: ['🍍 Picnic al mare', ['mini-tramezzini','insalata-ceci','spiedini-frutta','ananas-menta']]
};
Object.entries(ADDITIONAL_MENU_SUGGESTIONS).forEach(([id, menu]) => SUGGESTED_MENUS[id].push(menu));
for (const type of EVENT_TYPES.filter(item => item.catalogBase)) {
  SUGGESTED_MENUS[type.id] = SUGGESTED_MENUS[type.catalogBase].map(([title, ids]) => {
    const compatibleTitle = type.group === 'lunch' ? title.replace(/Cena/g, 'Tavola').replace(/cena/g, 'tavola') : type.group === 'dinner' ? title.replace(/Pranzo/g, 'Tavola').replace(/pranzo/g, 'tavola') : title;
    return [compatibleTitle, [...ids]];
  });
}
const SEASONAL_MENU_SUGGESTIONS = {
  springLunch: ['🌷 Pranzo di primavera', ['crostini-ricotta-limone','lasagne-zucchine','fagiolini-limone','fragole-limone']],
  springDinner: ['🌼 Cena di primavera', ['involtini-zucchine','pasta-pesto','pesce-cartoccio','fragole-limone']],
  summerLunch: ['☀️ Pranzo estivo', ['prosciutto-melone','riso-freddo','pomodori-gratinati','anguria-fresca']],
  autumnLunch: ['🍂 Pranzo autunnale', ['crostini-funghi','gnocchi-funghi','maiale-erbe','carote-forno']],
  autumnDinner: ['🍁 Cena autunnale', ['crema-fagioli','risotto-funghi','tagliata-rucola','mousse-cioccolato']],
  winterLunch: ['❄️ Pranzo invernale', ['crostini-funghi','lasagne-ragu','cavolfiore-speziato','brownies']]
};
Object.entries(SEASONAL_MENU_SUGGESTIONS).forEach(([id, menu]) => SUGGESTED_MENUS[id].unshift(menu));
SUGGESTED_MENUS.summerLunch.push(['🍉 Pranzo al fresco', ['anguria-feta-menta','spiedini-pollo-limone','carote-menta-cumino']]);
SUGGESTED_MENUS.mexicanNight = [['🌮 Nachos e sapori messicani', ['guacamole','pollo-limone','insalata-ceci']], ['🌱 Serata vegetale', ['guacamole','insalata-ceci','peperoni-riso']]];
SUGGESTED_MENUS.asianNight = [['🥢 Serata orientale', ['tofu-marinato','tonno-sesamo','riso-freddo']], ['🌱 Tavola vegetale', ['tofu-marinato','carote-forno','insalata-ceci']]];
SUGGESTED_MENUS.mexicanNight.push(['🥑 Aperitivo da condividere', ['guacamole','popcorn-speziati','burger-ceci','ananas-menta']]);
SUGGESTED_MENUS.mexicanNight.push(['🌽 Tavola vegetale da condividere', ['guacamole','salsa-fagioli-mais','peperoni-riso','ananas-menta']]);
SUGGESTED_MENUS.asianNight.push(['🍚 Tavola fresca', ['tonno-sesamo','riso-freddo','carote-forno','ananas-menta']]);
SUGGESTED_MENUS.mexicanNight.push(['🌮 Tacos vegetali', ['tacos-patate-dolci','guacamole','salsa-fagioli-mais']]);
SUGGESTED_MENUS.asianNight.push(['🥢 Bowl vegetale', ['bowl-tofu-sesamo','carote-menta-cumino','ananas-menta']]);
