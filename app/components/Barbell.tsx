// app/components/Barbell.tsx
import { useEffect, useRef } from "react";

type Props = {
  weightKg: number;
  barKg?: number; // 20 lub 15
  className?: string;
};

// Oficjalne krążki IWF z urealnionymi kolorami krawędzi (stroke)
const PLATES = [
  { kg: 25,   color: "#C0392B", stroke: "#7B241C", bigPlate: true  },
  { kg: 20,   color: "#1565C0", stroke: "#0B3C73", bigPlate: true  },
  { kg: 15,   color: "#F9A825", stroke: "#B77B11", bigPlate: true  },
  { kg: 10,   color: "#2E7D32", stroke: "#1B4D20", bigPlate: true  },
  { kg: 5,    color: "#DDDDDD", stroke: "#9E9E9E", bigPlate: false },
  { kg: 2.5,  color: "#C0392B", stroke: "#7B241C", bigPlate: false },
  // Małe krążki nakładane na zewnątrz zacisku:
  { kg: 2,    color: "#1565C0", stroke: "#0B3C73", bigPlate: false, afterCollar: true },
  { kg: 1.5,  color: "#F9A825", stroke: "#B77B11", bigPlate: false, afterCollar: true },
  { kg: 1,    color: "#2E7D32", stroke: "#1B4D20", bigPlate: false, afterCollar: true },
  { kg: 0.5,  color: "#DDDDDD", stroke: "#9E9E9E", bigPlate: false, afterCollar: true },
];

const PLATE_WIDTH: Record<number, number> = {
  25: 23, 20: 19, 15: 16, 10: 13,
  5: 9, 2.5: 7,
  2: 6, 1.5: 5, 1: 4, 0.5: 3,
};

const BIG_H = 92;
const MED_H = 60;
const SM_H  = 46;
const XS_H  = 34;

function getPlateHeight(kg: number): number {
  if (kg >= 10) return BIG_H;
  if (kg >= 5)  return MED_H;
  if (kg >= 2.5) return SM_H;
  return XS_H;
}

export default function Barbell({ weightKg, barKg = 20, className = "" }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Stała waga zacisków: 2.5kg na stronę (5kg łącznie)
  const collarWeightOnSide = 2.5;

  // Obliczamy czystą wagę krążków na stronę: (Ciężar - Gryf - Zaciski) / 2
  const sidePlatesKg = Math.max(0, (weightKg - barKg - (collarWeightOnSide * 2)) / 2);

  // Algorytm dopasowania krążków
  const calculatePlates = (targetKg: number) => {
    let remaining = Math.round(targetKg * 100) / 100;
    const result: typeof PLATES[number][] = [];
    for (const plate of PLATES) {
      while (remaining >= plate.kg - 0.001) {
        result.push(plate);
        remaining = Math.round((remaining - plate.kg) * 100) / 100;
      }
    }
    return result;
  };

  const platesList = calculatePlates(sidePlatesKg);
  const beforeCollar = platesList.filter(p => !p.afterCollar);
  const afterCollar  = platesList.filter(p => p.afterCollar);
  const hasPlates = weightKg > barKg;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.innerHTML = "";

    const W = 700, H = 130, cx = W / 2, cy = H / 2;
    const ns = "http://www.w3.org/2000/svg";

    const BAR_HALF   = 285;   
    const SLEEVE_START = 155; 
    const BAR_H      = 8;
    const SLEEVE_H   = 12;
    const COLLAR_W   = 15;
    const COLLAR_H   = 34;

    // ── DEFINICJE GRADIENTÓW (EFEKT TRÓJWYMIARU OŚWIETLENIA) ──
    const defs = document.createElementNS(ns, "defs");

    // Gradient dla gryfu męskiego/damskiego (odblask światła od góry)
    const barGrad = document.createElementNS(ns, "linearGradient");
    barGrad.setAttribute("id", "3dBar");
    barGrad.setAttribute("x1", "0%"); barGrad.setAttribute("y1", "0%");
    barGrad.setAttribute("x2", "0%"); barGrad.setAttribute("y2", "100%");
    const stopsBar = barKg === 15 
      ? [{o: "0%", c: "#F0D58B"}, {o: "35%", c: "#FFEAB3"}, {o: "60%", c: "#D4AF37"}, {o: "100%", c: "#9A7B1C"}]
      : [{o: "0%", c: "#888888"}, {o: "35%", c: "#DDDDDD"}, {o: "60%", c: "#555555"}, {o: "100%", c: "#222222"}];
    stopsBar.forEach(s => {
      const stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", s.o); stop.setAttribute("stop-color", s.c);
      barGrad.appendChild(stop);
    });
    defs.appendChild(barGrad);

    // Gradient dla tulei zaciskowych (efekt chromu/stali szczotkowanej)
    const sleeveGrad = document.createElementNS(ns, "linearGradient");
    sleeveGrad.setAttribute("id", "3dSleeve");
    sleeveGrad.setAttribute("x1", "0%"); sleeveGrad.setAttribute("y1", "0%");
    sleeveGrad.setAttribute("x2", "0%"); sleeveGrad.setAttribute("y2", "100%");
    [{o: "0%", c: "#999999"}, {o: "30%", c: "#FFFFFF"}, {o: "55%", c: "#777777"}, {o: "100%", c: "#444444"}].forEach(s => {
      const stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", s.o); stop.setAttribute("stop-color", s.c);
      sleeveGrad.appendChild(stop);
    });
    defs.appendChild(sleeveGrad);

    svg.appendChild(defs);

    // Funkcja bazowa rysująca elementy
    function addRect(x: number, y: number, w: number, h: number, fill: string, strokeC: string, rx = 2) {
      const el = document.createElementNS(ns, "rect");
      el.setAttribute("x", String(x));
      el.setAttribute("y", String(y));
      el.setAttribute("width", String(w));
      el.setAttribute("height", String(h));
      el.setAttribute("fill", fill);
      el.setAttribute("stroke", strokeC);
      el.setAttribute("stroke-width", "0.5");
      el.setAttribute("rx", String(rx));
      svg!.appendChild(el);
    }

    // Funkcja rysująca zaawansowany krążek 3D (Z ciemniejszym środkiem)
    function addDynamicPlate(x: number, y: number, w: number, h: number, p: any, side: string) {
      const safeKgStr = String(p.kg).replace(".", "-");
      const gradId = `plateGrad-${safeKgStr}-${side}`;
      
      if (!svg!.querySelector(`#${gradId}`)) {
        const pGrad = document.createElementNS(ns, "linearGradient");
        pGrad.setAttribute("id", gradId);
        pGrad.setAttribute("x1", "0%"); pGrad.setAttribute("y1", "0%");
        pGrad.setAttribute("x2", "0%"); pGrad.setAttribute("y2", "100%");
        
        const lightColor = p.kg === 5 || p.kg === 0.5 ? "#FFFFFF" : p.color;
        [{o: "0%", c: p.stroke}, {o: "25%", c: lightColor}, {o: "65%", c: p.color}, {o: "100%", c: "#111111"}].forEach(s => {
          const stop = document.createElementNS(ns, "stop");
          stop.setAttribute("offset", s.o); stop.setAttribute("stop-color", s.c);
          pGrad.appendChild(stop);
        });
        svg!.querySelector("defs")?.appendChild(pGrad);
      }

      // Cień za krążkiem dla głębi trójwymiarowej
      const shadowOffset = side === "right" ? 1.5 : -1.5;
      addRect(x + shadowOffset, cy - h / 2 + 1, w, h, "rgba(0,0,0,0.4)", "transparent", 3);

      // Główny korpus gumowy krążka
      addRect(x, cy - h / 2, w, h, `url(#${gradId})`, "rgba(0,0,0,0.4)", 3);
    }

    // ── RYSOWANIE GRYFU ──────────────────────────────────────────
    // Środkowa część chwytna gryfu
    addRect(cx - SLEEVE_START, cy - BAR_H * 1.2, SLEEVE_START * 2, BAR_H * 2.4, "url(#3dBar)", "rgba(0,0,0,0.4)", 3);
    // Tuleje kręcące się (srebrne matowe walce)
    addRect(cx + SLEEVE_START, cy - SLEEVE_H / 2, BAR_HALF - SLEEVE_START, SLEEVE_H, "url(#3dSleeve)", "rgba(0,0,0,0.3)", 1);
    addRect(cx - BAR_HALF,     cy - SLEEVE_H / 2, BAR_HALF - SLEEVE_START, SLEEVE_H, "url(#3dSleeve)", "rgba(0,0,0,0.3)", 1);

    function drawMainPlates(side: "left" | "right") {
      let x = side === "right" ? cx + SLEEVE_START : cx - SLEEVE_START;

      // 1. Krążki przed zaciskiem
      beforeCollar.forEach((p) => {
        const pw = PLATE_WIDTH[p.kg] ?? 8;
        const ph = getPlateHeight(p.kg);
        const px = side === "right" ? x : x - pw;

        addDynamicPlate(px, cy - ph / 2, pw, ph, p, side);

        x += side === "right" ? pw + 1.5 : -(pw + 1.5);
      });

      // 2. Profesjonalny zacisk chromowany (Collar = 2.5kg)
      if (hasPlates) {
        const collarX = side === "right" ? x : x - COLLAR_W;
        
        // Cień zacisku
        addRect(collarX + (side === "right" ? 1 : -1), cy - COLLAR_H / 2 + 1, COLLAR_W, COLLAR_H, "rgba(0,0,0,0.4)", "transparent", 4);
        // Korpus główny
        addRect(collarX, cy - COLLAR_H / 2, COLLAR_W, COLLAR_H, "url(#3dSleeve)", "rgba(0,0,0,0.4)", 4);
        
        // Śruba / rączka dociskowa zacisku (akcent 3D)
        const boltW = 4;
        const boltH = COLLAR_H * 0.7;
        const boltX = collarX + (COLLAR_W - boltW) / 2;
        addRect(boltX, cy - boltH / 2, boltW, boltH, "url(#3dBar)", "#333", 1);

        x += side === "right" ? COLLAR_W + 1.5 : -(COLLAR_W + 1.5);
      }

      // 3. Małe krążki dokładkowe za zaciskiem (<2.5kg)
      afterCollar.forEach((p) => {
        const pw = PLATE_WIDTH[p.kg] ?? 3;
        const ph = getPlateHeight(p.kg);
        const px = side === "right" ? x : x - pw;

        addDynamicPlate(px, cy - ph / 2, pw, ph, p, side);

        x += side === "right" ? pw + 1 : -(pw + 1);
      });
    }

    drawMainPlates("right");
    drawMainPlates("left");

    // Nakrętki metalowe na samych końcach sztangi
    addRect(cx + BAR_HALF - 6, cy - 8, 6, 16, "url(#3dSleeve)", "#444", 2);
    addRect(cx - BAR_HALF,     cy - 8, 6, 16, "url(#3dSleeve)", "#444", 2);

  }, [weightKg, barKg, beforeCollar.length, afterCollar.length, hasPlates]);

  return (
    <div className={className}>
      <svg
        ref={svgRef}
        width="100%"
        viewBox="0 0 700 130"
        xmlns="http://www.w3.org/2000/svg"
      />
    </div>
  );
}