export function Description({text}:{text:string}){
  const blocks:string[][]=[]
  for(const line of text.split('\n').filter(Boolean)){
    const last=blocks.at(-1)
    if(line.includes('|') && last?.[0].includes('|')) last.push(line)
    else blocks.push([line])
  }
  return <>{blocks.map(([first,...rows],i)=>{
    if(!rows.length) return <p key={i}>{first}</p>
    const cells=(row:string)=>row.split('|').slice(0,-1).map(s=>s.trim())
    return <table key={i}><thead><tr>{cells(first).map((s,j)=><th key={j}>{s}</th>)}</tr></thead>
      <tbody>{rows.map((row,k)=><tr key={k}>{cells(row).map((s,j)=><td key={j}>{s}</td>)}</tr>)}</tbody></table>
  })}</>
}
