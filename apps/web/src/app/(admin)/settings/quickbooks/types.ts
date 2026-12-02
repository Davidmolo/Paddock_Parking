export type QuickBooksConnectionRow = {
  realmId: string;
  propertyId?: string;
  yardShortName?: string;
  environment: string;
  connectedAt: string;
  lastSyncAt?: string;
  lastSyncSummary?: string;
};

export type QuickBooksYardCatalogRow = {
  propertyId: string;
  company: string;
  shortName: string;
};