// PSMA PET/CT NLP Extractor - Logic
export interface ExtractedData {
  File_Number: string;
  Age: string;
  PSA: string;
  Gleason_Pattern: string;
  Gleason_Sum: string;
  Grade_Group: string;
  "Head & Neck": string;
  Thorax: string;
  Lungs: string;
  "Abdomen & Pelvis": string;
  Prostate: string;
  Musculoskeletal: string;
  "Vascular Calcifications": string;
}

function validateGleason(sumVal: string): string {
  const val = parseInt(sumVal, 10);
  if (!isNaN(val) && val >= 6 && val <= 10) {
    return val.toString();
  }
  return "N/A";
}

export function extractLogic(text: string, fileName: string = "N/A"): ExtractedData {
  const res: ExtractedData = {
    File_Number: fileName,
    Age: "N/A",
    PSA: "N/A",
    Gleason_Pattern: "N/A",
    Gleason_Sum: "N/A",
    Grade_Group: "N/A",
    "Head & Neck": "None",
    Thorax: "None",
    Lungs: "None",
    "Abdomen & Pelvis": "None",
    Prostate: "None",
    Musculoskeletal: "None",
    "Vascular Calcifications": "None"
  };

  // 1. METADATA EXTRACTION WITH VALIDATION
  // Age (Handles 72yo, 72 y/o, 72-year-old)
  const ageMatch = text.match(/\b(\d{2,3})\b\s*(?:yo|y\.o\.|-year-old|year|years)/i);
  if (ageMatch) res.Age = ageMatch[1];

  // PSA (Handles PSA: 12.5, PSA 0.5ng/ml)
  const psaMatch = text.match(/PSA(?:\s*level)?[:\s]*([\d.]+)/i);
  if (psaMatch) res.PSA = psaMatch[1];

  // GLEASON PATTERN (Strictly matches X+Y)
  const glPatMatch = text.match(/Gleason(?:\s*score)?\s*(?:of\s*)?(\b[3-5]\b\s*\+\s*\b[3-5]\b)/i);
  if (glPatMatch) {
    res.Gleason_Pattern = glPatMatch[1].replace(/\s/g, "");
    const [p1, p2] = res.Gleason_Pattern.split('+').map(Number);
    res.Gleason_Sum = (p1 + p2).toString();
  }

  // GLEASON SUM (Fallback if no pattern, but strictly 6-10)
  if (res.Gleason_Sum === "N/A") {
    const glSumMatch = text.match(/Gleason(?:\s*score)?\s*(?:of\s*|total\s*|sum\s*)?(\b\d{1,2}\b)/i);
    if (glSumMatch) {
      res.Gleason_Sum = validateGleason(glSumMatch[1]);
    }
  }

  // GRADE GROUP (ISUP 1-5)
  const isupMatch = text.match(/(?:ISUP|Grade\s*Group)[:\s]*([1-5])\b/i);
  if (isupMatch) res.Grade_Group = isupMatch[1];

  // 2. ANATOMICAL FINDINGS
  const mapping: Record<string, string[]> = {
    "Head & Neck": ["head", "neck", "salivary", "parotid"],
    Thorax: ["thorax", "mediastinal", "chest", "hilar"],
    Lungs: ["lung", "pulmonary", "nodule"],
    "Abdomen & Pelvis": ["abdomen", "pelvis", "node", "iliac", "retroperitoneal"],
    Prostate: ["prostate", "seminal", "prostate bed", "vesicle"],
    Musculoskeletal: ["bone", "osseous", "rib", "spine", "vertebra", "skeletal"],
    "Vascular Calcifications": ["vascular", "calcification", "aorta", "atherosclerotic"]
  };

  const posTriggers = ["avid", "uptake", "suspicious", "focal", "focus", "metastatic", "increased", "hypermetabolic"];
  const negTriggers = ["no ", "none", "unremarkable", "normal", "negative", "physiologic", "absent"];
  const uncertainTriggers = ["equivocal", "indeterminate", "uncertain", "possible", "cannot exclude"];

  const sentences = text.split(/[.\n!]/);
  for (const [category, keywords] of Object.entries(mapping)) {
    for (const line of sentences) {
      const lineL = line.toLowerCase();
      if (keywords.some(k => lineL.includes(k))) {
        if (negTriggers.some(neg => lineL.includes(neg))) {
          (res as any)[category] = "None";
          break;
        } else if (uncertainTriggers.some(unc => lineL.includes(unc))) {
          (res as any)[category] = "Equivocal";
          break;
        } else if (posTriggers.some(pos => lineL.includes(pos))) {
          (res as any)[category] = "Positive";
          break;
        }
      }
    }
  }

  return res;
}
