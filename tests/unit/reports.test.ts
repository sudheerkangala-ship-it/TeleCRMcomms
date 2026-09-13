import { describe, it, expect } from 'vitest';
import {
  getCallerProductivityReport,
  getConversionFunnelReport,
  getChannelPerformanceReport,
  getDatabaseHealthReport,
} from '@/app/actions/report-actions';

describe('Reports, Analytics & Telecaller Productivity', () => {
  describe('Caller Productivity & Leaderboard Metrics', () => {
    it('should aggregate team dials, connect rates, and positive conversions from database', async () => {
      const report = await getCallerProductivityReport();

      expect(report.summary).toBeDefined();
      expect(report.summary.totalCallsToday).toBeGreaterThanOrEqual(0);
      expect(report.summary.totalConnected).toBeLessThanOrEqual(report.summary.totalCallsToday);
      expect(report.summary.teamConnectRate).toBeGreaterThanOrEqual(0);
      expect(report.summary.teamConnectRate).toBeLessThanOrEqual(100);
      expect(report.summary.totalPositive).toBeLessThanOrEqual(report.summary.totalConnected);
      expect(report.summary.dailyTargetTeam).toBeGreaterThanOrEqual(80);
      expect(Array.isArray(report.leaderboard)).toBe(true);

      // Verify each active agent entry
      for (const agent of report.leaderboard) {
        expect(agent.id).toBeDefined();
        expect(agent.name).toBeDefined();
        expect(agent.callsMade).toBeGreaterThanOrEqual(0);
        expect(agent.callsConnected).toBeLessThanOrEqual(agent.callsMade);
        expect(agent.connectRate).toBeGreaterThanOrEqual(0);
        expect(agent.connectRate).toBeLessThanOrEqual(100);
        expect(agent.positiveCount).toBeLessThanOrEqual(agent.callsConnected);
        expect(agent.positiveRate).toBeGreaterThanOrEqual(0);
        expect(agent.positiveRate).toBeLessThanOrEqual(100);
        expect(agent.dailyTarget).toBe(80);
        expect(agent.targetAttainment).toBeGreaterThanOrEqual(0);
      }
    });

    it('should compute individual agent target attainment percentage mathematically', async () => {
      const report = await getCallerProductivityReport();
      if (report.leaderboard.length > 0) {
        const topAgent = report.leaderboard[0];
        const expectedAttainment = Math.round((topAgent.callsMade / topAgent.dailyTarget) * 1000) / 10;
        expect(topAgent.targetAttainment).toBe(expectedAttainment);

        const expectedConnectRate =
          topAgent.callsMade > 0
            ? Math.round((topAgent.callsConnected / topAgent.callsMade) * 1000) / 10
            : 0;
        expect(topAgent.connectRate).toBe(expectedConnectRate);
      }
    });
  });

  describe('Conversion Funnel Diagnostics', () => {
    it('should compute decreasing stage counts and accurate drop-off rates from real counts', async () => {
      const { stages, overallConversionRate } = await getConversionFunnelReport();

      expect(stages).toHaveLength(5);
      expect(stages[0].stage).toBe('Total Database Universe');
      expect(stages[0].count).toBeGreaterThanOrEqual(0);

      // Verify drop-off calculations
      for (let i = 1; i < stages.length; i++) {
        expect(stages[i].count).toBeLessThanOrEqual(stages[i - 1].count);

        const expectedDropOff = stages[i - 1].count - stages[i].count;
        expect(stages[i].dropOffCount).toBe(Math.max(0, expectedDropOff));

        const expectedDropOffRate =
          stages[i - 1].count > 0
            ? Math.round((expectedDropOff / stages[i - 1].count) * 1000) / 10
            : 0;
        expect(stages[i].dropOffRate).toBe(expectedDropOffRate);
      }

      expect(overallConversionRate).toBeGreaterThanOrEqual(0);
      expect(overallConversionRate).toBeLessThanOrEqual(100);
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
        expect(ch.dispatched).toBeGreaterThanOrEqual(0);
        expect(ch.deliveredOrConnected).toBeLessThanOrEqual(ch.dispatched);
        expect(ch.successRate).toBeGreaterThanOrEqual(0);
        expect(ch.successRate).toBeLessThanOrEqual(100);
        expect(ch.responsesOrPositive).toBeGreaterThanOrEqual(0);
        expect(ch.responseRate).toBeGreaterThanOrEqual(0);
        expect(ch.responseRate).toBeLessThanOrEqual(100);
        expect(ch.unitCost).toBeDefined();
        expect(ch.totalSpend).toMatch(/^₹/);
        expect(ch.costPerPositive).toMatch(/^₹/);
      }

      expect(topChannelByRoi).toBeDefined();
      expect(typeof topChannelByRoi).toBe('string');
    });
  });

  describe('Database Health & Coverage Audit', () => {
    it('should calculate geographic coverage and sector distribution from real entities', async () => {
      const report = await getDatabaseHealthReport();

      expect(report.summary).toBeDefined();
      expect(report.summary.totalContacts).toBeGreaterThanOrEqual(0);
      expect(report.summary.totalCompanies).toBeGreaterThanOrEqual(0);
      expect(report.summary.phoneValidRate).toBeGreaterThanOrEqual(0);
      expect(report.summary.phoneValidRate).toBeLessThanOrEqual(100);
      expect(report.summary.emailFillRate).toBeGreaterThanOrEqual(0);
      expect(report.summary.emailFillRate).toBeLessThanOrEqual(100);
      expect(report.summary.dndSuppressedRate).toBeGreaterThanOrEqual(0);
      expect(report.summary.dndSuppressedRate).toBeLessThanOrEqual(100);
      expect(report.summary.freshContacts30d).toBeGreaterThanOrEqual(0);

      // Verify distributions have valid structure
      expect(Array.isArray(report.stateDistribution)).toBe(true);
      for (const s of report.stateDistribution) {
        expect(s.state).toBeDefined();
        expect(s.count).toBeGreaterThanOrEqual(0);
        expect(s.percentage).toBeGreaterThanOrEqual(0);
        expect(s.percentage).toBeLessThanOrEqual(100);
      }

      expect(Array.isArray(report.industryDistribution)).toBe(true);
      for (const ind of report.industryDistribution) {
        expect(ind.industry).toBeDefined();
        expect(ind.count).toBeGreaterThanOrEqual(0);
        expect(ind.percentage).toBeGreaterThanOrEqual(0);
        expect(ind.percentage).toBeLessThanOrEqual(100);
      }
    });
  });
});
