import { pl } from "@/features/i18n/pl";
import type { ReadinessLevelValue } from "@/server/api-types";
import { READINESS_LEVELS } from "@/server/validation";

/** Prototype → MVP → Ready, with the current stage highlighted and explained. */
export function StageTimeline({ readiness }: { readiness: ReadinessLevelValue }) {
  const currentIndex = READINESS_LEVELS.indexOf(readiness);
  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-3 gap-2">
        {READINESS_LEVELS.map((level, index) => {
          const reached = index <= currentIndex;
          const current = index === currentIndex;
          return (
            <li
              key={level}
              aria-current={current ? "step" : undefined}
              className={`rounded-md border px-2 py-2 text-center text-sm ${
                current
                  ? "border-primary bg-primary text-primary-foreground font-semibold"
                  : reached
                    ? "border-primary/50 bg-primary/10"
                    : "border-border text-muted-foreground"
              }`}
            >
              {pl.readiness[level]}
              {current ? <span className="sr-only"> ({pl.showcase.currentStage})</span> : null}
            </li>
          );
        })}
      </ol>
      <p className="text-sm">{pl.showcase.stages[readiness]}</p>
    </div>
  );
}
