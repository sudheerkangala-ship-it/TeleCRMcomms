'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, X, RotateCw, CheckCircle2 } from 'lucide-react';
import { createDisposition } from '@/app/actions/calling-actions';
import { toast } from 'sonner';

export function DispositionFormModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Interested',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: false,
    nextStage: 'lead',
    sortOrder: 10,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Disposition name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createDisposition({
        name: formData.name.trim(),
        category: formData.category,
        isPositive: formData.isPositive,
        requiresFollowUp: formData.requiresFollowUp,
        requiresNote: formData.requiresNote,
        nextStage: formData.nextStage || null,
        sortOrder: Number(formData.sortOrder) || 0,
      });

      if (res.success) {
        toast.success(`Disposition "${formData.name}" created successfully`);
        setIsOpen(false);
        setFormData({
          name: '',
          category: 'Interested',
          isPositive: false,
          requiresFollowUp: false,
          requiresNote: false,
          nextStage: 'lead',
          sortOrder: 10,
        });
      } else {
        toast.error(res.error || 'Failed to create disposition');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error creating disposition';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        onClick={() => setIsOpen(true)}
        className="bg-[#FF4D00] hover:bg-[#E04400] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Custom Disposition
      </Button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-4 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  New Call Disposition
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Add an outcome classification for the telecaller console.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Disposition Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quotation Sent - Followup Monday"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="Interested">Interested / Qualified</option>
                    <option value="Follow-up">Follow-up Required</option>
                    <option value="Not Interested">Not Interested</option>
                    <option value="Unreachable">Unreachable / Invalid</option>
                    <option value="Suppression">Suppression / DND</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Next Pipeline Stage
                  </label>
                  <select
                    value={formData.nextStage}
                    onChange={(e) => setFormData({ ...formData, nextStage: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="lead">Lead</option>
                    <option value="contacted">Contacted</option>
                    <option value="qualified">Qualified</option>
                    <option value="opportunity">Opportunity</option>
                    <option value="customer">Customer</option>
                    <option value="lost">Lost</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Sort Order / Key Index
                </label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={formData.sortOrder}
                  onChange={(e) => setFormData({ ...formData, sortOrder: Number(e.target.value) })}
                  className="w-24 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Behavior Checkboxes */}
              <div className="space-y-2 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isPositive}
                    onChange={(e) => setFormData({ ...formData, isPositive: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                    Positive Outcome (counts toward trade leads)
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.requiresFollowUp}
                    onChange={(e) => setFormData({ ...formData, requiresFollowUp: e.target.checked })}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                    Enforces Follow-up Task Creation
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.requiresNote}
                    onChange={(e) => setFormData({ ...formData, requiresNote: e.target.checked })}
                    className="rounded text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                    Requires Mandatory Notes from Telecaller
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsOpen(false)}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="h-8 text-xs bg-[#FF4D00] hover:bg-[#E04400] text-white"
                >
                  {isSubmitting ? (
                    <>
                      <RotateCw className="h-3.5 w-3.5 animate-spin mr-1" />
                      Saving...
                    </>
                  ) : (
                    'Create Disposition'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
