"use client";

import { useMemo, useState } from "react";

type Part = { id: number; a: number; edgeA: number; b: number; edgeB: number; qty: number; description: string; notes: string };

const sample = `284 | 2 | 400 | 2 | 1
306 | 2 | 45 | 2 | 1
130 | 0 | 65 | 0 | 2
1128 | 0 | 65 | 2 | 2
450 | 0 | 65 | 0 | 1
468 | 0 | 65 | 1 | 1
397 | 0 | 65 | 1 | 1
604 | 0 | 65 | 0 | 2
489 | 0 | 65 | 1 | 1
673 | 0 | 65 | 0 | 1
471 | 0 | 65 | 0 | 1
450 | 0 | 65 | 1 | 1
148 | 0 | 65 | 0 | 2
600 | 2 | 45 | 1 | 1`;

function parseRows(raw: string): Part[] {
  return raw.split(/\r?\n/).map((line, i) => {
    const cells = line.trim().split(/[|\t;]/).map(v => v.trim());
    if (cells.length < 5) return null;
    const nums = cells.slice(0, 5).map(v => Number(v.replace(",", ".")));
    if (nums.some(n => !Number.isFinite(n))) return null;
    const [a, edgeA, b, edgeB, qty] = nums;
    if (a <= 0 || b <= 0 || qty <= 0 || ![0,1,2].includes(edgeA) || ![0,1,2].includes(edgeB)) return null;
    return { id: i + 1, a, edgeA, b, edgeB, qty, description: cells[5] ?? "", notes: cells[6] ?? "" };
  }).filter((p): p is Part => p !== null);
}
type PlacedPart = { id:number; a:number; b:number; x:number; y:number; edgeA:number; edgeB:number; rotated:boolean };
type StockSheet = { id:number; w:number; h:number; thickness:number; qty:number };
type CutPlan = { w:number; h:number; placed:PlacedPart[]; sheetPlans:{w:number;h:number;placed:PlacedPart[]}[]; overflow:number; sheets:number; allPlaced:number; mode:string };

type DimensionCallout = { x:number; y:number; w:number; h:number; anchorX:number; anchorY:number; text:string };
function buildDimensionCallouts(placed:PlacedPart[], boardW:number, boardH:number): (DimensionCallout|null)[] {
  const labels:(DimensionCallout|null)[]=placed.map(()=>null);
  const occupied: {x:number;y:number;w:number;h:number}[]=[];
  placed.forEach((p,i)=>{
    const pw=p.rotated?p.a:p.b, ph=p.rotated?p.b:p.a;
    // Długie, wąskie pasy opisujemy bezpośrednio na elemencie — odnośniki poza nim
    // tworzą tłok i zasłaniają sąsiednie formatki.
    if((pw>=180 && ph>=180) || Math.max(pw,ph)>=500) return;
    const text=`${p.a} × ${p.b}${p.rotated?" ↻":""}`;
    const w=Math.max(150,text.length*18+24), h=48, gap=12;
    const cx=p.x+pw/2, cy=p.y+ph/2;
    const raw=[
      {x:p.x-w-gap,y:cy-h/2},{x:p.x+pw+gap,y:cy-h/2},
      {x:cx-w/2,y:p.y-h-gap},{x:cx-w/2,y:p.y+ph+gap},
      {x:p.x-w-gap,y:p.y-h-gap},{x:p.x+pw+gap,y:p.y-h-gap},
      {x:p.x-w-gap,y:p.y+ph+gap},{x:p.x+pw+gap,y:p.y+ph+gap}
    ];
    const candidates=raw.map(c=>({x:Math.max(0,Math.min(Math.max(0,boardW-w),c.x)),y:Math.max(0,Math.min(Math.max(0,boardH-h),c.y))}));
    let best:{x:number;y:number;score:number}|null=null;
    for(const c of candidates){
      const labelRect={...c,w,h};
      if(occupied.some(o=>c.x<o.x+o.w+5&&c.x+w+5>o.x&&c.y<o.y+o.h+5&&c.y+h+5>o.y)) continue;
      let overlap=0;
      let hitsPart=false;
      placed.forEach((q,j)=>{
        if(j===i)return;
        const qw=q.rotated?q.a:q.b,qh=q.rotated?q.b:q.a;
        const ix=Math.max(0,Math.min(c.x+w,q.x+qw)-Math.max(c.x,q.x));
        const iy=Math.max(0,Math.min(c.y+h,q.y+qh)-Math.max(c.y,q.y));
        if(ix>0&&iy>0)hitsPart=true;
        overlap+=ix*iy;
      });
      // Etykieta musi mieć całkowicie wolne pole: nie może wejść na inną formatkę
      // ani na wcześniejszą etykietę. W razie braku miejsca wymiar zostaje na detalu.
      if(hitsPart || overlap>0) continue;
      const distance=Math.hypot(c.x+w/2-cx,c.y+h/2-cy);
      if(!best||distance<best.score)best={...c,score:distance};
    }
    if(!best) return;
    const result={x:best.x,y:best.y,w,h,anchorX:cx,anchorY:cy,text};
    labels[i]=result; occupied.push({x:result.x,y:result.y,w,h});
  });
  return labels;
}


function getRowDimensionTargets(placed:PlacedPart[]) {
  const rows = new Map<number, {p:PlacedPart; area:number}>();
  placed.forEach(p=>{
    const rowKey=Math.round(p.y/5)*5;
    const area=(p.rotated?p.a*p.b:p.a*p.b);
    const current=rows.get(rowKey);
    if(!current||area>current.area) rows.set(rowKey,{p,area});
  });
  return [...rows.values()].map(({p})=>({
    p,
    x:p.x,y:p.y,
    w:p.rotated?p.a:p.b,
    h:p.rotated?p.b:p.a,
    horizontalLabel: p.rotated ? `A: ${p.a} mm` : `B: ${p.b} mm`,
    verticalLabel: p.rotated ? `B: ${p.b} mm` : `A: ${p.a} mm`
  })).filter(d=>d.w>=240&&d.h>=240);
}

function buildCutPlan(parts:Part[], stock:StockSheet[], thickness:number, kerf:number, margin:number, allowRotate:boolean, method:string):CutPlan {
  const available=stock.filter(s=>s.thickness===thickness).flatMap(s=>Array.from({length:Math.max(0,Math.floor(s.qty))},()=>({w:s.w,h:s.h}))).filter(s=>s.w>0&&s.h>0);
  const fallback=stock[0]??{w:2070,h:2800};
  const run=(axis:"horizontal"|"vertical")=>{
    const sheets:{w:number;h:number;placed:PlacedPart[];x:number;y:number;band:number;depth:number}[]=[];
    const items=parts.flatMap(p=>Array.from({length:Math.max(0,p.qty)},()=>({...p})));
    items.sort((p,q)=>axis==="horizontal"?(q.a-p.a||q.b-p.b):(q.b-p.b||q.a-p.a));
    let nextStock=0,overflow=0;
    const openSheet=()=>{if(nextStock>=available.length)return -1;const z=available[nextStock++];sheets.push({w:z.w,h:z.h,placed:[],x:Math.max(0,margin),y:Math.max(0,margin),band:0,depth:0});return sheets.length-1;};
    for(const p of items){
      // A jest długością wzdłuż słojów (oś pionowa); B jest szerokością (oś pozioma).
      const os=[{a:p.a,b:p.b,w:p.b,h:p.a,edgeA:p.edgeA,edgeB:p.edgeB,rotated:false},...(allowRotate?[{a:p.a,b:p.b,w:p.a,h:p.b,edgeA:p.edgeA,edgeB:p.edgeB,rotated:true}]:[])];
      let ch:{si:number;x:number;y:number;band:number;o:typeof os[number];next:boolean}|null=null;
      for(let si=0;si<sheets.length&&!ch;si++){const s=sheets[si];for(const o of os){const right=s.w-margin,bottom=s.h-margin;const f=axis==="horizontal"?(s.x+o.w<=right&&s.y+o.h<=bottom?{x:s.x,y:s.y,band:Math.max(s.band,o.h),next:false}:margin+o.w<=right&&s.y+s.band+(s.band?kerf:0)+o.h<=bottom?{x:margin,y:s.y+s.band+(s.band?kerf:0),band:o.h,next:true}:null):(s.y+o.h<=bottom&&s.x+o.w<=right?{x:s.x,y:s.y,band:Math.max(s.band,o.w),next:false}:margin+o.h<=bottom&&s.x+s.band+(s.band?kerf:0)+o.w<=right?{x:s.x+s.band+(s.band?kerf:0),y:margin,band:o.w,next:true}:null);if(f){ch={si,...f,o};break;}}}
      if(!ch){let si=openSheet();while(si>=0&&!ch){const s=sheets[si];for(const o of os)if(o.w<=s.w-2*margin&&o.h<=s.h-2*margin){ch={si,x:margin,y:margin,band:axis==="horizontal"?o.h:o.w,o,next:false};break;}if(!ch)si=openSheet();}}
      if(!ch){overflow++;continue;}const s=sheets[ch.si];if(ch.next){if(axis==="horizontal"){s.y=ch.y;s.x=margin;}else{s.x=ch.x;s.y=margin;}}s.band=ch.band;
      s.placed.push({id:p.id,a:ch.o.a,b:ch.o.b,x:ch.x,y:ch.y,edgeA:ch.o.edgeA,edgeB:ch.o.edgeB,rotated:ch.o.rotated});
      if(axis==="horizontal"){s.x=ch.x+ch.o.w+kerf;s.depth=Math.max(s.depth,ch.y+ch.o.h);}else{s.y=ch.y+ch.o.h+kerf;s.depth=Math.max(s.depth,ch.x+ch.o.w);}
    }
    return {sheets,overflow,placed:sheets.reduce((n,s)=>n+s.placed.length,0),depth:sheets.reduce((n,s)=>n+s.depth,0)};
  };
  const h=()=>run("horizontal"),v=()=>run("vertical");let result=method==="horizontal"?h():method==="vertical"?v():null;
  if(!result){const x=h(),y=v();result=(y.overflow<x.overflow||(y.overflow===x.overflow&&(y.sheets.length<x.sheets.length||(y.sheets.length===x.sheets.length&&y.depth<x.depth))))?y:x;}
  const first=result.sheets[0];const sheetPlans=result.sheets.map(s=>({w:s.w,h:s.h,placed:s.placed}));return {w:first?.w??fallback.w,h:first?.h??fallback.h,placed:first?.placed??[],sheetPlans,overflow:result.overflow,sheets:result.sheets.length,allPlaced:result.placed,mode:method};
}


const field: React.CSSProperties = { background: "#fff", border: "1px solid #d6deea", borderRadius: 9, padding: "10px 12px", color: "#17243a", width: "100%", fontSize: 15 };
const label: React.CSSProperties = { display: "block", color: "#62718a", fontSize: 12, fontWeight: 700, marginBottom: 6, letterSpacing: ".04em", textTransform: "uppercase" };

export default function RozrysPage() {
  const [parts, setParts] = useState<Part[]>(parseRows(sample));
  const [boardW, setBoardW] = useState("2070");
  const [boardH, setBoardH] = useState("2800");
  const [thickness, setThickness] = useState("18");
  const [kerf, setKerf] = useState("3.2");
  const [margin, setMargin] = useState("10");
  const [method, setMethod] = useState("economic");
  const [stock,setStock] = useState<StockSheet[]>([{id:1,w:2070,h:2800,thickness:18,qty:1}]);
  const [nextStockId,setNextStockId] = useState(2);
  const [notice, setNotice] = useState("Kliknij pierwszą komórkę i wklej zakres z Excela (Ctrl + V). Możesz też edytować każdą komórkę ręcznie.");
  const total = parts.reduce((s,p) => s + p.qty, 0);
  const area = parts.reduce((s,p) => s + p.a*p.b*p.qty/1e6, 0);
  const edging = parts.reduce((s,p) => s + (p.a*p.edgeA+p.b*p.edgeB)*p.qty/1000, 0);
  const [allowRotate,setAllowRotate]=useState(false);
  const [calcVersion,setCalcVersion]=useState(0);
  const [selectedSheet,setSelectedSheet]=useState(0);
  const [selectedPartId,setSelectedPartId]=useState<number|null>(null);
  const [partColor,setPartColor]=useState("#e8dfd0");
  const decorColors=[{name:"Cashmere",color:"#d8cbb8"},{name:"Biel",color:"#f3f2ed"},{name:"Szary",color:"#aeb4bb"},{name:"Grafit",color:"#555b63"},{name:"Czarny",color:"#292b2e"},{name:"Dąb jasny",color:"#c9a878"},{name:"Orzech",color:"#80583f"},{name:"Szałwia",color:"#9da58b"}];
  const focusPart=(id:number)=>{setSelectedPartId(id);const sheetIndex=boardSketch.sheetPlans.findIndex(s=>s.placed.some(p=>p.id===id));if(sheetIndex>=0)setSelectedSheet(sheetIndex);};
  const rotationAllowedForPlan=allowRotate && method==="economic";
  const boardSketch=useMemo(()=>buildCutPlan(parts,stock,Number(thickness),Number(kerf),Number(margin),rotationAllowedForPlan,method),[parts,stock,kerf,margin,rotationAllowedForPlan,method,calcVersion]);
  const activeSheet=boardSketch.sheetPlans[Math.min(selectedSheet,Math.max(0,boardSketch.sheetPlans.length-1))]??{w:boardSketch.w,h:boardSketch.h,placed:[]};
  const activeCallouts=useMemo(()=>buildDimensionCallouts(activeSheet.placed,activeSheet.w,activeSheet.h),[activeSheet]);

  const printProductionCards=()=>{
    const source=document.querySelector(".print-layout");
    if(!source || !source.children.length){window.alert("Brak kart produkcyjnych do wydruku.");return;}
    const popup=window.open("","_blank");
    if(!popup){window.alert("Przeglądarka zablokowała nowe okno. Zezwól na wyskakujące okna dla tej strony i spróbuj ponownie.");return;}
    const printCss=`
      @page{size:A4 portrait;margin:0}
      *{box-sizing:border-box}
      html,body{margin:0!important;padding:0!important;width:210mm!important;background:#fff!important;color:#17243a;font-family:Arial,sans-serif}
      .print-toolbar{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;background:#10213f;color:#fff;font:14px Arial,sans-serif}
      .print-toolbar button{border:0;border-radius:7px;background:#fff;color:#173b66;padding:10px 16px;font-weight:700;cursor:pointer}
      .print-sheet{box-sizing:border-box;width:210mm!important;height:297mm!important;min-height:297mm!important;margin:0!important;padding:7mm;page-break-after:always;break-after:page;page-break-inside:avoid;break-inside:avoid;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;overflow:hidden;font:9px Arial,sans-serif;background:#fff}
      .print-sheet:last-child{page-break-after:auto;break-after:auto}
      .print-heading{grid-area:heading;min-height:0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #9aa8b8;padding:1mm 0 1.5mm;font-size:8px;line-height:1.1}
      .print-brand{display:flex;align-items:center;gap:3mm;min-width:0}
      .print-brand img{display:block;width:30mm;height:8mm;object-fit:contain;object-position:left center}
      .print-brand-title{display:flex;flex-direction:column;gap:.5mm;color:#17243a}
      .print-brand-title strong{font-size:13px;letter-spacing:.08em;font-weight:800}
      .print-brand-title span{font-size:7px;letter-spacing:.08em;font-weight:700;color:#526780}
      .print-brand-title small{font-size:6px;margin-top:.3mm;color:#526780}
      .print-sheet-size{font-size:9px;white-space:nowrap}
      .print-board{grid-area:board;display:block;box-sizing:border-box;width:100%;height:100%;min-width:0;min-height:0;max-width:none;max-height:none;object-fit:contain;margin:0 auto}
      .print-footer{grid-area:footer;display:flex;justify-content:space-between;border-top:.5px solid #cbd5e1;padding:.7mm 0;font-size:6px;line-height:1.1}
      .print-parts{grid-area:parts;border-collapse:collapse;table-layout:fixed;width:100%;font-size:8px;line-height:1.15;margin-top:1mm}
      .print-parts th,.print-parts td{border:.7px solid #aeb9c7;padding:.7mm 1mm;text-align:center;height:3.2mm}
      .print-parts th{background:#eef2f6;font-weight:700;font-size:7.5px;color:#344b68}
      .print-parts tbody tr:nth-child(even){background:#f7f9fc}
      .print-parts th:nth-child(1){width:7%}
      .print-parts th:nth-child(2),.print-parts th:nth-child(4){width:13%}
      .print-parts th:nth-child(3),.print-parts th:nth-child(5){width:14%}
      .print-parts th:nth-child(6){width:39%}
      .print-part-no{font-weight:800;color:#173b66}
      .print-note{text-align:left!important;padding-left:1.5mm!important;white-space:normal;overflow-wrap:anywhere;font-size:7px}
      .print-edge-symbol{font-family:Arial,sans-serif;font-size:12px;font-weight:900;letter-spacing:1px;color:#173b66}
      .print-sheet:not(.print-sheet--narrow){grid-template-areas:"heading" "board" "footer" "parts"}
      .print-sheet--narrow{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"heading heading" "board parts" "footer footer";column-gap:3mm}
      .print-sheet--narrow .print-board{width:100%;height:100%;max-height:100%;align-self:center}
      .print-sheet--narrow .print-parts{width:100%;align-self:start;margin-top:0;font-size:6.5px;line-height:1.05}
      .print-sheet--narrow .print-parts th,.print-sheet--narrow .print-parts td{padding:.45mm .5mm;height:2.7mm}
      .print-sheet--narrow .print-parts th{font-size:6px}
      .print-sheet--narrow .print-edge-symbol{font-size:9px}
      @media screen{body{width:210mm!important;margin:12px auto!important;box-shadow:0 0 0 1px #ddd}.print-sheet{margin:0 auto 12px!important}}
      @media print{.print-toolbar{display:none!important}html,body{width:210mm!important;margin:0!important;padding:0!important}.print-sheet{margin:0!important}}
    `;
    popup.document.open();
    popup.document.write('<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KiM Rozrys — karty produkcyjne</title><style>'+printCss+'</style></head><body><div class="print-toolbar"><span>KiM Rozrys — '+source.children.length+' kart produkcyjnych. Wszystkie arkusze są poniżej, każdy na osobnej stronie.</span><button type="button" onclick="window.print()">Drukuj / Zapisz cały PDF</button></div>'+source.innerHTML+'</body></html>');
    popup.document.close();
    let printStarted=false;
    const printWhenReady=async()=>{
      if(printStarted)return;
      printStarted=true;
      const images=Array.from(popup.document.images);
      await Promise.all(images.map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;})));
      if(popup.document.fonts?.ready) await popup.document.fonts.ready;
      popup.focus();
      setTimeout(()=>popup.print(),400);
    };
    popup.addEventListener("load",()=>{void printWhenReady();},{once:true});
    if(popup.document.readyState==="complete") void printWhenReady();
  };

  return <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#17243a", fontFamily: "Arial, sans-serif" }}>
    <header style={{ background: "#101f3d", color: "white", padding: "18px clamp(18px,4vw,54px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      <div style={{display:"flex",alignItems:"center",gap:22,minWidth:0}}>
        <svg role="img" aria-label="KiM Silesia" width="176" height="58" viewBox="0 0 1536 300" style={{maxWidth:"34vw",display:"block",flexShrink:0}}><defs><filter id="kim-logo-white-transparent" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 -0.2126 -0.7152 -0.0722 0 1" /></filter></defs><image href="/home/assets/logo-kim-silesia-bialy.png" width="1536" height="300" preserveAspectRatio="xMinYMid meet" filter="url(#kim-logo-white-transparent)" /></svg>
        <div style={{borderLeft:"1px solid #496184",paddingLeft:20,minWidth:0}}>
          <div style={{fontSize:11,letterSpacing:".2em",color:"#9db4d8",fontWeight:700}}>NARZĘDZIA PRODUKCYJNE</div>
          <div style={{fontSize:26,fontWeight:800,marginTop:4,whiteSpace:"nowrap"}}>KiM ROZRYS <span style={{color:"#76a9ed"}}>/</span> Rozkrój płyt</div>
        </div>
      </div>
      <div style={{ border: "1px solid #496184", borderRadius: 30, padding: "8px 14px", color: "#d9e6f8", fontSize: 13 }}>WERSJA ROBOCZA • IMPORT LISTY</div>
    </header>
    <div style={{ maxWidth: 1440, margin: "0 auto", padding: "26px clamp(14px,3vw,38px) 60px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div><div style={{ color: "#6680a5", fontSize: 12, fontWeight: 800, letterSpacing: ".12em" }}>ZLECENIE ROZKROJU</div><h1 style={{ fontSize: 25, margin: "6px 0 0", color: "#142442" }}>Optymalizacja rozkroju</h1></div>
        <div style={{ fontSize: 13, color: "#75839a" }}>Jeden kolor / jeden dekor / jedna grubość w jednym rozkroju</div>
      </div>
      <section style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 18, alignItems: "start" }}>
        <div style={{ background:"white",border:"1px solid #e0e7f0",borderRadius:15,padding:18,boxShadow:"0 5px 20px #1c35540a",minWidth:0 }}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:10}}>
            <div><h2 style={{margin:0,fontSize:17}}>1. Lista formatek — arkusz edytowalny</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Pierwsza kolumna wymiarowa A oznacza długość formatki i wyznacza kierunek słojów. Kolejność: długość A | obrzeże A | szerokość B | obrzeże B | ilość | opis | uwagi.</div></div>
            <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
              <button onClick={()=>setParts(rows=>[...rows,{id:Math.max(0,...rows.map(p=>p.id))+1,a:600,edgeA:0,b:400,edgeB:0,qty:1,description:"",notes:""}])} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Dodaj wiersz</button>
              <button onClick={()=>setParts([])} style={{background:"#fff",color:"#637895",border:"1px solid #d6deea",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Wyczyść listę</button>
            </div>
          </div>
          <div onPaste={e=>{const txt=e.clipboardData.getData("text");if(!txt)return;const rows=parseRows(txt);if(rows.length){e.preventDefault();setParts(rows.map((p,i)=>({...p,id:i+1})));setNotice("Wklejono "+rows.length+" pozycji i "+rows.reduce((n,p)=>n+p.qty,0)+" sztuk bezpośrednio do tabeli.");}else{e.preventDefault();setNotice("Nie rozpoznano danych. Wklej co najmniej 5 kolumn: A, obrzeże A, B, obrzeże B, ilość.");}}} style={{overflowX:"auto",border:"1px solid #dce4ef",borderRadius:10}}>
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:0,fontSize:13,minWidth:900,tableLayout:"fixed"}}>
              <thead><tr style={{background:"#eef3f9",color:"#526780",textAlign:"left"}}>{[["Lp.","42px"],["Długość A (mm)","90px"],["Obr. A","54px"],["B (mm)","90px"],["Obr. B","54px"],["Ilość","68px"],["Opis","auto"],["Uwagi","auto"],["Zamień","68px"],["","38px"]].map(([h,w])=><th key={h} style={{width:w,padding:"10px 5px",fontSize:11,textTransform:"uppercase",whiteSpace:"nowrap",borderBottom:"1px solid #dce4ef"}}>{h}</th>)}</tr></thead>
              <tbody>{parts.map((p,i)=><tr key={p.id} style={{background:i%2?"#fbfcfe":"#fff"}}>
                <td style={{padding:"4px 7px",color:"#8190a4",borderBottom:"1px solid #edf1f6"}}>{i+1}</td>
                {(["a","edgeA","b","edgeB","qty"] as const).map(k=><td key={k} style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6"}}>
                  <input aria-label={k+" wiersz "+(i+1)} type="number" min="0" value={p[k]} onChange={e=>setParts(rows=>rows.map(x=>x.id===p.id?{...x,[k]:Math.max(0,Number(e.target.value)||0)}:x))} onFocus={e=>{e.currentTarget.select();if(k==="a"||k==="b"||k==="edgeA"||k==="edgeB"||k==="qty")focusPart(p.id);}} style={{width:"100%",minWidth: k==="edgeA"||k==="edgeB"?38:65,maxWidth:k==="edgeA"||k==="edgeB"?46:undefined,boxSizing:"border-box",border:"1px solid #e0e7f0",borderRadius:6,padding:"7px 4px",fontSize:14,color:"#17243a",background:"#fff",textAlign:k==="edgeA"||k==="edgeB"?"center":"left"}}/>
                </td>)}
                {(["description","notes"] as const).map(k=><td key={k} style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6"}}><input aria-label={(k==="description"?"Opis":"Uwagi")+" wiersz "+(i+1)} type="text" value={p[k]} onChange={e=>setParts(rows=>rows.map(x=>x.id===p.id?{...x,[k]:e.target.value}:x))} style={{width:"100%",minWidth:110,boxSizing:"border-box",border:"1px solid #e0e7f0",borderRadius:6,padding:"8px 7px",fontSize:13,color:"#17243a",background:"#fff"}}/></td>)}
                <td style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6",textAlign:"center"}}><button type="button" title="Zamień długość A z szerokością B oraz przypisane obrzeża" aria-label={"Zamień A i B w wierszu "+(i+1)} onClick={()=>{setParts(rows=>rows.map(x=>x.id===p.id?{...x,a:x.b,b:x.a,edgeA:x.edgeB,edgeB:x.edgeA}:x));focusPart(p.id);}} style={{border:"1px solid #b8c9dd",background:"#edf3fa",color:"#244d7c",borderRadius:6,padding:"6px 7px",fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>A ⇄ B</button></td>
                <td style={{padding:"4px 6px",borderBottom:"1px solid #edf1f6"}}><button aria-label={"Usuń wiersz "+(i+1)} onClick={()=>setParts(rows=>rows.filter(x=>x.id!==p.id))} style={{border:0,background:"transparent",color:"#a45a5a",fontSize:18,cursor:"pointer"}}>×</button></td>
              </tr>)}</tbody>
            </table>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginTop:10,fontSize:12,color:"#718098"}}>
            <span>{notice}</span><strong style={{color:"#294d78"}}>{parts.length} pozycji • {total} szt. • {area.toFixed(3)} m² • obrzeże {edging.toFixed(3)} mb</strong>
          </div>
          <div style={{fontSize:11,color:"#8a98aa",marginTop:7}}>Wskazówka: kliknięcie pola liczbowego podświetla odpowiadającą mu formatkę na podglądzie i przełącza na właściwy arkusz. Kliknij komórkę tabeli i wklej zakres z Excela. Wklejony zakres zastąpi aktualną listę formatek.</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(220px,.72fr) minmax(650px,1.9fr) minmax(280px,1fr)", gap: 14, alignItems:"stretch" }}>
          <div style={{ background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 14 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>2. Parametry materiału</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label><span style={label}>Grubość (mm)</span><input value={thickness} onChange={e=>setThickness(e.target.value)} style={field} inputMode="numeric"/></label>
              <label><span style={label}>Rzaz piły (mm)</span><input value={kerf} onChange={e=>setKerf(e.target.value)} style={field} inputMode="decimal"/></label>
              <label style={{ gridColumn: "1 / -1" }}><span style={label}>Margines od krawędzi (mm)</span><input value={margin} onChange={e=>setMargin(e.target.value)} style={field} inputMode="decimal"/></label>
            </div>
            <div style={{ borderTop: "1px solid #edf1f6", marginTop: 17, paddingTop: 14, color: "#6d7e96", fontSize: 12 }}>Wymiary i ilości arkuszy definiujesz w sekcji „Dostępne arkusze”.</div>
          </div>
          <div style={{ background:"white",border:"1px solid #e0e7f0",borderRadius:15,padding:20,minWidth:0 }}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:12}}>
              <div><h2 style={{margin:0,fontSize:17}}>3. Dostępne arkusze</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Wpisz posiadane pełne arkusze. Uwzględniane są ich wymiary i dostępna ilość.</div></div>
              <button onClick={()=>{setStock(s=>[...s,{id:nextStockId,w:2500,h:1250,thickness:Number(thickness)||18,qty:1}]);setNextStockId(v=>v+1);}} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Dodaj arkusz</button>
            </div>
            <div style={{display:"grid",gap:8}}>{stock.map(s=><div key={s.id} style={{display:"grid",gridTemplateColumns:"minmax(145px,1.5fr) minmax(145px,1.5fr) minmax(95px,.9fr) minmax(78px,.7fr) auto auto",gap:8,alignItems:"end",padding:10,background:"#f3f6fa",borderRadius:10}}>
              {([["Długość (mm)","h"],["Szerokość (mm)","w"],["Grubość (mm)","thickness"],["Ilość (szt.)","qty"]] as const).map(([t,k])=><label key={k}><span style={label}>{t}</span><input type="number" min="1" value={s[k]} onChange={e=>setStock(rows=>rows.map(x=>x.id===s.id?{...x,[k]:Math.max(1,Number(e.target.value)||1)}:x))} style={field}/></label>)}
              <button aria-label="Kopiuj arkusz" title="Utwórz kopię z tymi parametrami; potem zmień tylko potrzebne wartości" onClick={()=>{const id=nextStockId;setStock(rows=>[...rows,{...s,id,qty:1}]);setNextStockId(v=>v+1);setNotice("Skopiowano arkusz "+s.w+" × "+s.h+" mm. Zmień tylko parametry, które mają być inne.");}} style={{height:40,border:"1px solid #9bb5d5",background:"#eef4fb",color:"#1d4f91",borderRadius:8,cursor:"pointer",padding:"0 10px",fontWeight:700,whiteSpace:"nowrap"}}>⧉ Kopiuj</button><button aria-label="Usuń arkusz" onClick={()=>setStock(rows=>rows.filter(x=>x.id!==s.id))} style={{height:40,border:"1px solid #e2b9b9",background:"#fff5f5",color:"#a33",borderRadius:8,cursor:"pointer",padding:"0 11px"}}>✕</button>
            </div>)}</div>
            <div style={{fontSize:12,color:"#718098",marginTop:10}}>Dostępnych arkuszy: <strong>{stock.reduce((n,s)=>n+s.qty,0)}</strong> • rozkrój nie przekroczy wpisanych ilości.</div>
          </div>
          <div style={{ background: "#122544", borderRadius: 15, padding: 20, color: "white" }}>
            <h2 style={{ margin: "0 0 14px", fontSize: 17 }}>4. Sposób rozkroju</h2>
            {[["horizontal","Poziomy","Pasy odkładane po szerokości płyty"],["vertical","Pionowy","Pasy odkładane po długości płyty"],["economic","Ekonomiczny","Dobór kierunku pod mniejsze zużycie"]].map(([v,t,d])=><button key={v} onClick={()=>setMethod(v)} style={{ width: "100%", textAlign: "left", display: "block", padding: 12, marginBottom: 8, borderRadius: 9, border: method===v?"1px solid #80b4f4":"1px solid #405575", background: method===v?"#254875":"#192e4d", color: "white", cursor: "pointer" }}><span style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>{t}<span>{method===v?"●":"○"}</span></span><span style={{ display: "block", color: "#b4c4db", fontSize: 12, marginTop: 4 }}>{d}</span></button>)}
            <label style={{display:"flex",gap:10,alignItems:"flex-start",marginTop:14,padding:"12px",borderRadius:9,background:"#1b3558",cursor:"pointer",color:"#e5edf8",fontSize:13,lineHeight:1.45}}>
              <input type="checkbox" checked={allowRotate} onChange={e=>setAllowRotate(e.target.checked)} style={{marginTop:2,width:17,height:17,accentColor:"#79acee"}}/>
              <span><strong>Płyta bez kierunku wzoru – zezwól na obracanie formatek</strong><br/><span style={{color:"#aebfd6"}}>Obrót 90° jest wykorzystywany wyłącznie w wariancie Ekonomicznym. W wariantach Poziomy i Pionowy długość A pozostaje pionowo, zgodnie ze słojami.</span></span>
            </label>
            <div style={{ color: "#9eb2ce", fontSize: 12, marginTop: 10 }}>Warianty układają elementy w pasach. Wynik pokazuje liczbę użytych arkuszy z ręcznie wpisanego stanu.</div>
          </div>
        </div>
      </section>
      <section style={{ marginTop: 18, background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 20 }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap" }}>
          <div><div style={{color:"#6680a5",fontSize:11,fontWeight:800,letterSpacing:".1em"}}>WIDOK GRAFICZNY</div><h2 style={{margin:"4px 0 0",fontSize:19}}>Wynik optymalizacji – podgląd arkuszy</h2></div>
          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><span style={{background:"#e6f4eb",color:"#256341",padding:"7px 11px",borderRadius:20,fontSize:12,fontWeight:700}}>WYNIK PRZELICZENIA</span><button onClick={printProductionCards} style={{background:"#fff",color:"#1d4f91",border:"1px solid #9bb5d5",borderRadius:8,padding:"9px 14px",fontWeight:700,cursor:"pointer"}}>▤ Drukuj / Zapisz PDF</button><button onClick={()=>setCalcVersion(v=>v+1)} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 14px",fontWeight:700,cursor:"pointer"}}>⟳ Przelicz ponownie</button></div>
        </div>
        <p style={{color:"#718098",fontSize:13,lineHeight:1.5}}>Formatki są pokazane w proporcjach wymiarowych: A (długość) biegnie pionowo zgodnie ze słojami, B (szerokość) poziomo. Złote krawędzie oznaczają obrzeża A (wzdłuż boków długości A), niebieskie – obrzeża B. Obrót: {rotationAllowedForPlan?"dozwolony w optymalizacji ekonomicznej":"zablokowany"}.</p>
        <div style={{display:"flex",alignItems:"center",gap:9,flexWrap:"wrap",margin:"12px 0 14px",padding:"11px 12px",background:"#f3f6fa",borderRadius:10}}><strong style={{fontSize:12,color:"#526780",marginRight:3}}>Kolor formatki:</strong>{decorColors.map(d=><button key={d.name} type="button" title={d.name} aria-label={"Wybierz kolor "+d.name} onClick={()=>setPartColor(d.color)} style={{display:"flex",alignItems:"center",gap:6,border:partColor===d.color?"2px solid #1d4f91":"1px solid #cbd5e1",background:"#fff",borderRadius:7,padding:"5px 8px",cursor:"pointer",fontSize:11,fontWeight:700,color:"#34465f"}}><span style={{width:19,height:19,borderRadius:5,background:d.color,border:"1px solid #9aa5b1",display:"inline-block"}}/>{d.name}</button>)}<span style={{fontSize:11,color:"#8290a3"}}>Kolor poglądowy — nie określa rzeczywistego dekoru.</span></div><div style={{display:"flex",gap:7,flexWrap:"wrap",margin:"12px 0 14px"}}>{boardSketch.sheetPlans.map((s,i)=><button key={i} onClick={()=>setSelectedSheet(i)} style={{border:selectedSheet===i?"2px solid #1d4f91":"1px solid #d6deea",background:selectedSheet===i?"#e8f0fb":"#fff",color:"#18365f",borderRadius:8,padding:"8px 12px",fontWeight:700,cursor:"pointer"}}>Arkusz {i+1} <span style={{fontWeight:400,color:"#62718a"}}>• {s.w}×{s.h} • {s.placed.length} form.</span></button>)}</div>\n        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:16,alignItems:"start"}}>
          <div style={{background:"#edf1f6",borderRadius:12,padding:12,display:"flex",justifyContent:"center",overflow:"hidden"}}>
            <svg viewBox={`0 0 ${activeSheet.w} ${activeSheet.h}`} role="img" aria-label="Poglądowy arkusz płyty z formatkami" style={{width:"100%",maxWidth:1100,height:"auto",maxHeight:900,filter:"drop-shadow(0 7px 9px #152b451f)"}}>
              <defs>
                <marker id="kim-dim-arrow" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto-start-reverse"><path d="M0 0 L7 3.5 L0 7" fill="none" stroke="#173b66" strokeWidth="1.2"/></marker>
                <linearGradient id="kim-board" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#e7d8bb"/><stop offset="55%" stopColor="#d8c29b"/><stop offset="100%" stopColor="#c6aa79"/></linearGradient>
                <pattern id="kim-grain" width="100" height="180" patternUnits="userSpaceOnUse"><path d="M20 0 C4 50 35 110 14 180 M62 0 C45 55 78 120 55 180" fill="none" stroke="#96764d" strokeOpacity=".17" strokeWidth="3"/></pattern>
              </defs>
              <rect width={activeSheet.w} height={activeSheet.h} rx="8" fill="url(#kim-board)"/><rect width={activeSheet.w} height={activeSheet.h} rx="8" fill="url(#kim-grain)"/>
              <rect x="2" y="2" width={activeSheet.w-4} height={activeSheet.h-4} rx="7" fill="none" stroke="#8e7654" strokeWidth="5"/>
              {activeSheet.placed.map((p,i)=><g key={i}>
                {selectedPartId===p.id && <rect x={p.x-9} y={p.y-9} width={(p.rotated?p.a:p.b)+18} height={(p.rotated?p.b:p.a)+18} rx="8" fill="none" stroke="#f59e0b" strokeWidth="16" strokeDasharray="28 12" />}
                <rect x={p.x} y={p.y} width={p.rotated?p.a:p.b} height={p.rotated?p.b:p.a} fill={selectedPartId===p.id?"#fff0a8":partColor} fillOpacity=".96" stroke={selectedPartId===p.id?"#e07800":p.rotated?"#8b5fbf":"#425d7d"} strokeWidth={selectedPartId===p.id?12:4}/>
                {p.edgeA===1 && <path d={p.rotated?`M${p.x+4} ${p.y+5} H${p.x+p.a-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.a-4}`} stroke="#d39a32" strokeWidth="9"/>}
                {p.edgeA===2 && <path d={p.rotated?`M${p.x+4} ${p.y+5} H${p.x+p.a-4} M${p.x+4} ${p.y+p.b-5} H${p.x+p.a-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.a-4} M${p.x+p.b-5} ${p.y+4} V${p.y+p.a-4}`} stroke="#d39a32" strokeWidth="9"/>}
                {p.edgeB===1 && <path d={p.rotated?`M${p.x+5} ${p.y+4} V${p.y+p.b-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.b-4}`} stroke="#347bb8" strokeWidth="9"/>}
                {p.edgeB===2 && <path d={p.rotated?`M${p.x+5} ${p.y+4} V${p.y+p.b-4} M${p.x+p.a-5} ${p.y+4} V${p.y+p.b-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.b-4} M${p.x+4} ${p.y+p.a-5} H${p.x+p.b-4}`} stroke="#347bb8" strokeWidth="9"/>}
                {!activeCallouts[i] && <text x={p.x+(p.rotated?p.a:p.b)/2} y={p.y+(p.rotated?p.b:p.a)/2} transform={`rotate(${(p.rotated?p.b:p.a)>(p.rotated?p.a:p.b)?-90:0} ${p.x+(p.rotated?p.a:p.b)/2} ${p.y+(p.rotated?p.b:p.a)/2})`} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(34,Math.max(18,Math.min(p.a,p.b)*.18))} fontWeight="700" fill="#243b58">{p.a} × {p.b}{p.rotated?" ↻":""}</text>}{activeCallouts[i] && <g><path d={`M${activeCallouts[i]!.x+activeCallouts[i]!.w/2} ${activeCallouts[i]!.y+activeCallouts[i]!.h/2} L${activeCallouts[i]!.anchorX} ${activeCallouts[i]!.anchorY}`} stroke="#243b58" strokeWidth="5" fill="none"/><rect x={activeCallouts[i]!.x} y={activeCallouts[i]!.y} width={activeCallouts[i]!.w} height={activeCallouts[i]!.h} rx="9" fill="#fff" stroke="#244d7c" strokeWidth="4"/><text x={activeCallouts[i]!.x+activeCallouts[i]!.w/2} y={activeCallouts[i]!.y+activeCallouts[i]!.h/2} textAnchor="middle" dominantBaseline="middle" fontSize="30" fontWeight="800" fill="#172b45">{activeCallouts[i]!.text}</text></g>}
              </g>)}
              {getRowDimensionTargets(activeSheet.placed).map((d,i)=><g key={`row-dim-${i}`} pointerEvents="none">
                <line x1={d.x+18} y1={d.y+d.h-22} x2={d.x+d.w-18} y2={d.y+d.h-22} stroke="#173b66" strokeWidth="3" markerStart="url(#kim-dim-arrow)" markerEnd="url(#kim-dim-arrow)"/>
                <text x={d.x+d.w/2} y={d.y+d.h-29} textAnchor="middle" fontSize={Math.min(25,Math.max(15,d.w*.055))} fontWeight="800" fill="#173b66" stroke="#fff" strokeWidth="5" paintOrder="stroke">{d.horizontalLabel}</text>
                <line x1={d.x+d.w-22} y1={d.y+18} x2={d.x+d.w-22} y2={d.y+d.h-18} stroke="#173b66" strokeWidth="3" markerStart="url(#kim-dim-arrow)" markerEnd="url(#kim-dim-arrow)"/>
                <text x={d.x+d.w-30} y={d.y+d.h/2} textAnchor="middle" fontSize={Math.min(25,Math.max(15,d.h*.055))} fontWeight="800" fill="#173b66" stroke="#fff" strokeWidth="5" paintOrder="stroke" transform={`rotate(-90 ${d.x+d.w-30} ${d.y+d.h/2})`}>{d.verticalLabel}</text>
              </g>)}
              <text x={activeSheet.w/2} y={activeSheet.h-22} textAnchor="middle" fontSize="30" fill="#5c4a31" fontWeight="700">{activeSheet.w} × {activeSheet.h} mm</text>
            </svg>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10}}>
            <div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Formatki na wybranym arkuszu</div><div style={{color:"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{activeSheet.placed.length} szt.</div><div style={{fontSize:11,color:"#718098",marginTop:3}}>Arkusz {Math.min(selectedSheet+1,boardSketch.sheetPlans.length)} z {boardSketch.sheets}</div></div>
            <div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Użyte arkusze</div><div style={{color:"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.sheets}</div></div><div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Wszystkie rozmieszczone</div><div style={{color:"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.allPlaced} szt.</div></div><div style={{background:"#f3f6fa",borderRadius:10,padding:13}}><div style={{color:"#718098",fontSize:11,textTransform:"uppercase",fontWeight:700}}>Poza wymiarem arkusza</div><div style={{color:boardSketch.overflow?"#b45309":"#18365f",fontSize:25,fontWeight:800,marginTop:4}}>{boardSketch.overflow} szt.</div></div>
            <div style={{fontSize:12,color:"#657891",lineHeight:1.5}}><strong>Legenda obrzeży</strong><div style={{marginTop:8,display:"flex",alignItems:"center",gap:8}}><span style={{width:25,height:5,background:"#d39a32",display:"inline-block"}}/> Obrzeże A</div><div style={{marginTop:7,display:"flex",alignItems:"center",gap:8}}><span style={{width:25,height:5,background:"#347bb8",display:"inline-block"}}/> Obrzeże B</div></div>
            {boardSketch.overflow>0 && <div style={{background:"#fff4df",color:"#8a5a17",borderRadius:9,padding:11,fontSize:12,lineHeight:1.45}}>Część formatek nie mieści się na arkuszu nawet po sprawdzeniu dostępnego obrotu. Sprawdź wymiary lub podział elementu.</div>}
          </div>
        </div>
      </section>

      <section className="print-layout" aria-label="Karty produkcyjne do druku">
        {boardSketch.sheetPlans.map((sheet,si)=><article className={`print-sheet${sheet.w / sheet.h < 0.58 ? " print-sheet--narrow" : ""}`} key={si}>
          <div className="print-heading"><div className="print-brand"><img src="/home/assets/logo-kim-silesia-bialy.png" alt="KiM Silesia" /><div className="print-brand-title"><strong>KiM ROZRYS</strong><span>KARTA PRODUKCYJNA • ROZKRÓJ PŁYT</span><small>Arkusz {si+1} z {boardSketch.sheets} • Materiał {thickness} mm • Rozkrój {method==="economic"?"ekonomiczny":method==="horizontal"?"poziomy":"pionowy"}</small></div></div><strong className="print-sheet-size">{Math.max(sheet.w,sheet.h)} × {Math.min(sheet.w,sheet.h)} mm</strong></div>
          <svg className="print-board" viewBox={`0 0 ${sheet.w} ${sheet.h}`} role="img" aria-label={`Rozkrój arkusza ${si+1}`}>
            <defs><pattern id={`print-grain-${si}`} width="100" height="180" patternUnits="userSpaceOnUse"><path d="M20 0 C4 50 35 110 14 180 M62 0 C45 55 78 120 55 180" fill="none" stroke="#96764d" strokeOpacity=".22" strokeWidth="3"/></pattern></defs>
            <rect width={sheet.w} height={sheet.h} fill="#f3ead8" stroke="#67583f" strokeWidth="5"/><rect width={sheet.w} height={sheet.h} fill={`url(#print-grain-${si})`}/>
            {sheet.placed.map((p,i)=><g key={i}>
              <rect x={p.x} y={p.y} width={p.rotated?p.a:p.b} height={p.rotated?p.b:p.a} fill={partColor} stroke="#263b55" strokeWidth="5"/>
              {p.edgeA>0&&<path d={p.rotated?(p.edgeA===1?`M${p.x+4} ${p.y+5} H${p.x+p.a-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.a-4} M${p.x+4} ${p.y+p.b-5} H${p.x+p.a-4}`):(p.edgeA===1?`M${p.x+5} ${p.y+4} V${p.y+p.a-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.a-4} M${p.x+p.b-5} ${p.y+4} V${p.y+p.a-4}`)} stroke="#c58b22" strokeWidth="12" fill="none"/>}
              {p.edgeB>0&&<path d={p.rotated?(p.edgeB===1?`M${p.x+5} ${p.y+4} V${p.y+p.b-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.b-4} M${p.x+p.a-5} ${p.y+4} V${p.y+p.b-4}`):(p.edgeB===1?`M${p.x+4} ${p.y+5} H${p.x+p.b-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.b-4} M${p.x+4} ${p.y+p.a-5} H${p.x+p.b-4}`)} stroke="#2875ad" strokeWidth="12" fill="none"/>}
              <text x={p.x+(p.rotated?p.a:p.b)/2} y={p.y+(p.rotated?p.b:p.a)/2} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(46,Math.max(20,Math.min(p.a,p.b)*.62))} fill="#172b45" stroke="#fff" strokeWidth="9" paintOrder="stroke" fontWeight="900">{i+1}</text>
            </g>)}
          </svg>
          <div className="print-footer"><span>Formatki: {sheet.placed.length} szt. • Obrzeże A: złote • Obrzeże B: niebieskie • ↻ obrót 90°</span><span>KiM Silesia</span></div>
          <table className="print-parts"><thead><tr><th>Nr</th><th>A (mm)</th><th>Obrzeże A</th><th>B (mm)</th><th>Obrzeże B</th><th>Notatka / rozpoczęcie cięcia</th></tr></thead><tbody>
            {sheet.placed.map((p,i)=><tr key={i}><td className="print-part-no">{i+1}</td><td>{p.a}</td><td className="print-edge-symbol">{p.edgeA===1?"|":p.edgeA===2?"||":"—"}</td><td>{p.b}</td><td className="print-edge-symbol">{p.edgeB===1?"|":p.edgeB===2?"||":"—"}</td><td className="print-note">{parts.find(part=>part.id===p.id)?.notes || ""}</td></tr>)}
          </tbody></table>
        </article>)}
      </section>
      <style jsx global>{`
        .print-layout{display:none}
        @media print{
          @page{size:A4 portrait;margin:0}
          html,body{width:210mm!important;height:auto!important;margin:0!important;padding:0!important;background:#fff!important}
          body *{visibility:visible!important}
          body>div>main>header{display:none!important}
          body>div>main>div{display:contents!important}
          body>div>main>div>*:not(.print-layout){display:none!important}
          .print-layout{display:block!important;position:static!important;left:auto!important;top:auto!important;width:210mm!important;margin:0!important;padding:0!important}
          .print-layout *{visibility:visible!important}
          .print-sheet{box-sizing:border-box;width:210mm;height:297mm;padding:7mm;page-break-after:always;break-after:page;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;gap:0;overflow:hidden;color:#17243a;font:9px Arial,sans-serif}
          .print-heading{grid-area:heading}
          .print-board{grid-area:board}
          .print-footer{grid-area:footer}
          .print-parts{grid-area:parts}
          .print-sheet:not(.print-sheet--narrow){grid-template-areas:"heading" "board" "footer" "parts"}
          .print-sheet--narrow{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"heading heading" "board parts" "footer footer";column-gap:3mm}
          .print-sheet--narrow .print-board{width:100%;height:100%;max-height:100%;align-self:center}
          .print-sheet--narrow .print-parts{width:100%;align-self:start;margin-top:0;font-size:6.5px;line-height:1.05}
          .print-sheet--narrow .print-parts th,.print-sheet--narrow .print-parts td{padding:.45mm .5mm;height:2.7mm}
          .print-sheet--narrow .print-parts th{font-size:6px}
          .print-sheet--narrow .print-edge-symbol{font-size:9px}
          .print-sheet:last-child{page-break-after:auto;break-after:auto}
          .print-heading{min-height:0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #9aa8b8;padding:1mm 0 1.5mm;font-size:8px;line-height:1.1}
          .print-brand{display:flex;align-items:center;gap:3mm;min-width:0}
          .print-brand img{display:block;width:30mm;height:8mm;object-fit:contain;object-position:left center}
          .print-brand-title{display:flex;flex-direction:column;gap:.5mm;color:#17243a}
          .print-brand-title strong{font-size:13px;letter-spacing:.08em;font-weight:800}
          .print-brand-title span{font-size:7px;letter-spacing:.08em;font-weight:700;color:#526780}
          .print-brand-title small{font-size:6px;margin-top:.3mm;color:#526780}
          .print-sheet-size{font-size:9px;white-space:nowrap}
          .print-board{display:block;box-sizing:border-box;width:100%;height:100%;min-width:0;min-height:0;max-width:none;max-height:none;object-fit:contain;margin:0 auto}
          .print-footer{display:flex;justify-content:space-between;border-top:.5px solid #cbd5e1;padding:.7mm 0;font-size:6px;line-height:1.1}
          .print-parts{border-collapse:collapse;table-layout:fixed;width:100%;font-size:8px;line-height:1.15;margin-top:1mm}
          .print-parts th,.print-parts td{border:.7px solid #aeb9c7;padding:.7mm 1mm;text-align:center;height:3.2mm}
          .print-parts th{background:#eef2f6;font-weight:700;font-size:7.5px;color:#344b68}
          .print-parts tbody tr:nth-child(even){background:#f7f9fc}
          .print-parts th:nth-child(1){width:7%}
          .print-parts th:nth-child(2),.print-parts th:nth-child(4){width:13%}
          .print-parts th:nth-child(3),.print-parts th:nth-child(5){width:14%}
          .print-parts th:nth-child(6){width:39%}
          .print-part-no{font-weight:800;color:#173b66}
          .print-note{text-align:left!important;padding-left:1.5mm!important;white-space:normal;overflow-wrap:anywhere;font-size:7px}
          .print-edge-symbol{font-family:Arial,sans-serif;font-size:12px;font-weight:900;letter-spacing:1px;color:#173b66}
        }
      `}</style>
      <div style={{ marginTop: 18, border: "1px dashed #9fb3ce", background: "#edf3fb", borderRadius: 13, padding: 17, display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ background: "#dce9f8", color: "#28558d", borderRadius: 8, padding: 8, fontWeight: 900 }}>II</div><div><strong style={{ color: "#18365f" }}>Następny etap: właściwy plan cięcia</strong><p style={{ margin: "5px 0 0", color: "#657891", fontSize: 13, lineHeight: 1.55 }}>Generator pasowy działa w wersji roboczej: porównuje układ poziomy, pionowy lub oba w wariancie ekonomicznym, uwzględnia rzaz, margines i opcjonalny obrót 90°. To heurystyczny plan do weryfikacji przed produkcją; kolejne etapy to pełna symulacja kolejności cięć, resztki i karta PDF.</p></div>
      </div>
      <footer style={{ textAlign: "center", color: "#98a5b7", fontSize: 11, padding: 24 }}>KiM ROZRYS • MODUŁ ROZKROJU • WERSJA ROBOCZA</footer>
    </div>
  </main>;
}
