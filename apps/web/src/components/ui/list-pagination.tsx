"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { text } from "@/constants/text";
import { cn } from "@/lib/utils";

type Props = {
  page: number;
  totalPages: number;
  from: number;
  to: number;
  total: number;
  onPage: (page: number) => void;
  className?: string;
};

const footerClass =
  "flex flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between sm:px-5";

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
  if (totalPages <= 1) return null;

  return (
    <div className={cn(footerClass, className)}>
      <p className="text-center text-xs sm:text-left sm:text-sm">
        {text.admin.paginationRange(from, to, total)}
      </p>
      <div className="flex items-center justify-center gap-2 sm:justify-end">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          aria-label={text.admin.paginationPrev}
          className="min-w-9 sm:min-w-0"
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">{text.admin.paginationPrev}</span>
        </Button>
        <span className="min-w-[4.5rem] text-center text-xs font-medium tabular-nums text-[var(--ink)]">
          {text.admin.paginationPage(page, totalPages)}
        </span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          aria-label={text.admin.paginationNext}
          className="min-w-9 sm:min-w-0"
          onClick={() => onPage(page + 1)}
        >
          <span className="hidden sm:inline">{text.admin.paginationNext}</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}