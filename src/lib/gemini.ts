// PSMA PET/CT NLP Extractor - Gemini
import { GoogleGenAI, Type } from "@google/genai";
import type { ExtractedData } from "./extractor";

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenAI({ apiKey: apiKey || "" });

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function extractWithGemini(text: string, fileName: string, retryCount = 0): Promise<ExtractedData> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const MAX_RETRIES = 3;
  const model = "gemini-3.1-pro-preview";
  
  const prompt = `
    Extract medical data from the following PSMA PET/CT report. 
    Return the data in the specified JSON format.
    
    Report Text:
    ${text}
    
    If a value is not found, use "N/A" for metadata and "None" for anatomical findings.
    For anatomical findings (Head & Neck, Thorax, Lungs, Abdomen & Pelvis, Prostate, Musculoskeletal, Vascular Calcifications), 
    use one of these values: "None", "Positive", "Equivocal".
    
    Gleason Pattern should be in the format "X+Y" (e.g., "3+4").
    Gleason Sum should be a number from 6 to 10.
    Grade Group should be a number from 1 to 5.
  `;

  try {
    const response = await genAI.models.generateContent({
      model: model,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            Age: { type: Type.STRING },
            PSA: { type: Type.STRING },
            Gleason_Pattern: { type: Type.STRING },
            Gleason_Sum: { type: Type.STRING },
            Grade_Group: { type: Type.STRING },
            "Head & Neck": { type: Type.STRING },
            Thorax: { type: Type.STRING },
            Lungs: { type: Type.STRING },
            "Abdomen & Pelvis": { type: Type.STRING },
            Prostate: { type: Type.STRING },
            Musculoskeletal: { type: Type.STRING },
            "Vascular Calcifications": { type: Type.STRING },
          },
          required: [
            "Age", "PSA", "Gleason_Pattern", "Gleason_Sum", "Grade_Group",
            "Head & Neck", "Thorax", "Lungs", "Abdomen & Pelvis", "Prostate",
            "Musculoskeletal", "Vascular Calcifications"
          ]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      File_Number: fileName,
      ...result
    };
  } catch (error: any) {
    // Check for rate limit error (429)
    const errorMsg = error?.message || "";
    const isRateLimit = errorMsg.includes("429") || error?.status === "RESOURCE_EXHAUSTED" || error?.code === 429;
    
    if (isRateLimit && retryCount < MAX_RETRIES) {
      const delay = Math.pow(2, retryCount) * 2000 + Math.random() * 1000;
      console.warn(`Rate limit hit. Retrying in ${Math.round(delay)}ms... (Attempt ${retryCount + 1}/${MAX_RETRIES})`);
      await sleep(delay);
      return extractWithGemini(text, fileName, retryCount + 1);
    }
    
    console.error("Gemini extraction failed:", error);
    throw error;
  }
}
