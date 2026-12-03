import fs from 'fs';
const TOPIC='radar-sade-7391';
const MIN_VOL=5e6;
const B='https://api.bitget.com/api/v2/mix/market';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u,n=3){for(let i=0;i<n;i++){try{const r=await fetch(u);if(r.ok){const j=await r.json();if(j.code==='00000')return j.data}}catch{}await sleep(1000)}throw new Error('keine Daten')}
const kl=async(s,g)=>(await get(`${B}/candles?symbol=${s}&productType=USDT-FUTURES&granularity=${g}&limit=200`)).sort((a,b)=>a[0]-b[0]).map(k=>+k[4]);
const ema=(a,p)=>{const k=2/(p+1);let e=a[0];return a.map((x,i)=>i?(e=x*k+e*(1-k)):e)};
function rsi(c,p=14){let g=0,l=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=p){g+=u/p;l+=w/p}else{g=(g*(p-1)+u)/p;l=(l*(p-1)+w)/p}}return 100-100/(1+g/(l||1e-9))}
const tr=c=>{const e=[9,21,50].map(p=>ema(c,p).at(-1)),x=c.at(-1);return{up:e[0]>e[1]&&e[1]>e[2]&&x>e[2],dn:e[0]<e[1]&&e[1]<e[2]&&x<e[2],above:x>e[2],r:rsi(c)}};
async function check(s){
  const a=await kl(s,'1H'),h=tr(a);
  if(!(h.up||h.dn))return{sig:'NONE',a,h};
  const [b,d]=await Promise.all([kl(s,'4H'),kl(s,'1D')]);
  const f=tr(b),t=tr(d);
  const sig=h.up&&f.up&&t.above&&h.r<70?'LONG':h.dn&&f.dn&&!t.above&&h.r>30?'SHORT':'NONE';
  return{sig,a,h};
}
let st={};try{st=JSON.parse(fs.readFileSync('state.json','utf8'))}catch{}
const tk=await get(`${B}/tickers?productType=USDT-FUTURES`);
let syms=tk.filter(t=>+(t.usdtVolume||t.quoteVolume||0)>=MIN_VOL).map(t=>t.symbol);
if(!syms.length)syms=tk.map(t=>t.symbol);
console.log('Coins:',syms.length);
const msgs=[];
for(let i=0;i<syms.length;i+=6){
  await Promise.all(syms.slice(i,i+6).map(async s=>{
    try{
      const {sig,a,h}=await check(s);
      const old=st[s]||'NONE',n=s.replace('USDT','');
      if(sig!==old){
        if(sig!=='NONE')msgs.push({t:`${n} ${sig}`,l:`${n}: ${sig}-Signal, Preis ${a.at(-1)}, RSI ${h.r.toFixed(0)}`});
        else msgs.push({t:`${n} ${old} beendet`,l:`${n}: ${old} beendet, Preis ${a.at(-1)}, RSI ${h.r.toFixed(0)}`});
      }
      st[s]=sig;
    }catch(e){console.log(s,e.message)}
  }));
  await sleep(1000);
}
if(msgs.length){
  await fetch(`https://ntfy.sh/${TOPIC}`,{method:'POST',headers:{Title:msgs.length===1?msgs[0].t:`Radar: ${msgs.length} Meldungen`,Priority:'high'},body:msgs.map(m=>m.l).join('\n')+'\nKeine Anlageberatung.'});
}
fs.writeFileSync('state.json',JSON.stringify(st));
