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
  const [notice, setNotice] = useState("Przykładowa lista została wczytana. Sprawdź dane przed kolejnym etapem.");
  const total = parts.reduce((s,p) => s + p.qty, 0);
  const area = parts.reduce((s,p) => s + p.a*p.b*p.qty/1e6, 0);
  const edging = parts.reduce((s,p) => s + (p.a*p.edgeA+p.b*p.edgeB)*p.qty/1000, 0);
  const parsed = useMemo(() => parseRows(raw), [raw]);

  function importRows() {
    const rows = parseRows(raw);
    setParts(rows);
    setNotice(rows.length ? `Rozpoznano ${rows.length} pozycji i ${rows.reduce((s,p)=>s+p.qty,0)} elementów. Niepoprawne lub puste wiersze pominięto.` : "Nie rozpoznano danych. Sprawdź kolejność kolumn: A | obrzeże A | B | obrzeże B | ilość.");
  }

  return <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#17243a", fontFamily: "Arial, sans-serif" }}>
    <header style={{ background: "#101f3d", color: "white", padding: "18px clamp(18px,4vw,54px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      <div><div style={{ fontSize: 12, letterSpacing: ".22em", color: "#9db4d8", fontWeight: 700 }}>KiM • NARZĘDZIA PRODUKCYJNE</div><div style={{ fontSize: 27, fontWeight: 800, marginTop: 4 }}>ROZRYS <span style={{ color: "#76a9ed" }}>/</span> Rozkrój płyt</div></div>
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
          <div style={{ background: "#122544", borderRadius: 15, padding: 20, color: "white" }}>
            <h2 style={{ margin: "0 0 14px", fontSize: 17 }}>3. Sposób rozkroju</h2>
            {[["horizontal","Poziomy","Pasy odkładane po szerokości płyty"],["vertical","Pionowy","Pasy odkładane po długości płyty"],["economic","Ekonomiczny","Dobór kierunku pod mniejsze zużycie"]].map(([v,t,d])=><button key={v} onClick={()=>setMethod(v)} style={{ width: "100%", textAlign: "left", display: "block", padding: 12, marginBottom: 8, borderRadius: 9, border: method===v?"1px solid #80b4f4":"1px solid #405575", background: method===v?"#254875":"#192e4d", color: "white", cursor: "pointer" }}><span style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>{t}<span>{method===v?"●":"○"}</span></span><span style={{ display: "block", color: "#b4c4db", fontSize: 12, marginTop: 4 }}>{d}</span></button>)}
            <div style={{ color: "#9eb2ce", fontSize: 12, marginTop: 10 }}>Wszystkie warianty docelowo pracują w trybie cięcia pasami (gilotynowo).</div>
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
        <div style={{ background: "#dce9f8", color: "#28558d", borderRadius: 8, padding: 8, fontWeight: 900 }}>II</div><div><strong style={{ color: "#18365f" }}>Następny etap: właściwy plan cięcia</strong><p style={{ margin: "5px 0 0", color: "#657891", fontSize: 13, lineHeight: 1.55 }}>Ten ekran sprawdza import i parametry. Kolejno dodamy generator fizycznie wykonalnych pasów, podgląd rozkroju płyty, wykorzystanie ścinków oraz kartę produkcyjną PDF. Nie pokazujemy jeszcze fikcyjnego wyniku rozkroju.</p></div>
      </div>
      <footer style={{ textAlign: "center", color: "#98a5b7", fontSize: 11, padding: 24 }}>KiM ROZRYS • MODUŁ ROZKROJU • WERSJA ROBOCZA</footer>
    </div>
  </main>;
}
