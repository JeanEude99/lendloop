"use client";

import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useSearchParams } from "next/navigation";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolGrid } from "@/components/tools/ToolGrid";
import { CategoryBoard } from "@/components/tools/CategoryBoard";
import { CategoryFilter } from "@/components/tools/CategoryFilter";
import { parseCategory } from "@/lib/categories";
import { Suspense } from "react";

const STEPS = [
  {
    title: "Pick a tool and your dates",
    body: "Send the owner a request with a short note about the job.",
  },
  {
    title: "The owner says yes",
    body: "You get an email, and the tool is reserved in your name.",
  },
  {
    title: "Bring it back on time",
    body: "If a loan runs late, the borrower gets a reminder, so owners don't have to chase.",
  },
];

function ToolBrowseSection() {
  const searchParams = useSearchParams();
  const category = parseCategory(searchParams.get("category"));
  const tools = useQuery(api.tools.listPublic, category ? { category } : {});

  return (
    <>
      <CategoryFilter />
      <ToolGrid
        isLoading={tools === undefined}
        isEmpty={tools !== undefined && tools.length === 0}
        emptyMessage="Nothing on the shelf here right now."
      >
        {tools?.map((tool) => (
          <ToolCard
            key={tool._id}
            variant="public"
            name={tool.name}
            category={tool.category}
          />
        ))}
      </ToolGrid>
    </>
  );
}

export default function Home() {
  const { isSignedIn } = useAuth();

  return (
    <div className="flex flex-col">
      <section className="px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div>
            <h1 className="text-balance text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">
              Your street already owns the drill you need.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              Borrow tools from neighbours, lend the ones sitting in your
              garage, and always know who has what.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {isSignedIn ? (
                <Link
                  href="/browse"
                  className={cn(buttonVariants(), "h-11 px-5 text-base")}
                >
                  Find a tool
                </Link>
              ) : (
                <Link
                  href="/sign-in"
                  className={cn(buttonVariants(), "h-11 px-5 text-base")}
                >
                  Sign in to lend or borrow
                </Link>
              )}
              <a
                href="#browse"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-11 px-5 text-base"
                )}
              >
                See what&apos;s available
              </a>
            </div>
          </div>
          <CategoryBoard />
        </div>
      </section>

      <section className="border-y bg-card px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-2xl font-bold tracking-tight">
            How a loan works
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t-2 border-primary pt-4">
                <span className="text-sm font-semibold text-primary">
                  {i + 1}
                </span>
                <h3 className="mt-1 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 max-w-sm leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="browse" className="scroll-mt-16 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <h2 className="text-2xl font-bold tracking-tight">
            On the shelf today
          </h2>
          <Suspense>
            <ToolBrowseSection />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
