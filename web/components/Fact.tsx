import { Term } from "@/components/Term";
import type { GlossaryKey } from "@/lib/glossary";

/** One figure with its name and what it means. */
export function Fact({
  term,
  label,
  value,
  phrase,
}: {
  term: GlossaryKey;
  label: string;
  value: string;
  phrase: string;
}) {
  return (
    <div>
      <p className="text-xs text-muted">
        <Term name={term}>{label}</Term>
      </p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-sm text-text-soft">{phrase}</p>
    </div>
  );
}
