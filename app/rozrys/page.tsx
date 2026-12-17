"use client";

import { useEffect, useMemo, useState } from "react";

type Part = { id: number; a: number; edgeA: number; b: number; edgeB: number; qty: number; description: string; notes: string; includeInCut: boolean };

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

function parseSupplierCutlist(raw:string):Part[] {
  return raw.split(/\r\n|\n|\r/).map((line,i)=>{
    const trimmed=line.trim();
    if(!trimmed||/^[-|+\s]+$/.test(trimmed))return null;
    // Tabele dostawcy często mają skrajne znaki | — usuń je przed podziałem,
    // aby nie powstała dodatkowa pusta kolumna.
    const normalized=trimmed.includes("|")?trimmed.replace(/^\s*\|\s*/,"").replace(/\s*\|\s*$/,""):trimmed;
    const delimiter=normalized.includes("|")?"|":normalized.includes("\t")?"\t":";";
    const cells=normalized.split(delimiter).map(v=>v.trim());
    if(cells.length<6)return null;
    // Kolumny: liczba kontrolna | A | obrzeże A | B | obrzeże B | ilość | ... | dekor | opis
    const qty=Number((cells[5]||"").replace(",","."));
    const a=Number((cells[1]||"").replace(",","."));
    const edgeA=Number((cells[2]||"").replace(",","."));
    const b=Number((cells[3]||"").replace(",","."));
    const edgeB=Number((cells[4]||"").replace(",","."));
    if(![qty,a,edgeA,b,edgeB].every(Number.isFinite)||qty<=0||a<=0||b<=0||![0,1,2].includes(edgeA)||![0,1,2].includes(edgeB))return null;
    const description=cells[cells.length-1]||"";
    if(/^opis$/i.test(description)||/^ilość$/i.test(cells[5])||/^liczba kontrolna$/i.test(cells[0]))return null;
    return {id:i+1,a,edgeA,b,edgeB,qty:Math.min(999,Math.floor(qty)),description,notes:"",includeInCut:true};
  }).filter((p):p is Part=>p!==null);
}

function parseRows(raw: string): Part[] {
  return raw.split(/\r?\n/).map((line, i) => {
    const cells = line.trim().split(/[|\t;]/).map(v => v.trim());
    if (cells.length < 5) return null;
    const nums = cells.slice(0, 5).map(v => Number(v.replace(",", ".")));
    if (nums.some(n => !Number.isFinite(n))) return null;
    const [a, edgeA, b, edgeB, qty] = nums;
    if (a <= 0 || b <= 0 || qty <= 0 || ![0,1,2].includes(edgeA) || ![0,1,2].includes(edgeB)) return null;
    return { id: i + 1, a, edgeA, b, edgeB, qty, description: cells[5] ?? "", notes: cells[6] ?? "", includeInCut: true };
  }).filter((p): p is Part => p !== null);
}
type Remnant = { id:string; manufacturer:string; decor:string; thickness:number; a:number; edgeA:number; b:number; edgeB:number; qty:number; grain:string; useInCut?:boolean; locatedInStock?:boolean; deleteSelected?:boolean };
const sampleRemnants:Remnant[] = [
  {id:"R-001",manufacturer:"Egger",decor:"H1180 ST37",thickness:18,a:1450,edgeA:1,b:620,edgeB:0,qty:1,grain:"A"},
  {id:"R-002",manufacturer:"Kronospan",decor:"K003 PW",thickness:18,a:980,edgeA:0,b:540,edgeB:1,qty:1,grain:"A"},
  {id:"R-003",manufacturer:"Swiss Krono",decor:"Dąb Artisan",thickness:18,a:760,edgeA:2,b:410,edgeB:0,qty:1,grain:"A"}
];
function parseRemnants(raw:string):Remnant[] {
  const text=raw.replace(/^\uFEFF/,"").trim();
  if(!text)return [];
  const lines=text.split(/\r\n|\n|\r/).map(line=>line.trim()).filter(Boolean);
  const rows=lines.map(line=>{
    const separator=line.includes("\t")?"\t":line.includes(";")?";":"|";
    return line.split(separator).map(value=>value.trim().replace(/^"|"$/g,""));
  });
  return rows.filter(c=>c.length>=9&&!/^id$/i.test((c[0]||"").replace(/^\uFEFF/,""))).map(c=>{
    const [id,manufacturer,decor,thickness,a,edgeA,b,edgeB,qty,grain="A"]=c;
    return {id:id||"NOWA",manufacturer,decor,thickness:Number(thickness.replace(",",".")),a:Number(a.replace(",",".")),edgeA:Number(edgeA),b:Number(b.replace(",",".")),edgeB:Number(edgeB),qty:Number(qty),grain:grain||"A"};
  }).filter(r=>!!r.manufacturer&&!!r.decor&&[r.thickness,r.a,r.b,r.qty].every(n=>Number.isFinite(n)&&n>0)&&[0,1,2].includes(r.edgeA)&&[0,1,2].includes(r.edgeB)).map((r,i)=>({...r,id:r.id==="NOWA"?"R-"+String(i+1).padStart(3,"0"):r.id}));
}
type PlacedPart = { id:number; a:number; b:number; x:number; y:number; edgeA:number; edgeB:number; rotated:boolean };
type StockSheet = { id:number; w:number; h:number; thickness:number; qty:number; selected:boolean; sourceType?:"manual"|"remnant"; sourceId?:string; sourceLabel?:string; materialLabel?:string };
type CutPlan = { w:number; h:number; placed:PlacedPart[]; sheetPlans:{w:number;h:number;placed:PlacedPart[];sourceType?:"manual"|"remnant";sourceId?:string;sourceLabel?:string}[]; overflow:number; unplaced:Part[]; sheets:number; allPlaced:number; mode:string; axis:"horizontal"|"vertical" };




function getSectionDimensions(placed:PlacedPart[], axis:"horizontal"|"vertical") {
  const groups = new Map<number, PlacedPart[]>();
  placed.forEach(p => {
    const key = Math.round((axis === "horizontal" ? p.y : p.x) * 10) / 10;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  });
  return [...groups.entries()].map(([start,items]) => {
    const p = items.reduce((best,item) => {
      const length = axis === "horizontal" ? (item.rotated ? item.b : item.a) : (item.rotated ? item.a : item.b);
      const bestLength = axis === "horizontal" ? (best.rotated ? best.b : best.a) : (best.rotated ? best.a : best.b);
      return length > bestLength ? item : best;
    });
    return {start,p,longest:Math.max(...items.map(item => axis === "horizontal" ? (item.rotated ? item.b : item.a) : (item.rotated ? item.a : item.b)))};
  });
}

function buildCutPlan(parts:Part[], stock:StockSheet[], thickness:number, kerf:number, margin:number, allowRotate:boolean, method:string, sortMode:string):CutPlan {
  const available=stock.filter(s=>s.selected && s.thickness===thickness).flatMap(s=>Array.from({length:Math.max(0,Math.floor(s.qty))},()=>({w:s.w,h:s.h,sourceType:s.sourceType??"manual" as const,sourceId:s.sourceId??("S-"+s.id),sourceLabel:s.sourceLabel??("Arkusz ręczny #"+s.id)}))).filter(s=>s.w>0&&s.h>0);
  const fallback=stock[0]??{w:2070,h:2800};
  const run=(axis:"horizontal"|"vertical")=>{
    const sheets:{w:number;h:number;placed:PlacedPart[];x:number;y:number;band:number;depth:number;sourceType?:"manual"|"remnant";sourceId?:string;sourceLabel?:string}[]=[];
    const items=parts.flatMap(p=>Array.from({length:Math.max(0,p.qty)},()=>({...p})));
    items.sort((p,q)=>{
      if(sortMode==="area") return q.a*q.b-p.a*p.b || Math.max(q.a,q.b)-Math.max(p.a,p.b) || q.a-p.a;
      if(sortMode==="a") return q.a-p.a || q.b-p.b;
      if(sortMode==="b") return q.b-p.b || q.a-p.a;
      if(sortMode==="longest") return Math.max(q.a,q.b)-Math.max(p.a,p.b) || q.a*q.b-p.a*p.b;
      if(sortMode==="axis") return axis==="horizontal"?(q.a-p.a||q.b-p.b):(q.b-p.b||q.a-p.a);
      return 0;
    });
    let nextStock=0,overflow=0;const unplaced:Part[]=[];
    const openSheet=()=>{if(nextStock>=available.length)return -1;const z=available[nextStock++];sheets.push({w:z.w,h:z.h,placed:[],x:Math.max(0,margin),y:Math.max(0,margin),band:0,depth:0,sourceType:z.sourceType,sourceId:z.sourceId,sourceLabel:z.sourceLabel});return sheets.length-1;};
    for(const p of items){
      // A jest długością wzdłuż słojów (oś pionowa); B jest szerokością (oś pozioma).
      const os=[{a:p.a,b:p.b,w:p.b,h:p.a,edgeA:p.edgeA,edgeB:p.edgeB,rotated:false},...(allowRotate?[{a:p.a,b:p.b,w:p.a,h:p.b,edgeA:p.edgeA,edgeB:p.edgeB,rotated:true}]:[])];
      let ch:{si:number;x:number;y:number;band:number;o:typeof os[number];next:boolean}|null=null;
      for(let si=0;si<sheets.length&&!ch;si++){const s=sheets[si];for(const o of os){const right=s.w-margin,bottom=s.h-margin;const f=axis==="horizontal"?(s.x+o.w<=right&&s.y+o.h<=bottom?{x:s.x,y:s.y,band:Math.max(s.band,o.h),next:false}:margin+o.w<=right&&s.y+s.band+(s.band?kerf:0)+o.h<=bottom?{x:margin,y:s.y+s.band+(s.band?kerf:0),band:o.h,next:true}:null):(s.y+o.h<=bottom&&s.x+o.w<=right?{x:s.x,y:s.y,band:Math.max(s.band,o.w),next:false}:margin+o.h<=bottom&&s.x+s.band+(s.band?kerf:0)+o.w<=right?{x:s.x+s.band+(s.band?kerf:0),y:margin,band:o.w,next:true}:null);if(f){ch={si,...f,o};break;}}}
      if(!ch){let si=openSheet();while(si>=0&&!ch){const s=sheets[si];for(const o of os)if(o.w<=s.w-2*margin&&o.h<=s.h-2*margin){ch={si,x:margin,y:margin,band:axis==="horizontal"?o.h:o.w,o,next:false};break;}if(!ch)si=openSheet();}}
      if(!ch){overflow++;unplaced.push({...p,qty:1});continue;}const s=sheets[ch.si];if(ch.next){if(axis==="horizontal"){s.y=ch.y;s.x=margin;}else{s.x=ch.x;s.y=margin;}}s.band=ch.band;
      s.placed.push({id:p.id,a:ch.o.a,b:ch.o.b,x:ch.x,y:ch.y,edgeA:ch.o.edgeA,edgeB:ch.o.edgeB,rotated:ch.o.rotated});
      if(axis==="horizontal"){s.x=ch.x+ch.o.w+kerf;s.depth=Math.max(s.depth,ch.y+ch.o.h);}else{s.y=ch.y+ch.o.h+kerf;s.depth=Math.max(s.depth,ch.x+ch.o.w);}
    }
    return {sheets,overflow,unplaced,placed:sheets.reduce((n,s)=>n+s.placed.length,0),depth:sheets.reduce((n,s)=>n+s.depth,0),axis};
  };
  const h=()=>run("horizontal"),v=()=>run("vertical");let result=method==="horizontal"?h():method==="vertical"?v():null;
  if(!result){const x=h(),y=v();result=(y.overflow<x.overflow||(y.overflow===x.overflow&&(y.sheets.length<x.sheets.length||(y.sheets.length===x.sheets.length&&y.depth<x.depth))))?y:x;}
  const emptySheets=available.map(z=>({w:z.w,h:z.h,placed:[] as PlacedPart[],sourceType:z.sourceType,sourceId:z.sourceId,sourceLabel:z.sourceLabel}));const finalSheets=result.sheets.length?result.sheets:emptySheets;const first=finalSheets[0];const sheetPlans=finalSheets.map(s=>({w:s.w,h:s.h,placed:s.placed,sourceType:s.sourceType,sourceId:s.sourceId,sourceLabel:s.sourceLabel}));return {w:first?.w??fallback.w,h:first?.h??fallback.h,placed:first?.placed??[],sheetPlans,overflow:result.overflow,unplaced:result.unplaced,sheets:finalSheets.length,allPlaced:result.placed,mode:method,axis:result.axis};
}


const field: React.CSSProperties = { background: "#fff", border: "1px solid #d6deea", borderRadius: 9, padding: "10px 12px", color: "#17243a", width: "100%", fontSize: 15 };
const logoSrc = "data:image/png;base64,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";
const label: React.CSSProperties = { display: "block", color: "#62718a", fontSize: 12, fontWeight: 700, marginBottom: 6, letterSpacing: ".04em", textTransform: "uppercase" };

export default function RozrysPage() {
  const [materialName, setMaterialName] = useState("");
  const [parts, setParts] = useState<Part[]>(parseRows(sample));
  const [boardW, setBoardW] = useState("2070");
  const [boardH, setBoardH] = useState("2800");
  const [thickness, setThickness] = useState("18");
  const [kerf, setKerf] = useState("3.2");
  const [margin, setMargin] = useState("10");
  const [method, setMethod] = useState("economic");
  const [sortMode, setSortMode] = useState("area");
  const [stock,setStock] = useState<StockSheet[]>([]);
  const [remnants,setRemnants] = useState<Remnant[]>(sampleRemnants);
  const [remnantsLoaded,setRemnantsLoaded] = useState(false);
  useEffect(() => {
    const chosen=remnants.filter(r=>r.useInCut);
    if(!chosen.length) return;
    const names=[...new Set(chosen.map(r=>[r.manufacturer,r.decor].filter(Boolean).join(" ")).filter(Boolean))];
    const label=names.length===1?names[0]:"Wspólny magazyn — różne kolory/dekory";
    if(label) setMaterialName(label);
  },[remnants]);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("kim-rozrys-remnants-v1");
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRemnants(parsed);
      }
    } catch (error) {
      console.error("Nie udało się odczytać magazynu resztek:", error);
    } finally {
      setRemnantsLoaded(true);
    }
  }, []);
  useEffect(() => {
    if (!remnantsLoaded) return;
    try {
      window.localStorage.setItem("kim-rozrys-remnants-v1", JSON.stringify(remnants));
    } catch (error) {
      console.error("Nie udało się zapisać magazynu resztek:", error);
      setRemnantNotice("Nie udało się zapisać danych w przeglądarce. Sprawdź wolne miejsce lub ustawienia prywatności.");
    }
  }, [remnants, remnantsLoaded]);

  const [supplierCutlistImport,setSupplierCutlistImport] = useState("");
  const [remnantImport,setRemnantImport] = useState("");
  const [remnantNotice,setRemnantNotice] = useState("Magazyn zawiera 3 przykładowe resztki. Wklej dane z Excela, aby zastąpić listę.");
  const [nextStockId,setNextStockId] = useState(1);
  const [notice, setNotice] = useState("Kliknij pierwszą komórkę i wklej zakres z Excela (Ctrl + V). Możesz też edytować każdą komórkę ręcznie.");
  const total = parts.reduce((s,p) => s + p.qty, 0);
  const includedTotal = parts.reduce((s,p) => s + (p.includeInCut ? p.qty : 0), 0);
  const area = parts.reduce((s,p) => s + p.a*p.b*p.qty/1e6, 0);
  const edging = parts.reduce((s,p) => s + (p.a*p.edgeA+p.b*p.edgeB)*p.qty/1000, 0);
  const [allowRotate,setAllowRotate]=useState(false);
  const [calcVersion,setCalcVersion]=useState(0);
  const [selectedSheet,setSelectedSheet]=useState(0);
  const [previewZoom,setPreviewZoom]=useState(0.5);
  const [activeMaterialKey,setActiveMaterialKey]=useState("");
  const [partAllocations,setPartAllocations]=useState<Record<string,number>>({});
  const [selectedPartId,setSelectedPartId]=useState<number|null>(null);
  const focusPart=(id:number)=>{setSelectedPartId(id);const sheetIndex=boardSketch.sheetPlans.findIndex(s=>s.placed.some(p=>p.id===id));if(sheetIndex>=0)setSelectedSheet(sheetIndex);};
  const rotationAllowedForPlan=allowRotate && method==="economic";
  const chosenRemnants=remnants.filter(r=>r.useInCut);
  const firstChosenMaterial=chosenRemnants[0];
  const eligibleRemnantsForStock=chosenRemnants.filter(r=>!!r.locatedInStock);
  const nextRemnantToAdd=chosenRemnants.find(r=>!!r.locatedInStock&&!stock.some(s=>s.sourceType==="remnant"&&s.sourceId===r.id));
  const cutStock=stock;
  const activeMaterialKeyFor=(partId:number,groupKey:string)=>partId+"::"+groupKey;
  const materialGroups=useMemo(()=>{
    const groups=new Map<string,{key:string;label:string;stock:StockSheet[]}>();
    stock.filter(item=>item.selected&&item.thickness===Number(thickness)&&item.w>0&&item.h>0&&item.qty>0).forEach(item=>{
      const label=(item.materialLabel||materialName.trim()||"Materiał ręczny").trim();
      const key=label.toLocaleLowerCase("pl-PL");
      const group=groups.get(key)||{key,label,stock:[]};
      group.stock.push(item);groups.set(key,group);
    });
    return [...groups.values()];
  },[stock,thickness,materialName]);
  const activeMaterial=materialGroups.find(group=>group.key===activeMaterialKey)??materialGroups[0];
  const activeMaterialIndex=Math.max(0,materialGroups.findIndex(group=>group.key===activeMaterial?.key));
  const allocationFor=(part:Part,groupIndex:number)=>{
    const groupKey=materialGroups[groupIndex]?.key||"";
    const key=activeMaterialKeyFor(part.id,groupKey);
    return Object.prototype.hasOwnProperty.call(partAllocations,key)?Math.max(0,Math.min(part.qty,Math.floor(partAllocations[key]||0))):(groupIndex===0?part.qty:0);
  };
  const activeParts=parts.map(part=>({...part,qty:allocationFor(part,activeMaterialIndex)})).filter(part=>part.includeInCut && part.qty>0);
  const activeIncludedTotal=activeParts.reduce((sum,part)=>sum+part.qty,0);
  const allocationSummary=parts.map(part=>({part,remaining:Math.max(0,part.qty-materialGroups.reduce((sum,_group,index)=>sum+allocationFor(part,index),0))}));
  const boardSketch=useMemo(()=>buildCutPlan(activeParts,activeMaterial?.stock??[],Number(thickness),Number(kerf),Number(margin),rotationAllowedForPlan,method,sortMode),[activeParts,activeMaterial,thickness,kerf,margin,rotationAllowedForPlan,method,sortMode,calcVersion]);
  const activeSheet=boardSketch.sheetPlans[Math.min(selectedSheet,Math.max(0,boardSketch.sheetPlans.length-1))]??{w:boardSketch.w,h:boardSketch.h,placed:[]};
  const activeBoardArea=activeSheet.w*activeSheet.h;
  const activePartsArea=activeSheet.placed.reduce((sum,p)=>sum+(p.rotated?p.a*p.b:p.a*p.b),0);
  const activeWasteArea=Math.max(0,activeBoardArea-activePartsArea);
  const activePartsPercent=activeBoardArea>0?activePartsArea/activeBoardArea*100:0;
  const activeWastePercent=activeBoardArea>0?activeWasteArea/activeBoardArea*100:0;
  const sheetUtilizations=boardSketch.sheetPlans.map((sheet,index)=>{
    const boardArea=sheet.w*sheet.h;
    const partsArea=sheet.placed.reduce((sum,p)=>sum+p.a*p.b,0);
    return {index,boardArea,partsArea,percent:boardArea>0?partsArea/boardArea*100:0,partsCount:sheet.placed.length};
  });
  const areaM2=(value:number)=>(value/1e6).toFixed(3);

  const activeSectionDimensions=useMemo(()=>getSectionDimensions(activeSheet.placed,boardSketch.axis),[activeSheet,boardSketch.axis,margin]);



  return <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#17243a", fontFamily: "Arial, sans-serif" }}>
    <header style={{ background: "#101f3d", color: "white", padding: "18px clamp(18px,4vw,54px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      <div style={{display:"flex",alignItems:"center",gap:22,minWidth:0}}>
        <img src={logoSrc} alt="KiM Silesia" style={{width:176,maxWidth:"34vw",height:"auto",objectFit:"contain",display:"block",flexShrink:0}}/>
        <div style={{borderLeft:"1px solid #496184",paddingLeft:20,minWidth:0}}>
          <div style={{fontSize:11,letterSpacing:".2em",color:"#9db4d8",fontWeight:700}}>NARZĘDZIA PRODUKCYJNE</div>
          <div style={{fontSize:26,fontWeight:800,marginTop:4,whiteSpace:"nowrap"}}>KiM ROZRYS <span style={{color:"#76a9ed"}}>/</span> Rozkrój płyt</div>
        </div>
      </div>
      <div style={{ border: "1px solid #496184", borderRadius: 30, padding: "8px 14px", color: "#d9e6f8", fontSize: 13 }}>BETA • 0,218</div>
    </header>
    <div style={{ maxWidth: 1440, margin: "0 auto", padding: "26px clamp(14px,3vw,38px) 60px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div><div style={{ color: "#6680a5", fontSize: 12, fontWeight: 800, letterSpacing: ".12em" }}>ZLECENIE ROZKROJU</div><h1 style={{ fontSize: 25, margin: "6px 0 0", color: "#142442" }}>Optymalizacja rozkroju</h1></div>
        <div style={{ fontSize: 13, color: "#75839a" }}>Jedna grubość w rozkroju; kolor/dekor nie wpływa na dobór płyt</div>
      </div>
      <section style={{margin:"18px 0",background:"#fff",border:"1px solid #d5dfeb",borderRadius:15,padding:18,boxShadow:"0 3px 14px #1c355408"}}>
        <details>
          <summary style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",cursor:"pointer",listStyle:"none",color:"#17365f"}}>
            <span><span style={{display:"block",color:"#6680a5",fontSize:11,fontWeight:800,letterSpacing:".1em"}}>BAZA MATERIAŁU</span><strong style={{display:"block",marginTop:4,fontSize:19}}>Magazyn resztek płyt</strong><span style={{display:"block",fontSize:12,color:"#718098",marginTop:4}}>Kliknij, aby rozwinąć magazyn • {remnants.length} pozycji • {remnants.reduce((n,r)=>n+r.qty,0)} szt.</span></span>
            <span style={{background:"#edf4fc",border:"1px solid #cbd9eb",borderRadius:8,padding:"9px 12px",fontSize:12,fontWeight:800,color:"#1d4f91"}}>⌄ Rozwiń / zwiń</span>
          </summary>
          <div style={{marginTop:16}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <div><div style={{color:"#6680a5",fontSize:11,fontWeight:800,letterSpacing:".1em"}}>BAZA MATERIAŁU</div><h2 style={{margin:"4px 0 0",fontSize:19}}>Magazyn resztek płyt</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Wyłącznie prostokątne, częściowe resztki — bez pełnych arkuszy.</div></div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button type="button" onClick={()=>setRemnants(rows=>[...rows,{id:"R-"+String(Math.max(0,...rows.map(x=>Number(x.id.replace(/\\D/g,""))||0))+1).padStart(3,"0"),manufacturer:"",decor:"",thickness:18,a:600,edgeA:0,b:400,edgeB:0,qty:1,grain:"A"}])} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Dodaj resztkę</button>
            <button type="button" onClick={()=>{const archive={app:"KiM Rozrys",type:"remnants-stock",version:1,exportedAt:new Date().toISOString(),count:remnants.length,items:remnants.map(({id,manufacturer,decor,thickness,a,edgeA,b,edgeB,qty,grain,useInCut,locatedInStock})=>({id,manufacturer,decor,thickness,a,edgeA,b,edgeB,qty,grain,useInCut:!!useInCut,locatedInStock:!!locatedInStock}))};const blob=new Blob([JSON.stringify(archive,null,2)],{type:"application/json;charset=utf-8"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="KiM-Rozrys-magazyn-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);setRemnantNotice("Wyeksportowano kopię magazynu: "+remnants.length+" pozycji.");}} style={{background:"#fff",color:"#17365f",border:"1px solid #9aacc2",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>↓ Eksportuj magazyn (JSON)</button>
            <button type="button" onClick={()=>setRemnants(sampleRemnants)} style={{background:"#fff",color:"#637895",border:"1px solid #d6deea",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Przywróć 3 przykłady</button>
          </div>
        </div>
        <div style={{marginTop:14,display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:10,alignItems:"start"}}>
          <div><label style={{...label,marginBottom:6}}>Wklej dane z Excela — jeden wiersz = jedna resztka</label><textarea value={remnantImport} onChange={e=>setRemnantImport(e.target.value)} placeholder={"ID | Producent | Dekor | Grubość | A | Obrzeże A | B | Obrzeże B | Ilość | Usłojenie\\nR-004 | Egger | H1180 ST37 | 18 | 1200 | 1 | 500 | 0 | 1 | A"} style={{...field,minHeight:82,fontFamily:"monospace",fontSize:12,resize:"vertical"}}/><div style={{fontSize:11,color:"#718098",marginTop:5}}>Kolumny: ID, producent, dekor, grubość, A, obrzeże A, B, obrzeże B, ilość, usłojenie. Możesz wkleić wiele wierszy naraz. Wybierz: Dodaj (zachowuje obecne), Zastąp (czyści i ładuje od nowa) albo Aktualizuj po ID (zmienia pasujące ID, dopisuje nowe). Separatory: tabulator, | lub średnik. Obrzeża: 0 = brak, 1 = jedna krawędź, 2 = dwie krawędzie. Puste wiersze i nagłówek są pomijane.</div></div>
          <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:24,minWidth:155}}>
            <button type="button" onClick={()=>{const parsed=parseRemnants(remnantImport);if(!parsed.length){setRemnantNotice("Brak poprawnych wierszy. Sprawdź 10 kolumn i separator tabulator/średnik/|.");return;}const used=new Set(remnants.map(r=>r.id));let next=Math.max(0,...remnants.map(r=>Number(r.id.replace(/\\D/g,""))||0))+1;const added=parsed.map(r=>{let id=r.id;if(used.has(id)){do{id="R-"+String(next++).padStart(3,"0");}while(used.has(id));}used.add(id);return {...r,id};});setRemnants(rows=>[...rows,...added]);setRemnantNotice("Dodano "+added.length+" pozycji do istniejącego magazynu.");setRemnantImport("");}} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Dodaj do magazynu</button>
            <button type="button" onClick={()=>{const parsed=parseRemnants(remnantImport);if(!parsed.length){setRemnantNotice("Brak poprawnych wierszy. Sprawdź 10 kolumn i separator tabulator/średnik/|.");return;}setRemnants(parsed);setRemnantNotice("Zastąpiono magazyn. Wczytano "+parsed.length+" pozycji.");setRemnantImport("");}} style={{background:"#17365f",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Zastąp cały magazyn</button>
            <button type="button" onClick={()=>{const parsed=parseRemnants(remnantImport);if(!parsed.length){setRemnantNotice("Brak poprawnych wierszy. Sprawdź 10 kolumn i separator tabulator/średnik/|.");return;}const incoming=new Map(parsed.map(r=>[r.id,r]));let added=0,updated=0;setRemnants(rows=>{const existing=new Map(rows.map((r,i)=>[r.id,i]));const next=[...rows];for(const r of incoming.values()){const at=existing.get(r.id);if(at===undefined){next.push(r);added++;}else{next[at]=r;updated++;}}return next;});setRemnantNotice("Aktualizacja zakończona: "+updated+" pozycji zaktualizowano po ID, dodano "+added+" nowych.");setRemnantImport("");}} style={{background:"#fff",color:"#17365f",border:"1px solid #9aacc2",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Aktualizuj po ID</button>
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",margin:"15px 0 8px",fontSize:12,color:"#718098"}}><span>{remnantNotice}</span><strong style={{color:"#294d78"}}>{remnants.length} pozycji • {remnants.reduce((n,r)=>n+r.qty,0)} szt.</strong></div>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"center",margin:"14px 0 8px"}}>
          <div style={{fontSize:12,color:"#526780",fontWeight:700}}>Zaznacz pozycje niezależnie do usunięcia i do wykorzystania w rozkroju. Nazwa materiału uzupełni się na podstawie zaznaczonych resztek.</div>
          <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
            <button type="button" onClick={()=>setRemnants(rows=>rows.map(r=>({...r,deleteSelected:true})))} style={{background:"#fff",border:"1px solid #d6deea",borderRadius:8,padding:"7px 10px",color:"#526780",cursor:"pointer"}}>Zaznacz wszystkie do usunięcia</button>
            <button type="button" onClick={()=>setRemnants(rows=>rows.map(r=>({...r,deleteSelected:false})))} style={{background:"#fff",border:"1px solid #d6deea",borderRadius:8,padding:"7px 10px",color:"#526780",cursor:"pointer"}}>Odznacz usuwanie</button>
            <button type="button" disabled={!remnants.some(r=>r.deleteSelected)} onClick={()=>{const n=remnants.filter(r=>r.deleteSelected).length;setRemnants(rows=>rows.filter(r=>!r.deleteSelected));setStock(items=>items.filter(item=>!remnants.some(r=>r.deleteSelected&&item.sourceType==="remnant"&&item.sourceId===r.id)));setRemnantNotice("Usunięto "+n+" zaznaczonych resztek.");}} style={{background:remnants.some(r=>r.deleteSelected)?"#a83232":"#e5e9ef",border:0,borderRadius:8,padding:"7px 11px",color:remnants.some(r=>r.deleteSelected)?"#fff":"#8793a3",fontWeight:700,cursor:"pointer"}}>Usuń zaznaczone ({remnants.filter(r=>r.deleteSelected).length})</button>
          </div>
        </div>
        <div style={{background:"#edf4fc",border:"1px solid #cbd9eb",borderRadius:10,padding:11,marginBottom:10,fontSize:12,color:"#365579"}}><strong>Wspólny magazyn materiału:</strong> kolor i dekor nie mają znaczenia. Algorytm wykorzystuje wszystkie zaznaczone, dostępne płyty o zgodnej grubości; sprawdza wymiary, margines oraz rzaz cięcia. Oznaczenie koloru pozostaje wyłącznie informacją identyfikacyjną.</div>
        <div style={{overflowX:"auto",border:"1px solid #dce4ef",borderRadius:10}}>
          <table style={{width:"100%",minWidth:1320,borderCollapse:"separate",borderSpacing:0,fontSize:12,tableLayout:"fixed"}}>
            <thead><tr style={{background:"#eef3f9",color:"#526780",textAlign:"left"}}>{["Usuń","Użyj w rozkroju","Zlokalizowano","ID","Producent","Dekor","Grubość","A (mm)","Obrzeże A","B (mm)","Obrzeże B","Ilość","Słój",""].map(h=><th key={h} style={{padding:"7px 2px",whiteSpace:"normal",fontSize:10,textTransform:"uppercase",textAlign:"center",width:h==="Usuń"?48:h==="Użyj w rozkroju"?78:h==="Zlokalizowano"?78:h==="ID"?78:h==="Producent"?130:h==="Dekor"?150:h==="Grubość"?48:h==="A (mm)"||h==="B (mm)"?60:h==="Obrzeże A"||h==="Obrzeże B"?48:h==="Ilość"?48:h==="Słój"?48:34}}>{h}</th>)}</tr></thead>
            <tbody>{remnants.map((r,i)=><tr key={r.id+"-"+i} style={{background:r.deleteSelected?"#fff0f0":r.useInCut?"#edf7ef":i%2?"#fbfcfe":"#fff"}}>
              <td style={{padding:4,borderTop:"1px solid #edf1f6",textAlign:"center"}}><input aria-label={"Zaznacz do usunięcia "+r.id} type="checkbox" checked={!!r.deleteSelected} onChange={e=>setRemnants(rows=>rows.map((x,j)=>j===i?{...x,deleteSelected:e.target.checked}:x))} style={{width:17,height:17,accentColor:"#a83232"}}/></td>
              <td style={{padding:4,borderTop:"1px solid #edf1f6",textAlign:"center"}}><input aria-label={"Użyj w rozkroju "+r.id} type="checkbox" checked={!!r.useInCut} onChange={e=>{setRemnants(rows=>rows.map((x,j)=>x.id===r.id?{...x,useInCut:e.target.checked,locatedInStock:e.target.checked?x.locatedInStock:false}:x));if(!e.target.checked)setStock(items=>items.filter(item=>!(item.sourceType==="remnant"&&item.sourceId===r.id)));}} style={{width:17,height:17,accentColor:"#1d7a45"}}/></td><td style={{padding:4,borderTop:"1px solid #edf1f6",textAlign:"center"}}><input aria-label={"Potwierdź fizyczne zlokalizowanie "+r.id} title="Potwierdzam, że odnalazłem tę resztkę fizycznie w magazynie" type="checkbox" checked={!!r.locatedInStock} disabled={!r.useInCut} onChange={e=>{setRemnants(rows=>rows.map((x,j)=>x.id===r.id?{...x,locatedInStock:e.target.checked}:x));if(!e.target.checked)setStock(items=>items.filter(item=>!(item.sourceType==="remnant"&&item.sourceId===r.id)));}} style={{width:17,height:17,accentColor:"#16834a"}}/></td>
              {(["id","manufacturer","decor","thickness","a","edgeA","b","edgeB","qty","grain"] as const).map(k=><td key={k} style={{padding:4,borderTop:"1px solid #edf1f6"}}><input value={r[k]} type={["thickness","a","edgeA","b","edgeB","qty"].includes(k)?"number":"text"} min="0" onChange={e=>setRemnants(rows=>rows.map((x,j)=>j===i?{...x,[k]:["thickness","a","edgeA","edgeB","qty"].includes(k)?Number(e.target.value):e.target.value}:x))} style={{...field,padding:["thickness","edgeA","edgeB"].includes(k)?"7px 2px":"7px 6px",fontSize:12,minWidth:["thickness","edgeA","edgeB"].includes(k)?0:k==="manufacturer"?105:k==="decor"?120:k==="id"?72:k==="grain"?55:65,width:k==="thickness"?38:k==="edgeA"||k==="edgeB"?34:k==="a"||k==="b"?56:k==="manufacturer"||k==="decor"?"100%":undefined,maxWidth:["thickness","edgeA","edgeB"].includes(k)?42:k==="a"||k==="b"?60:undefined,textAlign:["thickness","edgeA","edgeB","a","b"].includes(k)?"center":undefined,boxSizing:"border-box"}}/></td>)}
              <td style={{padding:4,borderTop:"1px solid #edf1f6"}}><button type="button" aria-label={"Usuń resztkę "+r.id} onClick={()=>{setRemnants(rows=>rows.filter((_,j)=>j!==i));setStock(items=>items.filter(item=>!(item.sourceType==="remnant"&&item.sourceId===r.id)));}} style={{border:0,background:"transparent",color:"#a33",fontSize:18,cursor:"pointer"}}>×</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div style={{fontSize:11,color:"#718098",marginTop:8}}>A = długość wzdłuż usłojenia, B = szerokość. Resztka wejdzie do rozkroju dopiero po zaznaczeniu „Użyj w rozkroju” oraz „Zlokalizowano”. Przy wyłączonym trybie mieszanych dekorów wykorzystywane są tylko pozycje zgodne z pierwszym wybranym materiałem. Nadal wymagane są: zgodna grubość, słój A i brak istniejących obrzeży. Zaznaczenie do usunięcia nie wpływa na użycie w rozkroju.</div>
          </div>
        </details>
      </section>
      <section style={{background:"#fff",border:"1px solid #d5dfeb",borderRadius:13,padding:"14px 18px",boxShadow:"0 3px 14px #1c355408"}}>
        <label style={{display:"block",fontSize:12,fontWeight:800,color:"#526780",letterSpacing:".05em",textTransform:"uppercase",marginBottom:7}}>Materiał / dekor — nazwa do karty produkcyjnej</label>
        <input value={materialName} onChange={e=>setMaterialName(e.target.value)} placeholder="Wpisz nazwę materiału, np. Dąb Halifax naturalny / Egger H1180 ST37" style={{width:"100%",boxSizing:"border-box",border:"1px solid #b9c9dc",borderRadius:8,padding:"11px 12px",fontSize:15,color:"#18365f",fontWeight:600,outlineColor:"#1d4f91"}}/>
        <div style={{fontSize:11,color:"#718098",marginTop:5}}>Nazwa zostanie wydrukowana na każdej karcie arkusza. Jeśli pole pozostanie puste, na wydruku pojawi się „Nie podano”.</div>
      </section>
      <section style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 18, alignItems: "start" }}>
        <div style={{ background:"white",border:"1px solid #e0e7f0",borderRadius:15,padding:18,boxShadow:"0 5px 20px #1c35540a",minWidth:0 }}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:10}}>
            <div><h2 style={{margin:0,fontSize:17}}>1. Lista formatek — arkusz edytowalny</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Pierwsza kolumna wymiarowa A oznacza długość formatki i wyznacza kierunek słojów. Kolejność: długość A | obrzeże A | szerokość B | obrzeże B | ilość | opis | uwagi.</div></div>
            <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
              <button onClick={()=>setParts(rows=>[...rows,{id:Math.max(0,...rows.map(p=>p.id))+1,a:600,edgeA:0,b:400,edgeB:0,qty:1,description:"",notes:"",includeInCut:true}])} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Dodaj wiersz</button>
              <button type="button" onClick={()=>setParts(rows=>rows.map(p=>({...p,includeInCut:true})))} style={{background:"#edf7ef",color:"#21623d",border:"1px solid #b8d8c3",borderRadius:8,padding:"9px 10px",fontWeight:700,cursor:"pointer"}}>Zaznacz wszystkie</button>
              <button type="button" onClick={()=>setParts(rows=>rows.map(p=>({...p,includeInCut:false})))} style={{background:"#fff",color:"#637895",border:"1px solid #d6deea",borderRadius:8,padding:"9px 10px",fontWeight:700,cursor:"pointer"}}>Odznacz wszystkie</button>
              <button onClick={()=>setParts([])} style={{background:"#fff",color:"#637895",border:"1px solid #d6deea",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Wyczyść listę</button>
            </div>
          </div>
          <div style={{border:"1px solid #cbd8e8",background:"#f7faff",borderRadius:10,padding:12,marginBottom:10}}>
            <label style={{display:"block",fontSize:12,fontWeight:800,color:"#244d7c",marginBottom:6}}>Wklej listę formatek z programu dostawcy</label>
            <textarea value={supplierCutlistImport} onChange={e=>setSupplierCutlistImport(e.target.value)} placeholder={"Wklej cały zakres z tabeli, np.\\n2 | 284 | 2 | 400 | 2 | 1 | x | 0,11 | m2 | 1,368 | mb | U8681 Biały Alaska | LUS DNO SZU"} style={{...field,minHeight:96,fontFamily:"monospace",fontSize:12,resize:"vertical"}}/>
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>
              <button type="button" onClick={()=>{const parsed=parseSupplierCutlist(supplierCutlistImport);if(!parsed.length){setNotice("Nie rozpoznano listy dostawcy. Sprawdź układ kolumn: ilość | A | obrzeże A | B | obrzeże B | ... | opis.");return;}setParts(parsed.map((p,i)=>({...p,id:i+1,includeInCut:false})));setNotice("Zaimportowano "+parsed.length+" pozycji. Wszystkie są odznaczone — zaznacz checkboxem formatki przeznaczone do rozkroju.");setSupplierCutlistImport("");}} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Wczytaj listę do KiM Rozrys</button>
              <button type="button" onClick={()=>setSupplierCutlistImport("")} style={{background:"#fff",color:"#526780",border:"1px solid #cbd8e8",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>Wyczyść pole</button>
            </div>
            <div style={{fontSize:11,color:"#718098",marginTop:6}}>Import pobiera ilość, wymiary A/B i obrzeża. Pomija powierzchnię, metry bieżące i dekor. Ostatnia kolumna trafia do pola „Opis”, a „Uwagi” pozostają puste.</div>
          </div>
          <div onPaste={e=>{const txt=e.clipboardData.getData("text");if(!txt)return;const rows=parseRows(txt);if(rows.length){e.preventDefault();setParts(rows.map((p,i)=>({...p,id:i+1,includeInCut:false})));setNotice("Wklejono "+rows.length+" pozycji ("+rows.reduce((n,p)=>n+p.qty,0)+" szt.). Wszystkie są odznaczone — wybierz checkboxem formatki do rozkroju.");}else{e.preventDefault();setNotice("Nie rozpoznano danych. Wklej co najmniej 5 kolumn: A, obrzeże A, B, obrzeże B, ilość.");}}} style={{overflowX:"hidden",border:"1px solid #dce4ef",borderRadius:10}}>
            <table style={{width:"100%",borderCollapse:"separate",borderSpacing:0,fontSize:12,minWidth:0,tableLayout:"fixed"}}>
              <thead><tr style={{background:"#eef3f9",color:"#526780",textAlign:"left"}}>{[["Lp.","30px"],["Rozkrój","52px"],["Długość A (mm)","76px"],["Obr. A","42px"],["B (mm)","68px"],["Obr. B","42px"],["Ilość","44px"],["Opis","auto"],["Uwagi","auto"],["Zamień","54px"],["","26px"]].map(([h,w])=><th key={h} style={{width:w,padding:"7px 2px",fontSize:10,textTransform:"uppercase",whiteSpace:"normal",lineHeight:1.1,borderBottom:"1px solid #dce4ef",textAlign:"center"}}>{h}</th>)}</tr></thead>
              <tbody>{parts.map((p,i)=><tr key={p.id} style={{background:i%2?"#fbfcfe":"#fff"}}>
                <td style={{padding:"4px 7px",color:"#8190a4",borderBottom:"1px solid #edf1f6"}}>{i+1}</td>
                <td style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6",textAlign:"center"}}><input type="checkbox" aria-label={"Uwzględnij formatkę "+(i+1)+" w rozkroju"} checked={p.includeInCut} onChange={e=>setParts(rows=>rows.map(x=>x.id===p.id?{...x,includeInCut:e.target.checked}:x))} style={{width:18,height:18,accentColor:"#1d7a45",cursor:"pointer"}}/></td>
                {(["a","edgeA","b","edgeB","qty"] as const).map(k=><td key={k} style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6"}}>
                  <input aria-label={k+" wiersz "+(i+1)} type="number" min="0" max={k==="qty"?999:undefined} value={p[k]} onChange={e=>setParts(rows=>rows.map(x=>x.id===p.id?{...x,[k]:Math.min(k==="qty"?999:Number.MAX_SAFE_INTEGER,Math.max(0,Number(e.target.value)||0))}:x))} onFocus={e=>{e.currentTarget.select();if(k==="a"||k==="b"||k==="edgeA"||k==="edgeB"||k==="qty")focusPart(p.id);}} style={{width:k==="qty"?64:"100%",minWidth:k==="qty"?64:0,maxWidth:k==="edgeA"||k==="edgeB"?40:k==="qty"?64:undefined,boxSizing:"border-box",border:"1px solid #e0e7f0",borderRadius:6,padding:"6px 2px",fontSize:12,color:"#17243a",background:"#fff",textAlign:["edgeA","edgeB","qty"].includes(k)?"center":"left"}}/>
                </td>)}
                {(["description","notes"] as const).map(k=><td key={k} style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6"}}><input aria-label={(k==="description"?"Opis":"Uwagi")+" wiersz "+(i+1)} type="text" value={p[k]} onChange={e=>setParts(rows=>rows.map(x=>x.id===p.id?{...x,[k]:e.target.value}:x))} style={{width:"100%",minWidth:0,boxSizing:"border-box",border:"1px solid #e0e7f0",borderRadius:6,padding:"6px 5px",fontSize:12,color:"#17243a",background:"#fff"}}/></td>)}
                <td style={{padding:"4px 3px",borderBottom:"1px solid #edf1f6",textAlign:"center"}}><button type="button" title="Zamień długość A z szerokością B oraz przypisane obrzeża" aria-label={"Zamień A i B w wierszu "+(i+1)} onClick={()=>{setParts(rows=>rows.map(x=>x.id===p.id?{...x,a:x.b,b:x.a,edgeA:x.edgeB,edgeB:x.edgeA}:x));focusPart(p.id);}} style={{border:"1px solid #b8c9dd",background:"#edf3fa",color:"#244d7c",borderRadius:6,padding:"6px 7px",fontSize:12,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap"}}>A ⇄ B</button></td>
                <td style={{padding:"4px 6px",borderBottom:"1px solid #edf1f6"}}><button aria-label={"Usuń wiersz "+(i+1)} onClick={()=>setParts(rows=>rows.filter(x=>x.id!==p.id))} style={{border:0,background:"transparent",color:"#a45a5a",fontSize:18,cursor:"pointer"}}>×</button></td>
              </tr>)}</tbody>
            </table>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginTop:10,fontSize:12,color:"#718098"}}>
            <span>{notice}</span><strong style={{color:"#294d78"}}>{parts.length} pozycji • {total} szt. łącznie • {includedTotal} szt. zaznaczonych do rozkroju • {area.toFixed(3)} m² • obrzeże {edging.toFixed(3)} mb</strong>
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
              <div><h2 style={{margin:0,fontSize:17}}>3. Dostępne arkusze</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Kliknij „Dodaj arkusz”, aby pobrać kolejno zaznaczone i fizycznie zlokalizowane resztki z magazynu. Wymiary, grubość i ilość zostaną przepisane automatycznie. Pełny arkusz dodajesz osobnym przyciskiem.</div></div>
              <div style={{display:"flex",gap:7,flexWrap:"wrap"}}><button disabled={!nextRemnantToAdd} title={nextRemnantToAdd?"Doda do listy następną resztkę z zaznaczonymi checkboxami Użyj w rozkroju i Zlokalizowano":"Zaznacz Użyj w rozkroju oraz Zlokalizowano w magazynie"} onClick={()=>{if(!nextRemnantToAdd)return;const r=nextRemnantToAdd;const id=nextStockId;const materialLabel=[r.manufacturer,r.decor].filter(Boolean).join(" ")||materialName.trim()||"Materiał ręczny";setStock(rows=>[...rows,{id,w:r.b,h:r.a,thickness:r.thickness,qty:r.qty,selected:true,sourceType:"remnant",sourceId:r.id,sourceLabel:r.id+" · "+[r.manufacturer,r.decor].filter(Boolean).join(" ")+" · "+r.a+" × "+r.b+" mm",materialLabel}]);setActiveMaterialKey(materialLabel.trim().toLocaleLowerCase("pl-PL"));setSelectedSheet(0);setNextStockId(v=>v+1);setNotice("Dodano z magazynu "+r.id+": "+r.a+" × "+r.b+" mm, grubość "+r.thickness+" mm, ilość "+r.qty+". Wyświetlam teraz okno tego materiału.");}} style={{background:nextRemnantToAdd?"#1d4f91":"#aebaca",color:"#fff",border:0,borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:nextRemnantToAdd?"pointer":"not-allowed"}}>＋ Dodaj arkusz</button><button onClick={()=>{const id=nextStockId;setStock(rows=>[...rows,{id,w:Number(boardW)||2070,h:Number(boardH)||2800,thickness:Number(thickness)||18,qty:1,selected:true,sourceType:"manual",sourceLabel:"Pełny arkusz ręczny #"+id,materialLabel:materialName.trim()||"Materiał ręczny"}]);setNextStockId(v=>v+1);setNotice("Dodano pełny arkusz ręczny "+(Number(boardW)||2070)+" × "+(Number(boardH)||2800)+" mm.");}} style={{background:"#fff",color:"#1d4f91",border:"1px solid #9bb5d5",borderRadius:8,padding:"9px 12px",fontWeight:700,cursor:"pointer"}}>＋ Pełny arkusz ręcznie</button></div>
            </div>
            <div style={{display:"grid",gap:8}}>{stock.map(s=><div key={s.id} style={{display:"grid",gridTemplateColumns:"minmax(145px,1.5fr) minmax(145px,1.5fr) minmax(95px,.9fr) minmax(78px,.7fr) auto auto",gap:8,alignItems:"end",padding:10,background:s.selected?"#edf4fc":"#f3f6fa",border:s.selected?"1px solid #8eadd3":"1px solid transparent",borderRadius:10}}>
              <label style={{display:"flex",alignItems:"center",gap:7,minHeight:40,color:s.selected?"#1d4f91":"#718098",fontSize:12,fontWeight:700}}><input type="checkbox" checked={s.selected} onChange={e=>setStock(rows=>rows.map(x=>x.id===s.id?{...x,selected:e.target.checked}:x))} style={{width:18,height:18,accentColor:"#1d4f91"}}/><span>Użyj w rozkroju</span></label>
              {([["Długość (mm)","h"],["Szerokość (mm)","w"],["Grubość (mm)","thickness"],["Ilość (szt.)","qty"]] as const).map(([t,k])=><label key={k}><span style={label}>{t}</span><input type="number" min="1" value={s[k]} onChange={e=>setStock(rows=>rows.map(x=>x.id===s.id?{...x,[k]:Math.max(1,Number(e.target.value)||1)}:x))} style={field}/></label>)}
              <button aria-label="Kopiuj arkusz" title="Utwórz kopię z tymi parametrami; potem zmień tylko potrzebne wartości" onClick={()=>{const id=nextStockId;setStock(rows=>[...rows,{...s,id,qty:1,selected:true}]);setNextStockId(v=>v+1);setNotice("Skopiowano arkusz "+s.w+" × "+s.h+" mm. Zmień tylko parametry, które mają być inne.");}} style={{height:40,border:"1px solid #9bb5d5",background:"#eef4fb",color:"#1d4f91",borderRadius:8,cursor:"pointer",padding:"0 10px",fontWeight:700,whiteSpace:"nowrap"}}>⧉ Kopiuj</button><button aria-label="Usuń arkusz" onClick={()=>setStock(rows=>rows.filter(x=>x.id!==s.id))} style={{height:40,border:"1px solid #e2b9b9",background:"#fff5f5",color:"#a33",borderRadius:8,cursor:"pointer",padding:"0 11px"}}>✕</button>
            </div>)}</div>
            <div style={{fontSize:12,color:"#718098",marginTop:10}}>Zaznaczone arkusze: <strong>{stock.filter(s=>s.selected).reduce((n,s)=>n+s.qty,0)}</strong> z {stock.reduce((n,s)=>n+s.qty,0)} dostępnych • algorytm wykorzysta wyłącznie zaznaczone pozycje i nie przekroczy ich ilości.</div>
          </div>
        </div>
      </section>
      <section style={{marginTop:18,background:"#fff",border:"1px solid #d5dfeb",borderRadius:13,padding:18}}>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}><div><h2 style={{margin:0,fontSize:17,color:"#17365f"}}>4. Podział formatek na okna materiałowe</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Jedna lista wejściowa, osobne rozkroje dla każdego zaznaczonego dekoru. Przydzielaj ilości sztuk; suma nie może przekroczyć ilości z listy.</div></div><strong>{materialGroups.length} okien materiałowych</strong></div>
 {materialGroups.length===0?<p style={{fontSize:13,color:"#9a5b18"}}>Zaznacz i dodaj do dostępnych arkuszy przynajmniej jedną płytę. Każdy różny dekor utworzy własne okno rozkroju.</p>:<>
 <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>{materialGroups.map((group,index)=><button key={group.key} onClick={()=>{setActiveMaterialKey(group.key);setSelectedSheet(0);}} style={{padding:"9px 13px",borderRadius:9,border:(activeMaterial?.key===group.key?"2px solid #1d4f91":"1px solid #d6deea"),background:activeMaterial?.key===group.key?"#e8f0fb":"#fff",color:"#18365f",fontWeight:800,cursor:"pointer"}}>{index+1}. {group.label} <span style={{fontWeight:500}}>· {group.stock.reduce((n,item)=>n+item.qty,0)} płyt</span></button>)}</div>
 <div style={{overflowX:"auto",marginTop:14}}><table style={{borderCollapse:"collapse",width:"100%",minWidth:Math.max(620,220+materialGroups.length*125)}}><thead><tr style={{background:"#f1f5fa"}}><th style={{padding:8,textAlign:"left",fontSize:11}}>Formatka / opis</th><th style={{padding:8,fontSize:11}}>Wymiar A × B</th><th style={{padding:8,fontSize:11}}>Ilość</th>{materialGroups.map((group,index)=><th key={group.key} style={{padding:8,fontSize:11,minWidth:105}}>{index+1}. {group.label}</th>)}<th style={{padding:8,fontSize:11}}>Pozostało</th></tr></thead><tbody>{allocationSummary.map(({part,remaining})=><tr key={part.id} style={{borderTop:"1px solid #e6ebf2"}}><td style={{padding:7,fontSize:12}}><strong>#{part.id}</strong> {part.description||"Formatka"}</td><td style={{padding:7,textAlign:"center",fontSize:12}}>{part.a} × {part.b}</td><td style={{padding:7,textAlign:"center",fontSize:12}}>{part.qty}</td>{materialGroups.map((group,index)=>{const usedElsewhere=materialGroups.reduce((sum,_g,i)=>i===index?sum:sum+allocationFor(part,i),0);const current=allocationFor(part,index);const max=Math.max(0,part.qty-usedElsewhere);return <td key={group.key} style={{padding:5,textAlign:"center"}}><input aria-label={"Przydział formatki "+part.id+" do "+group.label} type="number" min="0" max={max} value={current} onChange={event=>{const value=Math.max(0,Math.min(max,Math.floor(Number(event.target.value)||0)));setPartAllocations(state=>({...state,[activeMaterialKeyFor(part.id,group.key)]:value}));}} style={{width:96,minWidth:96,boxSizing:"border-box",padding:"7px 6px",border:"1px solid #cbd6e4",borderRadius:7,textAlign:"center",fontWeight:700,fontSize:15,color:"#18365f"}}/></td>})}<td style={{padding:7,textAlign:"center",fontWeight:800,color:remaining?"#a45b12":"#237347"}}>{remaining}</td></tr>)}</tbody></table></div>
 <div style={{fontSize:11,color:"#718098",marginTop:8}}>Domyślnie wszystkie sztuki są przypisane do pierwszego okna. Możesz je rozdzielić ręcznie. Pole „Pozostało” pokazuje sztuki jeszcze nieprzypisane; nie są one automatycznie dodawane do innych kolorów.</div></>}
 </section>
 <section style={{marginTop:18,background:"#fff",border:"1px solid #d5dfeb",borderRadius:13,padding:18}}>
<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}><div><h2 style={{margin:0,fontSize:17,color:"#17365f"}}>4. Materiał załadowany do rozkroju</h2><div style={{fontSize:12,color:"#718098",marginTop:4}}>Źródła, z których algorytm rzeczywiście pobrał materiał, oraz resztki oczekujące lub niewykorzystane.</div></div><strong>{boardSketch.sheets} ark. wykorzystanych</strong></div>
<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:8,marginTop:12}}><div style={{background:"#edf4fc",borderRadius:9,padding:11}}>Zapotrzebowanie<div style={{fontSize:22,fontWeight:800}}>{activeIncludedTotal} szt.</div></div><div style={{background:"#edf7ef",borderRadius:9,padding:11}}>Rozmieszczono<div style={{fontSize:22,fontWeight:800}}>{boardSketch.allPlaced} szt.</div></div><div style={{background:"#fff4e5",borderRadius:9,padding:11}}>Niepokryte<div style={{fontSize:22,fontWeight:800}}>{boardSketch.unplaced.length} szt.</div></div></div>
<div style={{marginTop:14,fontWeight:800,fontSize:12,color:"#526780"}}>ŹRÓDŁA FAKTYCZNIE UŻYTE W PLANIE</div>
{boardSketch.sheetPlans.length===0?<div style={{fontSize:12,color:"#718098",padding:"10px 0"}}>Brak arkuszy wykorzystanych w aktualnym planie.</div>:<div style={{display:"grid",gap:6,marginTop:7}}>{boardSketch.sheetPlans.map((sh,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",background:"#f5f8fc",border:"1px solid #e1e8f1",borderRadius:8,padding:"9px 10px"}}><div><strong style={{fontSize:12,color:"#17365f"}}>{sh.sourceLabel??("Arkusz ręczny #"+(i+1))}</strong><div style={{fontSize:11,color:"#718098"}}>szer. {sh.w} × dł. {sh.h} mm · {sh.placed.length} formatek · arkusz planu {i+1}</div></div><span style={{fontSize:10,fontWeight:800,color:sh.sourceType==="remnant"?"#176b38":"#315d8c"}}>{sh.sourceType==="remnant"?"RESZTKA":"ARKUSZ"}</span></div>)}</div>}
<div style={{marginTop:14,fontWeight:800,fontSize:12,color:"#526780"}}>RESZTKI WYBRANE Z MAGAZYNU</div>
{chosenRemnants.length===0?<div style={{fontSize:12,color:"#718098",padding:"8px 0"}}>Nie wybrano resztek.</div>:<div style={{display:"grid",gap:6,marginTop:7}}>{chosenRemnants.map(r=>{const used=boardSketch.sheetPlans.filter(sh=>sh.sourceType==="remnant"&&sh.sourceId===r.id).length;const loaded=stock.some(item=>item.sourceType==="remnant"&&item.sourceId===r.id);const eligible=!!r.useInCut&&!!r.locatedInStock;const status=used>0?"UŻYTA W PLANIE":loaded?"DODANA DO DOSTĘPNYCH ARKUSZY":!r.locatedInStock?"OCZEKUJE NA LOKALIZACJĘ":eligible?"GOTOWA — KLIKNIJ DODAJ ARKUSZ":"NIEKWALIFIKOWANA";return <div key={r.id} style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",background:"#fff",border:"1px solid #e1e8f1",borderRadius:8,padding:"8px 10px"}}><div><strong style={{fontSize:12,color:"#17365f"}}>{r.id} · {r.a} × {r.b} mm · {r.thickness} mm</strong><div style={{fontSize:10,color:"#718098"}}>{[r.manufacturer,r.decor].filter(Boolean).join(" ")} · ilość {r.qty} · słój {r.grain} · obrzeża {r.edgeA}/{r.edgeB}</div></div><span style={{fontSize:10,fontWeight:800,color:used>0?"#176b38":!r.locatedInStock?"#a45b12":eligible?"#526780":"#a83232"}}>{status}</span></div>})}</div>}
<div style={{fontSize:11,color:"#718098",marginTop:10}}>Planowanie nie zmienia ilości w magazynie. Resztki zostają w bazie do czasu osobnego potwierdzenia wykonania rozkroju.</div></section>
<section style={{ marginTop: 18, background: "white", border: "1px solid #e0e7f0", borderRadius: 15, padding: 20 }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap" }}>
          <div><div style={{color:"#6680a5",fontSize:11,fontWeight:800,letterSpacing:".1em"}}>OKNO ROZKROJU: {activeMaterial?.label||"BRAK MATERIAŁU"}</div><h2 style={{margin:"4px 0 0",fontSize:19}}>Wynik optymalizacji – podgląd arkuszy</h2></div>
          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><span style={{background:"#e6f4eb",color:"#256341",padding:"7px 11px",borderRadius:20,fontSize:12,fontWeight:700}}>WYNIK PRZELICZENIA</span><button onClick={()=>window.print()} style={{background:"#fff",color:"#1d4f91",border:"1px solid #9bb5d5",borderRadius:8,padding:"9px 14px",fontWeight:700,cursor:"pointer"}}>▤ Drukuj aktywne okno / PDF</button><button onClick={()=>setCalcVersion(v=>v+1)} style={{background:"#1d4f91",color:"#fff",border:0,borderRadius:8,padding:"9px 14px",fontWeight:700,cursor:"pointer"}}>⟳ Przelicz ponownie</button></div>
        </div>
        <p style={{color:"#718098",fontSize:13,lineHeight:1.5}}>Formatki są pokazane w proporcjach wymiarowych: A (długość) biegnie pionowo zgodnie ze słojami, B (szerokość) poziomo. Złote krawędzie oznaczają obrzeża A (wzdłuż boków długości A), niebieskie – obrzeża B. Obrót: {rotationAllowedForPlan?"dozwolony w optymalizacji ekonomicznej":"zablokowany"}.</p>
<div style={{display:"flex",gap:7,flexWrap:"wrap",margin:"12px 0 14px"}}>{boardSketch.sheetPlans.map((s,i)=><button key={i} onClick={()=>setSelectedSheet(i)} style={{border:selectedSheet===i?"2px solid #1d4f91":"1px solid #d6deea",background:selectedSheet===i?"#e8f0fb":"#fff",color:"#18365f",borderRadius:8,padding:"8px 12px",fontWeight:700,cursor:"pointer"}}>Arkusz {i+1} <span style={{fontWeight:400,color:"#62718a"}}>• szer. {s.w} × dł. {s.h} mm • {s.placed.length} form.</span></button>)}</div>\n        <div className="cut-result-grid" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) 310px",gap:16,alignItems:"start"}}>
          <div className="cut-side-stack">
          <div className="cut-methods" style={{background:"#122544",borderRadius:12,padding:11,color:"#fff",display:"flex",flexDirection:"column",gap:10}}>
            <section>
              <h3 style={{fontSize:13,margin:"0 0 7px",color:"#fff"}}>Rozkrój</h3>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5}}>
                {[["horizontal","Poziomy"],["vertical","Pionowy"],["economic","Ekonomiczny"]].map(([v,t])=><button key={v} onClick={()=>setMethod(v)} style={{minWidth:0,padding:"9px 4px",borderRadius:7,border:method===v?"1px solid #80b4f4":"1px solid #405575",background:method===v?"#254875":"#192e4d",color:"#fff",fontSize:11,fontWeight:700,cursor:"pointer"}}>{t}</button>)}
              </div>
            </section>
            <section style={{borderTop:"1px solid #405575",paddingTop:9}}>
              <h3 style={{fontSize:13,margin:"0 0 7px",color:"#fff"}}>Sortowanie</h3>
              <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
                {[
                  ["area","Największa powierzchnia"],
                  ["longest","Najdłuższy bok"],
                  ["a","Wymiar A"],
                  ["b","Wymiar B"],
                  ["axis","Kierunek pasów"],
                  ["input","Kolejność z listy"]
                ].map(([v,t])=><button key={v} onClick={()=>setSortMode(v)} style={{minWidth:0,padding:"8px 6px",borderRadius:7,border:sortMode===v?"1px solid #80b4f4":"1px solid #405575",background:sortMode===v?"#254875":"#192e4d",color:"#fff",fontSize:10.5,fontWeight:sortMode===v?700:500,lineHeight:1.2,cursor:"pointer",textAlign:"center"}}>{t}{sortMode===v?" ✓":""}</button>)}
              </div>
            </section>
            <label style={{display:"flex",gap:7,alignItems:"center",padding:"7px 8px",borderRadius:7,background:"#1b3558",cursor:"pointer",color:"#e5edf8",fontSize:11,lineHeight:1.25}}>
              <input type="checkbox" checked={allowRotate} onChange={e=>setAllowRotate(e.target.checked)} style={{width:15,height:15,accentColor:"#79acee",flexShrink:0}}/>
              <span>Obracanie formatek (płyta bez kierunku)</span>
            </label>
          </div>
          <div className="cut-utilization" style={{background:"#fff",border:"1px solid #dbe3ee",borderRadius:10,padding:"10px 11px",marginBottom:0}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:8}}>
              <strong style={{fontSize:12,color:"#18365f"}}>Wykorzystanie wszystkich arkuszy</strong>
              <span style={{fontSize:10,color:"#62718a"}}>{sheetUtilizations.length} ark.</span>
            </div>
            {sheetUtilizations.length===0 ? <div style={{fontSize:11,color:"#718098"}}>Brak arkuszy dla wybranej grubości.</div> :
              <div style={{display:"flex",flexDirection:"column",gap:7}}>
                {sheetUtilizations.map(item=><button key={item.index} type="button" onClick={()=>setSelectedSheet(item.index)} aria-pressed={selectedSheet===item.index} style={{display:"block",width:"100%",textAlign:"left",padding:"7px 8px",borderRadius:8,border:selectedSheet===item.index?"1px solid #7da9df":"1px solid #e1e7ef",background:selectedSheet===item.index?"#edf4fd":"#fff",cursor:"pointer",color:"#18365f"}}>
                  <span style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8}}>
                    <strong style={{fontSize:11}}>Arkusz {item.index+1}</strong>
                    <strong style={{fontSize:15,lineHeight:1}}>{item.percent.toFixed(1)}%</strong>
                  </span>
                  <span role="img" aria-label={`Wykorzystanie arkusza ${item.index+1}: ${item.percent.toFixed(1)} procent`} style={{display:"flex",height:7,overflow:"hidden",borderRadius:20,background:"#e8edf3",marginTop:5}}>
                    <span style={{width:`${Math.min(100,item.percent)}%`,background:"#347bb8"}}/>
                    <span style={{flex:1,background:"#e5b65c"}}/>
                  </span>
                  <span style={{display:"flex",justifyContent:"space-between",gap:6,fontSize:9,color:"#62718a",marginTop:4}}>
                    <span>{item.partsCount} formatek · {areaM2(item.partsArea)} m²</span>
                    <span>{areaM2(item.boardArea)} m²</span>
                  </span>
                </button>)}
              </div>}
            <div style={{fontSize:9,color:"#718098",marginTop:7}}>Niebieski: powierzchnia formatek · złoty: pozostała powierzchnia. Kliknij arkusz, aby otworzyć jego podgląd.</div>
          </div>
          <div className="cut-stats" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:7,background:"#fff",border:"1px solid #dbe3ee",borderRadius:10,padding:9}}>
            <div style={{background:"#f3f6fa",borderRadius:8,padding:9}}><div style={{color:"#718098",fontSize:9,textTransform:"uppercase",fontWeight:700,lineHeight:1.3}}>Formatki na wybranym arkuszu</div><div style={{color:"#18365f",fontSize:21,fontWeight:800,marginTop:3}}>{activeSheet.placed.length} szt.</div><div style={{fontSize:9,color:"#718098",marginTop:2}}>Arkusz {Math.min(selectedSheet+1,boardSketch.sheetPlans.length)} z {boardSketch.sheets}</div></div>
            <div style={{background:"#f3f6fa",borderRadius:8,padding:9}}><div style={{color:"#718098",fontSize:9,textTransform:"uppercase",fontWeight:700,lineHeight:1.3}}>Użyte arkusze</div><div style={{color:"#18365f",fontSize:21,fontWeight:800,marginTop:3}}>{boardSketch.sheets}</div></div>
            <div style={{background:"#f3f6fa",borderRadius:8,padding:9}}><div style={{color:"#718098",fontSize:9,textTransform:"uppercase",fontWeight:700,lineHeight:1.3}}>Wszystkie rozmieszczone</div><div style={{color:"#18365f",fontSize:21,fontWeight:800,marginTop:3}}>{boardSketch.allPlaced} szt.</div></div>
            <div style={{background:"#f3f6fa",borderRadius:8,padding:9}}><div style={{color:"#718098",fontSize:9,textTransform:"uppercase",fontWeight:700,lineHeight:1.3}}>Poza wymiarem arkusza</div><div style={{color:boardSketch.overflow?"#b45309":"#18365f",fontSize:21,fontWeight:800,marginTop:3}}>{boardSketch.overflow} szt.</div></div>
          </div>
          </div>
          <div className="cut-visual" style={{background:"#edf1f6",borderRadius:12,padding:12,display:"flex",flexDirection:"column",gap:10,overflow:"hidden",gridColumn:"1",gridRow:"1 / span 2"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap",background:"#edf1f6"}}>
              <strong style={{fontSize:12,color:"#18365f"}}>Powiększenie podglądu: {Math.round(previewZoom*100)}%</strong>
              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                <button type="button" onClick={()=>setPreviewZoom(z=>Math.max(0.25,Math.round((z-0.25)*100)/100))} disabled={previewZoom<=0.25} style={{border:"1px solid #b8c7d9",background:previewZoom<=0.25?"#e1e7ef":"#fff",color:"#18365f",borderRadius:8,padding:"7px 12px",fontSize:18,fontWeight:800,cursor:previewZoom<=0.25?"not-allowed":"pointer"}} aria-label="Pomniejsz podgląd">−</button>
                <button type="button" onClick={()=>setPreviewZoom(z=>Math.min(3,Math.round((z+0.25)*100)/100))} disabled={previewZoom>=3} style={{border:"1px solid #b8c7d9",background:previewZoom>=3?"#e1e7ef":"#fff",color:"#18365f",borderRadius:8,padding:"7px 12px",fontSize:18,fontWeight:800,cursor:previewZoom>=3?"not-allowed":"pointer"}} aria-label="Powiększ podgląd">+</button>
                <button type="button" onClick={()=>setPreviewZoom(1)} style={{border:"1px solid #1d4f91",background:"#1d4f91",color:"#fff",borderRadius:8,padding:"8px 11px",fontSize:12,fontWeight:800,cursor:"pointer"}}>Widok całości</button>
                <button type="button" onClick={()=>setPreviewZoom(0.5)} style={{border:"1px solid #b8c7d9",background:"#fff",color:"#18365f",borderRadius:8,padding:"8px 11px",fontSize:12,fontWeight:700,cursor:"pointer"}}>Reset 50%</button>
              </div>
            </div>
            <div style={{overflow:"auto",maxHeight:780,minHeight:300,width:"100%",borderRadius:8,background:"#e5eaf0",padding:8,boxSizing:"border-box"}}>
            <svg key={`active-sheet-${selectedSheet}-${activeSheet.w}-${activeSheet.h}-${activeSheet.placed.length}`} width={activeSheet.w+600} height={activeSheet.h+600} viewBox={`-300 -300 ${activeSheet.w+600} ${activeSheet.h+600}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Poglądowy arkusz płyty z formatkami i wymiarami sekcji cięcia" style={{display:"block",width:`${previewZoom*100}%`,maxWidth:previewZoom===1?1100:"none",height:"auto",maxHeight:"none",minWidth:0,minHeight:1,flex:"0 0 auto",filter:"drop-shadow(0 7px 9px #152b451f)"}}>
              <defs>
                <marker id="kim-dim-arrow" markerWidth="3.5" markerHeight="3.5" refX="1.75" refY="1.75" orient="auto-start-reverse"><path d="M0 0 L3.5 1.75 L0 3.5" fill="none" stroke="#173b66" strokeWidth=".7"/></marker>
                
              </defs>
              <rect width={activeSheet.w} height={activeSheet.h} rx="8" fill="#f3f5f7"/>
              <rect x="2" y="2" width={activeSheet.w-4} height={activeSheet.h-4} rx="7" fill="none" stroke="#8e7654" strokeWidth="5"/>
              {activeSheet.placed.map((p,i)=><g key={i}>
                {selectedPartId===p.id && <rect x={p.x-9} y={p.y-9} width={(p.rotated?p.a:p.b)+18} height={(p.rotated?p.b:p.a)+18} rx="8" fill="none" stroke="#f59e0b" strokeWidth="16" strokeDasharray="28 12" />}
                <rect x={p.x} y={p.y} width={p.rotated?p.a:p.b} height={p.rotated?p.b:p.a} fill={selectedPartId===p.id?"#fff0a8":"#ffffff"} fillOpacity="1" stroke={selectedPartId===p.id?"#e07800":p.rotated?"#8b5fbf":"#425d7d"} strokeWidth={selectedPartId===p.id?12:4}/>
                {p.edgeA===1 && <path d={p.rotated?`M${p.x+4} ${p.y+5} H${p.x+p.a-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.a-4}`} stroke="#d39a32" strokeWidth="9"/>}
                {p.edgeA===2 && <path d={p.rotated?`M${p.x+4} ${p.y+5} H${p.x+p.a-4} M${p.x+4} ${p.y+p.b-5} H${p.x+p.a-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.a-4} M${p.x+p.b-5} ${p.y+4} V${p.y+p.a-4}`} stroke="#d39a32" strokeWidth="9"/>}
                {p.edgeB===1 && <path d={p.rotated?`M${p.x+5} ${p.y+4} V${p.y+p.b-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.b-4}`} stroke="#347bb8" strokeWidth="9"/>}
                {p.edgeB===2 && <path d={p.rotated?`M${p.x+5} ${p.y+4} V${p.y+p.b-4} M${p.x+p.a-5} ${p.y+4} V${p.y+p.b-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.b-4} M${p.x+4} ${p.y+p.a-5} H${p.x+p.b-4}`} stroke="#347bb8" strokeWidth="9"/>}
                <g pointerEvents="none">
                  <text x={p.x+(p.rotated?p.a:p.b)/2} y={p.y+Math.min(p.rotated?p.b:p.a,Math.max(28,Math.min(52,(p.rotated?p.b:p.a)*.3)))} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(48,Math.max(23,(p.rotated?p.a:p.b)*.38))} fontWeight="900" fill="#101820" stroke="#fff" strokeWidth="8" paintOrder="stroke">{p.rotated?p.a:p.b} mm</text>
                  <text x={p.x+(p.rotated?p.a:p.b)-Math.min(p.rotated?p.a:p.b,30)} y={p.y+(p.rotated?p.b:p.a)/2} transform={`rotate(-90 ${p.x+(p.rotated?p.a:p.b)-Math.min(p.rotated?p.a:p.b,30)} ${p.y+(p.rotated?p.b:p.a)/2})`} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(48,Math.max(23,(p.rotated?p.b:p.a)*.38))} fontWeight="900" fill="#101820" stroke="#fff" strokeWidth="8" paintOrder="stroke">{p.rotated?p.b:p.a} mm</text>
                </g>
              </g>)}
              {activeSectionDimensions.map((d,i)=>{
                const pw=d.p.rotated?d.p.a:d.p.b, ph=d.p.rotated?d.p.b:d.p.a;
                const x1=d.p.x, x2=d.p.x+pw, y1=d.p.y, y2=d.p.y+ph;
                return <g key={`section-dim-${i}`} pointerEvents="none">
                  {boardSketch.axis==="horizontal" ? <>
                    <line x1={x1-42} y1={y1} x2={x1-42} y2={y2} stroke="#102f55" strokeWidth="4" markerStart="url(#kim-dim-arrow)" markerEnd="url(#kim-dim-arrow)"/>
                    <text x={x1-58} y={(y1+y2)/2} transform={`rotate(-90 ${x1-58} ${(y1+y2)/2})`} textAnchor="middle" fontSize="25" fontWeight="900" fill="#102f55" stroke="#fff" strokeWidth="6" paintOrder="stroke">NAJDŁUŻSZY SEGMENT: {d.longest} mm</text>
                  </> : <>
                    <line x1={x1} y1={y1-42} x2={x2} y2={y1-42} stroke="#102f55" strokeWidth="4" markerStart="url(#kim-dim-arrow)" markerEnd="url(#kim-dim-arrow)"/>
                    <text x={(x1+x2)/2} y={y1-58} textAnchor="middle" fontSize="25" fontWeight="900" fill="#102f55" stroke="#fff" strokeWidth="6" paintOrder="stroke">NAJDŁUŻSZY SEGMENT: {d.longest} mm</text>
                  </>}
                </g>;
              })}
              {boardSketch.axis==="horizontal" ? <g pointerEvents="none">
                <line x1={-75} y1={0} x2={-75} y2={Number(margin)} stroke="#245f91" strokeWidth="2" markerStart="url(#kim-dim-arrow)" markerEnd="url(#kim-dim-arrow)"/>
                <text x={-88} y={Number(margin)/2} transform={`rotate(-90 -88 ${Number(margin)/2})`} textAnchor="middle" fontSize="13" fontWeight="700" fill="#245f91" stroke="#fff" strokeWidth="3" paintOrder="stroke">Margines: {margin} mm</text>
              </g> : <g pointerEvents="none">
                <line x1={0} y1={-75} x2={Number(margin)} y2={-75} stroke="#245f91" strokeWidth="2" markerStart="url(#kim-dim-arrow)" markerEnd="url(#kim-dim-arrow)"/>
                <text x={Number(margin)/2} y={-88} textAnchor="middle" fontSize="13" fontWeight="700" fill="#245f91" stroke="#fff" strokeWidth="3" paintOrder="stroke">Margines: {margin} mm</text>
              </g>}
              <text x={activeSheet.w/2} y={activeSheet.h-22} textAnchor="middle" fontSize="30" fill="#5c4a31" fontWeight="700">{activeSheet.w} × {activeSheet.h} mm</text>
            </svg>
            </div>
          </div>
          <div style={{fontSize:12,color:"#657891",lineHeight:1.5,gridColumn:"1 / -1"}}><strong>Legenda obrzeży</strong><div style={{marginTop:8,display:"flex",alignItems:"center",gap:8}}><span style={{width:25,height:5,background:"#d39a32",display:"inline-block"}}/> Obrzeże A</div><div style={{marginTop:7,display:"flex",alignItems:"center",gap:8}}><span style={{width:25,height:5,background:"#347bb8",display:"inline-block"}}/> Obrzeże B</div></div>
            {boardSketch.overflow>0 && <div style={{background:"#fff4df",color:"#8a5a17",borderRadius:9,padding:11,fontSize:12,lineHeight:1.45,gridColumn:"1 / -1"}}>Część formatek nie mieści się na arkuszu nawet po sprawdzeniu dostępnego obrotu. Sprawdź wymiary lub podział elementu.</div>}
        </div>
        {boardSketch.unplaced.length>0 && <div style={{marginTop:16,background:"#fff",border:"1px solid #e8c98f",borderRadius:13,padding:16,boxShadow:"0 3px 12px #17243a0a"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:12}}>
            <div><strong style={{color:"#8a4b12",fontSize:16}}>Formatki, które się nie zmieściły</strong><div style={{fontSize:12,color:"#718098",marginTop:3}}>Podgląd elementów pominiętych przez algorytm na wszystkich dostępnych arkuszach.</div></div>
            <div style={{background:"#fff2dc",color:"#9a570e",borderRadius:20,padding:"6px 11px",fontSize:12,fontWeight:800}}>{boardSketch.unplaced.length} szt.</div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:10}}>
            {boardSketch.unplaced.map((p,i)=><div key={p.id+"-"+i} style={{border:"1px solid #ead9bd",background:"#fffaf2",borderRadius:10,padding:10,minWidth:0}}>
              <div style={{height:96,display:"flex",alignItems:"center",justifyContent:"center",background:"#f7f3ec",borderRadius:7,overflow:"hidden"}}>
                <svg viewBox={"0 0 "+p.b+" "+p.a} preserveAspectRatio="xMidYMid meet" style={{width:"100%",height:"100%",maxWidth:"100%"}} role="img" aria-label={"Formatka "+p.a+" na "+p.b+" milimetrów"}>
                  <rect x="2" y="2" width={Math.max(0,p.b-4)} height={Math.max(0,p.a-4)} fill="#fff" stroke="#9b6b36" strokeWidth={Math.max(2,Math.min(p.a,p.b)*.012)}/>
                  {p.edgeA>0 && <path d={p.edgeA===1?"M0 0 V"+p.a:"M0 0 V"+p.a+" M"+p.b+" 0 V"+p.a} stroke="#d39a32" strokeWidth={Math.max(4,Math.min(p.a,p.b)*.035)} fill="none"/>}
                  {p.edgeB>0 && <path d={p.edgeB===1?"M0 0 H"+p.b:"M0 0 H"+p.b+" M0 "+p.a+" H"+p.b} stroke="#347bb8" strokeWidth={Math.max(4,Math.min(p.a,p.b)*.035)} fill="none"/>}
                </svg>
              </div>
              <div style={{fontSize:14,fontWeight:800,color:"#243b58",textAlign:"center",marginTop:8}}>{p.a} × {p.b} mm</div>
              <div style={{fontSize:11,color:"#718098",textAlign:"center",marginTop:3}}>Formatka źródłowa #{p.id}</div>
              <div style={{display:"flex",justifyContent:"center",gap:9,fontSize:11,marginTop:7,color:"#62718a"}}>
                <span><b style={{color:"#b47b1c"}}>{p.edgeA===1?"|":p.edgeA===2?"||":"—"}</b> A</span>
                <span><b style={{color:"#347bb8"}}>{p.edgeB===1?"|":p.edgeB===2?"||":"—"}</b> B</span>
              </div>
            </div>)}
          </div>
          <div style={{fontSize:11,color:"#718098",marginTop:11}}>Złoty kolor oznacza obrzeże A, niebieski obrzeże B. Każda karta to jedna sztuka; powtarzające się wymiary oznaczają kolejne egzemplarze z ilości w tabeli.</div>
        </div>}
      </section>

      <section className="print-layout" aria-label="Karty produkcyjne do druku">
        {boardSketch.sheetPlans.map((sheet,si)=><article className={`print-sheet${sheet.w / sheet.h < 0.58 ? " print-sheet--narrow" : ""}`} key={si}>
          <div className="print-heading"><div className="print-brand"><div className="print-brand-logo"><img src={logoSrc} alt="KiM Silesia"/></div><div className="print-brand-title"><strong>KiM ROZRYS</strong><span>KARTA PRODUKCYJNA • ROZKRÓJ PŁYT</span><small className="print-material-name">Materiał / dekor: {activeMaterial?.label||materialName.trim()||"Nie podano"}</small><small>Okno: {activeMaterial?.label||"—"} • Arkusz {si+1} z {boardSketch.sheets} • Grubość płyty {thickness} mm • Rozkrój {method==="economic"?"ekonomiczny":method==="horizontal"?"poziomy":"pionowy"}</small></div></div><strong className="print-sheet-size">{Math.max(sheet.w,sheet.h)} × {Math.min(sheet.w,sheet.h)} mm</strong></div>
          <svg className="print-board" viewBox={boardSketch.axis==="vertical" ? `0 -230 ${sheet.w} ${sheet.h+230}` : `-230 -55 ${sheet.w+230} ${sheet.h+55}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Rozkrój arkusza ${si+1}`}>
            <defs><marker id={`print-dim-arrow-${si}`} markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6" fill="none" stroke="#173b66" strokeWidth=".8"/></marker></defs>
            <rect width={sheet.w} height={sheet.h} fill="#f3f5f7" stroke="#aab4c0" strokeWidth="5"/>
            {getSectionDimensions(sheet.placed,boardSketch.axis).map((d,i)=>{
              const pw=d.p.rotated?d.p.a:d.p.b, ph=d.p.rotated?d.p.b:d.p.a;
              const x1=d.p.x, x2=d.p.x+pw, y1=d.p.y, y2=d.p.y+ph;
              return <g key={`print-group-dim-${i}`}>
                {boardSketch.axis==="horizontal" ? <>
                  <line x1={x1-42} y1={y1} x2={x1-42} y2={y2} stroke="#102f55" strokeWidth="4" markerStart={`url(#print-dim-arrow-${si})`} markerEnd={`url(#print-dim-arrow-${si})`}/>
                  <text x={x1-62} y={(y1+y2)/2} transform={`rotate(-90 ${x1-62} ${(y1+y2)/2})`} textAnchor="middle" fontSize="32" fontWeight="900" fill="#102f55" stroke="#fff" strokeWidth="7" paintOrder="stroke">NAJDŁUŻSZY SEGMENT: {d.longest} mm</text>
                </> : <>
                  <line x1={x1} y1={y1-42} x2={x2} y2={y1-42} stroke="#102f55" strokeWidth="4" markerStart={`url(#print-dim-arrow-${si})`} markerEnd={`url(#print-dim-arrow-${si})`}/>
                  <text x={(x1+x2)/2} y={y1-62} textAnchor="middle" fontSize="32" fontWeight="900" fill="#102f55" stroke="#fff" strokeWidth="7" paintOrder="stroke">NAJDŁUŻSZY SEGMENT: {d.longest} mm</text>
                </>}
              </g>;
            })}
            {boardSketch.axis==="horizontal" ? <g>
              <line x1={-78} y1={0} x2={-78} y2={Number(margin)} stroke="#245f91" strokeWidth="2" markerStart={`url(#print-dim-arrow-${si})`} markerEnd={`url(#print-dim-arrow-${si})`}/>
              <text x={-92} y={Number(margin)/2} transform={`rotate(-90 -92 ${Number(margin)/2})`} textAnchor="middle" fontSize="19" fontWeight="700" fill="#245f91" stroke="#fff" strokeWidth="4" paintOrder="stroke">Margines: {margin} mm</text>
            </g> : <g>
              <line x1={0} y1={-78} x2={Number(margin)} y2={-78} stroke="#245f91" strokeWidth="2" markerStart={`url(#print-dim-arrow-${si})`} markerEnd={`url(#print-dim-arrow-${si})`}/>
              <text x={Number(margin)/2} y={-92} textAnchor="middle" fontSize="19" fontWeight="700" fill="#245f91" stroke="#fff" strokeWidth="4" paintOrder="stroke">Margines: {margin} mm</text>
            </g>}
            {sheet.placed.map((p,i)=><g key={i}>
              <rect x={p.x} y={p.y} width={p.rotated?p.a:p.b} height={p.rotated?p.b:p.a} fill="#ffffff" stroke="#263b55" strokeWidth="5"/>
              {p.edgeA>0&&<path d={p.rotated?(p.edgeA===1?`M${p.x+4} ${p.y+5} H${p.x+p.a-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.a-4} M${p.x+4} ${p.y+p.b-5} H${p.x+p.a-4}`):(p.edgeA===1?`M${p.x+5} ${p.y+4} V${p.y+p.a-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.a-4} M${p.x+p.b-5} ${p.y+4} V${p.y+p.a-4}`)} stroke="#202020" strokeWidth="20" strokeDasharray="28 12" strokeLinecap="butt" fill="none"/>}
              {p.edgeB>0&&<path d={p.rotated?(p.edgeB===1?`M${p.x+5} ${p.y+4} V${p.y+p.b-4}`:`M${p.x+5} ${p.y+4} V${p.y+p.b-4} M${p.x+p.a-5} ${p.y+4} V${p.y+p.b-4}`):(p.edgeB===1?`M${p.x+4} ${p.y+5} H${p.x+p.b-4}`:`M${p.x+4} ${p.y+5} H${p.x+p.b-4} M${p.x+4} ${p.y+p.a-5} H${p.x+p.b-4}`)} stroke="#555555" strokeWidth="20" strokeDasharray="8 10" strokeLinecap="butt" fill="none"/>}
              <text x={p.x+(p.rotated?p.a:p.b)/2} y={p.y+(p.rotated?p.b:p.a)/2} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(34,Math.max(18,Math.min(p.a,p.b)*.45))} fill="#172b45" stroke="#fff" strokeWidth="7" paintOrder="stroke" fontWeight="900">{i+1}</text>
              <text x={p.x+(p.rotated?p.a:p.b)/2} y={p.y+Math.min(p.rotated?p.b:p.a,Math.max(32,Math.min(58,(p.rotated?p.b:p.a)*.32)))} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(56,Math.max(25,(p.rotated?p.a:p.b)*.42))} fill="#101820" stroke="#fff" strokeWidth="9" paintOrder="stroke" fontWeight="900">{p.rotated?p.a:p.b} mm</text>
              <text x={p.x+(p.rotated?p.a:p.b)-Math.min(p.rotated?p.a:p.b,34)} y={p.y+(p.rotated?p.b:p.a)/2} transform={`rotate(-90 ${p.x+(p.rotated?p.a:p.b)-Math.min(p.rotated?p.a:p.b,34)} ${p.y+(p.rotated?p.b:p.a)/2})`} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(56,Math.max(25,(p.rotated?p.b:p.a)*.42))} fill="#101820" stroke="#fff" strokeWidth="9" paintOrder="stroke" fontWeight="900">{p.rotated?p.b:p.a} mm</text>
            </g>)}
          </svg>
          <div className="print-footer"><span><strong>W zaznaczonych formatkach tego okna:</strong> {activeIncludedTotal} szt. ({boardSketch.allPlaced} rozmieszczonych) • <strong>Wymagane arkusze:</strong> {boardSketch.sheets} • <strong>Na tym arkuszu:</strong> {sheet.placed.length} szt.</span><span>Obrzeże A: kreski długie • Obrzeże B: kreski krótkie • ↻ obrót 90° • KiM Silesia</span></div>
          <table className="print-parts"><thead><tr><th>Nr</th><th>A (mm)</th><th>Obrzeże A</th><th>B (mm)</th><th>Obrzeże B</th><th>Notatka / rozpoczęcie cięcia</th></tr></thead><tbody>
            {sheet.placed.map((p,i)=><tr key={i}><td className="print-part-no">{i+1}</td><td>{p.a}</td><td className="print-edge-symbol">{p.edgeA===1?"|":p.edgeA===2?"||":""}</td><td>{p.b}</td><td className="print-edge-symbol">{p.edgeB===1?"|":p.edgeB===2?"||":""}</td><td className="print-note">{parts.find(part=>part.id===p.id)?.notes || ""}</td></tr>)}
          </tbody></table>
        </article>)}
      </section>
      <style jsx global>{`
        .print-layout{display:none}
        @media screen and (min-width: 901px){
          .cut-side-stack{grid-column:2!important;grid-row:1 / span 2!important;min-width:0}
          .cut-visual{grid-column:1!important;grid-row:1 / span 2!important;min-width:0}
        }
        @media screen and (max-width: 900px){
          .cut-result-grid{grid-template-columns:minmax(0,1fr)!important}
          .cut-side-stack{grid-column:1!important;grid-row:auto!important}
          .cut-visual{grid-column:1!important;grid-row:auto!important}
          .cut-methods,.cut-utilization,.cut-stats{grid-column:1!important;grid-row:auto!important}
        }
        @media print{
          @page{size:A4 portrait;margin:0}
          html,body{width:210mm!important;height:auto!important;margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important}
          main{min-height:0!important;height:auto!important;margin:0!important;padding:0!important;background:#fff!important}
          body *{visibility:hidden!important}
          .print-layout,.print-layout *{visibility:visible!important}
          .print-layout{display:block!important;position:static!important;top:auto!important;left:auto!important;width:210mm!important;height:auto!important;margin:0!important;padding:0!important;z-index:auto!important}
          .print-layout .print-sheet{position:relative!important}
          .print-sheet{box-sizing:border-box;width:210mm;height:297mm;padding:7mm;page-break-after:always;break-after:page;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;gap:0;overflow:hidden;color:#17243a;font:9px Arial,sans-serif}
          .print-heading{grid-area:heading}
          .print-board{grid-area:board}
          .print-footer{grid-area:footer}
          .print-parts{grid-area:parts}
          .print-sheet:not(.print-sheet--narrow){grid-template-areas:"heading" "board" "footer" "parts"}
          .print-sheet--narrow{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"heading heading" "board parts" "footer footer";column-gap:3mm}
          .print-sheet--narrow .print-board{width:100%;height:100%;max-height:100%;align-self:center}
          .print-sheet--narrow .print-parts{width:100%;align-self:start;margin-top:0;font-size:11.84px;line-height:1.12}
          .print-sheet--narrow .print-parts th,.print-sheet--narrow .print-parts td{padding:.55mm .5mm;height:3.3mm}
          .print-sheet--narrow .print-parts th{font-size:11.34px;line-height:1.12}
          .print-sheet--narrow .print-edge-symbol{font-size:11px}
          .print-sheet:last-child{page-break-after:auto;break-after:auto}
          .print-heading{min-height:0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #9aa8b8;padding:1mm 0 1.5mm;font-size:8px;line-height:1.1}
          .print-brand{display:flex;align-items:center;gap:3mm;min-width:0}
          .print-brand-logo{display:flex;align-items:center;justify-content:flex-start;width:34mm;height:12mm;padding:0;box-sizing:border-box;background:transparent;border-radius:0}.print-brand-logo img{display:block;width:100%;height:auto;max-height:100%;object-fit:contain;filter:brightness(0) saturate(100%)}
          .print-brand-title{display:flex;flex-direction:column;gap:.5mm;color:#17243a}
          .print-brand-title strong{font-size:13px;letter-spacing:.08em;font-weight:800}
          .print-brand-title span{font-size:7px;letter-spacing:.08em;font-weight:700;color:#526780}
          .print-brand-title small{font-size:6px;margin-top:.3mm;color:#526780}.print-brand-title .print-material-name{font-size:11px;font-weight:800;line-height:1.2;color:#172b45;margin-top:.5mm}
          .print-sheet-size{font-size:9px;white-space:nowrap}
          .print-board{display:block;box-sizing:border-box;width:100%;height:100%;min-width:0;min-height:0;max-width:none;max-height:none;object-fit:contain;margin:0 auto}
          .print-footer{display:flex;justify-content:space-between;border-top:.5px solid #cbd5e1;padding:.7mm 0;font-size:6px;line-height:1.1}
          .print-parts{border-collapse:collapse;table-layout:fixed;width:100%;font-size:13.34px;line-height:1.15;margin-top:1mm}
          .print-parts th,.print-parts td{border:.7px solid #aeb9c7;padding:.8mm 1mm;text-align:center;height:4mm}
          .print-parts th{background:#e5ebf3;font-weight:800;font-size:12.84px;line-height:1.12;color:#263e5c}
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
      <footer style={{ textAlign: "center", color: "#98a5b7", fontSize: 11, padding: 24 }}>KiM ROZRYS • MODUŁ ROZKROJU • BETA • 0,218</footer>
    </div>
  </main>;
}
