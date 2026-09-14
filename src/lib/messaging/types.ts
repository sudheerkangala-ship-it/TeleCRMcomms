export type MessageChannel = 'sms' | 'whatsapp' | 'email' | 'rcs';

export type MessageStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'bounced'
  | 'rejected'
  | 'undelivered';

export type TemplateApprovalStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected';

export type EncodingType = 'GSM-7' | 'UCS-2';

export interface SegmentCalcResult {
  encoding: EncodingType;
  charCount: number;
  segmentCount: number;
  charsRemainingInSegment: number;
  maxCharsPerSegment: number;
}

export interface DltTemplateRule {
  id: string;
  name: string;
  category: string;
  channel: MessageChannel;
  dltTemplateId?: string | null;
  dltHeader?: string | null;
  whatsappTemplateName?: string | null;
  subject?: string | null;
  body: string;
  variables: Record<string, { type: string; required: boolean }>;
  approvalStatus: TemplateApprovalStatus;
  language: string;
  active: boolean;
  createdAt: Date;
}

export interface SendMessageParams {
  contactId: string;
  channel: MessageChannel;
  toAddress: string;
  templateId?: string;
  subject?: string;
  body: string;
  variables?: Record<string, string>;
  campaignId?: string;
  fromIdentity?: string;
}

export interface SendMessageResult {
  success: boolean;
  messageId?: string;
  providerMessageId?: string;
  status?: MessageStatus;
  error?: string;
  isSuppressed?: boolean;
}

export interface SuppressionItem {
  id: string;
  value: string;
  channel: string;
  reason: string;
  addedBy?: string | null;
  addedAt: Date;
  expiresAt?: Date | null;
}

export interface ChannelHealthStats {
  channel: MessageChannel;
  sent24h: number;
  delivered24h: number;
  failed24h: number;
  deliveryRate: number; // %
  avgLatencySeconds: number;
}

export interface DeliveryHealthMetrics {
  totalDispatched24h: number;
  overallDeliveryRate: number; // %
  overallBounceRate: number; // %
  medianLatencySeconds: number;
  channelBreakdown: ChannelHealthStats[];
  topErrorCodes: Array<{ code: string; count: number; description: string }>;
  dayOverDayChangePct?: number | null;
}

