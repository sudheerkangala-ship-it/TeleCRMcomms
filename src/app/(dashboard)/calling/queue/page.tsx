import { getCurrentUser } from '@/lib/auth/session';
import { getContactsPaginated } from '@/app/actions/contact-actions';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PhoneCall, Play } from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { redirect } from 'next/navigation';

export default async function CallingQueuePage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const contactsData = await getContactsPaginated({ limit: 30 });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            My Work Queue
          </h1>
          <p className="text-xs text-zinc-500">
            Prioritized outreach contacts queued for your active calling session
          </p>
        </div>

        <div className="flex items-center gap-2">
          {currentUser.role !== 'viewer' && (
            <Link href="/calling/logs">
              <Button
                variant="outline"
                className="text-xs font-semibold flex items-center gap-1.5 h-8 px-3.5 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 shadow-sm"
              >
                <PhoneCall className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Call Logs
              </Button>
            </Link>
          )}
          <Link href="/calling">
            <Button className="bg-[#FF4D00] hover:bg-[#E04400] text-white text-xs font-semibold flex items-center gap-2 h-8 px-3.5 shadow-sm">
              <Play className="w-3.5 h-3.5" />
              Start Calling Session
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader className="py-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm">Active Queue Priorities</CardTitle>
              <CardDescription className="text-xs">
                {contactsData.items.length} prioritized contacts assigned to your queue
              </CardDescription>
            </div>
            <Badge variant="blue">Queue Active</Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 text-zinc-500 uppercase tracking-wider font-semibold">
                  <th className="py-2.5 px-4 w-10">#</th>
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4">Company & Location</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Interest</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Last Contacted</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-sans">
                {contactsData.items.map((contact, index) => (
                  <tr
                    key={contact.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-zinc-400 text-[11px]">
                      {index + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 max-w-[180px] truncate" title={`${contact.firstName} ${contact.lastName}`}>
                        {contact.firstName} {contact.lastName}
                      </div>
                      <span className="text-[11px] text-zinc-500 max-w-[180px] truncate block" title={contact.designation || 'Decision Maker'}>
                        {contact.designation || 'Decision Maker'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-zinc-800 dark:text-zinc-200 max-w-[180px] truncate" title={contact.companyName || 'Independent'}>
                        {contact.companyName || 'Independent'}
                      </div>
                      <span className="text-[10px] text-zinc-400 max-w-[180px] truncate block" title={[contact.city, contact.state].filter(Boolean).join(', ')}>
                        {[contact.city, contact.state].filter(Boolean).join(', ') || 'India'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                      {contact.primaryPhone}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          contact.platformInterestLevel === 'hot'
                            ? 'destructive'
                            : contact.platformInterestLevel === 'warm'
                            ? 'warning'
                            : 'secondary'
                        }
                      >
                        {contact.platformInterestLevel || 'cold'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={contact.contactType === 'buyer' ? 'blue' : 'purple'}>
                        {contact.contactType}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap text-[11px]">
                      {formatDate(contact.lastContactedAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link href="/calling">
                        <Button size="sm" variant="outline" className="h-7 text-xs flex items-center gap-1">
                          <PhoneCall className="w-3 h-3 text-emerald-600" />
                          Dial
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
