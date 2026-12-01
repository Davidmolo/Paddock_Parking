"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { text } from "@/constants/text";

type Props = {
  page: number;
  totalPages: number;
  from: number;
  to: number;
  total: number;
  onPage: (page: number) => void;
  className?: string;
};

export function ListPagination({
  page,
  totalPages,
  from,
  to,
  total,
  onPage,
  className,
}: Props) {
  if (total <= 0) return null;

  return (
    <div
      className={
        className ??
        "flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-sm text-[var(--muted)]"
      }
    >
      <p>{text.admin.paginationRange(from, to, total)}</p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          aria-label={text.admin.paginationPrev}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          {text.admin.paginationPrev}
        </Button>
        <span className="tabular-nums text-xs font-medium text-[var(--ink)]">
          {text.admin.paginationPage(page, totalPages)}
        </span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          aria-label={text.admin.paginationNext}
          onClick={() => onPage(page + 1)}
        >
          {text.admin.paginationNext}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}