export interface MessageStatusResult {
  providerMessageId: string;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'bounced';
  statusDetail?: string;
  deliveredAt?: Date;
  readAt?: Date;
  errorCode?: string;
}

export interface WebhookEventResult {
  success: boolean;
  eventType: string;
  providerEventId: string;
  providerMessageId?: string;
  timestamp: Date;
  payload: Record<string, unknown>;
}

export interface ChannelAdapter<TSendPayload = unknown, TSendResult = unknown> {
  send(payload: TSendPayload): Promise<TSendResult>;
  getStatus(providerMessageId: string): Promise<MessageStatusResult>;
  handleWebhook(rawPayload: unknown, signature?: string): Promise<WebhookEventResult>;
  validateCredentials(): Promise<boolean>;
}
