"use client";

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getCategoryLabel, getConditionLabel } from "@/lib/categories";
import { Wrench, ShieldCheck } from "lucide-react";
import { ReactNode } from "react";

interface ToolCardPublicProps {
  variant: "public";
  name: string;
  category: string;
}

interface ToolCardFullProps {
  variant: "full";
  name: string;
  category: string;
  condition: string;
  description?: string;
  ownerName?: string;
  isTrustedLender?: boolean;
  isAvailable: boolean;
  isOwn?: boolean;
  actions?: ReactNode;
}

type ToolCardProps = ToolCardPublicProps | ToolCardFullProps;

export function ToolCard(props: ToolCardProps) {
  const { name, category } = props;

  if (props.variant === "public") {
    return (
      <Card className="transition-shadow hover:shadow-md">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <CardTitle className="text-base font-semibold leading-tight">
              {name}
            </CardTitle>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
              <Wrench className="h-4 w-4 text-primary" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Badge variant="secondary">{getCategoryLabel(category)}</Badge>
        </CardContent>
      </Card>
    );
  }

  const { condition, description, ownerName, isTrustedLender, isAvailable, isOwn, actions } =
    props;

  return (
    <Card className="flex flex-col transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-semibold leading-tight">
            {name}
          </CardTitle>
          <Badge variant={isAvailable ? "default" : "secondary"}>
            {isAvailable ? "Available" : "Lent Out"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">{getCategoryLabel(category)}</Badge>
          <Badge variant="outline">{getConditionLabel(condition)}</Badge>
        </div>
        {description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {description}
          </p>
        )}
        {ownerName && !isOwn && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            Listed by {ownerName}
            {isTrustedLender && (
              <span className="inline-flex items-center gap-0.5 text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                Trusted
              </span>
            )}
          </p>
        )}
      </CardContent>
      {actions && <CardFooter className="pt-0">{actions}</CardFooter>}
    </Card>
  );
}
