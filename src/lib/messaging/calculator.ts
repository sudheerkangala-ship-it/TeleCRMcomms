import { EncodingType, SegmentCalcResult } from './types';

// Standard GSM 03.38 7-bit character set (Basic Character Set)
const GSM_7_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1bÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';

// GSM 03.38 Extension table characters (each counts as 2 GSM characters due to escape byte)
const GSM_7_EXTENDED = '|^€{}[~]\\';

/**
 * Detects whether the given text can be transmitted entirely within the GSM-7 alphabet,
 * or requires 16-bit UCS-2 (Unicode) encoding (e.g., Hindi, Gujarati, emojis, special punctuation).
 */
export function detectSmsEncoding(text: string): EncodingType {
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (!GSM_7_BASIC.includes(char) && !GSM_7_EXTENDED.includes(char)) {
      return 'UCS-2';
    }
  }
  return 'GSM-7';
}

/**
 * Calculates SMS character count and billable concatenated segments.
 *
 * GSM-7:
 * - 1 segment: up to 160 characters
 * - 2+ segments: 153 characters per segment (due to 7-byte User Data Header)
 *
 * UCS-2 (Unicode):
 * - 1 segment: up to 70 characters
 * - 2+ segments: 67 characters per segment (due to UDH)
 */
export function calculateSmsSegments(text: string): SegmentCalcResult {
  if (!text || text.length === 0) {
    return {
      encoding: 'GSM-7',
      charCount: 0,
      segmentCount: 0,
      charsRemainingInSegment: 160,
      maxCharsPerSegment: 160,
    };
  }

  const encoding = detectSmsEncoding(text);

  // In GSM-7, extended characters count as 2 characters
  let effectiveLength = 0;
  if (encoding === 'GSM-7') {
    for (let i = 0; i < text.length; i++) {
      effectiveLength += GSM_7_EXTENDED.includes(text[i]) ? 2 : 1;
    }
  } else {
    // UCS-2: count code units (or characters)
    effectiveLength = Array.from(text).length;
  }

  if (encoding === 'GSM-7') {
    if (effectiveLength <= 160) {
      return {
        encoding,
        charCount: effectiveLength,
        segmentCount: 1,
        charsRemainingInSegment: 160 - effectiveLength,
        maxCharsPerSegment: 160,
      };
    } else {
      const segmentCount = Math.ceil(effectiveLength / 153);
      const charsInLastSegment = effectiveLength % 153 || 153;
      return {
        encoding,
        charCount: effectiveLength,
        segmentCount,
        charsRemainingInSegment: 153 - charsInLastSegment,
        maxCharsPerSegment: 153,
      };
    }
  } else {
    // UCS-2
    if (effectiveLength <= 70) {
      return {
        encoding,
        charCount: effectiveLength,
        segmentCount: 1,
        charsRemainingInSegment: 70 - effectiveLength,
        maxCharsPerSegment: 70,
      };
    } else {
      const segmentCount = Math.ceil(effectiveLength / 67);
      const charsInLastSegment = effectiveLength % 67 || 67;
      return {
        encoding,
        charCount: effectiveLength,
        segmentCount,
        charsRemainingInSegment: 67 - charsInLastSegment,
        maxCharsPerSegment: 67,
      };
    }
  }
}

/**
 * Extracts all unique placeholder variable keys from a template body.
 * Supports:
 * - India DLT format: `{#variable_name#}` or `{#var#}`
 * - WhatsApp Business format: `{{variable_name}}` or `{{1}}`
 */
export function extractTemplateVariables(body: string): string[] {
  const vars = new Set<string>();

  // Match {#var#}
  const dltMatches = body.match(/\{#([a-zA-Z0-9_-]+)#\}/g);
  if (dltMatches) {
    for (const m of dltMatches) {
      vars.add(m.slice(2, -2));
    }
  }

  // Match {{var}}
  const waMatches = body.match(/\{\{([a-zA-Z0-9_-]+)\}\}/g);
  if (waMatches) {
    for (const m of waMatches) {
      vars.add(m.slice(2, -2));
    }
  }

  return Array.from(vars);
}

/**
 * Interpolates variables into template text.
 * Replaces both `{#key#}` and `{{key}}` with corresponding value from the dictionary.
 */
export function interpolateTemplate(
  body: string,
  variables: Record<string, string | number> = {}
): string {
  let rendered = body;

  for (const [key, val] of Object.entries(variables)) {
    const stringVal = String(val ?? '');
    // Replace DLT style {#key#}
    rendered = rendered.split(`{#${key}#}`).join(stringVal);
    // Replace WhatsApp style {{key}}
    rendered = rendered.split(`{{${key}}}`).join(stringVal);
  }

  return rendered;
}
