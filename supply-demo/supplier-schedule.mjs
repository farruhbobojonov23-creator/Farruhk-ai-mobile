import {key} from './journal-core.mjs?v=6';
// Order submission weekdays given by the owner. These are not delivery dates.
export const FREE_FROM_RUB=5000;
export const orderDays=[
 {id:'thu',title:'Четверг',short:'Чт',suppliers:['АЛИДИ','Восток-Запад']},
 {id:'fri',title:'Пятница',short:'Пт',suppliers:['МАРР РУССИЯ']},
 {id:'sun',title:'Воскресенье',short:'Вс',suppliers:['ВЕСТА','ИП Чистякова','ВИРГО','Шанхай-Торг']}
];
const rules=[
 ['thu',/(?:^| )алиди(?: |$)/u],
 ['thu',/(?:^| )восток ?запад(?: |$)/u],
 ['fri',/(?:^| )марр? ?(?:руссия|россия|русия)(?: |$)/u],
 ['sun',/(?:^| )веста(?: |$)/u],
 ['sun',/(?:^| )чист[яи]кова(?: |$)/u],
 ['sun',/(?:^| )вирго(?: |$)/u],
 ['sun',/(?:^| )шанхай ?торг(?: |$)/u]
];
export function orderDayOf(vendor){
 const n=key(vendor).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 return rules.find(([,re])=>re.test(n))?.[0]||'';
}
export const allowedOrderDay=id=>orderDays.some(d=>d.id===id);
export const orderDayLabel=id=>orderDays.find(d=>d.id===id)?.title||'';
export const matchesOrderDay=(vendor,id)=>id==='all'||orderDayOf(vendor)===id;
