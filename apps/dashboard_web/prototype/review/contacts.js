// Signal lists are deliberately separate from geometric port centers.
// A number is only a contact number when supported by a drawing.
const mxpOdd=['+5V','AI0','AI1','AI2','AI3','DIO0','DIO1','DIO2','DIO3','DIO4','DIO5 / SPI.CLK','DIO6 / SPI.CIPO','DIO7 / SPI.COPI','DIO8 / PWM0','DIO9 / PWM1','DIO10 / PWM2','+3.3V']
const mxpEven=['AO0','AO1','AGND','DGND','UART.RX','DGND','UART.TX','DGND','DIO11 / ENC.A','DGND','DIO12 / ENC.B','DGND','DIO13','DGND','DGND','DIO14 / I²C.SCL','DIO15 / I²C.SDA']
const sc='https://downloads.limelightvision.io/documents/systemcore_datasheet.pdf'
const ni='https://www.ni.com/docs/en-US/bundle/roborio-20-specs/page/specs.html'
export const radioPorts={
 ROBOT:{xyz:[58.5,2.45,-3.6],role:'radio'},AUX1:{xyz:[-60.7,-8.4,-3.6],role:'front'},
 AUX2:{xyz:[58.5,-13.35,-3.6],role:'back'},DS:{xyz:[-60.7,7.5,-3.6]},DC:{xyz:[60.7,14.65,-5.6],role:'power'}
}
export const sides=[['AUX2','ROBOT','DC'],['DS','AUX1']]
export const photosV2=['https://www.chiefdelphi.com/uploads/default/original/4X/1/3/9/139755df49beab180068abe9339577c47f10a09a.jpeg','https://cdn.shopify.com/s/files/1/0440/0326/2624/files/WCP-2212_2.png?v=1790011761']
const signal=(...pins)=>({pins})
const numbered=(source,pins,code)=>({source,pins,code,numbered:true})
export function contacts(key,p){
 if(!p)return null
 if(key==='systemcore'){
  if(p==='PWR/BRIDGE')return numbered(sc+'#page=8',['CAN L · S0','CAN H · S0','VIN +','VIN −'],'Micro-Fit+ 206832-0402')
  if(/^S[0-4]$/.test(p))return numbered(sc+'#page=9',['CAN H','CAN L'],'SL 171971-0102 · 120 Ω')
  if(p==='RSL')return numbered(sc+'#page=9',['GND','VOUT · 10 V nominal'],'SL 171971-0102 · 100 mA typ.')
  if(p.startsWith('Smart I/O'))return numbered(sc+'#page=10',['GND','3.3 V','SIGNAL'],'SL 171971-0103')
  if(p.startsWith('I²C'))return numbered(sc+'#page=11',['GND','3.3 V','SDA','SCL'],'SL 171971-0104 · Qwiic')
 }
 if(key==='rio'){
  if(p==='MXP')return numbered(ni,mxpOdd.flatMap((v,i)=>[v,mxpEven[i]]),'NI · Fig. 2')
  if(p.startsWith('DIO '))return signal('GND','5 V','DIO')
  if(p.startsWith('AI '))return signal('GND','5 V','AI')
  if(p.startsWith('PWM '))return signal('GND','6 V','PWM')
  if(p.startsWith('Relay '))return signal('GND','FWD','REV')
  if(p==='SPI')return signal('GND','3.3 V','5 V','CLK','CIPO','COPI','CS0','CS1','CS2','CS3')
  if(p==='I²C')return signal('GND','3.3 V','SCL','SDA')
  if(p==='RS-232')return signal('GND','RX','TX')
 }
 if(p==='CAN')return signal('CAN H','CAN L')
 if(p==='RSL')return signal('RSL +','GND')
 if(p==='POWER'||p==='DC'||p.startsWith('CH '))return signal('+','−')
 if(['Ethernet','RIO','ROBOT','AUX1','AUX2','DS','RJ45'].includes(p))return signal('RJ45 · 8P8C')
 if(p.startsWith('USB')||p==='LINK'||p==='microSD')return signal(p)
 if(key==='limit')return signal('COM','NO','NC')
 if(key==='beam')return p.startsWith('TX')?signal('TX VCC','TX GND'):signal('RX VCC','RX GND','RX OUT')
 if(key==='vrm'&&p.includes('/'))return signal(p+' +','GND')
 if(key==='sb8')return signal('Battery + ↔ Robot +','Battery − ↔ Robot −')
 if(p.startsWith('CAN '))return signal('CAN H','CAN L')
 if(['VIN +','GND'].includes(p))return signal('VIN +','GND')
 if(key==='di'&&['S1','S2','5V','VBAT','RETURN'].includes(p))return signal('S1','S2','5V','VBAT','GND')
 if(key==='led')return signal('5VOUT','+VOUT','−VOUT','DOUT')
 if(key==='frame'||key==='module'||['SHAFT','Lens','Magnet','Field of view','XYZ','Trip / Reset'].includes(p))return null
 return signal(p)
}
