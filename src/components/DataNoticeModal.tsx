import { ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface DatasetMeta {
  recordCount: number;
  compiled: string;
  audited: string;
  note: string;
  statsCoverage: Record<string, { first_match: string; last_match: string; matches: number }>;
  formatCounts: Record<
    string,
    { usable: number; verified: number; unverified: number; knownShort: number; withheldOrNoData: number }
  >;
  noStatsAtAll: number;
  photoAvailable: number;
  viceCaptainEligible: number;
}

interface DataNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

export function DataNoticeModal({ open, onClose }: DataNoticeModalProps) {
  const [meta, setMeta] = useState<DatasetMeta | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/dataset/meta')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setMeta(data as DatasetMeta);
      })
      .catch(() => {});

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02050B]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
    >
      <div className="animate-card-reveal flex max-h-[86vh] w-full max-w-2xl flex-col rounded-xl border border-slate-700/80 bg-[#0B1324] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2
              id="audit-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-slate-50 uppercase"
            >
              Dataset Sources & Audit Notes
            </h2>
            <p className="text-xs text-slate-400">
              Compiled & audited {meta?.audited ?? '2026-12-30'} · Exact {meta?.recordCount ?? 300} player records
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close audit modal"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-300">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#070C17] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-sky-300">
                {meta?.recordCount ?? 300}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Player records</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070C17] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-slate-100">
                {meta?.noStatsAtAll ?? 95}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">No stats at all</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070C17] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-slate-100">
                {meta?.photoAvailable ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Verified photos</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070C17] p-3">
              <div className="font-mono-tabular text-xl font-semibold text-amber-300">
                {meta?.viceCaptainEligible ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Vice-Cap eligible</div>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Format Coverage & Verification Breakdown
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#070C17] text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Format</th>
                    <th className="px-3 py-2.5 font-medium">Cutoff</th>
                    <th className="px-3 py-2.5 font-medium text-right">Verified</th>
                    <th className="px-3 py-2.5 font-medium text-right">Unverified</th>
                    <th className="px-3 py-2.5 font-medium text-right">Short</th>
                    <th className="px-3 py-2.5 font-medium text-right">Withheld/None</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 font-mono-tabular">
                  {(['test', 'odi', 't20i'] as const).map((fmt) => {
                    const row = meta?.formatCounts?.[fmt];
                    const cov = meta?.statsCoverage?.[fmt];
                    return (
                      <tr key={fmt} className="text-slate-200">
                        <td className="px-3 py-2.5 font-sans font-semibold uppercase">{fmt}</td>
                        <td className="px-3 py-2.5 text-slate-400">{cov?.last_match ?? '–'}</td>
                        <td className="px-3 py-2.5 text-right text-emerald-300">{row?.verified ?? '–'}</td>
                        <td className="px-3 py-2.5 text-right text-amber-300">{row?.unverified ?? '–'}</td>
                        <td className="px-3 py-2.5 text-right text-rose-300">{row?.knownShort ?? '–'}</td>
                        <td className="px-3 py-2.5 text-right text-slate-400">{row?.withheldOrNoData ?? '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Key Audit Guardrails Enforced
            </h3>
            <ul className="space-y-1.5 text-slate-300">
              <li>• Pre-2002/2003 careers and Afghanistan records without covered match data display <strong className="text-slate-100">Data unavailable</strong> — never fabricated zeros.</li>
              <li>• Only <code className="font-mono text-xs text-emerald-300">replaced_with_reference</code> and <code className="font-mono text-xs text-emerald-300">core_totals_match_reference</code> rows are labeled reference-verified.</li>
              <li>• <code className="font-mono text-xs text-amber-300">computed_unverified</code> and <code className="font-mono text-xs text-rose-300">known_short_of_reference</code> (e.g. Virat Kohli ODI) stay explicitly flagged.</li>
              <li>• All 300 player photo fields are <code className="font-mono text-xs text-slate-200">null</code>; text-based broadcast cards are rendered without stock or unrelated images.</li>
              <li>• Vice-Captain, Captain, Timing Specialist, and Reflexes Specialist have no verified objective rating metric and are reported as unsupported comparisons post-draft.</li>
            </ul>
          </section>

          <section className="space-y-2 border-t border-slate-800 pt-4">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Attribution
            </h3>
            <p className="text-xs text-slate-400">
              Match statistics derive from Cricsheet (ODC-BY 1.0). Player identifiers and register metadata reference ESPNcricinfo-derived registers (`cricketdata`).
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <a
                href="https://cricsheet.org/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
              >
                cricsheet.org <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href="https://github.com/robjhyndman/cricketdata"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
              >
                robjhyndman/cricketdata <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
