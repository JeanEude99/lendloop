"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CATEGORIES,
  CONDITIONS,
  type Category,
  type Condition,
} from "@/lib/categories";
import { getErrorMessage } from "@/lib/errors";
import { Plus, Pencil } from "lucide-react";

interface ToolFormDialogProps {
  mode: "create" | "edit";
  tool?: {
    _id: Id<"tools">;
    name: string;
    description: string;
    category: Category;
    condition: Condition;
  };
  trigger?: React.ReactElement;
}

export function ToolFormDialog({ mode, tool, trigger }: ToolFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(tool?.name ?? "");
  const [description, setDescription] = useState(tool?.description ?? "");
  const [category, setCategory] = useState<Category | "">(tool?.category ?? "");
  const [condition, setCondition] = useState<Condition | "">(tool?.condition ?? "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);

  function resetForm() {
    if (mode === "create") {
      setName("");
      setDescription("");
      setCategory("");
      setCondition("");
    }
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Tool name is required");
      return;
    }
    if (name.length > 100) {
      setError("Name must be at most 100 characters");
      return;
    }
    if (!category) {
      setError("Category is required");
      return;
    }
    if (!condition) {
      setError("Condition is required");
      return;
    }
    if (description.length > 500) {
      setError("Description must be at most 500 characters");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "edit" && tool) {
        await updateTool({
          toolId: tool._id,
          name: name.trim(),
          description: description.trim(),
          category,
          condition,
        });
      } else {
        await createTool({
          name: name.trim(),
          description: description.trim(),
          category,
          condition,
        });
      }
      setOpen(false);
      resetForm();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save this tool. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v && mode === "edit" && tool) {
          setName(tool.name);
          setDescription(tool.description);
          setCategory(tool.category);
          setCondition(tool.condition);
        }
        if (!v) resetForm();
      }}
    >
      <DialogTrigger
        render={
          trigger ?? (
            <Button size="sm" className="gap-2">
              {mode === "create" ? (
                <>
                  <Plus className="h-4 w-4" /> Add Tool
                </>
              ) : (
                <>
                  <Pencil className="h-4 w-4" /> Edit
                </>
              )}
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "List a New Tool" : "Edit Tool"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tool-name">Name *</Label>
            <Input
              id="tool-name"
              placeholder="e.g. Cordless Drill"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tool-category">Category *</Label>
            <Select value={category} onValueChange={(v) => setCategory(v ?? "")}>
              <SelectTrigger id="tool-category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tool-condition">Condition *</Label>
            <Select value={condition} onValueChange={(v) => setCondition(v ?? "")}>
              <SelectTrigger id="tool-condition">
                <SelectValue placeholder="Select condition" />
              </SelectTrigger>
              <SelectContent>
                {CONDITIONS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tool-description">
              Description{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="tool-description"
              placeholder="Describe your tool, its brand, any notes for borrowers..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              {description.length}/500
            </p>
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "List Tool"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
