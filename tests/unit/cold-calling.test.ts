import { describe, it, expect } from 'vitest';
import { parseFullName, normalizeHourlySlot } from '@/lib/ingest/normalizer';
import { DEFAULT_COLD_CALLING_MAPPING } from '@/lib/ingest/types';

describe('Cold Calling 18-Column Workflow Tests', () => {
  describe('Full Name Parser (Single Name Column)', () => {
    it('should split standard two-word names into firstName and lastName', () => {
      const result = parseFullName('Rajesh Sharma');
      expect(result.firstName).toBe('Rajesh');
      expect(result.lastName).toBe('Sharma');
    });

    it('should handle Indian salutations and prefixes correctly', () => {
      expect(parseFullName('Shri Vikram Patel')).toEqual({ firstName: 'Vikram', lastName: 'Patel' });
      expect(parseFullName('Mr. Amit Verma')).toEqual({ firstName: 'Amit', lastName: 'Verma' });
      expect(parseFullName('Dr. Sunita Rao')).toEqual({ firstName: 'Sunita', lastName: 'Rao' });
      expect(parseFullName('Smt. Anjali Gupta')).toEqual({ firstName: 'Anjali', lastName: 'Gupta' });
    });

    it('should handle single-word names gracefully', () => {
      const result = parseFullName('Vikram');
      expect(result.firstName).toBe('Vikram');
      expect(result.lastName).toBe('');
    });

    it('should handle three-word names preserving full surname', () => {
      const result = parseFullName('Mohan Kumar Sharma');
      expect(result.firstName).toBe('Mohan');
      expect(result.lastName).toBe('Kumar Sharma');
    });

    it('should handle empty or whitespace-only inputs', () => {
      expect(parseFullName('')).toEqual({ firstName: '', lastName: '' });
      expect(parseFullName(null)).toEqual({ firstName: '', lastName: '' });
      expect(parseFullName('   ')).toEqual({ firstName: '', lastName: '' });
    });
  });

  describe('Hourly Time Slot Normalizer', () => {
    it('should match canonical hourly slots', () => {
      expect(normalizeHourlySlot('10:00 AM - 11:00 AM')).toBe('10:00 AM - 11:00 AM');
      expect(normalizeHourlySlot('02:00 PM - 03:00 PM')).toBe('02:00 PM - 03:00 PM');
    });

    it('should normalize common colloquial formats into clean hourly slots', () => {
      expect(normalizeHourlySlot('10-11 AM')).toBe('10:00 AM - 11:00 AM');
      expect(normalizeHourlySlot('11am to 12pm')).toBe('11:00 AM - 12:00 PM');
      expect(normalizeHourlySlot('2 to 3 pm')).toBe('02:00 PM - 03:00 PM');
      expect(normalizeHourlySlot('3-4pm')).toBe('03:00 PM - 04:00 PM');
    });

    it('should fallback to default morning slot if empty', () => {
      expect(normalizeHourlySlot('')).toBe('10:00 AM - 11:00 AM');
      expect(normalizeHourlySlot(null)).toBe('10:00 AM - 11:00 AM');
    });
  });

  describe('18-Column Preset Header Verification', () => {
    it('should verify all 18 headers strictly align with user cold-calling sheet', () => {
      expect(DEFAULT_COLD_CALLING_MAPPING.name).toBe('Name');
      expect(DEFAULT_COLD_CALLING_MAPPING.title).toBe('Title');
      expect(DEFAULT_COLD_CALLING_MAPPING.companyName).toBe('Company Name');
      expect(DEFAULT_COLD_CALLING_MAPPING.phone).toBe('MOBILE');
      expect(DEFAULT_COLD_CALLING_MAPPING.email).toBe('Email');
      expect(DEFAULT_COLD_CALLING_MAPPING.products).toBe('Products');
      expect(DEFAULT_COLD_CALLING_MAPPING.city).toBe('City');
      expect(DEFAULT_COLD_CALLING_MAPPING.state).toBe('State');
      expect(DEFAULT_COLD_CALLING_MAPPING.industry).toBe('Industry');
      expect(DEFAULT_COLD_CALLING_MAPPING.lastCallDate).toBe('Last Call Date');
      expect(DEFAULT_COLD_CALLING_MAPPING.followUpDate).toBe('Follow-up Date');
      expect(DEFAULT_COLD_CALLING_MAPPING.timeSlot).toBe('Time Slot');
      expect(DEFAULT_COLD_CALLING_MAPPING.connectedStatus).toBe('Connected/Not');
      expect(DEFAULT_COLD_CALLING_MAPPING.registeredAs).toBe('Registeration Status');
      expect(DEFAULT_COLD_CALLING_MAPPING.rfqStatus).toBe('RFQ Status');
      expect(DEFAULT_COLD_CALLING_MAPPING.rfqCount).toBe('Total RFQs raised');
      expect(DEFAULT_COLD_CALLING_MAPPING.response).toBe('Response');
      expect(DEFAULT_COLD_CALLING_MAPPING.remarks).toBe('Remarks');
    });
  });
});
