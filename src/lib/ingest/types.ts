export interface ColumnMapping {
  name?: string;
  firstName?: string;
  lastName?: string;
  title?: string;
  phone: string;
  email?: string;
  companyName?: string;
  products?: string;
  gstin?: string;
  industry?: string;
  city?: string;
  state?: string;
  pincode?: string;
  contactType?: string; // buyer, seller, both
  lastCallDate?: string;
  followUpDate?: string;
  timeSlot?: string;
  connectedStatus?: string;
  registeredAs?: string;
  registrationDate?: string;
  rfqStatus?: string;
  rfqCount?: string;
  rfqDate?: string;
  quotationDate?: string;
  quotedRfqRef?: string;
  response?: string;
  remarks?: string;
  interestLevel?: string;
  tags?: string;
  customFields?: Record<string, string>;
}

export interface RowValidationError {
  rowNumber: number;
  data: Record<string, unknown>;
  reason: string;
}

export interface ImportExecutionSummary {
  batchId: string;
  totalRows: number;
  processed: number;
  createdCount: number;
  updatedCount: number;
  skippedDuplicate: number;
  flaggedForReview: number;
  failedCount: number;
  errorReportCsv?: string;
}

/**
 * Native 18-Column Mapping for Cold Calling Outreach Sheets
 */
export const DEFAULT_COLD_CALLING_MAPPING: ColumnMapping = {
  name: 'Name',
  title: 'Title',
  companyName: 'Company Name',
  phone: 'MOBILE',
  email: 'Email',
  products: 'Products',
  city: 'City',
  state: 'State',
  industry: 'Industry',
  lastCallDate: 'Last Call Date',
  followUpDate: 'Follow-up Date',
  timeSlot: 'Time Slot',
  connectedStatus: 'Connected/Not',
  registeredAs: 'Registeration Status',
  rfqStatus: 'RFQ Status',
  rfqCount: 'Total RFQs raised',
  response: 'Response',
  remarks: 'Remarks',
};

/**
 * Standard CSV Preset for Procucev Outreach Files
 */
export const DEFAULT_PROCUCEV_MAPPING: ColumnMapping = {
  firstName: 'First Name',
  lastName: 'Last Name',
  phone: 'Mobile',
  email: 'Email',
  companyName: 'Company Name',
  gstin: 'GSTIN',
  industry: 'Industry',
  city: 'City',
  state: 'State',
  pincode: 'Pincode',
  contactType: 'Type',
  registeredAs: 'Platform Registration',
  interestLevel: 'Interest',
  tags: 'Tags',
};
