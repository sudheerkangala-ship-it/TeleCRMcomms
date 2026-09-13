import { describe, it, expect } from 'vitest';
import {
  getDashboardOverview,
  getDashboardTeams,
  getDashboardHealth,
  getDashboardCockpit,
} from '@/app/actions/dashboard-actions';

describe('Operations Dashboard Server Actions & Metrics', { timeout: 30000 }, () => {
  describe('Overview (Command Center) Metrics', () => {
    it('should aggregate valid KPIs, funnel stages, and recent activity from real database', async () => {
      const data = await getDashboardOverview('today');

      expect(data).toBeDefined();
      expect(data.kpis).toBeDefined();
      expect(data.kpis.contactsHandled).toBeGreaterThanOrEqual(0);
      expect(data.kpis.contactsConnected).toBeLessThanOrEqual(data.kpis.contactsHandled);
      expect(data.kpis.connectRate).toBeGreaterThanOrEqual(0);
      expect(data.kpis.connectRate).toBeLessThanOrEqual(100);
      expect(data.kpis.positiveOutcomes).toBeLessThanOrEqual(data.kpis.contactsConnected);
      expect(data.kpis.registeredBuyersToday).toBeGreaterThanOrEqual(0);
      expect(data.kpis.totalRegisteredBuyers).toBeGreaterThanOrEqual(0);
      expect(data.kpis.rfqsRaisedToday).toBeGreaterThanOrEqual(0);
      expect(data.kpis.totalRfqsRaised).toBeGreaterThanOrEqual(0);
      expect(data.kpis.subscriptionsClosed).toBeGreaterThanOrEqual(0);
      expect(data.kpis.subscriptionRevenue).toBeGreaterThanOrEqual(0);
      expect(data.kpis.overdueFollowUps).toBeGreaterThanOrEqual(0);
      expect(data.kpis.unassignedContacts).toBeGreaterThanOrEqual(0);

      // Verify funnel stages structure
      expect(Array.isArray(data.funnel)).toBe(true);
      expect(data.funnel.length).toBe(6);
      expect(data.funnel[0].stage).toBe('Total Indexed Database');
      expect(data.funnel[0].conversionPct).toBe(100);

      // Verify recent activity array
      expect(Array.isArray(data.recentActivity)).toBe(true);
      for (const act of data.recentActivity) {
        expect(act.id).toBeDefined();
        expect(act.contactName).toBeDefined();
        expect(act.callerName).toBeDefined();
        expect(act.status).toBeDefined();
      }
    });

    it('should support multiple date range presets (today, yesterday, week, month)', async () => {
      const presets = ['today', 'yesterday', 'week', 'month'] as const;
      for (const p of presets) {
        const data = await getDashboardOverview(p);
        expect(data.kpis).toBeDefined();
        expect(typeof data.kpis.contactsHandled).toBe('number');
      }
    });
  });

  describe('Team Operations Metrics', () => {
    it('should aggregate team-specific metrics for Reshma, Govardhan, and Interns', async () => {
      const data = await getDashboardTeams('today');

      // Reshma's Buyer Team
      expect(data.reshmaBuyers).toBeDefined();
      expect(data.reshmaBuyers.contactsHandled).toBeGreaterThanOrEqual(0);
      expect(data.reshmaBuyers.contactsConnected).toBeLessThanOrEqual(data.reshmaBuyers.contactsHandled);
      expect(data.reshmaBuyers.connectRate).toBeGreaterThanOrEqual(0);
      expect(data.reshmaBuyers.connectRate).toBeLessThanOrEqual(100);
      expect(data.reshmaBuyers.registeredBuyers).toBeGreaterThanOrEqual(0);
      expect(data.reshmaBuyers.rfqsOriginated).toBeGreaterThanOrEqual(0);

      // Govardhan's Seller Team
      expect(data.govardhanSellers).toBeDefined();
      expect(data.govardhanSellers.contactsHandled).toBeGreaterThanOrEqual(0);
      expect(data.govardhanSellers.contactsConnected).toBeLessThanOrEqual(data.govardhanSellers.contactsHandled);
      expect(data.govardhanSellers.fulfillmentRate).toBeGreaterThanOrEqual(0);
      expect(data.govardhanSellers.fulfillmentRate).toBeLessThanOrEqual(100);

      // Interns Team (3 Sub-teams)
      expect(data.internsTeam).toBeDefined();
      expect(data.internsTeam.subteam1).toBeDefined();
      expect(data.internsTeam.subteam1.revenue).toBeGreaterThanOrEqual(0);
      expect(data.internsTeam.subteam2).toBeDefined();
      expect(data.internsTeam.subteam3).toBeDefined();

      // Leaderboard
      expect(Array.isArray(data.leaderboard)).toBe(true);
      for (const agent of data.leaderboard) {
        expect(agent.name).toBeDefined();
        expect(agent.contactsHandled).toBeGreaterThanOrEqual(0);
        expect(agent.contactsConnected).toBeLessThanOrEqual(agent.contactsHandled);
        expect(agent.targetAttainment).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('Pipeline & Follow-up Health Metrics', () => {
    it('should calculate follow-up SLA, overdue recovery queue, and database quality', async () => {
      const data = await getDashboardHealth();

      expect(data.followUpSla).toBeDefined();
      expect(data.followUpSla.totalPending).toBeGreaterThanOrEqual(0);
      expect(data.followUpSla.overdueCount).toBeLessThanOrEqual(data.followUpSla.totalPending + 100);
      expect(data.followUpSla.overdueRatePct).toBeGreaterThanOrEqual(0);
      expect(data.followUpSla.overdueRatePct).toBeLessThanOrEqual(100);

      expect(Array.isArray(data.overdueList)).toBe(true);
      expect(Array.isArray(data.stalledLeads)).toBe(true);
      expect(Array.isArray(data.notConnectedReasons)).toBe(true);

      expect(data.databaseQuality).toBeDefined();
      expect(data.databaseQuality.validPhonePct).toBeGreaterThanOrEqual(0);
      expect(data.databaseQuality.validPhonePct).toBeLessThanOrEqual(100);
    });
  });

  describe('My Cockpit (Personal Agent View)', () => {
    it('should fetch personal daily target attainment and scheduled follow-up queue', async () => {
      const data = await getDashboardCockpit();

      expect(data.user).toBeDefined();
      expect(data.user.id).toBeDefined();
      expect(data.user.name).toBeDefined();

      expect(data.metrics).toBeDefined();
      expect(data.metrics.contactsHandledToday).toBeGreaterThanOrEqual(0);
      expect(data.metrics.dailyTarget).toBe(80);
      expect(data.metrics.attainmentPct).toBeGreaterThanOrEqual(0);
      expect(data.metrics.connectRate).toBeGreaterThanOrEqual(0);

      expect(Array.isArray(data.todayQueue)).toBe(true);
      expect(data.monthClosures).toBeDefined();
      expect(data.monthClosures.registeredBuyers).toBeGreaterThanOrEqual(0);
      expect(data.monthClosures.rfqsRaised).toBeGreaterThanOrEqual(0);
      expect(data.monthClosures.subscriptionsClosed).toBeGreaterThanOrEqual(0);
    });
  });
});
