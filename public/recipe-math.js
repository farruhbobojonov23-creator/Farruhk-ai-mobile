export const sanpinNumber='2.3/2.4.4282-26';
export const regulatoryBasis='Нормативная основа: СанПиН '+sanpinNumber+', ТР ТС 021/2011; структура ТТК — ГОСТ 31987-2012. Применяются действующие редакции.';
export function scopeForName(text,name){
 const label=String(name||'').trim()||'Название блюда';
 const source=String(text||rollTemplate.scope);
 if(source.startsWith('Настоящая ТТК распространяется на блюдо «'))return source.replace(/«[^»]*»/,()=> '«'+label+'»');
 return source.replace(/\{name\}/g,()=>label);
}
export function storageWithSanpin(text){
 const source=String(text||'').replace(/2\.3\/2\.4\.3590-20/g,sanpinNumber).trim();
 return source.includes(sanpinNumber)?source:source+(source?'\n':'')+'Оформление, подача, реализация и хранение - в соответствии с СанПиН '+sanpinNumber+'.';
}
export const rollTemplate={
 scope:'Настоящая ТТК распространяется на блюдо «{name}», изготавливаемое и реализуемое предприятием «Суши Бери», включая отпуск на вынос и доставку. Карта определяет рецептуру, выход, последовательность приготовления, оформление и показатели качества блюда. Предназначена для поваров и контроля выпуска готовой продукции.',
 rawRequirements:'Сырьё соответствует применимым техническим регламентам ЕАЭС. При приёмке проверяют маркировку, целостность упаковки, срок годности, условия перевозки и сопроводительные документы; ветеринарные документы — для подконтрольной продукции. Не допускается сырьё с признаками порчи или истёкшим сроком годности.',
 preparation:'Сырьё и готовые компоненты обрабатывают раздельно маркированным инвентарём. Рис и начинки готовят по утверждённым инструкциям на соответствующие полуфабрикаты. Соблюдают личную гигиену и исключают перекрёстное загрязнение.',
 forming:'На нори распределяют готовый заправленный рис и начинку по рецептуре. Формуют ролл с помощью подготовленной циновки. Расположение нори и наружного покрытия соответствует конкретному изделию.',
 serving:'Ролл нарезают на 8 равных частей, сохраняя форму. Оформляют согласно рецептуре, подают на чистой посуде или упаковывают в тару для контакта с пищей.',
 storage:'Срок годности, установленный предприятием: 12 часов с момента приготовления при +2…+6 °C. Маркируют дату и время приготовления и окончания срока годности. Хранят защищённым от загрязнения, соблюдая товарное соседство и холодовую цепь при доставке. По истечении срока реализация запрещена.',
 appearance:'Форма сохранена, нарезка ровная; состав, цвет и оформление соответствуют рецептуре. Без заветривания и посторонних включений.',
 taste:'Вкус и запах свойственны составу, без посторонних оттенков; рис держит форму, начинка имеет характерную для подготовленных компонентов консистенцию.',
 safety:'Показатели безопасности соответствуют применимым требованиям ТР ТС 021/2011 и профильных регламентов. Контроль — по программе производственного контроля и процедурам ХАССП. Срок годности и режимы технологии требуют обоснования и утверждения предприятием.'
};
export function nextCardNumber(recipes=[]){const used=new Set(recipes.map(r=>String(r.cardNumber||'')));let n=1;while(used.has(String(n).padStart(3,'0')))n++;return String(n).padStart(3,'0')}
export function cardDateNow(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
export const nutritionKeys=['protein','fat','carbs','kcal'];
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
export function grossFromNet(net,loss){if(!number(net)||!number(loss)||Number(net)<0||Number(loss)<0||Number(loss)>=100)return null;return Math.round(Number(net)/(1-Number(loss)/100)*10000)/10000}
export function calculateNutrition(ingredients,yieldGrams){
 if(!ingredients.length||!number(yieldGrams)||Number(yieldGrams)<=0)return null;
 const total=Object.fromEntries(nutritionKeys.map(k=>[k,0]));
 for(const i of ingredients){
  if(!number(i.grams)||!number(i.grossGrams)||Number(i.grams)<0||Number(i.grossGrams)<=0||Number(i.grossGrams)<Number(i.grams)||nutritionKeys.some(k=>!number(i.nutrition?.[k])||Number(i.nutrition[k])<0))return null;
  // Gross purchase weight adjusted for the discarded fraction. Nutrient data describe the edible ingredient.
  const edibleFraction=Number(i.grams)/Number(i.grossGrams);
  for(const k of nutritionKeys)total[k]+=Number(i.nutrition[k])*Number(i.grossGrams)*edibleFraction/100;
 }
 return Object.fromEntries(nutritionKeys.map(k=>[k,Math.round(total[k]/Number(yieldGrams)*100*1e6)/1e6]));
}
// Reuse only nutrient values that the owner actually entered in saved TTKs.
// Unknown foods and conflicting entries are never guessed from their names.
export function nutritionReference(recipes=[]){
 const byName=new Map(),ambiguous=new Set();
 for(const recipe of recipes||[])for(const ingredient of recipe.ingredients||[]){
  // A generic value reused from USDA is still an estimate, not confirmed label data.
  if(ingredient.nutritionOrigin==='reference')continue;
  const key=String(ingredient.name||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU');
  if(!key||ambiguous.has(key)||nutritionKeys.some(k=>!number(ingredient.nutrition?.[k])||Number(ingredient.nutrition[k])<0))continue;
  const value=Object.fromEntries(nutritionKeys.map(k=>[k,Number(ingredient.nutrition[k])]));
  const prior=byName.get(key);
  if(prior&&nutritionKeys.some(k=>Math.abs(prior[k]-value[k])>1e-6)){byName.delete(key);ambiguous.add(key)}
  else byName.set(key,value);
 }
 return byName;
}
export function nutritionMissing(ingredients=[],yieldGrams){
 const problems=[];
 if(!number(yieldGrams)||Number(yieldGrams)<=0)problems.push('Не указан выход готового блюда.');
 if(!ingredients.length)problems.push('Добавь ингредиенты.');
 for(const [index,i] of ingredients.entries()){
  const name=String(i.name||'').trim()||'Ингредиент №'+(index+1);
  if(!number(i.grams)||Number(i.grams)<=0||!number(i.grossGrams)||Number(i.grossGrams)<Number(i.grams))
   problems.push(name+': проверь нетто и брутто.');
  const missing=nutritionKeys.filter(k=>!number(i.nutrition?.[k])||Number(i.nutrition[k])<0);
  if(missing.length)problems.push(name+': нет '+missing.map(k=>({protein:'белков',fat:'жиров',carbs:'углеводов',kcal:'ккал'})[k]).join(', ')+' на 100 г.');
 }
 return problems;
}
export function nutritionOnPortion(per100,yieldGrams){
 if(!per100||!number(yieldGrams)||Number(yieldGrams)<=0||nutritionKeys.some(k=>!number(per100[k])||Number(per100[k])<0))return null;
 return Object.fromEntries(nutritionKeys.map(k=>[k,Math.round(Number(per100[k])*Number(yieldGrams)/100*1e6)/1e6]));
}
export function calculateNutritionBoth(ingredients,yieldGrams){
 const per100=calculateNutrition(ingredients,yieldGrams);
 const perPortion=nutritionOnPortion(per100,yieldGrams);
 return per100&&perPortion?{per100,perPortion,weightGrams:Number(yieldGrams)}:null;
}
export const recipeCategories=['Холодные роллы','Запечённые роллы','Темпурные роллы','Маки-роллы','Гунканы','Воки','Суши','Беридоги','Закуски','Онигири','Полуфабрикаты'];
export function lossFromWeights(gross,net){if(!number(gross)||!number(net)||Number(gross)<=0||Number(net)<0||Number(net)>Number(gross))return null;return Math.round((1-Number(net)/Number(gross))*1000000)/10000}
/** Ignore only fully blank, untouched add-row placeholders.
 * Partially entered ingredients stay visible to validation and must not be
 * silently dropped from food-safety or nutrition calculations.
 */
export function filledIngredientRows(rows=[]){
 return rows.filter(i=>String(i?.name??'').trim()||
  (i?.grams!==null&&i?.grams!==undefined&&i?.grams!=='')||
  (i?.grossGrams!==null&&i?.grossGrams!==undefined&&i?.grossGrams!==''));
}
export function netYield(ingredients){if(!ingredients.length||ingredients.some(i=>!number(i.grams)||Number(i.grams)<=0))return null;return Math.round(ingredients.reduce((sum,i)=>sum+Number(i.grams),0)*10000)/10000}
export function legacyTemplateFor(category,pieces=8){
 const count=[1,4,6,8,16].includes(Number(pieces))?Number(pieces):8;
 const t={...rollTemplate,storage:storageWithSanpin(rollTemplate.storage),serving:count===1?rollTemplate.serving.replace('Ролл нарезают на 8 равных частей, сохраняя форму.','Ролл отпускают целиком (1 шт.), сохраняя форму.'):rollTemplate.serving.replace('8 равных',count+' равных')};
 const cooling=' При холодильном хранении охлаждают по утверждённой инструкции с контролем времени и температуры. Охлаждение входит в 12 часов срока годности; повторный нагрев срок не продлевает.';
 if(category==='Запечённые роллы'){
  t.forming+=' Нарезают, наносят шапочку по рецептуре, запекают по утверждённой инструкции с контролем времени, температуры и готовности.';
  t.serving='Подготовленный ролл делят на '+count+' равных частей до запекания. После запекания оформляют и отпускают по утверждённому режиму горячей подачи.';t.storage+=cooling;
 }
 if(category==='Темпурные роллы'){
  t.forming+=' Покрывают кляром и панировкой по рецептуре, обжаривают по утверждённой инструкции с контролем фритюрного жира, времени, температуры и готовности. Удаляют избыток масла.';
  t.serving='После обжаривания ролл нарезают на '+count+' равных частей, оформляют и отпускают по утверждённому режиму горячей подачи.';t.storage+=cooling;
 }
 if(category==='Маки-роллы')t.forming='На нори распределяют готовый рис и начинку по рецептуре. Формуют ролл нори наружу с помощью подготовленной циновки.';
 if(['Гунканы','Суши','Воки','Беридоги'].includes(category)){
  t.forming=({Гунканы:'Формуют порцию готового риса, оборачивают нори и выкладывают подготовленную начинку согласно рецептуре. Запекание, если предусмотрено, выполняют по отдельной утверждённой инструкции.',Суши:'Формуют порцию готового риса; сверху укладывают подготовленный компонент согласно рецептуре. Для рыбы без тепловой обработки используют сырьё, пригодность которого для такого применения подтверждена.',Воки:'Подготовленные компоненты готовят в воке в последовательности по рецептуре. Соус и гарнир добавляют по рецептуре; время, температура и контроль готовности — по утверждённой инструкции.',Беридоги:'Подготовленную основу и начинку собирают согласно рецептуре, добавляют предусмотренные соусы и топпинги. Тепловую обработку, если предусмотрена, выполняют по утверждённой инструкции.'})[category];
  t.serving='Порционируют согласно рецептуре, оформляют и отпускают на чистой посуде или в пищевой упаковке.';
  t.appearance='Форма и выкладка аккуратные; состав, цвет и оформление соответствуют рецептуре. Без посторонних включений.';
  if(['Воки','Беридоги','Гунканы'].includes(category))t.storage+=cooling;
 }
 return t;
}
const categoryDescriptions={
 'Полуфабрикаты':{
  preparation:'Сырьё для полуфабриката подготавливают по его отдельной рецептуре, соблюдая раздельную обработку.',
  forming:'Выполняют предусмотренные операции изготовления полуфабриката. Параметры обработки и контроль готовности указывают в утверждённой инструкции.',
  appearance:'Полуфабрикат имеет установленную форму, массу и однородность, соответствующие спецификации.',
  taste:'Вкус и запах полуфабриката соответствуют обработанному сырью; органолептическую оценку проводят по инструкции для данного вида продукции.',
  handling:'Полуфабрикат маркируют с указанием даты и времени изготовления и предназначения. Условия и срок хранения определяют по утверждённой документации на конкретный полуфабрикат.'
 },
 'Закуски':{
  preparation:'Подготавливают компоненты закуски по рецептуре, соблюдая раздельную обработку сырья и готовой продукции.',
  forming:'Закуску готовят и собирают в последовательности, указанной в утверждённой рецептуре. Предусмотренную тепловую обработку выполняют по рабочей инструкции.',
  appearance:'Порция закуски оформлена аккуратно; размер, цвет и комплектность соответствуют рецептуре.',
  taste:'Вкус, запах и текстура компонентов закуски характерны для рецептуры; без посторонних оттенков.',
  handling:'Закуски отпускают с предусмотренными соусами и дополнениями. Режим подачи определяют по фактическому способу приготовления.'
 },
 'Онигири':{
  preparation:'Подготавливают рис, начинку и нори для онигири по рецептуре. Готовые компоненты защищают от повторного загрязнения.',
  forming:'Порционируют рис, размещают начинку и формуют онигири согласно рецептуре. Нори и отделку добавляют в установленной последовательности.',
  appearance:'Онигири сохраняет заданную форму; рис и начинка распределены аккуратно, оболочка нори соответствует оформлению по рецептуре.',
  taste:'Вкус риса, начинки и нори онигири соответствует рецептуре. Рис сохраняет форму, начинка имеет характерную консистенцию.',
  handling:'Онигири отпускают целыми изделиями. Упаковка сохраняет форму; условия хранения и доставки выбирают по составу начинки и утверждённым данным.'
 },
 'Холодные роллы':{
  preparation:'Подготавливают заправленный рис, нори и начинки по рецептуре. Охлаждённые компоненты достают непосредственно перед сборкой; сырьё и готовую продукцию обрабатывают раздельно.',
  forming:'На нори распределяют заправленный рис, размещают начинку и формуют плотный ролл. Наружное покрытие и расположение нори выполняют по рецептуре.',
  appearance:'Ровные кусочки ролла сохраняют форму; рис и начинка распределены равномерно. Покрытие соответствует рецептуре, без заветривания.',
  taste:'Вкус и запах риса, начинки и покрытия соответствуют рецептуре. Рис мягкий, держит форму; текстура начинки свойственна подготовленным продуктам.',
  handling:'Подают без дополнительного нагрева. При хранении и доставке поддерживают утверждённый холодильный режим.'
 },
 'Запечённые роллы':{
  preparation:'Подготавливают заправленный рис, нори, начинки и смесь для запекания по рецептуре. Компоненты, требующие предварительной тепловой обработки, готовят по отдельной инструкции.',
  forming:'Формуют ролл, делят на предусмотренное количество частей и наносят смесь для запекания. Запекают по утверждённому режиму с контролем времени, температуры и готовности начинки.',
  appearance:'Кусочки сохраняют форму; шапочка равномерно запечена, без подгоревших участков. Цвет и топпинги соответствуют рецептуре.',
  taste:'Вкус и аромат запечённой начинки и соуса характерны для рецептуры. Рис мягкий, шапочка имеет предусмотренную консистенцию; без горелого привкуса.',
  handling:'Оформляют после запекания и отпускают по утверждённому режиму горячей подачи. Холодильное хранение допускается только по утверждённой схеме охлаждения.'
 },
 'Темпурные роллы':{
  preparation:'Подготавливают рис, нори, начинки, кляр и панировку по рецептуре. Фритюр и масло готовят по рабочей инструкции; контролируют состояние фритюрного жира.',
  forming:'Формуют ролл, покрывают кляром и панировкой, если они предусмотрены рецептурой. Обжаривают по утверждённому режиму с контролем температуры масла, времени и готовности начинки. Дают стечь избытку масла.',
  appearance:'Ролл сохраняет форму; корочка равномерная, характерного для рецептуры цвета, без подгорания и избыточного масла.',
  taste:'Корочка хрустящая при отпуске, рис и начинка имеют характерную консистенцию. Без вкуса прогорклого масла и подгоревшей панировки.',
  handling:'Отпускают после обжаривания, сохраняя качество корочки. Упаковку выбирают с учётом горячего продукта; режим и время доставки утверждают для данного блюда.'
 },
 'Маки-роллы':{
  preparation:'Подготавливают листы нори, заправленный рис и начинку, нарезанную по рецептуре. Охлаждённые компоненты держат в утверждённом холодильном режиме до сборки.',
  forming:'Рис распределяют по нори, укладывают начинку и формуют компактный ролл нори наружу. Край закрепляют, сохраняя равномерное распределение риса и начинки.',
  appearance:'Компактные ровные кусочки, нори снаружи; начинка видна на срезе. Без разрывов оболочки и рассыпания риса.',
  taste:'Вкус нори, заправленного риса и выбранной начинки соответствует рецептуре. Рис мягкий и связный; нори без избыточного размокания.',
  handling:'Подают без нагрева, сохраняя форму и качество нори. При хранении и доставке соблюдают утверждённый холодильный режим.'
 },
 'Гунканы':{
  preparation:'Подготавливают заправленный рис, полоски нори и начинку по рецептуре. Готовые начинки защищают от загрязнения и хранят в утверждённом режиме до сборки.',
  forming:'Формуют рисовую основу, оборачивают полоской нори с бортиком и выкладывают порцию начинки. Если рецептурой предусмотрено запекание, выполняют его по отдельному утверждённому режиму.',
  appearance:'Рисовая основа сохраняет форму; бортик нори целый, начинка аккуратно размещена внутри. Для запечённого варианта поверхность соответствует рецептуре.',
  taste:'Вкус и аромат нори, риса и начинки соответствуют рецептуре. Консистенция начинки характерна для её состава, рис держит форму.',
  handling:'Отпускают целыми изделиями. Холодные и запечённые варианты подают, хранят и доставляют по соответствующим утверждённым режимам.'
 },
 'Воки':{
  preparation:'Подготавливают лапшу, овощи, мясо, птицу или морепродукты и соус по рецептуре. Лапшу предварительно готовят по инструкции; сырые и готовые компоненты обрабатывают раздельно.',
  forming:'Подготовленные овощи и мясо, птицу или морепродукты готовят в воке в последовательности по рецептуре. Добавляют лапшу и соус, перемешивают и доводят до готовности с контролем времени и температуры.',
  appearance:'Лапша сохраняет характерную форму, равномерно перемешана с овощами, мясом, птицей или морепродуктами и покрыта соусом. Состав и оформление соответствуют рецептуре; без подгоревших участков.',
  taste:'Вкус и запах лапши, овощей, мяса, птицы или морепродуктов и соуса соответствуют составу, без посторонних оттенков. Лапша упругая, не разваренная и не слипшаяся; овощи и основной продукт имеют консистенцию, предусмотренную рецептурой.',
  handling:'Порционируют и отпускают по утверждённому режиму горячей подачи. Упаковка пригодна для горячего блюда; холодильное хранение — только по утверждённой схеме охлаждения.'
 },
 'Суши':{
  preparation:'Подготавливают заправленный рис и верхний компонент по рецептуре. Рыбу, морепродукты и другие продукты обрабатывают по инструкции для конкретного вида сырья.',
  forming:'Формуют порцию риса и укладывают подготовленный компонент сверху. Полоску нори, соус и отделку применяют, если они предусмотрены рецептурой.',
  appearance:'Рисовая основа аккуратная, верхний компонент равномерно размещён и соответствует размеру изделия. Без заветривания и посторонних включений.',
  taste:'Вкус и запах риса и верхнего компонента соответствуют рецептуре, без посторонних оттенков. Рис мягкий, сохраняет форму; консистенция рыбы, морепродуктов или другого верхнего компонента характерна для подготовленного продукта.',
  handling:'Отпускают целыми изделиями без нарезки. Для холодных вариантов соблюдают утверждённый холодильный режим хранения и доставки.'
 },
 'Беридоги':{
  preparation:'Подготавливают основу, начинку, соусы и топпинги по рецептуре Беридога. Начинку, кляр и панировку, если предусмотрены, готовят по отдельным рабочим инструкциям.',
  forming:'Основу формуют и готовят способом, указанным в рецептуре; при обжаривании контролируют масло, время, температуру и готовность. Размещают начинку, соусы и топпинги в установленной последовательности.',
  appearance:'Изделие сохраняет характерную форму Беридога; начинка, соусы и топпинги распределены аккуратно. Обжаренная поверхность, если предусмотрена, без подгорания.',
  taste:'Вкус основы, начинки и соусов соответствует рецептуре. Для обжаренного варианта корочка хрустящая при отпуске; без привкуса прогорклого масла.',
  handling:'Отпускают целым изделием с оформлением по рецептуре. Режим подачи, хранения и доставки выбирают по фактическому способу приготовления и утверждённым условиям.'
 }
};
const previousCategoryFields={
 "Воки": {
  "preparation": "Подготавливают овощи, белковый компонент, соус и гарнир по рецептуре. Лапшу или рис предварительно готовят по инструкции; сырые и готовые компоненты обрабатывают раздельно.",
  "forming": "Компоненты готовят в воке в последовательности, предусмотренной рецептурой. Добавляют гарнир и соус, перемешивают и доводят до готовности с контролем времени и температуры.",
  "appearance": "Компоненты равномерно распределены и покрыты соусом. Нарезка, цвет и оформление соответствуют рецептуре; без подгоревших участков.",
  "taste": "Вкус и аромат гарнира, овощей, основного компонента и соуса соответствуют рецептуре. Гарнир не переварен; текстура овощей и начинки соответствует предусмотренной степени готовности."
 },
 "Суши": {
  "taste": "Вкус риса и верхнего компонента соответствует рецептуре. Рис мягкий, сохраняет форму; текстура рыбы или другой начинки характерна для подготовленного продукта."
 }
};
const categorySafetyChecks={
 "Полуфабрикаты": "Контролируют разделение сырья и готовых полуфабрикатов, маркировку, фактические параметры обработки и утверждённые условия хранения.",
 "Закуски": "Контролируют подготовку компонентов закуски, предусмотренную обработку и защиту готовой порции от повторного загрязнения.",
 "Онигири": "Контролируют подготовку риса и начинки онигири, чистоту инвентаря при формовке и утверждённые условия хранения готовых изделий.",
 "Холодные роллы": "Контролируют пригодность компонентов без дополнительного нагрева, холодильное хранение и раздельную обработку сырья и готовой продукции.",
 "Запечённые роллы": "Контролируют режим запекания и готовность компонентов, требующих тепловой обработки; соблюдают утверждённые условия горячей подачи или охлаждения.",
 "Темпурные роллы": "Контролируют состояние фритюрного жира, режим обжаривания и готовность компонентов, требующих тепловой обработки.",
 "Маки-роллы": "Контролируют пригодность риса и начинки для подачи без дополнительного нагрева, холодильный режим и чистоту инвентаря при сборке.",
 "Гунканы": "Контролируют подготовку рисовой основы и верхнего компонента; для холодного варианта соблюдают холодильный режим, для запечённого — режим запекания.",
 "Воки": "Контролируют тепловую обработку мяса, птицы или морепродуктов и готовность лапши; исключают контакт сырья с готовым блюдом, соблюдают утверждённый режим горячей подачи.",
 "Суши": "Контролируют пригодность верхнего компонента для предусмотренного способа подачи; для рыбы без тепловой обработки требуется подтверждённая пригодность сырья.",
 "Беридоги": "Контролируют готовность основы и начинки, а при обжаривании — состояние фритюрного жира и режим обработки; готовые компоненты защищают от повторного загрязнения."
};
export function templateFor(category,pieces=8){
 const d=categoryDescriptions[category];
 if(!d)return legacyTemplateFor(category,pieces);
 const count=Math.max(1,Math.trunc(Number(pieces)||8));
 const sliced=['Холодные роллы','Запечённые роллы','Темпурные роллы','Маки-роллы'].includes(category);
 const serving=sliced?(count===1?'Изделие отпускают целиком (1 шт.).':category==='Запечённые роллы'?'Перед запеканием ролл делят на '+count+' равных частей.':'Готовый ролл нарезают на '+count+' равных частей, сохраняя форму.'):'Отпускают '+count+' шт. или порций согласно рецептуре, без нарезки изделия на части.';
 return {...rollTemplate,
  rawRequirements:rollTemplate.rawRequirements+' Подготовка компонентов для категории «'+category+'» должна соответствовать рецептуре и инструкциям на полуфабрикаты.',
  preparation:d.preparation,forming:d.forming,serving:serving+' '+d.handling,
  storage:storageWithSanpin(d.handling+' Оформление и комплектность — по рецептуре. Срок годности, температура и условия реализации устанавливаются для конкретного блюда по утверждённым данным предприятия. Маркируют время приготовления и окончания срока годности.'),
  appearance:d.appearance,taste:d.taste,
  safety:rollTemplate.safety+' '+categorySafetyChecks[category]
 };
}
/** Build product-specific editable field suggestions from the actual recipe.
 * No inferred heating temperatures, holding periods or allergen certifications:
 * generic HACCP instructions remain in the category template until confirmed. */
function legacyIndividualRecipeFields(recipe={}){
 const category=String(recipe.category||'Холодные роллы');
 const pieces=Math.max(1,Math.trunc(Number(recipe.pieces)||8));
 const base=templateFor(category,pieces);
 const name=String(recipe.name||'').trim();
 const raw=Array.isArray(recipe.ingredients)?recipe.ingredients:[];
 const names=[...new Set(raw.map(i=>String(i?.name||'').trim()).filter(Boolean))];
 const shown=names.slice(0,7);
 const composition=shown.join(', ')+(names.length>shown.length?' и ещё '+(names.length-shown.length)+' ингредиентов':'');
 const title=name?'«'+name+'»':'данного блюда';
 const ingredients=composition||'компоненты из рецептуры';
 const amount=Number(recipe.netYieldGrams)>0?' Выход по рецептуре: '+Number(recipe.netYieldGrams).toLocaleString('ru-RU')+' г.':'';
 return {
  ...base,
  scope:scopeForName(base.scope,name),
  rawRequirements:base.rawRequirements+' Для '+title+' до начала работы сверяют маркировку и пригодность позиций рецептуры: '+ingredients+'.',
  preparation:base.preparation+' Для '+title+' отдельно подготовить компоненты: '+ingredients+'. Массу каждого компонента взять из строки рецептуры.',
  forming:base.forming+' При формовке '+title+' распределить указанную в таблице рецептуры начинку: '+ingredients+'.',
  serving:base.serving+' Подача '+title+' — '+pieces+' шт. по указанному выходу.'+amount,
  storage:base.storage+' Для '+title+' режим и срок подтверждаются действующей утверждённой картой предприятия.',
  appearance:base.appearance+' Контроль '+title+': все компоненты из рецептуры присутствуют, без повреждений и посторонних включений.',
  taste:base.taste+' У '+title+' органолептические характеристики сверяют с утверждённым образцом; отклонения фиксируют.',
  safety:base.safety+' Для '+title+' отдельно проверяют технологические условия и документы на используемые компоненты: '+ingredients+'.'
 };
}

// Compact category-specific autofill. No guessed cooking parameters or shelf life.
function previousCompactRecipeFields(recipe={}){
 const category=String(recipe.category||'Холодные роллы'),pieces=Math.max(1,Math.trunc(Number(recipe.pieces)||8));
 const base=templateFor(category,pieces),d=categoryDescriptions[category];
 const cold=['Холодные роллы','Маки-роллы'].includes(category);
 const org=String(recipe.projectName||'Суши Бери').trim();
 const requestedStorage=cold&&/суши[\s-]*бери|sushi[\s-]*beri/i.test(org)
  ?' Предлагаемый режим предприятия: 12 часов с момента приготовления при +2…+6 °C; подтвердить для блюда.'
  :' Срок и температура — по подтверждённым данным для блюда.';
 const name=String(recipe.name||'').trim()||'указанное блюдо';
 const sliced=['Холодные роллы','Запечённые роллы','Темпурные роллы','Маки-роллы'].includes(category);
 return {...base,
  scope:'ТТК распространяется на блюдо «'+name+'», изготовляемое и реализуемое предприятием «'+org+'», включая вынос и доставку.',
  rawRequirements:'Сырьё соответствует применимым техрегламентам ЕАЭС. Проверяют маркировку, срок годности, упаковку, температурный режим и сопроводительные документы. Сырьё с признаками порчи не используют.',
  preparation:d?.preparation||base.preparation,
  forming:d?.forming||base.forming,
  serving:sliced?(category==='Запечённые роллы'?'Перед запеканием делят ролл на '+pieces+' равных частей.':'Нарезают на '+pieces+' равных частей.')+' Оформляют по рецептуре.':'Порционируют и оформляют по рецептуре.',
  storage:(d?.handling||base.storage)+requestedStorage+' Маркируют время изготовления и окончания срока. СанПиН '+sanpinNumber+'.',
  appearance:d?.appearance||base.appearance,taste:d?.taste||base.taste,
  safety:'Безопасность — по ТР ТС 021/2011, профильным регламентам и программе производственного контроля (ХАССП). '+(categorySafetyChecks[category]||'')
 };
}

// Preserve compact A4 text, but identify each dish and its actual ingredients.
export function individualRecipeFields(recipe={}){
 const base=previousCompactRecipeFields(recipe);
 const name=String(recipe.name||'').trim()||'указанное блюдо';
 const title='«'+name+'»';
 const names=[...new Set((Array.isArray(recipe.ingredients)?recipe.ingredients:[]).map(i=>String(i?.name||'').trim()).filter(Boolean))];
 const list=names.slice(0,3).join(', ')+(names.length>3?' и др.':'');
 const ingredients=list||'компоненты по рецептуре';
 const pieces=Math.max(1,Math.trunc(Number(recipe.pieces)||8));
 return {...base,
  rawRequirements:'Для '+title+' проверяют '+ingredients+'. Приёмка: маркировка, сроки, упаковка, температура и документы по ТР ЕАЭС; сырьё с признаками порчи исключают.',
  preparation:base.preparation+' Состав: '+ingredients+'.',
  forming:base.forming+' Состав: '+ingredients+'.',
  serving:base.serving+' '+title+' — '+pieces+' шт. по карте.',
  storage:base.storage+' '+title+': по утверждённым данным предприятия.',
  appearance:base.appearance+' Контроль '+title+'.',
  taste:base.taste+' Сверяют с образцом '+title+'.',
  safety:base.safety+' Контроль '+title+'.'
 };
}

export const categoryTextFields=['rawRequirements','preparation','forming','serving','storage','appearance','taste','safety'];
// Upgrade known default text only. User-written descriptions remain intact.
export function resolveCategoryFields(recipe){
 if(recipe.customTemplate===true)return {...recipe};
 const next=String(recipe.name||'').trim()?individualRecipeFields(recipe):templateFor(recipe.category,recipe.pieces);
 const legacy=legacyIndividualRecipeFields(recipe);
 const compact=previousCompactRecipeFields(recipe);
 const known=recipeCategories.flatMap(c=>[legacyTemplateFor(c,recipe.pieces),templateFor(c,recipe.pieces),{...previousCategoryFields[c],safety:rollTemplate.safety+' Контролируют подготовку компонентов и операции, указанные в технологическом процессе категории «'+c+'».'}]);
 const result={...recipe};
 for(const key of categoryTextFields){
  const text=key==='forming'?(recipe.forming||recipe.technology):recipe[key];
  if(!text||text===legacy[key]||text===compact[key]||text===rollTemplate[key]||known.some(t=>text===t[key]))result[key]=next[key];
 }
 if(!recipe.scope||recipe.scope===legacy.scope||recipe.scope===scopeForName(rollTemplate.scope,recipe.name))result.scope=next.scope;
 if(result.forming!==recipe.forming)result.technology=result.forming;
 return result;
}

