/* Additional optional RED ELITE fields. No inferred or fabricated values. */
export const RED_ELITE_FIELDS=Object.freeze({
 subdivision:'Подразделение',rawStandards:'ГОСТ / ТУ / ТР ТС',rawDocuments:'Документы качества',
 processStep4:'Операция 4',processStep5:'Операция 5',processStep6:'Операция 6',
 processRegime1:'Режим 1',processRegime2:'Режим 2',processRegime3:'Режим 3',
 processRegime4:'Режим 4',processRegime5:'Режим 5',processRegime6:'Режим 6',
 transport:'Транспортирование',consistency:'Консистенция',color:'Цвет',smell:'Запах',
 microbiology:'Микробиология',equipment:'Оборудование / инвентарь 1',controlParameters:'Контрольный параметр 1',
 equipment2:'Оборудование / инвентарь 2',controlParameters2:'Контрольный параметр 2',
 equipment3:'Оборудование / инвентарь 3',controlParameters3:'Контрольный параметр 3'
});
export const redFieldId=key=>'red-field-'+key;
export function mountRedFields(editor){
 const details=document.createElement('details');details.className='red-elite-source-fields';
 const summary=document.createElement('summary');summary.textContent='Дополнительные поля RED ELITE';details.append(summary);
 for(const [key,title] of Object.entries(RED_ELITE_FIELDS)){
  const label=document.createElement('label');label.textContent=title;
  const input=document.createElement('textarea');input.id=redFieldId(key);input.maxLength=2000;input.rows=2;
  label.append(input);details.append(label);
 }
 editor.querySelector('.ttk-paper').append(details);
}
export const storageTerms=value=>{
 const s=String(value||'');
 return {temperature:s.match(/\+?\d+(?:[.,]\d+)?\s*(?:…|\.\.\.|–|—|-|до)\s*\+?\d+(?:[.,]\d+)?\s*°?\s*[СC]/i)?.[0]||'',
 expiry:s.match(/\d+(?:[.,]\d+)?\s*(?:час(?:а|ов)?|ч\.?|сут(?:ок|ки)?|дн(?:ей|я)?|день)(?![а-я])/i)?.[0]||''};
};
