"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  Mail,
  Clock,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";

function relativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

const eventIcons: Record<string, typeof Mail> = {
  request_notification: Mail,
  overdue_reminder: Clock,
  return_confirmation: CheckCircle2,
  admin_action: ShieldAlert,
};

const eventLabels: Record<string, string> = {
  request_notification: "Notification sent",
  overdue_reminder: "Overdue reminder sent",
  return_confirmation: "Return confirmed",
  admin_action: "Admin action",
};

export function AutomationTimeline({
  referenceId,
}: {
  referenceId: string;
}) {
  const events = useQuery(api.automationEvents.listByReference, {
    referenceId,
  });

  if (events === undefined) return null;
  if (events.length === 0) return null;

  return (
    <div className="mt-3 space-y-2">
      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Automation Activity
      </h4>
      <div className="space-y-1.5">
        {events.map((event) => {
          const Icon = eventIcons[event.type] ?? AlertCircle;
          const label = eventLabels[event.type] ?? event.type;
          const time = event.sentAt ?? event._creationTime;
          const isFailed = event.status === "failed";

          return (
            <div
              key={event._id}
              className="flex items-center gap-2 text-xs text-muted-foreground"
            >
              <Icon
                className={`h-3.5 w-3.5 flex-shrink-0 ${
                  isFailed ? "text-destructive" : "text-primary"
                }`}
              />
              <span className={isFailed ? "text-destructive" : ""}>
                {label}
                {event.channel === "mock" && " (mock)"}
                {isFailed && " — failed"}
              </span>
              <span className="ml-auto text-muted-foreground/60">
                {relativeTime(time)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
