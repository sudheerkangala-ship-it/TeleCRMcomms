import { requireRole } from '@/lib/auth/session';
import { getDispositionsList } from '@/app/actions/calling-actions';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Plus, Check, X, ShieldAlert, Sparkles, AlertCircle } from 'lucide-react';

export default async function AdminDispositionsPage() {
  await requireRole(['admin']);
  const dispositions = await getDispositionsList();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <Button size="sm" className="bg-[#FF4D00] hover:bg-[#E04400] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm">
          <Plus className="w-3.5 h-3.5" />
          Add Custom Disposition
        </Button>
      </div>

      <Card>
        <CardHeader className="py-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm">Configured Outcome Dispositions</CardTitle>
              <CardDescription className="text-xs">
                Seeded with standard B2B procurement outreach dispositions. Assigned keyboard shortcuts 1 through 9.
              </CardDescription>
            </div>
            <Badge variant="outline">{dispositions.length} Dispositions Total</Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 text-zinc-500 uppercase tracking-wider font-semibold">
                  <th className="py-2.5 px-4 w-12">Key</th>
                  <th className="py-2.5 px-4">Disposition Name</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4 text-center">Positive Outcome</th>
                  <th className="py-2.5 px-4 text-center">Enforces Follow-up</th>
                  <th className="py-2.5 px-4 text-center">Mandatory Notes</th>
                  <th className="py-2.5 px-4">Next Pipeline Stage</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-sans">
                {dispositions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-zinc-500">
                      No dispositions configured yet. Run database seed or add a custom disposition.
                    </td>
                  </tr>
                ) : (
                  dispositions.map((disp, index) => (
                  <tr
                    key={disp.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {index < 9 ? `[${index + 1}]` : index === 9 ? '[0]' : '-'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">
                      {disp.name}
                    </td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300">
                      <Badge variant="outline">{disp.category}</Badge>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {disp.isPositive ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
                          <Check className="w-3.5 h-3.5" /> Positive
                        </span>
                      ) : (
                        <span className="text-zinc-400 text-[11px]">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {disp.requiresFollowUp ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 font-semibold">
                          <AlertCircle className="w-3 h-3" /> Mandatory
                        </span>
                      ) : (
                        <span className="text-zinc-400 text-[11px]">Optional</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {disp.requiresNote ? (
                        <span className="text-zinc-700 dark:text-zinc-300 font-medium text-[11px]">Required</span>
                      ) : (
                        <span className="text-zinc-400 text-[11px]">No</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-600 dark:text-zinc-400 text-[11px]">
                      {disp.nextStage || '-'}
                    </td>
                    <td className="py-3 px-4">
                      {disp.active ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" /> Inactive
                        </span>
                      )}
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
