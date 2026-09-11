import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, CheckCircle2, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface PhaseStubProps {
  moduleName: string;
  phaseNumber: number;
  description: string;
  deliverables: string[];
}

export function PhaseStub({
  moduleName,
  phaseNumber,
  description,
  deliverables,
}: PhaseStubProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Badge variant="orange">Phase {phaseNumber} Milestone: {moduleName}</Badge>
        <Link
          href="/contacts"
          className="text-xs font-semibold text-[#FF4D00] hover:text-[#E04400] flex items-center gap-1"
        >
          Return to Contacts
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <Card className="border-t-2 border-t-[#003882]">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#FF4D00]" />
            <CardTitle className="text-xs">Vertical Slice Specification</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Scheduled for implementation in Phase {phaseNumber}. Core database schema, relations, and RLS policies are already prepared in Phase 1.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Upcoming Deliverables:
          </div>
          <ul className="space-y-2 text-xs">
            {deliverables.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-zinc-600 dark:text-zinc-400">
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
