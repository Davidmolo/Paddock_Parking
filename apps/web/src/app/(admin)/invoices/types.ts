import type { Invoice } from "@/lib/api";

export type InvoiceEditLine = {
  description: string;
  quantity: string;
  rate: string;
  itemType: string;
};

export type InvoiceEditTarget = Invoice & {
  lines?: {
    description: string;
    itemType: string;
    quantity: number;
    rate: number;
    amount: number;
  }[];
};