// PSMA PET/CT NLP Extractor - Client-side SPA
import React, { useState, useEffect, createContext, useContext } from 'react';
import { FileText, Upload, Download, Activity, FileCheck, Layers, Database, BarChart3, FolderOpen, Trash2, AlertTriangle, Search } from 'lucide-react';
import { extractLogic, type ExtractedData } from './lib/extractor';
import { extractWithGemini } from './lib/gemini';
import { cn, downloadCSV } from './lib/utils';
import { parseFile } from './lib/fileParser';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';

// --- Types ---
interface StoredExtraction extends ExtractedData {
  id: string;
  created_at: string;
}

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorInfo: string | null;
}

class ErrorBoundary extends React.Component<any, any> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, errorInfo: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorInfo: error.message };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-4">
          <div className="max-w-md w-full bg-[var(--surface)] brutal-border brutal-shadow p-8 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-8 h-8" />
              <h1 className="text-2xl font-serif italic">Application Error</h1>
            </div>
            <p className="font-mono text-sm opacity-70">Something went wrong. Please try refreshing the page or contact support if the issue persists.</p>
            {this.state.errorInfo && (
              <pre className="p-4 bg-[var(--bg)] brutal-border font-mono text-[10px] overflow-auto max-h-40">
                {this.state.errorInfo}
              </pre>
            )}
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-2 bg-[var(--ink)] text-[var(--surface)] font-mono uppercase tracking-wider brutal-border brutal-shadow brutal-btn"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Main App ---
export default function App() {
  const [activeTab, setActiveTab] = useState<'single' | 'batch' | 'database' | 'dashboard'>('single');
  const [localData, setLocalData] = useState<StoredExtraction[]>([]);

  // Load data from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('psma_extractions');
    if (saved) {
      try {
        setLocalData(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse local storage", e);
      }
    }
  }, []);

  // Save to localStorage whenever localData changes
  const saveToLocal = (newData: StoredExtraction[]) => {
    setLocalData(newData);
    localStorage.setItem('psma_extractions', JSON.stringify(newData));
  };

  const addExtractions = (newItems: ExtractedData[]) => {
    const timestamped = newItems.map(item => ({
      ...item,
      id: Math.random().toString(36).substr(2, 9),
      created_at: new Date().toISOString()
    }));
    saveToLocal([...timestamped, ...localData]);
  };

  const deleteExtraction = (id: string) => {
    saveToLocal(localData.filter(item => item.id !== id));
  };

  const clearAllData = () => {
    if (window.confirm("Are you sure you want to clear all stored data?")) {
      saveToLocal([]);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b brutal-border bg-[var(--surface)] sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[var(--ink)] text-[var(--surface)] flex items-center justify-center brutal-shadow-sm">
              <Database className="w-4 h-4" />
            </div>
            <h1 className="font-serif italic text-xl tracking-tight font-medium">
              PET/CT Extractor
            </h1>
          </div>
          
          <div className="hidden md:flex p-1 bg-[var(--bg)] brutal-border brutal-shadow-sm overflow-x-auto">
            <TabButton active={activeTab === 'single'} onClick={() => setActiveTab('single')}>Single</TabButton>
            <TabButton active={activeTab === 'batch'} onClick={() => setActiveTab('batch')}>Batch</TabButton>
            <TabButton active={activeTab === 'database'} onClick={() => setActiveTab('database')}>History</TabButton>
            <TabButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')}>Dashboard</TabButton>
          </div>

          <div className="flex items-center gap-2 px-3 py-1 bg-[var(--bg)] brutal-border">
            <Search className="w-3 h-3" />
            <span className="font-mono text-[10px] uppercase">Local Mode</span>
          </div>
        </div>
        
        {/* Mobile Nav */}
        <div className="md:hidden flex p-1 bg-[var(--bg)] border-t brutal-border overflow-x-auto">
          <TabButton active={activeTab === 'single'} onClick={() => setActiveTab('single')}>Single</TabButton>
          <TabButton active={activeTab === 'batch'} onClick={() => setActiveTab('batch')}>Batch</TabButton>
          <TabButton active={activeTab === 'database'} onClick={() => setActiveTab('database')}>History</TabButton>
          <TabButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')}>Dashboard</TabButton>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ErrorBoundary>
          {activeTab === 'single' && <SingleReport onSave={(data) => addExtractions([data])} />}
          {activeTab === 'batch' && <BatchProcessing onSave={addExtractions} />}
          {activeTab === 'database' && <DatabaseView data={localData} onDelete={deleteExtraction} onClearAll={clearAllData} />}
          {activeTab === 'dashboard' && <Dashboard data={localData} />}
        </ErrorBoundary>
      </main>
    </div>
  );
}

function TabButton({ children, active, onClick }: { children: React.ReactNode, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3 sm:px-4 py-1 text-[10px] sm:text-xs font-mono uppercase tracking-wider transition-colors whitespace-nowrap",
        active 
          ? "bg-[var(--ink)] text-[var(--surface)]" 
          : "text-[var(--ink)] hover:bg-[var(--surface)]"
      )}
    >
      {children}
    </button>
  );
}


function SingleReport({ onSave }: { onSave: (data: ExtractedData) => void }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('Manual Input');
  const [results, setResults] = useState<ExtractedData | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsParsing(true);
    try {
      const content = await parseFile(file);
      setText(content);
    } catch (err) {
      console.error(err);
      alert("Error parsing file. Please ensure it is a valid .txt, .pdf, or .docx file.");
    } finally {
      setIsParsing(false);
    }
  };

  const handleExtract = async () => {
    if (!text.trim()) return;
    setIsExtracting(true);
    try {
      // Try Gemini first
      const extracted = await extractWithGemini(text, fileName);
      setResults(extracted);
    } catch (err) {
      console.error("Gemini failed, falling back to local logic", err);
      const extracted = extractLogic(text, fileName);
      setResults(extracted);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSave = () => {
    if (!results) return;
    setIsSaving(true);
    try {
      onSave(results);
      alert("Saved to history successfully!");
    } catch (err) {
      console.error("Save error:", err);
      alert("Failed to save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-serif italic">Input Report</h2>
          <div>
            <input
              type="file"
              id="single-file-upload"
              accept=".txt,.pdf,.docx"
              className="hidden"
              onChange={handleFileUpload}
            />
            <label
              htmlFor="single-file-upload"
              className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
            >
              <Upload className="w-4 h-4" />
              Upload File
            </label>
          </div>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={isParsing ? "Parsing file..." : "Paste PET/CT report text here or upload a file (.txt, .pdf, .docx)..."}
          disabled={isParsing || isExtracting}
          className="w-full h-[500px] p-4 text-sm font-mono bg-[var(--surface)] brutal-border brutal-shadow focus:outline-none focus:ring-2 focus:ring-[var(--ink)] resize-none disabled:opacity-50"
        />
        <button
          onClick={handleExtract}
          disabled={!text.trim() || isParsing || isExtracting}
          className="w-full py-3 px-4 bg-[var(--ink)] text-[var(--surface)] font-mono uppercase tracking-widest brutal-border brutal-shadow brutal-btn flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExtracting ? (
            <>
              <Activity className="w-5 h-5 animate-spin" />
              Extracting with AI...
            </>
          ) : (
            <>
              <FileCheck className="w-5 h-5" />
              Extract Data
            </>
          )}
        </button>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-serif italic">Extracted Results</h2>
          <div className="flex gap-2">
            {results && (
              <>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
                >
                  <Database className="w-4 h-4" />
                  {isSaving ? "Saving..." : "Save to DB"}
                </button>
                <button
                  onClick={() => downloadCSV([results], `${fileName}_extracted.csv`)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
                >
                  <Download className="w-4 h-4" />
                  Export CSV
                </button>
              </>
            )}
          </div>
        </div>
        
        {results ? (
          <div className="bg-[var(--surface)] brutal-border brutal-shadow overflow-hidden">
            <div className="px-4 py-2 border-b brutal-border bg-[var(--bg)] flex justify-between items-center">
              <span className="font-mono text-xs uppercase tracking-wider">File: {results.File_Number}</span>
            </div>
            
            <div className="section-header">Patient Metadata</div>
            <div className="flex flex-col">
              <ResultItem label="Age" value={results.Age} />
              <ResultItem label="PSA" value={results.PSA} />
              <ResultItem label="Gleason Pattern" value={results.Gleason_Pattern} />
              <ResultItem label="Gleason Sum" value={results.Gleason_Sum} />
              <ResultItem label="Grade Group" value={results.Grade_Group} />
            </div>
            
            <div className="section-header">Anatomical Findings</div>
            <div className="flex flex-col">
              <ResultItem label="Head & Neck" value={results["Head & Neck"]} />
              <ResultItem label="Thorax" value={results.Thorax} />
              <ResultItem label="Lungs" value={results.Lungs} />
              <ResultItem label="Abdomen & Pelvis" value={results["Abdomen & Pelvis"]} />
              <ResultItem label="Prostate" value={results.Prostate} />
              <ResultItem label="Musculoskeletal" value={results.Musculoskeletal} />
              <ResultItem label="Vascular Calc." value={results["Vascular Calcifications"]} />
            </div>
          </div>
        ) : (
          <div className="h-[500px] brutal-border brutal-shadow flex flex-col items-center justify-center text-[var(--ink)] bg-[var(--surface)] opacity-70">
            <Layers className="w-12 h-12 mb-4 opacity-50" />
            <p className="font-mono text-sm uppercase tracking-widest">Awaiting Input</p>
          </div>
        )}
      </div>
    </div>
  );
}

function BatchProcessing({ onSave }: { onSave: (data: ExtractedData[]) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<ExtractedData[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files) as File[];
      // Filter for supported extensions
      const supportedFiles = selectedFiles.filter(f => {
        const ext = f.name.split('.').pop()?.toLowerCase();
        return ['txt', 'pdf', 'docx'].includes(ext || '');
      });
      setFiles(prev => [...prev, ...supportedFiles]);
      setResults([]); // Reset results on new selection
      setProgress(0);
    }
  };

  const processFiles = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setProgress(0);
    
    const newResults: ExtractedData[] = [];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const text = await parseFile(file);
        let extracted: ExtractedData;
        try {
          extracted = await extractWithGemini(text, file.name);
        } catch (geminiErr) {
          console.warn("Gemini failed for batch file, falling back", geminiErr);
          extracted = extractLogic(text, file.name);
        }
        newResults.push(extracted);
        
        // Small delay between files to avoid hitting rate limits too quickly
        if (i < files.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (err) {
        console.error(`Failed to process ${file.name}`, err);
        const errorResult = extractLogic("", file.name);
        errorResult.Age = "ERROR";
        newResults.push(errorResult);
      }
      setProgress(Math.round(((i + 1) / files.length) * 100));
    }
    
    setResults(newResults);
    setIsProcessing(false);
  };

  const handleBatchSave = () => {
    if (results.length === 0) return;
    setIsProcessing(true);
    try {
      onSave(results);
      alert(`Saved ${results.length} records to history successfully!`);
    } catch (err) {
      console.error("Batch save error:", err);
      alert("Failed to save batch. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-[var(--surface)] p-6 brutal-border brutal-shadow">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-serif italic">Batch Upload</h2>
            <p className="font-mono text-xs uppercase tracking-wider mt-2 opacity-70">Select multiple files or entire folders (.txt, .pdf, .docx)</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              id="batch-file-upload"
              accept=".txt,.pdf,.docx"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
            <label
              htmlFor="batch-file-upload"
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
            >
              <FileText className="w-4 h-4" />
              Select Files
            </label>

            <input
              type="file"
              id="batch-folder-upload"
              {...{ webkitdirectory: "", directory: "" } as any}
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
            <label
              htmlFor="batch-folder-upload"
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
            >
              <FolderOpen className="w-4 h-4" />
              Select Folders
            </label>
            
            <button
              onClick={processFiles}
              disabled={files.length === 0 || isProcessing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase tracking-wider bg-[var(--ink)] text-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <span className="animate-pulse">Processing... {progress}%</span>
              ) : (
                <>
                  <Activity className="w-4 h-4" />
                  Process {files.length > 0 ? `(${files.length})` : ''}
                </>
              )}
            </button>
            
            {files.length > 0 && (
              <button
                onClick={() => { setFiles([]); setResults([]); setProgress(0); }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase tracking-wider bg-red-100 text-red-700 brutal-border brutal-shadow-sm brutal-btn"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        
        {files.length > 0 && results.length === 0 && !isProcessing && (
          <div className="mt-6 p-3 bg-[var(--bg)] brutal-border font-mono text-xs uppercase tracking-wider">
            {files.length} file(s) selected. Ready to process.
          </div>
        )}
      </div>

      {results.length > 0 && (
        <div className="bg-[var(--surface)] brutal-border brutal-shadow overflow-hidden flex flex-col">
          <div className="p-4 border-b brutal-border flex items-center justify-between bg-[var(--bg)]">
            <h3 className="font-serif italic text-lg">Results ({results.length})</h3>
            <div className="flex gap-2">
              <button
                onClick={handleBatchSave}
                disabled={isProcessing}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
              >
                <Database className="w-4 h-4" />
                Save All to DB
              </button>
              <button
                onClick={() => downloadCSV(results, 'batch_extracted_data.csv')}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-[var(--surface)] brutal-border brutal-shadow-sm brutal-btn"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="text-xs font-mono uppercase tracking-wider bg-[var(--line)] text-[var(--surface)]">
                <tr>
                  <th className="px-4 py-3 font-normal whitespace-nowrap border-r border-white/20">File</th>
                  <th className="px-4 py-3 font-normal border-r border-white/20">Age</th>
                  <th className="px-4 py-3 font-normal border-r border-white/20">PSA</th>
                  <th className="px-4 py-3 font-normal whitespace-nowrap border-r border-white/20">Gleason Sum</th>
                  <th className="px-4 py-3 font-normal whitespace-nowrap border-r border-white/20">Grade Group</th>
                  <th className="px-4 py-3 font-normal whitespace-nowrap border-r border-white/20">Prostate</th>
                  <th className="px-4 py-3 font-normal whitespace-nowrap">Musculoskeletal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {results.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[var(--ink)] hover:text-[var(--surface)] transition-colors group">
                    <td className="px-4 py-3 font-mono text-xs truncate max-w-[150px] border-r border-[var(--line)] group-hover:border-white/20" title={row.File_Number}>
                      {row.File_Number}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.Age}</td>
                    <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.PSA}</td>
                    <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.Gleason_Sum}</td>
                    <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.Grade_Group}</td>
                    <td className="px-4 py-3 border-r border-[var(--line)] group-hover:border-white/20">
                      <StatusBadge status={row.Prostate} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.Musculoskeletal} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function ResultItem({ label, value }: { label: string, value: string }) {
  const isFinding = ["None", "Positive", "Equivocal"].includes(value);
  
  return (
    <div className="data-row">
      <span className="col-header">{label}</span>
      <div className="data-value">
        {isFinding ? (
          <StatusBadge status={value} />
        ) : (
          <span>{value}</span>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn(
      "status-badge",
      status === "Positive" && "border-red-500 text-red-600 bg-red-50",
      status === "None" && "border-emerald-500 text-emerald-600 bg-emerald-50",
      status === "Equivocal" && "border-amber-500 text-amber-600 bg-amber-50",
      status === "N/A" && "border-gray-400 text-gray-500 bg-gray-50",
      status === "ERROR" && "border-red-600 text-white bg-red-600"
    )}>
      {status}
    </span>
  );
}

function DatabaseView({ data, onDelete, onClearAll }: { data: StoredExtraction[], onDelete: (id: string) => void, onClearAll: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-serif italic">Extraction History</h2>
        <div className="flex items-center gap-4">
          <div className="text-xs font-mono uppercase tracking-wider opacity-60">
            {data.length} records found
          </div>
          {data.length > 0 && (
            <button
              onClick={onClearAll}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-red-100 text-red-700 brutal-border brutal-shadow-sm brutal-btn"
            >
              <AlertTriangle className="w-4 h-4" />
              Clear All
            </button>
          )}
        </div>
      </div>

      <div className="bg-[var(--surface)] brutal-border brutal-shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="text-xs font-mono uppercase tracking-wider bg-[var(--line)] text-[var(--surface)]">
              <tr>
                <th className="px-4 py-3 font-normal border-r border-white/20">Date</th>
                <th className="px-4 py-3 font-normal border-r border-white/20">File</th>
                <th className="px-4 py-3 font-normal border-r border-white/20">Age</th>
                <th className="px-4 py-3 font-normal border-r border-white/20">PSA</th>
                <th className="px-4 py-3 font-normal border-r border-white/20">Gleason</th>
                <th className="px-4 py-3 font-normal border-r border-white/20">Prostate</th>
                <th className="px-4 py-3 font-normal border-r border-white/20">Skeletal</th>
                <th className="px-4 py-3 font-normal text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {data.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--ink)] hover:text-[var(--surface)] transition-colors group">
                  <td className="px-4 py-3 font-mono text-[10px] border-r border-[var(--line)] group-hover:border-white/20">
                    {new Date(row.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs truncate max-w-[120px] border-r border-[var(--line)] group-hover:border-white/20" title={row.File_Number}>
                    {row.File_Number}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.Age}</td>
                  <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.PSA}</td>
                  <td className="px-4 py-3 font-mono text-xs border-r border-[var(--line)] group-hover:border-white/20">{row.Gleason_Sum}</td>
                  <td className="px-4 py-3 border-r border-[var(--line)] group-hover:border-white/20">
                    <StatusBadge status={row.Prostate} />
                  </td>
                  <td className="px-4 py-3 border-r border-[var(--line)] group-hover:border-white/20">
                    <StatusBadge status={row.Musculoskeletal} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => onDelete(row.id)}
                      className="p-1 hover:text-red-500 transition-colors"
                      title="Delete Record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center font-mono text-xs uppercase opacity-40">
                    No records in history
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ data }: { data: StoredExtraction[] }) {
  if (data.length === 0) {
    return (
      <div className="bg-[var(--surface)] p-12 brutal-border brutal-shadow text-center space-y-4">
        <BarChart3 className="w-12 h-12 mx-auto opacity-20" />
        <p className="font-mono text-xs uppercase tracking-widest opacity-40">No data available for analytics</p>
      </div>
    );
  }

  // Aggregations
  const prostateStats = [
    { name: 'Positive', value: data.filter(r => r.Prostate === 'Positive').length },
    { name: 'None', value: data.filter(r => r.Prostate === 'None').length },
    { name: 'Equivocal', value: data.filter(r => r.Prostate === 'Equivocal').length },
  ];

  const boneStats = [
    { name: 'Positive', value: data.filter(r => r.Musculoskeletal === 'Positive').length },
    { name: 'None', value: data.filter(r => r.Musculoskeletal === 'None').length },
    { name: 'Equivocal', value: data.filter(r => r.Musculoskeletal === 'Equivocal').length },
  ];

  const gradeGroupStats = [
    { name: 'GG 1', value: data.filter(r => r.Grade_Group === '1').length },
    { name: 'GG 2', value: data.filter(r => r.Grade_Group === '2').length },
    { name: 'GG 3', value: data.filter(r => r.Grade_Group === '3').length },
    { name: 'GG 4', value: data.filter(r => r.Grade_Group === '4').length },
    { name: 'GG 5', value: data.filter(r => r.Grade_Group === '5').length },
  ].filter(s => s.value > 0);

  const psaData = data
    .map(r => ({ psa: parseFloat(r.PSA), file: r.File_Number }))
    .filter(r => !isNaN(r.psa))
    .sort((a, b) => a.psa - b.psa);

  const COLORS = ['#ef4444', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6'];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Total Records" value={data.length} icon={<Database className="w-5 h-5" />} />
        <StatCard label="Positive Prostate" value={prostateStats[0].value} icon={<Activity className="w-5 h-5" />} />
        <StatCard label="Positive Skeletal" value={boneStats[0].value} icon={<Activity className="w-5 h-5" />} />
        <StatCard label="Avg PSA" value={psaData.length > 0 ? (psaData.reduce((acc, curr) => acc + curr.psa, 0) / psaData.length).toFixed(2) : 'N/A'} icon={<BarChart3 className="w-5 h-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[var(--surface)] p-6 brutal-border brutal-shadow">
          <h3 className="font-serif italic text-xl mb-6 flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Anatomical Findings
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { name: 'Prostate', ...Object.fromEntries(prostateStats.map(s => [s.name, s.value])) },
                { name: 'Skeletal', ...Object.fromEntries(boneStats.map(s => [s.name, s.value])) },
              ]}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ccc" />
                <XAxis dataKey="name" axisLine={{ stroke: '#000000' }} tickLine={false} />
                <YAxis axisLine={{ stroke: '#000000' }} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #000000', borderRadius: '0' }}
                  cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }}
                />
                <Legend />
                <Bar dataKey="Positive" fill="#ef4444" />
                <Bar dataKey="None" fill="#10b981" />
                <Bar dataKey="Equivocal" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[var(--surface)] p-6 brutal-border brutal-shadow">
          <h3 className="font-serif italic text-xl mb-6">Grade Group Distribution</h3>
          <div className="h-[300px] flex items-center justify-center">
            {gradeGroupStats.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={gradeGroupStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {gradeGroupStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #000000', borderRadius: '0' }}
                  />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center font-mono text-xs opacity-50">No Grade Group data available</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[var(--surface)] p-6 brutal-border brutal-shadow">
          <h3 className="font-serif italic text-xl mb-6">PSA Levels (Top 15)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={psaData.slice(-15)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ccc" />
                <XAxis dataKey="file" hide />
                <YAxis axisLine={{ stroke: '#000000' }} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #000000', borderRadius: '0' }}
                  labelFormatter={(val) => `File: ${val}`}
                />
                <Bar dataKey="psa" fill="#000000" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[var(--surface)] p-6 brutal-border brutal-shadow">
          <h3 className="font-serif italic text-xl mb-6">Findings Summary</h3>
          <div className="space-y-4">
            <FindingSummaryRow label="Prostate Positive" count={prostateStats[0].value} total={data.length} color="bg-red-500" />
            <FindingSummaryRow label="Skeletal Positive" count={boneStats[0].value} total={data.length} color="bg-red-500" />
            <FindingSummaryRow label="Equivocal Findings" count={prostateStats[2].value + boneStats[2].value} total={data.length * 2} color="bg-amber-500" />
          </div>
        </div>
      </div>
    </div>
  );
}

function FindingSummaryRow({ label, count, total, color }: { label: string, count: number, total: number, color: string }) {
  const percentage = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs font-mono uppercase tracking-wider">
        <span>{label}</span>
        <span>{count} / {total} ({percentage.toFixed(1)}%)</span>
      </div>
      <div className="h-2 bg-[var(--bg)] brutal-border overflow-hidden">
        <div className={cn("h-full transition-all duration-500", color)} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string, value: string | number, icon: React.ReactNode }) {
  return (
    <div className="bg-[var(--surface)] p-4 brutal-border brutal-shadow flex items-center justify-between">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-widest opacity-60 mb-1">{label}</p>
        <p className="text-3xl font-serif italic">{value}</p>
      </div>
      <div className="w-10 h-10 bg-[var(--bg)] brutal-border flex items-center justify-center">
        {icon}
      </div>
    </div>
  );
}
