import { describe, it, expect } from 'vitest';
import {
  getCallerProductivityReport,
  getConversionFunnelReport,
  getChannelPerformanceReport,
  getDatabaseHealthReport,
} from '@/app/actions/report-actions';

describe('Reports, Analytics & Telecaller Productivity', () => {
  describe('Caller Productivity & Leaderboard Metrics', () => {
    it('should aggregate team dials, connect rates, and positive conversions accurately', async () => {
      const report = await getCallerProductivityReport();

      expect(report.summary.totalCallsToday).toBeGreaterThan(0);
      expect(report.summary.totalConnected).toBeLessThanOrEqual(report.summary.totalCallsToday);
      expect(report.summary.teamConnectRate).toBeGreaterThan(50);
      expect(report.summary.totalPositive).toBeLessThanOrEqual(report.summary.totalConnected);
      expect(report.summary.dailyTargetTeam).toBe(320);
      expect(report.leaderboard.length).toBeGreaterThan(0);
    });

    it('should compute individual agent target attainment percentage', async () => {
      const report = await getCallerProductivityReport();
      const topAgent = report.leaderboard[0];

      expect(topAgent.targetAttainment).toBe(
        Math.round((topAgent.callsMade / topAgent.dailyTarget) * 1000) / 10
      );
      expect(topAgent.connectRate).toBe(
        Math.round((topAgent.callsConnected / topAgent.callsMade) * 1000) / 10
      );
    });
  });

  describe('Conversion Funnel Diagnostics', () => {
    it('should compute decreasing stage counts and accurate drop-off rates', async () => {
      const { stages, overallConversionRate } = await getConversionFunnelReport();

      expect(stages).toHaveLength(5);
      expect(stages[0].stage).toBe('Total Database Universe');
      expect(stages[0].count).toBe(924000);

      // Verify monotonically decreasing counts
      for (let i = 1; i < stages.length; i++) {
        expect(stages[i].count).toBeLessThan(stages[i - 1].count);

        const expectedDropOff = stages[i - 1].count - stages[i].count;
        expect(stages[i].dropOffCount).toBe(expectedDropOff);

        const expectedDropOffRate =
          Math.round((expectedDropOff / stages[i - 1].count) * 1000) / 10;
        expect(stages[i].dropOffRate).toBe(expectedDropOffRate);
      }

      expect(overallConversionRate).toBe(2.0); // 18,200 / 924,000 = 1.97% ~ 2.0%
    });
  });

  describe('Cross-Channel Performance & Unit Economics', () => {
    it('should provide comparative performance across all 4 channels', async () => {
      const { channels, topChannelByRoi } = await getChannelPerformanceReport();

      expect(channels).toHaveLength(4);
      expect(channels.map((c) => c.channel)).toEqual(
        expect.arrayContaining(['whatsapp', 'call', 'sms', 'email'])
      );

      for (const ch of channels) {
        expect(ch.successRate).toBeGreaterThan(0);
        expect(ch.successRate).toBeLessThanOrEqual(100);
        expect(ch.responseRate).toBeGreaterThan(0);
        expect(ch.responseRate).toBeLessThanOrEqual(100);
        expect(ch.costPerPositive).toBeDefined();
      }

      expect(topChannelByRoi).toContain('WhatsApp');
    });
  });

  describe('Database Health & Coverage Audit', () => {
    it('should calculate geographic coverage and sector distribution totaling 100%', async () => {
      const report = await getDatabaseHealthReport();

      expect(report.summary.totalContacts).toBe(924150);
      expect(report.summary.totalCompanies).toBe(284300);
      expect(report.summary.phoneValidRate).toBe(98.2);
      expect(report.summary.emailFillRate).toBe(68.4);
      expect(report.summary.dndSuppressedRate).toBe(4.8);

      const stateSum = report.stateDistribution.reduce((acc, s) => acc + s.percentage, 0);
      expect(Math.round(stateSum)).toBe(100);

      const industrySum = report.industryDistribution.reduce((acc, i) => acc + i.percentage, 0);
      expect(Math.round(industrySum)).toBe(100);
    });
  });
});
