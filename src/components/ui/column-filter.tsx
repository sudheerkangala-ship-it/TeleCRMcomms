'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Settings2, Check, RotateCcw, Eye } from 'lucide-react';
import { Button } from './button';

export interface ColumnDefinition {
  id: string;
  label: string;
  alwaysVisible?: boolean;
}

interface ColumnFilterProps {
  columns: ColumnDefinition[];
  visibleColumns: string[];
  onChange: (columns: string[]) => void;
  storageKey?: string;
  className?: string;
}

export function ColumnFilter({
  columns,
  visibleColumns,
  onChange,
  storageKey,
  className = '',
}: ColumnFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load saved preference from localStorage on mount if provided
  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Always ensure alwaysVisible columns are kept
          const guaranteed = Array.from(
            new Set([
              ...parsed,
              ...columns.filter((c) => c.alwaysVisible).map((c) => c.id),
            ])
          );
          onChange(guaranteed);
        }
      }
    } catch {
      // Ignore parse error
    }
  }, [storageKey]);

  // Click outside to dismiss
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toggleColumn = (colId: string) => {
    let next: string[];
    if (visibleColumns.includes(colId)) {
      // Don't hide if it's the last remaining column
      if (visibleColumns.length <= 1) return;
      next = visibleColumns.filter((id) => id !== colId);
    } else {
      next = [...visibleColumns, colId];
    }
    onChange(next);
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
    }
  };

  const handleShowAll = () => {
    const all = columns.map((c) => c.id);
    onChange(all);
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, JSON.stringify(all));
      } catch {}
    }
  };

  const handleReset = () => {
    const defaultIds = columns.map((c) => c.id);
    onChange(defaultIds);
    if (storageKey && typeof window !== 'undefined') {
      try {
        localStorage.removeItem(storageKey);
      } catch {}
    }
  };

  return (
    <div className={`relative inline-block text-left ${className}`} ref={containerRef}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        title="Customize table columns"
      >
        <Settings2 className="w-3.5 h-3.5 text-zinc-500" />
        <span>Columns</span>
        <span className="ml-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.2 text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
          {visibleColumns.length}/{columns.length}
        </span>
      </Button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-64 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl z-50 p-2 text-xs animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100 dark:border-zinc-800">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200 text-xs flex items-center gap-1">
              <Settings2 className="w-3 h-3 text-zinc-400" />
              Toggle Columns
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleShowAll}
                className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline px-1 py-0.5"
                title="Select all columns"
              >
                All
              </button>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <button
                type="button"
                onClick={handleReset}
                className="text-[10px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 px-1 py-0.5 flex items-center gap-0.5"
                title="Reset to default columns"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto space-y-0.5 pr-1 font-sans">
            {columns.map((col) => {
              const isChecked = visibleColumns.includes(col.id);
              return (
                <label
                  key={col.id}
                  className={`flex items-center justify-between px-2 py-1.5 rounded cursor-pointer transition-colors ${
                    isChecked
                      ? 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <span className="text-xs truncate mr-2">{col.label}</span>
                  <div
                    className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                      isChecked
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </div>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={isChecked}
                    disabled={col.alwaysVisible}
                    onChange={() => toggleColumn(col.id)}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
