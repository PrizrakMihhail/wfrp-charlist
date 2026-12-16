import {allowed,defaults} from './content'
import levels from './data/4e/levels.json'
import reference from './data/4e/reference.json'
import items from './data/4e/items.json'
import {careerInfo,splitSkills} from './fourth'
import {fromBook,type Item} from './gear'

const classes=new Map(reference.filter(r=>r.source==='career-class').map(r=>[r.name,r.detail.split('Имущество — ')[1]]))
function gearOptions(content:typeof defaults){
  const melee=items.filter(t=>t.source==='item-melee-weapon'&&allowed(t,content))
  const variants:Record<string,string[]>={
    'Предмет (кисть, или резец, или писчее перо)':['Кисть','Резец','Писчее перо'],
    'Религиозный символ (Райи - пшеничный сноп или спираль)':['Религиозный символ (Райи — пшеничный сноп)','Религиозный символ (Райи — спираль)'],
    'Ряса (голубая, зеленая или бирюзовая)':['Ряса (голубая)','Ряса (зелёная)','Ряса (бирюзовая)'],
    'Предмет (оружие ближнего боя на выбор)':melee.map(t=>t.name),
    'Предмет (двуручное или основное оружие на выбор)':melee.filter(t=>['Двуручное','Основное'].includes(t.group)).map(t=>t.name),
  }
  return variants
}
export function startingSets(levelId:number,content=defaults){
  const variants=gearOptions(content)
  const {career,level}=careerInfo(levelId)
  if(!career||!level) return []
  const first=level.tier===1?level:levels.find(t=>t.career===career.id&&t.tier===1)!
  return [
    {title:'Класс · '+career.group,text:classes.get(career.group)??'',id:'class'},
    {title:'Первая ступень · '+first.name,text:first.equipment,id:'career'+first.id},
  ].map(({text,title,id})=>({title,id,rows:splitSkills(text.replaceAll('Мешок, большой','Мешок§ большой')).filter(Boolean).map((part,i)=>{
    const label=part.replaceAll('§',',')
    const options=variants[label]??label.split(/ или (?![^()]*\))/)
    return {key:id+'-'+i,label,options,custom:label==='Рабочие инструменты (на выбор)'}
  })}))
}
export function portion(raw:string){
  const match=raw.match(/ \(?(\d+d10|\d+|несколько) шт\.\)?$/)
  const name=raw.slice(0,match?.index??raw.length).replace(/^Предмет \((.*)\)$/,'$1')
  const count=match?.[1]??'1'
  return {name,count,dice:count.endsWith('d10')?parseInt(count):0}
}
function toItem(name:string,quantity:number,book:Map<string,typeof items[number]>):Item {
  const base=name.split(' (')[0]
  const source=book.get(name)??book.get('(2Р) '+name)??book.get(base)??book.get('(2Р) '+base)
    ??[...book.values()].find(t=>t.name.startsWith(name+' (')&&/ \(\d+ штук\)$/.test(t.name))
  if(!source) return {name,quantity,weight:0,notes:'Вес не указан',category:'other'}
  const item=fromBook(source)
  if(/ \(\d+ штук\)$/.test(source.name)&&name!==source.name){
    item.notes=[item.notes,'Цена за упаковку · '+source.name+' · '+item.price].filter(Boolean).join('\n')
    item.price=''
  }
  return {...item,name,quantity}
}
export function collectGear(levelId:number,data:FormData,gaps:string[],content=defaults){
  const book=new Map(items.filter(t=>allowed(t,content)).map(t=>[t.name,t]))
  const result:Item[]=[]
  for(const set of startingSets(levelId,content)) for(const row of set.rows){
    const {key,options,label,custom}=row
    const choice=options.length===1?options[0]:String(data.get(key)??'')
    const detail=custom?String(data.get(key)??'').trim():''
    if(!options.includes(choice)||(custom&&!detail)){
      gaps.push('Не выбрано имущество · '+label)
      continue
    }
    const {name,count,dice}=portion(choice)
    const quantity=Number(dice||count==='несколько'?data.get(key+'-qty'):count)
    if(!quantity){
      gaps.push('Не указано количество · '+name)
      continue
    }
    if(!Number.isInteger(quantity)||quantity<Math.max(1,dice)||quantity>(dice?dice*10:999999))
      throw new Error('Проверьте количество · '+name)
    result.push(toItem(custom?'Рабочие инструменты ('+detail+')':name,quantity,book))
  }
  return result
}
