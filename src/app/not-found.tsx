import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FileQuestion, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col justify-center items-center p-6 text-zinc-100 font-sans">
      <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 p-8 shadow-2xl space-y-6 text-center backdrop-blur">
        <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center mx-auto text-blue-400">
          <FileQuestion className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight text-white">
            Page Not Found
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            The requested page, contact ID, or resource does not exist or may have been archived.
          </p>
        </div>

        <div className="pt-2">
          <Link href="/contacts">
            <Button
              variant="default"
              size="sm"
              className="inline-flex items-center gap-1.5 font-medium"
            >
              <Home className="w-4 h-4" />
              Return to Contacts
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
