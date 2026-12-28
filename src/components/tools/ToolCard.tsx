"use client";

import { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ToolIcon } from "@/components/tools/ToolIcon";
import {
  getCategoryLabel,
  getConditionLabel,
  type Category,
  type Condition,
} from "@/lib/categories";
import { daysUntil, formatDay } from "@/lib/dates";

interface ToolCardPublicProps {
  variant: "public";
  name: string;
  category: Category;
}

interface ToolCardFullProps {
  variant: "full";
  name: string;
  category: Category;
  condition: Condition;
  description?: string;
  ownerName?: string;
  isTrustedLender?: boolean;
  isAvailable: boolean;
  dueBack?: string;
  isOwn?: boolean;
  actions?: ReactNode;
}

type ToolCardProps = ToolCardPublicProps | ToolCardFullProps;

export function ToolCard(props: ToolCardProps) {
  const { name, category } = props;

  if (props.variant === "public") {
    return (
      <article className="flex items-center gap-4 rounded-xl border bg-card p-3">
        <div className="pegboard flex size-16 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
          <ToolIcon category={category} className="size-8" />
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{name}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {getCategoryLabel(category)}
          </p>
        </div>
      </article>
    );
  }

  const {
    condition,
    description,
    ownerName,
    isTrustedLender,
    isAvailable,
    dueBack,
    isOwn,
    actions,
  } = props;

  const isOverdue = !isAvailable && !!dueBack && daysUntil(dueBack) < 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-lg hover:shadow-primary/5">
      <div
        className={`pegboard relative flex h-32 items-center justify-center bg-secondary ${
          isAvailable ? "text-primary" : "text-muted-foreground"
        }`}
      >
        <ToolIcon category={category} className="size-14" />
        <span
          className={`absolute left-3 top-3 rounded-md px-2 py-1 text-xs font-semibold ${
            isAvailable
              ? "bg-primary text-primary-foreground"
              : isOverdue
                ? "bg-destructive text-white"
                : "bg-accent text-accent-foreground"
          }`}
        >
          {isAvailable
            ? "Available"
            : dueBack
              ? `${isOverdue ? "Overdue since" : "Due back"} ${formatDay(dueBack)}`
              : "Lent out"}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-base font-semibold leading-snug">{name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {getCategoryLabel(category)}, {getConditionLabel(condition).toLowerCase()}
        </p>
        {description && (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-foreground/80">
            {description}
          </p>
        )}
        <div className="mt-auto pt-4">
          {ownerName && !isOwn && (
            <p className="mb-4 flex items-center gap-2 text-sm">
              <span
                aria-hidden
                className="flex size-7 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground"
              >
                {ownerName.charAt(0)}
              </span>
              {ownerName}
              {isTrustedLender && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  Trusted
                </span>
              )}
            </p>
          )}
          {actions}
        </div>
      </div>
    </article>
  );
}
