import { describe, it, expect } from 'vitest';
import {
  detectSmsEncoding,
  calculateSmsSegments,
  extractTemplateVariables,
  interpolateTemplate,
} from '@/lib/messaging/calculator';
import { multiChannelDispatcher } from '@/lib/integrations/messaging/adapter';

describe('Multi-Channel Messaging & DLT Compliance Engine', () => {
  describe('GSM-7 vs UCS-2 Encoding Detector', () => {
    it('should detect standard English GSM-7 text', () => {
      const text = 'Dear Customer, your industrial quotation from Procucev is ready.';
      expect(detectSmsEncoding(text)).toBe('GSM-7');
    });

    it('should support GSM-7 extended characters including brackets and Euro symbol', () => {
      const text = '[Procucev Alert] Special steel offer: €120/ton {Ref #992}!';
      expect(detectSmsEncoding(text)).toBe('GSM-7');
    });

    it('should detect UCS-2 when text contains Hindi Devanagari script', () => {
      const text = 'नमस्ते राजेश जी, आपकी प्रोक्योरमेंट कोटेशन तैयार है।';
      expect(detectSmsEncoding(text)).toBe('UCS-2');
    });

    it('should detect UCS-2 when text contains emojis', () => {
      const text = 'Industrial steel order confirmed! 🚀 Call us today.';
      expect(detectSmsEncoding(text)).toBe('UCS-2');
    });
  });

  describe('SMS Character & Billable Segment Calculator', () => {
    it('should calculate single segment for GSM-7 text <= 160 characters', () => {
      const text = 'Your RFQ #4492 has been received by verified suppliers on Procucev.';
      const result = calculateSmsSegments(text);

      expect(result.encoding).toBe('GSM-7');
      expect(result.segmentCount).toBe(1);
      expect(result.maxCharsPerSegment).toBe(160);
      expect(result.charCount).toBe(text.length);
      expect(result.charsRemainingInSegment).toBe(160 - text.length);
    });

    it('should calculate 2 segments for GSM-7 text between 161 and 306 characters', () => {
      // 161 characters of GSM-7
      const text = 'A'.repeat(161);
      const result = calculateSmsSegments(text);

      expect(result.encoding).toBe('GSM-7');
      expect(result.segmentCount).toBe(2);
      expect(result.maxCharsPerSegment).toBe(153);
      expect(result.charCount).toBe(161);
      // 161 - 153 = 8 chars in second segment; 153 - 8 = 145 remaining
      expect(result.charsRemainingInSegment).toBe(145);
    });

    it('should calculate single segment for UCS-2 text <= 70 characters', () => {
      // Hindi text under 70 characters
      const hindiText = 'नमस्ते राजेश, आपकी स्टील कोटेशन तैयार है।';
      const result = calculateSmsSegments(hindiText);

      expect(result.encoding).toBe('UCS-2');
      expect(result.segmentCount).toBe(1);
      expect(result.maxCharsPerSegment).toBe(70);
      expect(result.charsRemainingInSegment).toBe(70 - Array.from(hindiText).length);
    });

    it('should calculate 2 segments for UCS-2 text exceeding 70 characters', () => {
      const longUnicode = '🔥'.repeat(71);
      const result = calculateSmsSegments(longUnicode);

      expect(result.encoding).toBe('UCS-2');
      expect(result.segmentCount).toBe(2);
      expect(result.maxCharsPerSegment).toBe(67);
      expect(result.charsRemainingInSegment).toBe(67 - (71 - 67)); // 63
    });
  });

  describe('Template Variable Extraction & Interpolation', () => {
    it('should extract DLT format {#var#} variables', () => {
      const template = 'Dear {#contact_name#}, your RFQ for {#product#} in {#city#} is ready. - Procucev';
      const vars = extractTemplateVariables(template);

      expect(vars).toHaveLength(3);
      expect(vars).toContain('contact_name');
      expect(vars).toContain('product');
      expect(vars).toContain('city');
    });

    it('should extract WhatsApp format {{1}} and {{name}} variables', () => {
      const waTemplate = 'Hi {{1}}, thanks for your inquiry regarding {{product_type}}.';
      const vars = extractTemplateVariables(waTemplate);

      expect(vars).toHaveLength(2);
      expect(vars).toContain('1');
      expect(vars).toContain('product_type');
    });

    it('should interpolate both DLT and WhatsApp variable styles accurately', () => {
      const body = 'Hello {#name#}, thank you for requesting quotation for {{product}} from {#company#}.';
      const rendered = interpolateTemplate(body, {
        name: 'Rajesh Sharma',
        product: 'Structural Steel Beams',
        company: 'Apex Infrastructure',
      });

      expect(rendered).toBe(
        'Hello Rajesh Sharma, thank you for requesting quotation for Structural Steel Beams from Apex Infrastructure.'
      );
    });
  });

  describe('Multi-Channel Dispatcher & DND Regulatory Compliance', () => {
    it('should block outbound dispatch when destination is flagged on DND suppression list', async () => {
      const result = await multiChannelDispatcher.dispatch({
        channel: 'sms',
        toAddress: '+919820099999',
        body: 'Sample message',
        dltHeader: 'PRCUEV',
        dltTemplateId: '1107161829384756201',
        isDndSuppressed: true,
      });

      expect(result.success).toBe(false);
      expect(result.isSuppressed).toBe(true);
      expect(result.status).toBe('rejected');
      expect(result.error).toContain('DND Suppression Registry');
    });

    it('should reject SMS if DLT Template ID is missing (TRAI requirement)', async () => {
      const result = await multiChannelDispatcher.dispatch({
        channel: 'sms',
        toAddress: '+919820011223',
        body: 'Sample message without template id',
        dltHeader: 'PRCUEV',
        dltTemplateId: undefined,
        isDndSuppressed: false,
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('India DLT Mandate: SMS cannot be dispatched without a registered DLT Template ID');
    });

    it('should reject SMS if Header is not exactly 6 characters', async () => {
      const result = await multiChannelDispatcher.dispatch({
        channel: 'sms',
        toAddress: '+919820011223',
        body: 'Sample message',
        dltHeader: 'TOOLONGHEADER',
        dltTemplateId: '1107161829384756201',
        isDndSuppressed: false,
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Header/Sender ID must be exactly 6 characters');
    });

    it('should successfully dispatch compliant DLT SMS in simulator mode', async () => {
      const result = await multiChannelDispatcher.dispatch({
        channel: 'sms',
        toAddress: '+919820011223',
        body: 'Dear Rajesh, your RFQ for Steel is ready. - Procucev',
        dltHeader: 'PRCUEV',
        dltTemplateId: '1107161829384756201',
        isDndSuppressed: false,
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('sent');
      expect(result.providerMessageId).toBeDefined();
      expect(result.providerMessageId).toContain('msg_sms_');
    });

    it('should successfully dispatch WhatsApp Business message in simulator mode', async () => {
      const result = await multiChannelDispatcher.dispatch({
        channel: 'whatsapp',
        toAddress: '+919820011223',
        body: 'Hi Rajesh, here is your catalog.',
        whatsappTemplateName: 'procucev_catalog_v1',
        isDndSuppressed: false,
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('sent');
      expect(result.providerMessageId).toContain('msg_whatsapp_');
    });
  });
});
