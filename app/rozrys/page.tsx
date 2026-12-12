"use client";

import { useMemo, useState } from "react";

type Part = { id: number; a: number; edgeA: number; b: number; edgeB: number; qty: number };

const sample = `284 | 2 | 400 | 2 | 1 | x | 0,11 | m2 | 1,368 | mb
306 | 2 | 45 | 2 | 1 | x | 0,01 | m2 | 0,702 | mb
130 | 0 | 65 | 0 | 2 | x | 0,02 | m2 | 0 | mb
1128 | 0 | 65 | 2 | 2 | x | 0,15 | m2 | 0,26 | mb
450 | 0 | 65 | 0 | 1 | x | 0,03 | m2 | 0 | mb
468 | 0 | 65 | 1 | 1 | x | 0,03 | m2 | 0,065 | mb
397 | 0 | 65 | 1 | 1 | x | 0,03 | m2 | 0,065 | mb
604 | 0 | 65 | 0 | 2 | x | 0,08 | m2 | 0 | mb
489 | 0 | 65 | 1 | 1 | x | 0,03 | m2 | 0,065 | mb
673 | 0 | 65 | 0 | 1 | x | 0,04 | m2 | 0 | mb
471 | 0 | 65 | 0 | 1 | x | 0,03 | m2 | 0 | mb
450 | 0 | 65 | 1 | 1 | x | 0,03 | m2 | 0,065 | mb
148 | 0 | 65 | 0 | 2 | x | 0,02 | m2 | 0 | mb
600 | 2 | 45 | 1 | 1 | x | 0,03 | m2 | 1,245 | mb`;

function parseRows(raw: string): Part[] {
  return raw.split(/\r?\n/).map((line, i) => {
    const cells = line.trim().split(/[|\t;]/).map(v => v.trim()).filter(Boolean);
    if (cells.length < 5) return null;
    const nums = cells.slice(0, 5).map(v => Number(v.replace(",", ".")));
    if (nums.some(n => !Number.isFinite(n))) return null;
    const [a, edgeA, b, edgeB, qty] = nums;
    if (a <= 0 || b <= 0 || qty <= 0 || ![0,1,2].includes(edgeA) || ![0,1,2].includes(edgeB)) return null;
    return { id: i + 1, a, edgeA, b, edgeB, qty };
  }).filter((p): p is Part => p !== null);
}
type PlacedPart = { id:number; a:number; b:number; x:number; y:number; edgeA:number; edgeB:number; rotated:boolean };
type StockSheet = { id:number; w:number; h:number; thickness:number; qty:number };
type CutPlan = { w:number; h:number; placed:PlacedPart[]; overflow:number; sheets:number; allPlaced:number; mode:string };

function buildCutPlan(parts:Part[], stock:StockSheet[], thickness:number, kerf:number, margin:number, allowRotate:boolean, method:string):CutPlan {
  const available=stock.filter(s=>s.thickness===thickness).flatMap(s=>Array.from({length:Math.max(0,Math.floor(s.qty))},()=>({w:s.w,h:s.h}))).filter(s=>s.w>0&&s.h>0);
  const fallback=stock[0]??{w:2070,h:2800};
  const run=(axis:"horizontal"|"vertical")=>{
    const sheets:{w:number;h:number;placed:PlacedPart[];x:number;y:number;band:number;depth:number}[]=[];
    const items=parts.flatMap(p=>Array.from({length:Math.max(0,p.qty)},()=>({...p})));
    items.sort((p,q)=>axis==="horizontal"?(q.b-p.b||q.a-p.a):(q.a-p.a||q.b-p.b));
    let nextStock=0,overflow=0;
    const openSheet=()=>{if(nextStock>=available.length)return -1;const z=available[nextStock++];sheets.push({w:z.w,h:z.h,placed:[],x:Math.max(0,margin),y:Math.max(0,margin),band:0,depth:0});return sheets.length-1;};
    for(const p of items){
      const os=[{a:p.a,b:p.b,edgeA:p.edgeA,edgeB:p.edgeB,rotated:false},...(allowRotate?[{a:p.b,b:p.a,edgeA:p.edgeB,edgeB:p.edgeA,rotated:true}]:[])];
      let ch:{si:number;x:number;y:number;band:number;o:typeof os[number];next:boolean}|null=null;
      for(let si=0;si<sheets.length&&!ch;si++){const s=sheets[si];for(const o of os){const right=s.w-margin,bottom=s.h-margin;const f=axis==="horizontal"?(s.x+o.a<=right&&s.y+o.b<=bottom?{x:s.x,y:s.y,band:Math.max(s.band,o.b),next:false}:margin+o.a<=right&&s.y+s.band+(s.band?kerf:0)+o.b<=bottom?{x:margin,y:s.y+s.band+(s.band?kerf:0),band:o.b,next:true}:null):(s.y+o.b<=bottom&&s.x+o.a<=right?{x:s.x,y:s.y,band:Math.max(s.band,o.a),next:false}:margin+o.b<=bottom&&s.x+s.band+(s.band?kerf:0)+o.a<=right?{x:s.x+s.band+(s.band?kerf:0),y:margin,band:o.a,next:true}:null);if(f){ch={si,...f,o};break;}}}
      if(!ch){let si=openSheet();while(si>=0&&!ch){const s=sheets[si];for(const o of os)if(o.a<=s.w-2*margin&&o.b<=s.h-2*margin){ch={si,x:margin,y:margin,band:axis==="horizontal"?o.b:o.a,o,next:false};break;}if(!ch)si=openSheet();}}
      if(!ch){overflow++;continue;}const s=sheets[ch.si];if(ch.next){if(axis==="horizontal"){s.y=ch.y;s.x=margin;}else{s.x=ch.x;s.y=margin;}}s.band=ch.band;
      s.placed.push({id:p.id,a:ch.o.a,b:ch.o.b,x:ch.x,y:ch.y,edgeA:ch.o.edgeA,edgeB:ch.o.edgeB,rotated:ch.o.rotated});
      if(axis==="horizontal"){s.x=ch.x+ch.o.a+kerf;s.depth=Math.max(s.depth,ch.y+ch.o.b);}else{s.y=ch.y+ch.o.b+kerf;s.depth=Math.max(s.depth,ch.x+ch.o.a);}
    }
    return {sheets,overflow,placed:sheets.reduce((n,s)=>n+s.placed.length,0),depth:sheets.reduce((n,s)=>n+s.depth,0)};
  };
  const h=()=>run("horizontal"),v=()=>run("vertical");let result=method==="horizontal"?h():method==="vertical"?v():null;
  if(!result){const x=h(),y=v();result=(y.overflow<x.overflow||(y.overflow===x.overflow&&(y.sheets.length<x.sheets.length||(y.sheets.length===x.sheets.length&&y.depth<x.depth))))?y:x;}
  const first=result.sheets[0];return {w:first?.w??fallback.w,h:first?.h??fallback.h,placed:first?.placed??[],overflow:result.overflow,sheets:result.sheets.length,allPlaced:result.placed,mode:method};
}


const field: React.CSSProperties = { background: "#fff", border: "1px solid #d6deea", borderRadius: 9, padding: "10px 12px", color: "#17243a", width: "100%", fontSize: 15 };
const label: React.CSSProperties = { display: "block", color: "#62718a", fontSize: 12, fontWeight: 700, marginBottom: 6, letterSpacing: ".04em", textTransform: "uppercase" };

export default function RozrysPage() {
  const [raw, setRaw] = useState(sample);
  const [parts, setParts] = useState<Part[]>(parseRows(sample));
  const [boardW, setBoardW] = useState("2070");
  const [boardH, setBoardH] = useState("2800");
  const [thickness, setThickness] = useState("18");
  const [kerf, setKerf] = useState("3.2");
  const [margin, setMargin] = useState("10");
  const [method, setMethod] = useState("economic");
  const [stock,setStock] = useState<StockSheet[]>([{id:1,w:2070,h:2800,thickness:18,qty:1}]);
  const [nextStockId,setNextStockId] = useState(2);
  const [notice, setNotice] = useState("Przykładowa lista została wczytana. Sprawdź dane przed kolejnym etapem.");
  const total = parts.reduce((s,p) => s + p.qty, 0);
  const area = parts.reduce((s,p) => s + p.a*p.b*p.qty/1e6, 0);
  const edging = parts.reduce((s,p) => s + (p.a*p.edgeA+p.b*p.edgeB)*p.qty/1000, 0);
  const parsed = useMemo(() => parseRows(raw), [raw]);
  const [allowRotate,setAllowRotate]=useState(false);
  const [calcVersion,setCalcVersion]=useState(0);
  const boardSketch=useMemo(()=>buildCutPlan(parts,stock,Number(thickness),Number(kerf),Number(margin),allowRotate,method),[parts,stock,kerf,margin,allowRotate,method,calcVersion]);

    function importRows() {
    const rows = parseRows(raw);
    setParts(rows);
    setNotice(rows.length ? `Rozpoznano ${rows.length} pozycji i ${rows.reduce((s,p)=>s+p.qty,0)} elementów. Niepoprawne lub puste wiersze pominięto.` : "Nie rozpoznano danych. Sprawdź kolejność kolumn: A | obrzeże A | B | obrzeże B | ilość.");
  }

  return <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#17243a", fontFamily: "Arial, sans-serif" }}>
    <header style={{ background: "#101f3d", color: "white", padding: "18px clamp(18px,4vw,54px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      <div style={{display:"flex",alignItems:"center",gap:22,minWidth:0}}>
        <img src="/home/assets/logo-kim-silesia-bialy.png" alt="KiM Silesia" style={{width:176,maxWidth:"34vw",height:58,objectFit:"contain",objectPosition:"left center",display:"block",filter:"brightness(0) invert(1)"}} />
        <div style={{borderLeft:"1px solid #496184",paddingLeft:20,minWidth:0}}>
          <div style={{fontSize:11,letterSpacing:".2em",color:"#9db4d8",fontWeight:700}}>NARZĘDZIA PRODUKCYJNE</div>
          <div style={{fontSize:26,fontWeight:800,marginTop:4,whiteSpace:"nowrap"}}>KiM ROZRYS <span style={{color:"#76a9ed"}}>/</span> Rozkrój płyt</div>
        </div>
      </div>
      <div style={{ border: "1px solid #496184", borderRadius: 30, padding: "8px 14px", color: "#d9e6f8", fontSize: 13 }}>WERSJA ROBOCZA • IMPORT LISTY</div>
    </header>
    <div style={{ maxWidth: 1440, margin: "0 auto", padding: "26px clamp(14px,3vw,38px) 60px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div><div style={{ color: "#6680a5", fontSize: 12, fontWeight: 800, letterSpacing: ".12em" }}>ZLECENIE ROZKROJU</div><h1 style={{ fontSize: 25, margin: "6px 0 0", color: "#142442" }}>Wczytaj elementy z Excela</h1></div>
        <div style={{ fontSize: 13, color: "#75839a" }}>Jeden kolor / jeden dekor / jedna grubość w jednym rozkroju</div>
      </div>
      <section style={{ display: "grid", gridTemplateColumns: "minmax(0,1.35fr) minmax(290px,.85fr)", gap: 18, alignItems: "start" }}>
        <div style={{ background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 20, boxShadow: "0 5px 20px #1c35540a" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}><h2 style={{ margin: 0, fontSize: 17 }}>1. Lista formatek</h2><button onClick={()=>setRaw("")} style={{ border: 0, background: "transparent", color: "#637895", cursor: "pointer", fontWeight: 700 }}>Wyczyść</button></div>
          <div style={{ fontSize: 13, color: "#718098", marginBottom: 10 }}>Wklej zakres z Excela. Obsługiwane separatory: kreska pionowa, tabulator i średnik. Program pobiera pierwsze 5 kolumn: A, obrzeże A, B, obrzeże B, ilość.</div>
          <textarea value={raw} onChange={e=>setRaw(e.target.value)} spellCheck={false} style={{ ...field, minHeight: 310, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace", fontSize: 13, lineHeight: 1.65 }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginTop: 13 }}>
            <span style={{ color: "#8491a5", fontSize: 12 }}>Wiersze rozpoznane przed importem: {parsed.length}</span>
            <button onClick={importRows} style={{ background: "#1d4f91", color: "white", border: 0, borderRadius: 9, padding: "11px 18px", fontWeight: 700, cursor: "pointer" }}>Rozpoznaj listę →</button>
          </div>
          <div style={{ marginTop: 12, padding: "10px 12px", background: "#f0f5fc", borderRadius: 8, color: "#46617f", fontSize: 13 }}>{notice}</div>
        </div>
        <div style={{ display: "grid", gap: 18 }}>
          <div style={{ background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 20 }}>
            <h2 style={{ margin: "0 0 16px", fontSize: 17 }}>2. Parametry materiału</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label><span style={label}>Szerokość płyty (mm)</span><input value={boardW} onChange={e=>setBoardW(e.target.value)} style={field} inputMode="numeric"/></label>
              <label><span style={label}>Długość płyty (mm)</span><input value={boardH} onChange={e=>setBoardH(e.target.value)} style={field} inputMode="numeric"/></label>
              <label><span style={label}>Grubość (mm)</span><input value={thickness} onChange={e=>setThickness(e.target.value)} style={field} inputMode="numeric"/></label>
              <label><span style={label}>Rzaz piły (mm)</span><input value={kerf} onChange={e=>setKerf(e.target.value)} style={field} inputMode="decimal"/></label>
              <label style={{ gridColumn: "1 / -1" }}><span style={label}>Margines od krawędzi (mm)</span><input value={margin} onChange={e=>setMargin(e.target.value)} style={field} inputMode="decimal"/></label>
            </div>
            <div style={{ borderTop: "1px solid #edf1f6", marginTop: 17, paddingTop: 14, display: "flex", justifyContent: "space-between", color: "#6d7e96", fontSize: 13 }}><span>Powierzchnia arkusza</span><strong style={{ color: "#1b3559" }}>{((Number(boardW)*Number(boardH))/1e6 || 0).toFixed(3)} m²</strong></div>
          </div>
          <div style={{ background:"white",border:"1px solid #e0e7f0",borderRadius:15,padding:20 }}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:12}}>
              <div><h2 style={{margin:0,fontSize:17}}>3. Dostępne arkusze</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Wpisz posiadane pełne arkusze. Uwzględniane są ich wymiary i dostępna ilość.</div></div>
              <button onClick={()=>{setStock(s=>[...s,{id:nextStockId,w:2500,h:1250,thickness:Number(thickness)||18,qty:1}]);setNextStockId(v=>v+1);}} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Dodaj arkusz</button>
            </div>
            <div style={{display:"grid",gap:8}}>{stock.map(s=><div key={s.id} style={{display:"grid",gridTemplateColumns:"1.2fr 1.2fr .8fr .7fr auto",gap:8,alignItems:"end",padding:10,background:"#f3f6fa",borderRadius:10}}>
              {([["Długość (mm)","h"],["Szerokość (mm)","w"],["Grubość (mm)","thickness"],["Ilość (szt.)","qty"]] as const).map(([t,k])=><label key={k}><span style={label}>{t}</span><input type="number" min="1" value={s[k]} onChange={e=>setStock(rows=>rows.map(x=>x.id===s.id?{...x,[k]:Math.max(1,Number(e.target.value)||1)}:x))} style={field}/></label>)}
              <button aria-label="Usuń arkusz" onClick={()=>setStock(rows=>rows.filter(x=>x.id!==s.id))} style={{height:40,border:"1px solid #e2b9b9",background:"#fff5f5",color:"#a33",borderRadius:8,cursor:"pointer",padding:"0 11px"}}>✕</button>
            </div>)}</div>
            <div style={{fontSize:12,color:"#718098",marginTop:10}}>Dostępnych arkuszy: <strong>{stock.reduce((n,s)=>n+s.qty,0)}</strong> • rozkrój nie przekroczy wpisanych ilości.</div>
          </div>
          <div style={{ background: "#122544", borderRadius: 15, padding: 20, color: "white" }}>
            <h2 style={{ margin: "0 0 14px", fontSize: 17 }}>4. Sposób rozkroju</h2>
            {[["horizontal","Poziomy","Pasy odkładane po szerokości płyty"],["vertical","Pionowy","Pasy odkładane po długości płyty"],["economic","Ekonomiczny","Dobór kierunku pod mniejsze zużycie"]].map(([v,t,d])=><button key={v} onClick={()=>setMethod(v)} style={{ width: "100%", textAlign: "left", display: "block", padding: 12, marginBottom: 8, borderRadius: 9, border: method===v?"1px solid #80b4f4":"1px solid #405575", background: method===v?"#254875":"#192e4d", color: "white", cursor: "pointer" }}><span style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>{t}<span>{method===v?"●":"○"}</span></span><span style={{ display: "block", color: "#b4c4db", fontSize: 12, marginTop: 4 }}>{d}</span></button>)}
            <label style={{display:"flex",gap:10,alignItems:"flex-start",marginTop:14,padding:"12px",borderRadius:9,background:"#1b3558",cursor:"pointer",color:"#e5edf8",fontSize:13,lineHeight:1.45}}>
              <input type="checkbox" checked={allowRotate} onChange={e=>setAllowRotate(e.target.checked)} style={{marginTop:2,width:17,height:17,accentColor:"#79acee"}}/>
              <span><strong>Płyta bez kierunku wzoru – zezwól na obracanie formatek</strong><br/><span style={{color:"#aebfd6"}}>Po zaznaczeniu program sprawdza również obrót 90° i przenosi oznaczenia obrzeży na właściwe krawędzie.</span></span>
            </label>
            <div style={{ color: "#9eb2ce", fontSize: 12, marginTop: 10 }}>Warianty układają elementy w pasach. Wynik pokazuje liczbę potrzebnych arkuszy.</div>
          </div>
        </div>
      </section>
      <section style={{ marginTop: 18, background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 20 }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap" }}>
          <div><div style={{color:"#6680a5",fontSize:11,fontWeight:800,letterSpacing:".1em"}}>WIDOK GRAFICZNY</div><h2 style={{margin:"4px 0 0",fontSize:19}}>Arkusz płyty – podgląd formatek</h2></div>
          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><span style={{background:"#e6f4eb",color:"#256341",padding:"7px 11px",borderRadius:20,fontSize:12,fontWeight:700}}>WYNIK PRZELICZENIA</span><button onClick={()=>setCalcVersion(v=>v+1)} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 14px",fontWeight:700,cursor:"pointer"}}>⟳ Przelicz ponownie</button></div>
        </div>
        <p style={{color:"#718098",fontSize:13,lineHeight:1.5}}>Formatki są pokazane w proporcjach wymiarowych. Złote krawędzie oznaczają obrzeża A, niebieskie – obrzeża B. Układ jest obliczany w wybranym wariancie pasowym. Złote krawędzie oznaczają obrzeża A, niebieskie – obrzeża B. Obrót: {allowRotate?"dozwolony":"zablokowany"}.</p>
        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(190px,.32fr)",gap:16,alignItems:"start"}}>
          <div style={{background:"#edf1f6",borderRadius:12,padding:12,display:"flex",justifyContent:"center",overflow:"hidden"}}>
            <svg viewBox={`0 0 ${boardSketch.w} ${boardSketch.h}`} role="img" aria-label="Poglądowy arkusz płyty z formatkami" style={{width:"100%",maxWidth:520,height:"auto",maxHeight:720,filter:"drop-shadow(0 7px 9px #152b451f)"}}>
              <defs>
                <linearGradient id="kim-board" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#e7d8bb"/><stop offset="55%" stopColor="#d8c29b"/><stop offset="100%" stopColor="#c6aa79"/></linearGradient>
                <pattern id="kim-grain" width="180" height="100" patternUnits="userSpaceOnUse"><path d="M0 20 C50 4 110 35 180 14 M0 62 C55 45 120 78 180 55" fill="none" stroke="#96764d" strokeOpacity=".17" strokeWidth="3"/></pattern>
              </defs>
              <rect width={boardSketch.w} height={boardSketch.h} rx="8" fill="url(#kim-board)"/><rect width={boardSketch.w} height={boardSketch.h} rx="8" fill="url(#kim-grain)"/>
              <rect x="2" y="2" width={boardSketch.w-4} height={boardSketch.h-4} rx="7" fill="none" stroke="#8e7654" strokeWidth="5"/>
              {boardSketch.placed.map((p,i)=><g key={i}>
                <rect x={p.x} y={p.y} width={p.a} height={p.b} fill={i%2===0?"#f5f8fc":"#e7eef7"} fillOpacity=".9" stroke={p.rotated?"#8b5fbf":"#425d7d"} strokeWidth="4"/>
                {p.edgeA===1 && <path d={`M${p.x+4} ${p.y+5} H${p.x+p.a-4}`} stroke="#d39a32" strokeWidth="9"/>}
                {p.edgeA===2 && <path d={`M${p.x+4} ${p.y+5} H${p.x+p.a-4} M${p.x+4} ${p.y+p.b-5} H${p.x+p.a-4}`} stroke="#d39a32" strokeWidth="9"/>}
                {p.edgeB===1 && <path d={`M${p.x+5} ${p.y+4} V${p.y+p.b-4}`} stroke="#347bb8" strokeWidth="9"/>}
                {p.edgeB===2 && <path d={`M${p.x+5} ${p.y+4} V${p.y+p.b-4} M${p.x+p.a-5} ${p.y+4} V${p.y+p.b-4}`} stroke="#347bb8" strokeWidth="9"/>}
                {p.a>160 && p.b>90 && <text x={p.x+p.a/2} y={p.y+p.b/2} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(44,Math.max(18,Math.min(p.a,p.b)*.18))} fontWeight="700" fill="#243b58">{p.a}×{p.b}{p.rotated?" ↻":""}</text>}
              </g>)}
              <text x={boardSketch.w/2} y={boardSketch.h-22} textAnchor="middle" fontSize="30" fill="#5c4a31" fontWeight="700">{boardSketch.w} × {boardSketch.h} mm</text>
            </svg>
          </div>
          <div style={{display:"grid",gap:10}}>
            <div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Formatki na pierwszym arkuszu</div><div style={{color:"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.placed.length} szt.</div></div>
            <div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Użyte arkusze</div><div style={{color:"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.sheets}</div></div><div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Wszystkie rozmieszczone</div><div style={{color:"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.allPlaced} szt.</div></div><div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Poza wymiarem arkusza</div><div style={{color:boardSketch.overflow?"#b45309":"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.overflow} szt.</div></div>
            <div style={{fontSize:12,color:"#657891",lineHeight:1.5}}><strong>Legenda obrzeży</strong><div style={{marginTop:8,display:"flex",alignItems:"center",gap:8}}><span style={{width:25,height:5,background:"#d39a32",display:"inline-block"}}/> Obrzeże A</div><div style={{marginTop:7,display:"flex",alignItems:"center",gap:8}}><span style={{width:25,height:5,background:"#347bb8",display:"inline-block"}}/> Obrzeże B</div></div>
            {boardSketch.overflow>0 && <div style={{background:"#fff4df",color:"#8a5a17",borderRadius:9,padding:11,fontSize:12,lineHeight:1.45}}>Część formatek nie mieści się na arkuszu nawet po sprawdzeniu dostępnego obrotu. Sprawdź wymiary lub podział elementu.</div>}
          </div>
        </div>
      </section>
      <section style={{ marginTop: 18, background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}><h2 style={{ margin: 0, fontSize: 17 }}>4. Podgląd rozpoznanych elementów</h2><span style={{ color: "#718098", fontSize: 12 }}>Wymiary w mm • obrzeża: liczba krawędzi</span></div>
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, minWidth: 560 }}><thead><tr style={{ background: "#f3f6fa", color: "#62738c", textAlign: "left" }}>{["Lp.","A","Obrzeże A","B","Obrzeże B","Ilość","Pow. m²"].map(h=><th key={h} style={{ padding: "11px 10px", fontSize: 11, textTransform: "uppercase", letterSpacing: ".04em" }}>{h}</th>)}</tr></thead><tbody>{parts.map(p=><tr key={p.id} style={{ borderBottom: "1px solid #edf1f6" }}>{[p.id,p.a,p.edgeA,p.b,p.edgeB,p.qty,(p.a*p.b*p.qty/1e6).toFixed(3)].map((v,i)=><td key={i} style={{ padding: "10px", fontWeight: i===1||i===3?700:400 }}>{v}</td>)}</tr>)}</tbody></table></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 10, marginTop: 18 }}>
          {[["Pozycje",parts.length],["Elementy",total],["Powierzchnia",area.toFixed(3)+" m²"],["Obrzeże łącznie",edging.toFixed(3)+" mb"]].map(([t,v])=><div key={String(t)} style={{ background: "#f2f6fb", borderRadius: 10, padding: 13 }}><div style={{ fontSize: 11, color: "#74849a", textTransform: "uppercase", fontWeight: 700 }}>{t}</div><div style={{ fontSize: 21, color: "#18365f", fontWeight: 800, marginTop: 5 }}>{v}</div></div>)}
        </div>
      </section>
      <div style={{ marginTop: 18, border: "1px dashed #9fb3ce", background: "#edf3fb", borderRadius: 13, padding: 17, display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ background: "#dce9f8", color: "#28558d", borderRadius: 8, padding: 8, fontWeight: 900 }}>II</div><div><strong style={{ color: "#18365f" }}>Następny etap: właściwy plan cięcia</strong><p style={{ margin: "5px 0 0", color: "#657891", fontSize: 13, lineHeight: 1.55 }}>Generator pasowy działa w wersji roboczej: porównuje układ poziomy, pionowy lub oba w wariancie ekonomicznym, uwzględnia rzaz, margines i opcjonalny obrót 90°. To heurystyczny plan do weryfikacji przed produkcją; kolejne etapy to pełna symulacja kolejności cięć, resztki i karta PDF.</p></div>
      </div>
      <footer style={{ textAlign: "center", color: "#98a5b7", fontSize: 11, padding: 24 }}>KiM ROZRYS • MODUŁ ROZKROJU • WERSJA ROBOCZA</footer>
    </div>
  </main>;
}
