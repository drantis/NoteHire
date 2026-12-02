"use client";

import { useState } from "react";

export interface Summary {
  candidateSummary: string;
  keyStrengths: string[];
  areasOfConcern: string[];
  nextSteps: string[];
}

export function summaryToText(title: string, s: Summary): string {
  const list = (a: string[]) => a.map((i) => `- ${i}`).join("\n");
  return [
    title,
    "",
    s.candidateSummary,
    "",
    "Strengths",
    list(s.keyStrengths),
    "",
    "Concerns",
    list(s.areasOfConcern),
    "",
    "Next steps",
    list(s.nextSteps),
  ].join("\n");
}

function Section({
  label,
  color,
  mark,
  items,
}: {
  label: string;
  color: string;
  mark: string;
  items: string[];
}) {
  return (
    <div>
      <h3 className={`text-sm font-semibold uppercase tracking-wide mb-2 ${color}`}>{label}</h3>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-zinc-200">
            <span className={`${color} mt-1`}>{mark}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SummaryCard({ title, summary }: { title: string; summary: Summary }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(summaryToText(title, summary));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-900/20 to-purple-900/20 p-6">
      <div className="flex items-center justify-between mb-6 gap-4">
        <h2 className="text-2xl font-bold text-white">Recruiter notes</h2>
        <button
          onClick={copy}
          className="shrink-0 px-3 py-1.5 rounded-lg text-sm bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="space-y-6">
        <div>
          <h3 className="text-sm font-semibold text-blue-400 uppercase tracking-wide mb-2">
            Candidate summary
          </h3>
          <p className="text-zinc-200 leading-relaxed">{summary.candidateSummary}</p>
        </div>
        <Section label="Key strengths" color="text-green-400" mark="✓" items={summary.keyStrengths} />
        <Section label="Areas of concern" color="text-yellow-400" mark="⚠" items={summary.areasOfConcern} />
        <Section label="Recommended next steps" color="text-purple-400" mark="→" items={summary.nextSteps} />
      </div>
    </div>
  );
}
