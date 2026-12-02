import {
  catalogEntry,
  catalogQuickBooksCompanies,
} from "@/lib/property-catalog";
import type { QuickBooksYardCatalogRow } from "./types";

/** Static catalog rows — not rebuilt on parent re-renders. */
export const QUICKBOOKS_YARD_ROWS: QuickBooksYardCatalogRow[] =
  catalogQuickBooksCompanies().map((row) => ({
    propertyId: row.propertyId,
    company: row.company,
    shortName: catalogEntry(row.propertyId)?.shortName ?? row.propertyId,
  }));