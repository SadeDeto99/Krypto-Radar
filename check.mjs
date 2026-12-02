import fs from 'fs';
const TOPIC='radar-sade-7391';
const COINS=['BTC','ETH','SOL','BNB','XRP','ADA','DOGE'];
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api.binance.us'];
async function kl(c,tf){for(const h of HOSTS){try{const r=await fetch(`${h}/api/v3/klines?symbol=${c}USDT&interval=${tf}&limit=200`);if(r.ok)return(await r.json()).map(k=>+k[4])}catch{}}throw new Error('keine Daten')}
const ema=(a,p)=>{const k=2/(p+1);let e=a[0];return a.map((x,i)=>i?(e=x*k+e*(1-k)):e)};
function rsi(c,p=14){let g=0,l=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=p){g+=u/p;l+=w/p}else{g=(g*(p-1)+u)/p;l=(l*(p-1)+w)/p}}return 100-100/(1+g/(l||1e-9))}
const tr=c=>{const e=[9,21,50].map(p=>ema(c,p).at(-1)),x=c.at(-1);return{up:e[0]>e[1]&&e[1]>e[2]&&x>e[2],dn:e[0]<e[1]&&e[1]<e[2]&&x<e[2],above:x>e[2],r:rsi(c)}};
async function push(title,body,prio){await fetch(`https://ntfy.sh/${TOPIC}`,{method:'POST',headers:{Title:title,Priority:prio},body})}
let st={};try{st=JSON.parse(fs.readFileSync('state.json','utf8'))}catch{}
for(const c of COINS){
  try{
    const [a,b,d]=await Promise.all(['1h','4h','1d'].map(t=>kl(c,t)));
    const h=tr(a),f=tr(b),t=tr(d);
    const sig=h.up&&f.up&&t.above&&h.r<70?'LONG':h.dn&&f.dn&&!t.above&&h.r>30?'SHORT':'NONE';
    const old=st[c]||'NONE';
    if(sig!==old){
      if(sig!=='NONE'){
        await push(`${c} ${sig}`,`${c}: ${sig}-Signal (1h+4h+1T). Preis ${a.at(-1)}, RSI ${h.r.toFixed(0)}. Keine Anlageberatung.`,'high');
      }else{
        await push(`${c} ${old} beendet`,`${c}: ${old}-Bedingungen nicht mehr erfüllt. Preis ${a.at(-1)}, RSI ${h.r.toFixed(0)}. Prüfe deine Position.`,'high');
      }
    }
    st[c]=sig;
  }catch(e){console.log(c,e.message)}
}
fs.writeFileSync('state.json',JSON.stringify(st));
