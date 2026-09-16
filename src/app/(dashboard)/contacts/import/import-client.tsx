'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Download,
  ArrowRight,
  RefreshCw,
  SlidersHorizontal,
  FileDown,
  Loader2,
} from 'lucide-react';
import Papa from 'papaparse';
import {
  DEFAULT_COLD_CALLING_MAPPING,
  DEFAULT_PROCUCEV_MAPPING,
  ColumnMapping,
  ImportExecutionSummary,
} from '@/lib/ingest/types';
import { uploadAndProcessCsvAction } from '@/app/actions/contact-actions';
import Link from 'next/link';

export function ImportClient() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fileName, setFileName] = useState<string>('');
  const [csvRawText, setCsvRawText] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>(DEFAULT_COLD_CALLING_MAPPING);
  const [duplicateStrategy, setDuplicateStrategy] = useState<'skip' | 'update' | 'flag_for_review'>('skip');
  const [isProcessing, startTransition] = useTransition();
  const [importSummary, setImportSummary] = useState<ImportExecutionSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // File selection and parsing first 20 rows
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvRawText(text);

      Papa.parse<Record<string, string>>(text, {
        header: true,
        preview: 20,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.meta.fields) {
            const f = results.meta.fields;
            setHeaders(f);

            // Auto-detect mappings based on header matching
            const autoMapping: ColumnMapping = {
              name: f.find((h) => /^name$/i.test(h.trim()) || /full.*name/i.test(h)) || '',
              firstName: f.find((h) => /first.*name|fname/i.test(h)) || '',
              lastName: f.find((h) => /last.*name|lname/i.test(h)) || '',
              title: f.find((h) => /title|designation|role/i.test(h)) || '',
              phone: f.find((h) => /^mobile$/i.test(h.trim()) || /phone|cell/i.test(h)) || f[0] || 'MOBILE',
              email: f.find((h) => /email|mail/i.test(h)) || '',
              companyName: f.find((h) => /company|firm|org|business/i.test(h)) || '',
              products: f.find((h) => /products?|commodit(y|ies)|items?/i.test(h)) || '',
              city: f.find((h) => /city|location/i.test(h)) || '',
              state: f.find((h) => /state|region/i.test(h)) || '',
              industry: f.find((h) => /industry|sector/i.test(h)) || '',
              lastCallDate: f.find((h) => /last.*call.*date|call.*date/i.test(h)) || '',
              followUpDate: f.find((h) => /follow.*up.*date|next.*call/i.test(h)) || '',
              timeSlot: f.find((h) => /time.*slot|slot/i.test(h)) || '',
              connectedStatus: f.find((h) => /connected(\/not)?|call.*status/i.test(h)) || '',
              registeredAs: f.find((h) => /register?ation.*status|platform.*reg/i.test(h)) || '',
              registrationDate: f.find((h) => /reg(ister(ed|ation)?)?.*date/i.test(h)) || '',
              rfqStatus: f.find((h) => /^rfq.*status/i.test(h)) || '',
              rfqCount: f.find((h) => /total.*rfqs?.*raised|rfq.*count/i.test(h)) || '',
              rfqDate: f.find((h) => /rfq.*date/i.test(h)) || '',
              quotationDate: f.find((h) => /quot(e|ation)?.*date/i.test(h)) || '',
              quotedRfqRef: f.find((h) => /quot(ed|ation)?.*(rfq|ref)/i.test(h)) || '',
              response: f.find((h) => /response|disposition|outcome/i.test(h)) || '',
              remarks: f.find((h) => /remarks|detailed.*note|notes?/i.test(h)) || '',
            };

            // If neither name nor firstName found, fallback to first field
            if (!autoMapping.name && !autoMapping.firstName) {
              autoMapping.name = f[0] || 'Name';
            }

            setMapping(autoMapping);
          }
          setPreviewRows(results.data);
          setStep(2);
        },
      });
    };

    reader.readAsText(file);
  };

  // Sample CSV generator with full 18 columns for testing
  const handleLoadSampleCsv = () => {
    const sampleCsv = `Name,Title,Company Name,MOBILE,Email,Products,City,State,Industry,Last Call Date,Follow-up Date,Time Slot,Connected/Not,Registeration Status,RFQ Status,Total RFQs raised,Response,Remarks
Rajesh Sharma,Procurement Head,Tata Engineering Works Pvt Ltd,09820011223,rajesh.sharma@tataengineering.com,MS Plates & TMT Bars,Pune,Maharashtra,Heavy Machinery,2026-09-10,2026-09-12,11:00 AM - 12:00 PM,Connected,Registered,RFQ Raised,2,Interested,Customer interested in 50MT MS Plates. Sent specification sheet.
Vikram Patel,Managing Director,Gujarat Polymers & Plastics LLP,+91 9820044556,vikram@gujaratplastics.in,HDPE Granules,Surat,Gujarat,Polymers,2026-09-09,2026-09-11,02:00 PM - 03:00 PM,Connected,Not Registered,Not Raised RFQ,0,Interested,Needs help with platform registration and GST verification.
Amit Verma,Purchasing Manager,Delhi CNC Tooling Solutions,9820077889,amit.verma@delhicnc.co.in,Carbide End Mills,Faridabad,Haryana,CNC Machining,2026-09-10,2026-09-11,03:00 PM - 04:00 PM,Not Connected,Not Registered,Not Raised RFQ,0,Not Interested,Ringing no response. In callback loop.
Sunita Rao,Director,Chennai Fasteners Limited,9820099001,sunita@chennaifasteners.com,Stainless Steel Fasteners,Chennai,Tamil Nadu,Fasteners,2026-09-08,2026-09-15,10:00 AM - 11:00 AM,Connected,Registered,Not Raised RFQ,0,Not Interested,Already satisfied with current tier-1 supplier. Keep in touch next quarter.`;

    setFileName('cold_calling_leads_sample.csv');
    setCsvRawText(sampleCsv);

    Papa.parse<Record<string, string>>(sampleCsv, {
      header: true,
      preview: 20,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.meta.fields) {
          setHeaders(results.meta.fields);
          setMapping(DEFAULT_COLD_CALLING_MAPPING);
        }
        setPreviewRows(results.data);
        setStep(2);
      },
    });
  };

  // Execute ingestion stream
  const handleRunImport = () => {
    setErrorMessage(null);
    setStep(3);
    startTransition(async () => {
      try {
        const result = await uploadAndProcessCsvAction(csvRawText, mapping, duplicateStrategy);
        if (result.success && result.summary) {
          setImportSummary(result.summary);
          setStep(4);
        } else {
          setErrorMessage(result.error || 'Failed to process import.');
          setStep(2);
        }
      } catch (err: any) {
        console.error('Import execution error:', err);
        setErrorMessage(
          err?.message?.includes('data transfer quota') || err?.code === '53000'
            ? 'Database Quota Exceeded: Your Neon PostgreSQL project has exceeded its data transfer quota. Please upgrade your Neon plan or increase data transfer limits.'
            : (err?.message || 'An unexpected error occurred during ingestion.')
        );
        setStep(2);
      }
    });
  };

  // Download error report CSV
  const handleDownloadErrorReport = () => {
    if (!importSummary?.errorReportCsv) return;
    const blob = new Blob([importSummary.errorReportCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `import_errors_${importSummary.batchId.slice(0, 8)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-3 w-full">
      {/* Step Progress Tracker */}
      <div className="grid grid-cols-4 gap-2 text-center text-xs font-medium">
        <div className={`p-2 rounded-lg border ${step === 1 ? 'border-[#003882] dark:border-[#00D2FF] bg-[#003882]/10 dark:bg-[#003882]/30 text-[#003882] dark:text-[#00D2FF] font-bold' : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'}`}>
          1. Upload File
        </div>
        <div className={`p-2 rounded-lg border ${step === 2 ? 'border-[#003882] dark:border-[#00D2FF] bg-[#003882]/10 dark:bg-[#003882]/30 text-[#003882] dark:text-[#00D2FF] font-bold' : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'}`}>
          2. Map Columns
        </div>
        <div className={`p-2 rounded-lg border ${step === 3 ? 'border-[#FF4D00] bg-[#FF4D00]/10 text-[#FF4D00] font-bold' : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'}`}>
          3. Process & Dedupe
        </div>
        <div className={`p-2 rounded-lg border ${step === 4 ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold' : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'}`}>
          4. Complete & Audit
        </div>
      </div>

      {/* STEP 1: Upload File */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Upload B2B Contacts File</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-10 text-center space-y-4 hover:border-blue-500 transition-colors">
              <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 mx-auto flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Select CSV or XLSX file from your computer
                </p>
              </div>

              <div className="flex items-center justify-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Choose File
                  <input
                    type="file"
                    accept=".csv, .xlsx, .xls"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLoadSampleCsv}
                  className="text-xs"
                >
                  Load Sample B2B Leads
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Map Columns & Deduplication Strategy */}
      {step === 2 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Map Columns & Ingestion Rules</CardTitle>
            <Button variant="outline" size="sm" onClick={() => setStep(1)}>
              Back
            </Button>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Error Notification Banner */}
            {errorMessage && (
              <div className="p-4 rounded-xl border border-red-300 dark:border-red-900/80 bg-red-50/90 dark:bg-red-950/40 text-red-900 dark:text-red-200 flex items-start gap-3 shadow-sm">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <strong className="text-xs font-semibold text-red-900 dark:text-red-200 block">
                    Import Execution Failed
                  </strong>
                  <p className="text-xs text-red-800 dark:text-red-300 leading-relaxed">
                    {errorMessage}
                  </p>
                </div>
              </div>
            )}

            {/* Deduplication Strategy Picker */}
            <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 space-y-2">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                Duplicate Matching Behavior:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className={`p-2.5 rounded border text-xs cursor-pointer flex items-center justify-between ${duplicateStrategy === 'skip' ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30' : 'border-zinc-200 dark:border-zinc-700'}`}>
                  <div>
                    <strong className="block">Skip Duplicate</strong>
                    <span className="text-[11px] text-zinc-500">Keep existing record untouched</span>
                  </div>
                  <input
                    type="radio"
                    name="strategy"
                    checked={duplicateStrategy === 'skip'}
                    onChange={() => setDuplicateStrategy('skip')}
                    className="ml-2"
                  />
                </label>

                <label className={`p-2.5 rounded border text-xs cursor-pointer flex items-center justify-between ${duplicateStrategy === 'update' ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30' : 'border-zinc-200 dark:border-zinc-700'}`}>
                  <div>
                    <strong className="block">Update Existing</strong>
                    <span className="text-[11px] text-zinc-500">Enrich contact with imported fields</span>
                  </div>
                  <input
                    type="radio"
                    name="strategy"
                    checked={duplicateStrategy === 'update'}
                    onChange={() => setDuplicateStrategy('update')}
                    className="ml-2"
                  />
                </label>

                <label className={`p-2.5 rounded border text-xs cursor-pointer flex items-center justify-between ${duplicateStrategy === 'flag_for_review' ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30' : 'border-zinc-200 dark:border-zinc-700'}`}>
                  <div>
                    <strong className="block">Flag for Merge Queue</strong>
                    <span className="text-[11px] text-zinc-500">Send to side-by-side review UI</span>
                  </div>
                  <input
                    type="radio"
                    name="strategy"
                    checked={duplicateStrategy === 'flag_for_review'}
                    onChange={() => setDuplicateStrategy('flag_for_review')}
                    className="ml-2"
                  />
                </label>
              </div>
            </div>

            {/* Field Mapping Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  Source Column to Reach Schema Mapping:
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMapping(DEFAULT_COLD_CALLING_MAPPING)}
                    className="text-[11px] h-7 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  >
                    Preset: Cold Calling 18-Cols
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMapping(DEFAULT_PROCUCEV_MAPPING)}
                    className="text-[11px] h-7"
                  >
                    Preset: Procucev Standard
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Name (Full Name) *', key: 'name' },
                  { label: 'Title (Designation)', key: 'title' },
                  { label: 'Company Name', key: 'companyName' },
                  { label: 'MOBILE / Primary Phone *', key: 'phone' },
                  { label: 'Email Address', key: 'email' },
                  { label: 'Products (Procurement Items)', key: 'products' },
                  { label: 'City', key: 'city' },
                  { label: 'State (India)', key: 'state' },
                  { label: 'Industry / Sector', key: 'industry' },
                  { label: 'Last Call Date', key: 'lastCallDate' },
                  { label: 'Follow-up Date', key: 'followUpDate' },
                  { label: 'Time Slot (Hourly)', key: 'timeSlot' },
                  { label: 'Connected / Not', key: 'connectedStatus' },
                  { label: 'Registration Status', key: 'registeredAs' },
                  { label: 'Registration Date (Buyer/Seller)', key: 'registrationDate' },
                  { label: 'RFQ Status (Buyer)', key: 'rfqStatus' },
                  { label: 'Total RFQs Raised (Buyer)', key: 'rfqCount' },
                  { label: 'RFQ Raised Date (Buyer)', key: 'rfqDate' },
                  { label: 'Quotation Sent Date (Seller)', key: 'quotationDate' },
                  { label: 'Quoted For RFQ Ref (Seller)', key: 'quotedRfqRef' },
                  { label: 'Response (Interested / Not)', key: 'response' },
                  { label: 'Remarks', key: 'remarks' },
                ].map((field) => (
                  <div key={field.key} className="flex items-center justify-between p-2 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate mr-2">
                      {field.label}
                    </span>
                    <select
                      value={(mapping as unknown as Record<string, string>)[field.key] || ''}
                      onChange={(e) =>
                        setMapping({ ...mapping, [field.key]: e.target.value })
                      }
                      className="h-7 px-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 max-w-[180px]"
                    >
                      <option value="">(None / Skip)</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* 20-Row Preview Table */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                Data Sample Preview (First 5 Rows):
              </span>
              <div className="overflow-x-auto rounded border border-zinc-200 dark:border-zinc-800 max-h-48 text-[11px]">
                <table className="w-full text-left">
                  <thead className="bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-semibold sticky top-0">
                    <tr>
                      {headers.map((h) => (
                        <th key={h} className="p-2 border-b border-zinc-200 dark:border-zinc-700 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-sans">
                    {previewRows.slice(0, 5).map((r, i) => (
                      <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        {headers.map((h) => (
                          <td key={h} className="p-2 whitespace-nowrap text-zinc-600 dark:text-zinc-300">
                            {r[h] || '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleRunImport} className="bg-blue-600 hover:bg-blue-700 text-white">
                Start Ingestion Job
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Processing */}
      {step === 3 && (
        <Card className="text-center py-12">
          <CardContent className="space-y-4">
            <Loader2 className="w-10 h-10 text-blue-600 animate-spin mx-auto" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Streaming & Ingesting Contacts...
              </h3>
              <p className="text-xs text-zinc-500">
                Normalizing Indian mobile numbers to E.164, stripping company suffixes, and running deduplication.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: Results & Download Error Report */}
      {step === 4 && importSummary && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <CardTitle>Ingestion Completed</CardTitle>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40">
                <span className="text-[11px] text-zinc-500 uppercase font-bold">Total Rows</span>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">
                  {importSummary.totalRows}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20">
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300 uppercase font-bold">Created</span>
                <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {importSummary.createdCount}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20">
                <span className="text-[11px] text-amber-700 dark:text-amber-300 uppercase font-bold">Skipped Duplicate</span>
                <div className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                  {importSummary.skippedDuplicate}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20">
                <span className="text-[11px] text-red-700 dark:text-red-300 uppercase font-bold">Failed / Rejected</span>
                <div className="text-xl font-bold text-red-700 dark:text-red-300 mt-0.5">
                  {importSummary.failedCount}
                </div>
              </div>
            </div>

            {/* Error Report Download Bar */}
            {importSummary.failedCount > 0 && (
              <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                  <div className="text-xs">
                    <strong className="block text-red-900 dark:text-red-200">
                      {importSummary.failedCount} records rejected during normalization
                    </strong>
                    <span className="text-red-700 dark:text-red-300 text-[11px]">
                      Download the error report to view exact row numbers and validation failure reasons.
                    </span>
                  </div>
                </div>

                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDownloadErrorReport}
                  className="flex items-center gap-1.5 text-xs shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Error CSV
                </Button>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                Import Another File
              </Button>
              <Link href="/contacts">
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5">
                  View in Contacts Grid
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
