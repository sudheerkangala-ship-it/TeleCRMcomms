'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Award } from 'lucide-react';
import Link from 'next/link';
import { DashboardTeamsData } from '@/app/actions/dashboard-actions';

interface TabTeamsProps {
  data: DashboardTeamsData;
  dateRange?: string;
}

export function TabTeams({ data }: TabTeamsProps) {
  const { reshmaBuyers, govardhanSellers, internsTeam, leaderboard } = data;

  return (
    <div className="space-y-4">
      {/* 1. THREE TEAMS OPERATIONAL CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* TEAM 1: RESHMA'S BUYERS TEAM */}
        <Card className="border-blue-200 dark:border-blue-900/60 shadow-xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-600" />
          <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    {reshmaBuyers.teamName}
                  </CardTitle>
                  <Badge variant="blue" className="text-[10px]">
                    Buyers Hub
                  </Badge>
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Cold Buyer Acquisition & Registration
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-[11px] text-zinc-600">
                {reshmaBuyers.membersCount} callers
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800">
                <span className="text-[10px] text-zinc-400 block font-medium">Contacts Handled</span>
                <span className="text-base font-bold font-mono text-zinc-900 dark:text-zinc-50">
                  {reshmaBuyers.contactsHandled}
                </span>
                <span className="text-[10px] text-emerald-600 font-mono block mt-0.5">
                  {reshmaBuyers.connectRate}% connect
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40">
                <span className="text-[10px] text-blue-700 dark:text-blue-300 block font-medium">Registered Buyers</span>
                <span className="text-base font-bold font-mono text-blue-800 dark:text-blue-200">
                  {reshmaBuyers.registeredBuyers}
                </span>
                <span className="text-[10px] text-zinc-400 block mt-0.5">
                  {reshmaBuyers.rfqsOriginated} RFQs raised
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-zinc-400 block uppercase font-bold">Midnight Handoff Queue</span>
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {reshmaBuyers.handoffQueueCount} buyers ready
                </span>
              </div>
              <Link href="/calling">
                <Button size="sm" variant="outline" className="h-7 text-[11px] px-2">
                  Calling Queue
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* TEAM 2: GOVARDHAN'S SELLERS & QUOTATION TEAM */}
        <Card className="border-indigo-200 dark:border-indigo-900/60 shadow-xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-indigo-600" />
          <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    {govardhanSellers.teamName}
                  </CardTitle>
                  <Badge variant="purple" className="text-[10px]">
                    RFQ Fulfilment
                  </Badge>
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Seller Onboarding & Quotations Match
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-[11px] text-zinc-600">
                {govardhanSellers.membersCount} callers
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800">
                <span className="text-[10px] text-zinc-400 block font-medium">Contacts Handled</span>
                <span className="text-base font-bold font-mono text-zinc-900 dark:text-zinc-50">
                  {govardhanSellers.contactsHandled}
                </span>
                <span className="text-[10px] text-emerald-600 font-mono block mt-0.5">
                  {govardhanSellers.connectRate}% connect
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40">
                <span className="text-[10px] text-indigo-700 dark:text-indigo-300 block font-medium">Quotes Collected</span>
                <span className="text-base font-bold font-mono text-indigo-800 dark:text-indigo-200">
                  {govardhanSellers.quotesCollected}
                </span>
                <span className="text-[10px] text-zinc-400 block mt-0.5">
                  {govardhanSellers.rfqsReceivedFromHandoff} active RFQs
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-zinc-400 block uppercase font-bold">RFQ Quoting Fulfilment</span>
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {govardhanSellers.fulfillmentRate}% fulfilled
                </span>
              </div>
              <Link href="/calling/queue">
                <Button size="sm" variant="outline" className="h-7 text-[11px] px-2">
                  RFQ Queue
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* TEAM 3: INTERNS TEAM (3 SUB-QUEUES) */}
        <Card className="border-emerald-200 dark:border-emerald-900/60 shadow-xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-600" />
          <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    {internsTeam.teamName}
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-300">
                    Monetization
                  </Badge>
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  3 Specialized Sub-queues
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-[11px] text-zinc-600">
                {internsTeam.membersCount} interns
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-3.5 space-y-2.5 text-xs">
            {/* Sub-team 1 */}
            <div className="p-2 rounded-md bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 flex items-center justify-between">
              <div>
                <span className="font-semibold text-emerald-950 dark:text-emerald-200 text-[11px] block">
                  Sub-1: ₹7,500 Subscriptions
                </span>
                <span className="text-[10px] text-zinc-500">
                  {internsTeam.subteam1.pitchesLogged} pitches · {internsTeam.subteam1.subscriptionsClosed} closed
                </span>
              </div>
              <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                ₹{internsTeam.subteam1.revenue.toLocaleString('en-IN')}
              </div>
            </div>

            {/* Sub-team 2 */}
            <div className="p-2 rounded-md bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200 text-[11px] block">
                  Sub-2: Cold DB Seller Onboarding
                </span>
                <span className="text-[10px] text-zinc-500">
                  {internsTeam.subteam2.coldSellersHandled} calls dialed
                </span>
              </div>
              <div className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                {internsTeam.subteam2.registeredSellers} registered
              </div>
            </div>

            {/* Sub-team 3 */}
            <div className="p-2 rounded-md bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200 text-[11px] block">
                  Sub-3: Self-Sourced Suppliers
                </span>
                <span className="text-[10px] text-zinc-500">
                  {internsTeam.subteam3.selfSourcedLeads} suppliers acquired
                </span>
              </div>
              <div className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                {internsTeam.subteam3.dealsClosed} deals
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. AGENT PRODUCTIVITY LEADERBOARD */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Daily Telecalling Agent Leaderboard
              </CardTitle>
            </div>
            <span className="text-[11px] text-zinc-400 font-mono">
              Target: 80 contacts / day
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Rank & Agent</th>
                  <th className="py-2.5 px-4">Team</th>
                  <th className="py-2.5 px-4 font-mono text-right">Contacts Handled</th>
                  <th className="py-2.5 px-4 font-mono text-right">Connected</th>
                  <th className="py-2.5 px-4 font-mono text-right">Connect Rate</th>
                  <th className="py-2.5 px-4 font-mono text-right">Positive</th>
                  <th className="py-2.5 px-4 text-right">Daily Target Attainment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {leaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-400 text-xs">
                      No agent activity logged in this time window.
                    </td>
                  </tr>
                ) : (
                  leaderboard.map((agent, index) => (
                    <tr key={agent.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition-colors">
                      <td className="py-3 px-4 flex items-center gap-2.5">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] font-mono ${
                            index === 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : index === 1
                              ? 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200'
                              : index === 2
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'text-zinc-400'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <div>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100 block">
                            {agent.name}
                          </span>
                          <span className="text-[10px] text-zinc-400 uppercase">
                            {agent.role}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <Badge variant="outline" className="text-[10px] font-normal">
                          {agent.teamName}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-right text-zinc-900 dark:text-zinc-100">
                        {agent.contactsHandled}
                      </td>

                      <td className="py-3 px-4 font-mono text-right text-emerald-600 dark:text-emerald-400 font-medium">
                        {agent.contactsConnected}
                      </td>

                      <td className="py-3 px-4 font-mono text-right text-zinc-700 dark:text-zinc-300">
                        {agent.connectRate}%
                      </td>

                      <td className="py-3 px-4 font-mono text-right text-purple-600 dark:text-purple-400 font-medium">
                        {agent.positiveCount}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-20 bg-zinc-100 dark:bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-1.5 rounded-full ${
                                agent.targetAttainment >= 100
                                  ? 'bg-emerald-500'
                                  : agent.targetAttainment >= 60
                                  ? 'bg-blue-500'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.min(100, agent.targetAttainment)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 w-10">
                            {agent.targetAttainment}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
