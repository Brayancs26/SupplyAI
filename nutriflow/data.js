// ============================================================
// NutriFlow — Datos base
// 1) INGREDIENTES: base nutricional por 100 g (o 100 ml) + peso
//    por unidad, pasillo, alérgenos y precio referencial (S/ por kg
//    o por litro; supuesto editable, mercado Lima/Arequipa 2026).
// 2) RECETAS_BASE: 12 recetas (4 desayunos, 4 almuerzos, 4 cenas).
//    Los macros NO se escriben a mano: se calculan desde los
//    ingredientes, así el escalado y las sustituciones son coherentes.
// ============================================================

const PASILLOS = {
  frutas: { nombre: 'Frutas y Verduras', icono: '🥬', orden: 1 },
  carnes: { nombre: 'Carnes y Pescados', icono: '🐟', orden: 2 },
  lacteos: { nombre: 'Lácteos y Huevos', icono: '🥚', orden: 3 },
  granos: { nombre: 'Granos y Despensa', icono: '🌾', orden: 4 },
  congelados: { nombre: 'Congelados', icono: '🧊', orden: 5 },
  condimentos: { nombre: 'Condimentos', icono: '🧂', orden: 6 },
};

// kcal, p (proteína g), c (carbohidratos g), g (grasa g) por 100 g/ml
// peso: gramos por unidad (si se compra/cuenta por unidad)
// unidad: unidad preferida para mostrar en la lista de compras
// precio: S/ por kg (o litro); si unidad = 'unid', S/ por unidad
const INGREDIENTES = {
  avena:            { n: 'Avena en hojuelas', kcal: 389, p: 16.9, c: 66, g: 6.9, cat: 'granos', unidad: 'g', precio: 9, alerg: ['gluten'] },
  chia:             { n: 'Semillas de chía', kcal: 486, p: 17, c: 42, g: 31, cat: 'granos', unidad: 'g', precio: 30 },
  quinua:           { n: 'Quinua', kcal: 368, p: 14, c: 64, g: 6, cat: 'granos', unidad: 'g', precio: 12 },
  arroz_integral:   { n: 'Arroz integral', kcal: 370, p: 7.9, c: 77, g: 2.9, cat: 'granos', unidad: 'g', precio: 7 },
  arroz_blanco:     { n: 'Arroz blanco', kcal: 365, p: 7, c: 80, g: 0.7, cat: 'granos', unidad: 'g', precio: 4.5 },
  lentejas:         { n: 'Lentejas', kcal: 352, p: 25, c: 63, g: 1, cat: 'granos', unidad: 'g', precio: 8 },
  garbanzos:        { n: 'Garbanzos cocidos', kcal: 164, p: 8.9, c: 27, g: 2.6, cat: 'granos', unidad: 'g', precio: 10 },
  granola:          { n: 'Granola', kcal: 471, p: 10, c: 64, g: 20, cat: 'granos', unidad: 'g', precio: 28, alerg: ['gluten', 'frutos_secos'] },
  almendras:        { n: 'Almendras', kcal: 579, p: 21, c: 22, g: 50, cat: 'granos', unidad: 'g', precio: 45, alerg: ['frutos_secos'] },
  pan_integral:     { n: 'Pan integral', kcal: 247, p: 13, c: 41, g: 3.4, cat: 'granos', unidad: 'unid', peso: 30, precio: 0.4, alerg: ['gluten'] },
  pan_blanco:       { n: 'Pan blanco', kcal: 265, p: 9, c: 49, g: 3.2, cat: 'granos', unidad: 'unid', peso: 30, precio: 0.3, alerg: ['gluten'] },
  atun:             { n: 'Atún en agua (lata)', kcal: 116, p: 26, c: 0, g: 0.8, cat: 'granos', unidad: 'unid', peso: 120, precio: 6.5, alerg: ['pescado'] },
  miel:             { n: 'Miel de abeja', kcal: 304, p: 0.3, c: 82, g: 0, cat: 'granos', unidad: 'g', precio: 30 },
  azucar:           { n: 'Azúcar', kcal: 387, p: 0, c: 100, g: 0, cat: 'granos', unidad: 'g', precio: 4 },
  stevia:           { n: 'Stevia', kcal: 0, p: 0, c: 0, g: 0, cat: 'granos', unidad: 'g', precio: 60 },

  platano:          { n: 'Plátano', kcal: 89, p: 1.1, c: 23, g: 0.3, cat: 'frutas', unidad: 'unid', peso: 120, precio: 0.5 },
  manzana:          { n: 'Manzana', kcal: 52, p: 0.3, c: 14, g: 0.2, cat: 'frutas', unidad: 'unid', peso: 180, precio: 0.9 },
  palta:            { n: 'Palta', kcal: 160, p: 2, c: 9, g: 15, cat: 'frutas', unidad: 'unid', peso: 200, precio: 2.5 },
  tomate:           { n: 'Tomate', kcal: 18, p: 0.9, c: 3.9, g: 0.2, cat: 'frutas', unidad: 'unid', peso: 120, precio: 0.5 },
  limon:            { n: 'Limón', kcal: 29, p: 1.1, c: 9, g: 0.3, cat: 'frutas', unidad: 'unid', peso: 40, precio: 0.3 },
  brocoli:          { n: 'Brócoli', kcal: 34, p: 2.8, c: 7, g: 0.4, cat: 'frutas', unidad: 'g', precio: 6 },
  coliflor:         { n: 'Coliflor', kcal: 25, p: 1.9, c: 5, g: 0.3, cat: 'frutas', unidad: 'g', precio: 5 },
  zanahoria:        { n: 'Zanahoria', kcal: 41, p: 0.9, c: 10, g: 0.2, cat: 'frutas', unidad: 'unid', peso: 80, precio: 0.3 },
  pimiento:         { n: 'Pimiento', kcal: 31, p: 1, c: 6, g: 0.3, cat: 'frutas', unidad: 'unid', peso: 150, precio: 1 },
  cebolla:          { n: 'Cebolla roja', kcal: 40, p: 1.1, c: 9.3, g: 0.1, cat: 'frutas', unidad: 'unid', peso: 150, precio: 0.6 },
  ajo:              { n: 'Ajo (diente)', kcal: 149, p: 6.4, c: 33, g: 0.5, cat: 'frutas', unidad: 'unid', peso: 5, precio: 0.1 },
  kion:             { n: 'Kion (jengibre)', kcal: 80, p: 1.8, c: 18, g: 0.8, cat: 'frutas', unidad: 'g', precio: 8 },
  camote:           { n: 'Camote', kcal: 86, p: 1.6, c: 20, g: 0.1, cat: 'frutas', unidad: 'g', precio: 3 },
  papa:             { n: 'Papa', kcal: 77, p: 2, c: 17, g: 0.1, cat: 'frutas', unidad: 'g', precio: 2.5 },
  lechuga:          { n: 'Lechuga', kcal: 15, p: 1.4, c: 2.9, g: 0.2, cat: 'frutas', unidad: 'g', precio: 5 },
  espinaca:         { n: 'Espinaca', kcal: 23, p: 2.9, c: 3.6, g: 0.4, cat: 'frutas', unidad: 'g', precio: 7 },
  pepino:           { n: 'Pepino', kcal: 15, p: 0.7, c: 3.6, g: 0.1, cat: 'frutas', unidad: 'unid', peso: 200, precio: 0.8 },
  apio:             { n: 'Apio', kcal: 16, p: 0.7, c: 3, g: 0.2, cat: 'frutas', unidad: 'g', precio: 4 },
  zapallito:        { n: 'Zapallito italiano', kcal: 17, p: 1.2, c: 3.1, g: 0.3, cat: 'frutas', unidad: 'unid', peso: 200, precio: 1 },
  culantro:         { n: 'Culantro', kcal: 23, p: 2.1, c: 3.7, g: 0.5, cat: 'frutas', unidad: 'g', precio: 10 },

  pollo:            { n: 'Pechuga de pollo', kcal: 120, p: 22.5, c: 0, g: 2.6, cat: 'carnes', unidad: 'g', precio: 16 },
  bonito:           { n: 'Filete de bonito', kcal: 140, p: 23, c: 0, g: 5, cat: 'carnes', unidad: 'g', precio: 14, alerg: ['pescado'] },
  jurel:            { n: 'Filete de jurel', kcal: 120, p: 19.6, c: 0, g: 4.6, cat: 'carnes', unidad: 'g', precio: 12, alerg: ['pescado'] },

  huevo:            { n: 'Huevo', kcal: 143, p: 12.6, c: 0.7, g: 9.5, cat: 'lacteos', unidad: 'unid', peso: 50, precio: 0.55, alerg: ['huevo'] },
  leche_desc:       { n: 'Leche descremada', kcal: 35, p: 3.4, c: 5, g: 0.1, cat: 'lacteos', unidad: 'ml', precio: 5.5, alerg: ['lactosa'] },
  leche_entera:     { n: 'Leche entera', kcal: 61, p: 3.2, c: 4.8, g: 3.3, cat: 'lacteos', unidad: 'ml', precio: 5, alerg: ['lactosa'] },
  yogur_griego:     { n: 'Yogur griego natural 0%', kcal: 59, p: 10, c: 3.6, g: 0.4, cat: 'lacteos', unidad: 'g', precio: 18, alerg: ['lactosa'] },
  queso_fresco:     { n: 'Queso fresco light', kcal: 175, p: 18, c: 3, g: 10, cat: 'lacteos', unidad: 'g', precio: 25, alerg: ['lactosa'] },
  crema_leche:      { n: 'Crema de leche', kcal: 340, p: 2, c: 3, g: 36, cat: 'lacteos', unidad: 'ml', precio: 20, alerg: ['lactosa'] },
  mantequilla:      { n: 'Mantequilla', kcal: 717, p: 0.9, c: 0.1, g: 81, cat: 'lacteos', unidad: 'g', precio: 35, alerg: ['lactosa'] },
  mayonesa:         { n: 'Mayonesa', kcal: 680, p: 1, c: 0.6, g: 75, cat: 'condimentos', unidad: 'g', precio: 20, alerg: ['huevo'] },

  frutos_rojos:     { n: 'Frutos rojos congelados', kcal: 32, p: 0.7, c: 7.7, g: 0.3, cat: 'congelados', unidad: 'g', precio: 20 },
  arverjas:         { n: 'Arvejas congeladas', kcal: 81, p: 5.4, c: 14, g: 0.4, cat: 'congelados', unidad: 'g', precio: 10 },

  aceite_oliva:     { n: 'Aceite de oliva', kcal: 884, p: 0, c: 0, g: 100, cat: 'condimentos', unidad: 'ml', precio: 45, basico: true },
  sillao:           { n: 'Sillao (salsa de soya)', kcal: 53, p: 8, c: 4.9, g: 0.6, cat: 'condimentos', unidad: 'ml', precio: 12, alerg: ['gluten'], basico: true },
  comino:           { n: 'Comino', kcal: 375, p: 18, c: 44, g: 22, cat: 'condimentos', unidad: 'g', precio: 40, basico: true },
  canela:           { n: 'Canela molida', kcal: 247, p: 4, c: 81, g: 1.2, cat: 'condimentos', unidad: 'g', precio: 50, basico: true },
  sal:              { n: 'Sal', kcal: 0, p: 0, c: 0, g: 0, cat: 'condimentos', unidad: 'g', precio: 2, basico: true },
  pimienta:         { n: 'Pimienta', kcal: 251, p: 10, c: 64, g: 3.3, cat: 'condimentos', unidad: 'g', precio: 60, basico: true },
  aji_amarillo:     { n: 'Ají amarillo (pasta)', kcal: 40, p: 1, c: 8, g: 0.5, cat: 'condimentos', unidad: 'g', precio: 15 },
};

// Sinónimos para reconocer ingredientes en texto importado
const SINONIMOS = {
  'avena': 'avena', 'chia': 'chia', 'chía': 'chia', 'quinoa': 'quinua', 'quinua': 'quinua',
  'arroz integral': 'arroz_integral', 'arroz': 'arroz_blanco', 'lenteja': 'lentejas',
  'garbanzo': 'garbanzos', 'granola': 'granola', 'almendra': 'almendras',
  'pan integral': 'pan_integral', 'pan': 'pan_blanco', 'atun': 'atun', 'atún': 'atun',
  'miel': 'miel', 'azucar': 'azucar', 'azúcar': 'azucar', 'stevia': 'stevia',
  'platano': 'platano', 'plátano': 'platano', 'banana': 'platano', 'manzana': 'manzana',
  'palta': 'palta', 'aguacate': 'palta', 'tomate': 'tomate', 'limon': 'limon', 'limón': 'limon',
  'brocoli': 'brocoli', 'brócoli': 'brocoli', 'coliflor': 'coliflor', 'zanahoria': 'zanahoria',
  'pimiento': 'pimiento', 'cebolla': 'cebolla', 'ajo': 'ajo', 'kion': 'kion', 'jengibre': 'kion',
  'camote': 'camote', 'batata': 'camote', 'papa': 'papa', 'patata': 'papa', 'lechuga': 'lechuga',
  'espinaca': 'espinaca', 'pepino': 'pepino', 'apio': 'apio', 'zapallito': 'zapallito', 'calabacin': 'zapallito', 'calabacín': 'zapallito',
  'culantro': 'culantro', 'cilantro': 'culantro', 'pollo': 'pollo', 'pechuga': 'pollo',
  'bonito': 'bonito', 'jurel': 'jurel', 'huevo': 'huevo', 'leche descremada': 'leche_desc', 'leche': 'leche_entera',
  'yogur': 'yogur_griego', 'yogurt': 'yogur_griego', 'queso': 'queso_fresco', 'crema de leche': 'crema_leche', 'crema': 'crema_leche', 'nata': 'crema_leche',
  'mantequilla': 'mantequilla', 'mayonesa': 'mayonesa', 'frutos rojos': 'frutos_rojos', 'fresa': 'frutos_rojos', 'arandano': 'frutos_rojos', 'arándano': 'frutos_rojos',
  'arveja': 'arverjas', 'guisante': 'arverjas', 'aceite': 'aceite_oliva', 'sillao': 'sillao', 'soya': 'sillao',
  'comino': 'comino', 'canela': 'canela', 'sal': 'sal', 'pimienta': 'pimienta', 'aji amarillo': 'aji_amarillo', 'ají amarillo': 'aji_amarillo',
};

const ETIQUETAS = ['Alta en proteína', 'Rápida', 'Vegetariana', 'Baja en calorías', 'Sin gluten', 'Económica', 'Batch cooking'];

// i: [clave, cantidad, unidad]   unidad ∈ g | ml | unid
const RECETAS_BASE = [
  // ---------------- DESAYUNOS ----------------
  {
    id: 'r01', nombre: 'Avena cremosa con plátano y chía', tipo: 'desayuno', emoji: '🥣',
    color: ['#FDE68A', '#FCA5A5'], tiempo: 10, porciones: 2,
    etiquetas: ['Rápida', 'Vegetariana', 'Económica'],
    i: [['avena', 80, 'g'], ['leche_desc', 400, 'ml'], ['platano', 1, 'unid'], ['chia', 15, 'g'], ['canela', 2, 'g'], ['miel', 10, 'g']],
    pasos: ['Calienta la leche a fuego medio sin que hierva.', 'Agrega la avena y la canela; cocina 5 minutos removiendo.', 'Sirve y corona con plátano en rodajas, chía y un hilo de miel.'],
  },
  {
    id: 'r02', nombre: 'Tostadas de palta con huevo pochado', tipo: 'desayuno', emoji: '🥑',
    color: ['#BBF7D0', '#86EFAC'], tiempo: 12, porciones: 2,
    etiquetas: ['Alta en proteína', 'Vegetariana', 'Rápida'],
    i: [['pan_integral', 4, 'unid'], ['palta', 1, 'unid'], ['huevo', 2, 'unid'], ['tomate', 1, 'unid'], ['limon', 1, 'unid'], ['sal', 1, 'g'], ['pimienta', 0.5, 'g']],
    pasos: ['Tuesta el pan integral.', 'Aplasta la palta con limón, sal y pimienta.', 'Pocha los huevos 3 minutos en agua con un chorrito de vinagre o limón.', 'Unta la palta, añade tomate en láminas y el huevo encima.'],
  },
  {
    id: 'r03', nombre: 'Quinua con leche y manzana', tipo: 'desayuno', emoji: '🍎',
    color: ['#FEF3C7', '#FDBA74'], tiempo: 25, porciones: 4,
    etiquetas: ['Vegetariana', 'Sin gluten', 'Batch cooking'],
    i: [['quinua', 160, 'g'], ['leche_desc', 600, 'ml'], ['manzana', 2, 'unid'], ['canela', 3, 'g'], ['miel', 20, 'g']],
    pasos: ['Lava bien la quinua y cocínala en 400 ml de agua por 15 minutos.', 'Añade la leche, la canela y la manzana picada; cocina 8 minutos más.', 'Endulza con miel. Se conserva 3 días en refrigeración: ideal para preparar el domingo.'],
  },
  {
    id: 'r04', nombre: 'Bowl de yogur griego, frutos rojos y almendras', tipo: 'desayuno', emoji: '🫐',
    color: ['#DDD6FE', '#F9A8D4'], tiempo: 5, porciones: 2,
    etiquetas: ['Alta en proteína', 'Rápida', 'Vegetariana', 'Baja en calorías'],
    i: [['yogur_griego', 400, 'g'], ['frutos_rojos', 150, 'g'], ['almendras', 20, 'g'], ['chia', 10, 'g'], ['miel', 10, 'g']],
    pasos: ['Sirve el yogur en dos bowls.', 'Agrega los frutos rojos (descongelados o directos), las almendras picadas y la chía.', 'Termina con un hilo de miel.'],
  },
  // ---------------- ALMUERZOS ----------------
  {
    id: 'r05', nombre: 'Bowl de quinua con pollo y verduras asadas', tipo: 'almuerzo', emoji: '🥗',
    color: ['#A7F3D0', '#FDE68A'], tiempo: 35, porciones: 4,
    etiquetas: ['Alta en proteína', 'Sin gluten', 'Batch cooking'],
    i: [['quinua', 240, 'g'], ['pollo', 600, 'g'], ['brocoli', 300, 'g'], ['zanahoria', 2, 'unid'], ['pimiento', 1, 'unid'], ['palta', 1, 'unid'], ['aceite_oliva', 20, 'ml'], ['limon', 2, 'unid'], ['comino', 2, 'g'], ['sal', 3, 'g']],
    pasos: ['Cocina la quinua en el doble de agua por 15 minutos.', 'Sazona el pollo con comino, sal y limón; dóralo a la plancha y córtalo en tiras.', 'Asa brócoli, zanahoria y pimiento con aceite de oliva a 200 °C por 20 minutos.', 'Arma los bowls con quinua, verduras, pollo y palta en láminas.'],
  },
  {
    id: 'r06', nombre: 'Bonito a la plancha con camote y ensalada criolla', tipo: 'almuerzo', emoji: '🐟',
    color: ['#BAE6FD', '#FDBA74'], tiempo: 30, porciones: 4,
    etiquetas: ['Alta en proteína', 'Sin gluten'],
    i: [['bonito', 600, 'g'], ['camote', 600, 'g'], ['cebolla', 1, 'unid'], ['tomate', 2, 'unid'], ['limon', 3, 'unid'], ['culantro', 10, 'g'], ['aceite_oliva', 15, 'ml'], ['ajo', 2, 'unid'], ['sal', 3, 'g']],
    pasos: ['Sancocha el camote en trozos por 20 minutos.', 'Marina el bonito con ajo, sal y limón por 10 minutos.', 'Cocina el pescado a la plancha 3–4 minutos por lado con unas gotas de aceite.', 'Prepara la criolla: cebolla en pluma, tomate, culantro y limón. Sirve todo junto.'],
  },
  {
    id: 'r07', nombre: 'Lentejas guisadas con arroz integral', tipo: 'almuerzo', emoji: '🍛',
    color: ['#FED7AA', '#FCD34D'], tiempo: 45, porciones: 6,
    etiquetas: ['Vegetariana', 'Económica', 'Batch cooking', 'Sin gluten'],
    i: [['lentejas', 400, 'g'], ['arroz_integral', 300, 'g'], ['cebolla', 1, 'unid'], ['ajo', 3, 'unid'], ['zanahoria', 2, 'unid'], ['tomate', 2, 'unid'], ['aji_amarillo', 20, 'g'], ['comino', 2, 'g'], ['aceite_oliva', 20, 'ml'], ['sal', 4, 'g']],
    pasos: ['Remoja las lentejas 1 hora (opcional) y cocínalas 25 minutos.', 'Haz un aderezo con cebolla, ajo, ají amarillo, tomate y comino.', 'Añade la zanahoria en cubos y las lentejas con su caldo; cocina 10 minutos.', 'Cocina el arroz integral aparte (35 minutos). Rinde perfecto para congelar.'],
  },
  {
    id: 'r08', nombre: 'Saltado de pollo light al wok', tipo: 'almuerzo', emoji: '🍳',
    color: ['#FECACA', '#FDE68A'], tiempo: 25, porciones: 4,
    etiquetas: ['Alta en proteína', 'Rápida'],
    i: [['pollo', 600, 'g'], ['cebolla', 2, 'unid'], ['tomate', 3, 'unid'], ['pimiento', 1, 'unid'], ['sillao', 30, 'ml'], ['kion', 10, 'g'], ['ajo', 2, 'unid'], ['arroz_integral', 240, 'g'], ['aceite_oliva', 15, 'ml'], ['culantro', 10, 'g']],
    pasos: ['Cocina el arroz integral.', 'Saltea el pollo en tiras a fuego alto con muy poco aceite.', 'Agrega ajo, kion, cebolla y pimiento en tiras; luego el tomate en gajos.', 'Termina con sillao y culantro. Sirve con el arroz (sin papas fritas: es la versión light).'],
  },
  // ---------------- CENAS ----------------
  {
    id: 'r09', nombre: 'Sopa de verduras con pollo y kion', tipo: 'cena', emoji: '🍲',
    color: ['#FEF9C3', '#BBF7D0'], tiempo: 35, porciones: 4,
    etiquetas: ['Baja en calorías', 'Sin gluten', 'Batch cooking'],
    i: [['pollo', 400, 'g'], ['zanahoria', 2, 'unid'], ['apio', 100, 'g'], ['papa', 300, 'g'], ['zapallito', 1, 'unid'], ['kion', 10, 'g'], ['cebolla', 1, 'unid'], ['culantro', 10, 'g'], ['sal', 4, 'g']],
    pasos: ['Hierve el pollo con cebolla y kion en 2 litros de agua por 15 minutos.', 'Retira, deshilacha el pollo y regresa al caldo.', 'Agrega papa, zanahoria, apio y zapallito; cocina 15 minutos.', 'Sirve con culantro picado.'],
  },
  {
    id: 'r10', nombre: 'Ensalada tibia de atún y garbanzos', tipo: 'cena', emoji: '🥙',
    color: ['#CFFAFE', '#D9F99D'], tiempo: 15, porciones: 2,
    etiquetas: ['Alta en proteína', 'Rápida', 'Sin gluten'],
    i: [['atun', 2, 'unid'], ['garbanzos', 250, 'g'], ['pepino', 1, 'unid'], ['tomate', 2, 'unid'], ['cebolla', 0.5, 'unid'], ['lechuga', 100, 'g'], ['limon', 1, 'unid'], ['aceite_oliva', 10, 'ml'], ['sal', 2, 'g']],
    pasos: ['Calienta los garbanzos 2 minutos en sartén con unas gotas de aceite.', 'Mezcla con pepino, tomate, cebolla y lechuga.', 'Añade el atún escurrido y aliña con limón, aceite y sal.'],
  },
  {
    id: 'r11', nombre: 'Tortilla de espinaca y queso fresco', tipo: 'cena', emoji: '🥬',
    color: ['#D9F99D', '#FEF08A'], tiempo: 15, porciones: 2,
    etiquetas: ['Vegetariana', 'Rápida', 'Baja en calorías', 'Sin gluten'],
    i: [['huevo', 4, 'unid'], ['espinaca', 150, 'g'], ['queso_fresco', 60, 'g'], ['cebolla', 0.5, 'unid'], ['tomate', 1, 'unid'], ['lechuga', 80, 'g'], ['aceite_oliva', 5, 'ml'], ['sal', 1, 'g']],
    pasos: ['Saltea la cebolla y la espinaca 2 minutos.', 'Bate los huevos, añade el queso desmenuzado y la espinaca.', 'Cuaja en sartén antiadherente a fuego bajo, tapado, 6 minutos.', 'Acompaña con ensalada de lechuga y tomate.'],
  },
  {
    id: 'r12', nombre: 'Jurel al horno con brócoli y limón', tipo: 'cena', emoji: '🐠',
    color: ['#BFDBFE', '#A7F3D0'], tiempo: 30, porciones: 4,
    etiquetas: ['Alta en proteína', 'Baja en calorías', 'Sin gluten', 'Económica'],
    i: [['jurel', 600, 'g'], ['brocoli', 400, 'g'], ['limon', 2, 'unid'], ['ajo', 3, 'unid'], ['aceite_oliva', 15, 'ml'], ['pimienta', 1, 'g'], ['sal', 3, 'g'], ['camote', 300, 'g']],
    pasos: ['Precalienta el horno a 200 °C.', 'Coloca el jurel en una fuente con ajo, limón, sal, pimienta y aceite.', 'Rodea con brócoli y camote en rodajas finas.', 'Hornea 18–20 minutos.'],
  },
  // ---------------- SNACKS (extra) ----------------
  {
    id: 'r13', nombre: 'Manzana con almendras', tipo: 'snack', emoji: '🍏',
    color: ['#D9F99D', '#FDE68A'], tiempo: 2, porciones: 1,
    etiquetas: ['Rápida', 'Vegetariana', 'Sin gluten'],
    i: [['manzana', 1, 'unid'], ['almendras', 15, 'g']],
    pasos: ['Corta la manzana en gajos y acompaña con las almendras.'],
  },
  {
    id: 'r14', nombre: 'Bastones de zanahoria y pepino con dip de yogur', tipo: 'snack', emoji: '🥕',
    color: ['#FED7AA', '#BBF7D0'], tiempo: 5, porciones: 2,
    etiquetas: ['Rápida', 'Vegetariana', 'Baja en calorías', 'Sin gluten'],
    i: [['zanahoria', 2, 'unid'], ['pepino', 1, 'unid'], ['yogur_griego', 150, 'g'], ['limon', 1, 'unid'], ['sal', 1, 'g']],
    pasos: ['Corta zanahoria y pepino en bastones.', 'Mezcla el yogur con limón y sal para el dip.'],
  },
];

Object.assign(globalThis, { PASILLOS, INGREDIENTES, SINONIMOS, ETIQUETAS, RECETAS_BASE });
