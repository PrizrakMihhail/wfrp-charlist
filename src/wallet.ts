import type {Character} from './model'

export const standardRates={silverPerGold:20,copperPerSilver:12}
export type Coin='gold'|'silver'|'copper'
export type Balance=Pick<Character,Coin>
export type Operation='add'|'subtract'|'exchange'|'split'
const unit={gold:'кр.',silver:'ш.',copper:'п.'}

export function transaction(c:Character,coin:Coin,action:Operation,amount=0){
  const next:Balance={gold:c.gold,silver:c.silver,copper:c.copper}
  let label=''
  if(action==='add'||action==='subtract'){
    if(!Number.isInteger(amount)||amount<1||amount>999999) return null
    next[coin]+=action==='add'?amount:-amount
    label=(action==='add'?'+':'−')+amount+' '+unit[coin]
  } else {
    const up=action==='exchange'
    if(coin===(up?'gold':'copper')) return null
    const gold=coin===(up?'silver':'gold')
    const high=gold?'gold':'silver'
    const low=gold?'silver':'copper'
    const rate=gold?(c.silverPerGold??standardRates.silverPerGold):(c.copperPerSilver??standardRates.copperPerSilver)
    next[high]+=up?1:-1
    next[low]+=up?-rate:rate
    const pair=[rate+' '+unit[low],'1 '+unit[high]]
    label=(up?pair:pair.reverse()).join(' → ')
  }
  const values=Object.values(next)
  const error=values.some(n=>n<0)?'Недостаточно монет':values.some(n=>n>999999)?'Максимальный остаток — 999999':''
  return {next,label,error}
}
