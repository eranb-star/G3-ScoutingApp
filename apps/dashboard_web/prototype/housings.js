const root='https://www.molex.com/content/dam/molex/molex-dot-com/products/automated/en-us/salesdrawingpdf/'
export const patch={sku:'Phoenix Contact 1639418',size:[12,14.8,40],url:'https://www.phoenixcontact.com/en-pc/products/patch-cable-nbc-r4oc-10-bc6a-r4oc-bk-1639418',od:6.5,bend:52}
// Nominal cavity axes on the mating plane. No assumption about terminal insertion depth.
export function housing(n,bridge=false){
 if(![2,3,4].includes(n)||bridge&&n!==4)return null
 const pitch=bridge?3:2.54
 return {
  sku:bridge?'2064610400':'50-57-940'+n,
  url:root+(bridge?'206/206461/2064610400_sd.pdf':'700/70066/05057940'+n+'_sd.pdf'),
  size:bridge?[6.85,7.5,16]:[[0,0,5.05,7.59,10.13][n],6.58,15.24],
  pins:Array.from({length:n},(_,i)=>bridge?[i%2*pitch,Math.floor(i/2)*pitch,0]:[i*pitch,0,0])
 }
}

// WCP-0940.STEP, 2024-10-18. Circle axes at the exposed contact plane,
// relative to the centred bounding box used by initializeMeshes. No polarity inference.
export function terminals(port){
 const power=port==='POWER'
 const xyz=power?[[-14.2491,-12.701,-35.2335],[14.2509,-12.699,-35.2335]]:
 [[-6.4987,-18.0005,-32.0585],[6.5013,-17.9995,-32.0585]]
 return xyz.map(([x,y,z])=>[x,y+.459443,z-12.613428])
}
export function wago(port){
 const series=port.startsWith('MAIN')?2616:port==='CAN'?2601:port.startsWith('CH ')?(+port.slice(3)<20?2606:2601):null
 if(!series)return
 return {series,pitch:{2601:3.5,2606:7.5,2616:10}[series],url:'https://www.wago.com/global/pcb-terminal-blocks-and-pluggable-connectors/pcb-terminal-block/p/'+series+'-1102'}
}
