import { ReactNode } from "react";
import { AutomationTimeline } from "./AutomationTimeline";
import { daysBetween, daysUntil, formatRange } from "@/lib/dates";

function describeDue(daysLeft: number) {
  if (daysLeft < 0) {
    const late = -daysLeft;
    return `${late} day${late === 1 ? "" : "s"} overdue`;
  }
  if (daysLeft === 0) return "Due today";
  if (daysLeft === 1) return "Due tomorrow";
  return `${daysLeft} days left`;
}

interface LoanCardProps {
  loan: { _id: string; toolName: string; startDate: string; endDate: string };
  counterpart: string;
  action?: ReactNode;
}

export function LoanCard({ loan, counterpart, action }: LoanCardProps) {
  const daysLeft = daysUntil(loan.endDate);
  const total = Math.max(1, daysBetween(loan.startDate, loan.endDate));
  const progress = Math.min(100, Math.max(4, ((total - daysLeft) / total) * 100));
  const tone =
    daysLeft < 0
      ? { text: "text-destructive", bar: "bg-destructive" }
      : daysLeft <= 1
        ? { text: "text-foreground", bar: "bg-accent" }
        : { text: "text-foreground", bar: "bg-primary" };

  return (
    <article className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div>
          <h4 className="text-base font-semibold">{loan.toolName}</h4>
          <p className="text-sm text-muted-foreground">{counterpart}</p>
        </div>
        <p className={`text-sm font-semibold ${tone.text}`}>
          {describeDue(daysLeft)}
        </p>
      </div>
      <div aria-hidden className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {formatRange(loan.startDate, loan.endDate)}
        </p>
        {action}
      </div>
      <AutomationTimeline referenceId={loan._id} />
    </article>
  );
}
