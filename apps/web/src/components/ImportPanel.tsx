import { useState, type ChangeEvent, type FormEvent } from "react";
import { Download, FileSpreadsheet, Receipt, Upload } from "lucide-react";

interface ImportPanelProps {
  onImportCsv: (formData: FormData) => Promise<{ imported: number; skipped: number; totalRows: number }>;
  onScanOcr: (formData: FormData) => Promise<{
    filename: string;
    lines: string[];
    extracted: {
      amount: number;
      currency: string;
      date: string;
      description: string;
      suggestedCategory: string;
    };
  }>;
  onSaveOcrTransaction: (payload: {
    amount: number;
    type: "EXPENSE" | "INCOME";
    currency: string;
    date: string;
    description: string;
    source: "ocr";
  }) => Promise<void>;
}

export function ImportPanel({ onImportCsv, onScanOcr, onSaveOcrTransaction }: ImportPanelProps) {
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [dateCol, setDateCol] = useState("date");
  const [descCol, setDescCol] = useState("description");
  const [amountCol, setAmountCol] = useState("amount");
  const [csvResult, setCsvResult] = useState("");
  const [csvLoading, setCsvLoading] = useState(false);

  const [ocrResult, setOcrResult] = useState<{
    filename: string;
    lines: string[];
    extracted: {
      amount: number;
      currency: string;
      date: string;
      description: string;
      suggestedCategory: string;
    };
  } | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrSaved, setOcrSaved] = useState("");

  async function handleCsvSubmit(e: FormEvent) {
    e.preventDefault();
    if (!csvFile) return;
    setCsvLoading(true);
    setCsvResult("");
    try {
      const fd = new FormData();
      fd.append("file", csvFile);
      fd.append("dateCol", dateCol);
      fd.append("descCol", descCol);
      fd.append("amountCol", amountCol);
      const res = await onImportCsv(fd);
      setCsvResult(`Imported ${res.imported} of ${res.totalRows} rows (${res.skipped} skipped).`);
      setCsvFile(null);
    } finally {
      setCsvLoading(false);
    }
  }

  function downloadSampleCsv() {
    const sample = [
      "date,description,amount,currency,type",
      "2026-12-01,Monthly Salary,85000,INR,INCOME",
      "2026-12-01,Uber Airport Ride,480,INR,EXPENSE",
      "2026-12-02,Zomato Dinner,640,INR,EXPENSE",
      "2026-12-02,Netflix Subscription,15.99,USD,EXPENSE",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sample-bank-statement.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleOcrUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setOcrSaved("");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await onScanOcr(fd);
      setOcrResult(res);
    } finally {
      setOcrLoading(false);
    }
  }

  async function saveExtractedReceipt() {
    if (!ocrResult) return;
    await onSaveOcrTransaction({
      amount: ocrResult.extracted.amount,
      type: "EXPENSE",
      currency: ocrResult.extracted.currency,
      date: ocrResult.extracted.date,
      description: ocrResult.extracted.description,
      source: "ocr",
    });
    setOcrSaved("Receipt transaction saved and auto-categorized.");
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">CSV Bank Statement Import</h3>
              <p className="text-xs text-slate-500">Map columns & auto-categorize in bulk</p>
            </div>
          </div>
          <button type="button" onClick={downloadSampleCsv} className="btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Sample CSV
          </button>
        </div>

        <form onSubmit={handleCsvSubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Date Column</label>
              <input className="input" value={dateCol} onChange={(e) => setDateCol(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Desc Column</label>
              <input className="input" value={descCol} onChange={(e) => setDescCol(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Amount Column</label>
              <input className="input" value={amountCol} onChange={(e) => setAmountCol(e.target.value)} />
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center transition hover:border-emerald-400">
            <Upload className="mb-2 h-6 w-6 text-slate-400" />
            <span className="text-sm font-medium text-slate-700">
              {csvFile ? csvFile.name : "Choose a .csv statement file"}
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
            />
          </label>

          {csvResult && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              {csvResult}
            </p>
          )}

          <button type="submit" disabled={!csvFile || csvLoading} className="btn-primary w-full">
            {csvLoading ? "Importing..." : "Import CSV Rows"}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="mb-4 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">Receipt OCR Scanner (Stub)</h3>
            <p className="text-xs text-slate-500">Upload a receipt image to extract line items</p>
          </div>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center transition hover:border-indigo-400">
          <Upload className="mb-2 h-6 w-6 text-slate-400" />
          <span className="text-sm font-medium text-slate-700">
            {ocrLoading ? "Scanning receipt..." : "Upload receipt image (.png, .jpg)"}
          </span>
          <input type="file" accept="image/*" className="hidden" onChange={handleOcrUpload} />
        </label>

        {ocrResult && (
          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase text-slate-500">
              Extracted Lines ({ocrResult.filename})
            </div>
            <ul className="space-y-1 font-mono text-xs text-slate-700">
              {ocrResult.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <div className="text-xs text-slate-600">
                Suggested: <strong>{ocrResult.extracted.description}</strong> (
                {ocrResult.extracted.amount} {ocrResult.extracted.currency})
              </div>
              <button type="button" onClick={saveExtractedReceipt} className="btn-primary text-xs">
                Save Expense
              </button>
            </div>
            {ocrSaved && <p className="text-xs font-medium text-emerald-700">{ocrSaved}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
