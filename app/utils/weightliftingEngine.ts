// app/utils/weightliftingEngine.ts
import { type Athlete } from "../api";

export interface ActiveAttempt {
  athlete: Athlete;
  attemptNumber: number;
  weight: number;
  type: "snatch" | "cj";
}

export function getNextAthletesOrder(athletes: Athlete[], currentAttemptType: "snatch" | "cj"): ActiveAttempt[] {
  const activeAttempts: ActiveAttempt[] = [];
  const activeAthletes = athletes.filter(a => a.status !== "WITHDRAWN");

  activeAthletes.forEach((athlete) => {
    const prefix = currentAttemptType === "snatch" ? "snatch" : "cj";
    
    // Rygorystyczne rzutowanie i czyszczenie danych wejściowych z bazy (zapobiega brakom danych)
    const w1 = athlete[`${prefix}1` as keyof Athlete] ? Number(athlete[`${prefix}1` as keyof Athlete]) : 0;
    const w2 = athlete[`${prefix}2` as keyof Athlete] ? Number(athlete[`${prefix}2` as keyof Athlete]) : 0;
    const w3 = athlete[`${prefix}3` as keyof Athlete] ? Number(athlete[`${prefix}3` as keyof Athlete]) : 0;

    // Normalizacja statusów do wielkich liter, obsługa wartości undefined/null jako null
    const s1 = athlete[`${prefix}Status1` as keyof Athlete] ? String(athlete[`${prefix}Status1` as keyof Athlete]).toUpperCase() : null;
    const s2 = athlete[`${prefix}Status2` as keyof Athlete] ? String(athlete[`${prefix}Status2` as keyof Athlete]).toUpperCase() : null;
    const s3 = athlete[`${prefix}Status3` as keyof Athlete] ? String(athlete[`${prefix}Status3` as keyof Athlete]).toUpperCase() : null;

    // KROK 1: Sprawdzamy Próbę 1 (jeśli nie jest rozstrzygnięta przez GOOD/BAD)
    if (s1 !== "GOOD" && s1 !== "BAD" && s1 !== "PASS") {
      if (w1 > 0) {
        activeAttempts.push({ athlete, attemptNumber: 1, weight: w1, type: currentAttemptType });
      }
    } 
    // KROK 2: Próba 1 jest zakończona, sprawdzamy Próbę 2
    else if (s2 !== "GOOD" && s2 !== "BAD" && s2 !== "PASS") {
      // Przepisy IWF: Ciężar w kolejnej próbie nie może być niższy niż w poprzedniej
      const validWeight2 = w2 >= w1 ? w2 : w1;
      if (validWeight2 > 0) {
        activeAttempts.push({ athlete, attemptNumber: 2, weight: validWeight2, type: currentAttemptType });
      }
    } 
    // KROK 3: Próba 1 i 2 są zakończone, sprawdzamy Próbę 3
    else if (s3 !== "GOOD" && s3 !== "BAD" && s3 !== "PASS") {
      const validWeight3 = w3 >= w2 ? w3 : (w2 || w1);
      if (validWeight3 > 0) {
        activeAttempts.push({ athlete, attemptNumber: 3, weight: validWeight3, type: currentAttemptType });
      }
    }
  });

  // Sortowanie kolejki startowej zgodnie z oficjalnym regulaminem IWF / PZPC
  return activeAttempts.sort((a, b) => {
    // 1. Ciężar na sztandze (liderem ten, kto podnosi MNIEJ)
    if (a.weight !== b.weight) return a.weight - b.weight;
    
    // 2. Numer podejścia (ktoś idzie próbę 1 przed kimś, kto idzie próbę 2 lub 3 na tym samym ciężarze)
    if (a.attemptNumber !== b.attemptNumber) return a.attemptNumber - b.attemptNumber;
    
    // 3. Numer losowania (Lot Number) - im niższy los, tym szybciej na pomost
    const lotA = Number(a.athlete.lotNumber) || 999;
    const lotB = Number(b.athlete.lotNumber) || 999;
    return lotA - lotB;
  });
}

export const calculateNextWeight = (athlete: Athlete, type: "snatch" | "cj", attemptNumber: number, status: "GOOD" | "BAD"): number | null => {
  if (attemptNumber >= 3) return null;
  
  const currentWeight = Number(athlete[`${type}${attemptNumber}` as keyof Athlete]) || 0;
  const nextWeightDeclared = athlete[`${type}${attemptNumber + 1}` as keyof Athlete] ? Number(athlete[`${type}${attemptNumber + 1}` as keyof Athlete]) : null;

  // Jeśli marszałek nie wpisał jeszcze wagi na kolejną próbę (jest pusta lub 0)
  if (nextWeightDeclared === null || nextWeightDeclared === 0) {
    // Zgodnie z przepisami: po udanym boju +1 kg, po spalonym zostaje ten sam ciężar
    return status === "GOOD" ? currentWeight + 1 : currentWeight;
  }
  
  return null;
};
