// PSMA PET/CT NLP Extractor - Utils
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ExtractedData } from "./extractor";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function downloadCSV(results: ExtractedData[], filename: string = 'extracted_data.csv') {
  if (results.length === 0) return;
  const headers = Object.keys(results[0]) as (keyof ExtractedData)[];
  const csvRows = [
    headers.join(','),
    ...results.map(row => headers.map(header => `"${(row[header] || '').toString().replace(/"/g, '""')}"`).join(','))
  ];
  const csvString = csvRows.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
