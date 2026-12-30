import { CircleX, ShieldCheck, Wind } from "lucide-react";
import type { Exercise } from "@/types";

type Content = Pick<Exercise, "starting_position" | "instructions" | "breathing" | "common_mistakes"> & Partial<Pick<Exercise, "safety_tips">>;

export function Instructions({ exercise: e }: { exercise: Content }) {
  return (
    <div className="space-y-7">
      {e.starting_position && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Starting position</h2>
          <p className="leading-relaxed text-ink/90">{e.starting_position}</p>
        </section>
      )}
      {e.instructions.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">How to do it</h2>
          <ol className="space-y-3">
            {e.instructions.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-lime-dim text-sm font-semibold text-lime">{i + 1}</span>
                <span className="pt-0.5 leading-relaxed text-ink/90">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {e.breathing && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Breathing</h2>
          <p className="flex gap-3 leading-relaxed text-ink/90"><Wind className="mt-1 size-5 shrink-0 text-muted" aria-hidden /> {e.breathing}</p>
        </section>
      )}
      <IconList title="Common mistakes" items={e.common_mistakes} icon={<CircleX className="mt-0.5 size-5 shrink-0 text-coral" aria-hidden />} />
      <IconList title="Stay safe" items={e.safety_tips ?? []} icon={<ShieldCheck className="mt-0.5 size-5 shrink-0 text-lime" aria-hidden />} />
    </div>
  );
}

function IconList({ title, items, icon }: { title: string; items: string[]; icon: React.ReactNode }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ul className="space-y-2.5">
        {items.map((item, i) => <li key={i} className="flex gap-3 leading-relaxed text-ink/90">{icon} {item}</li>)}
      </ul>
    </section>
  );
}
