import { identifiedEntitySchema } from './identified-entity.schema.js';

export type ListEntityStateKey =
  | 'customers'
  | 'lots'
  | 'invoices'
  | 'invoiceLines'
  | 'paymentApplications'
  | 'moveOuts'
  | 'emailLogs'
  | 'qbSyncLogs'
  | 'supportLogs'
  | 'cancellations'
  | 'payments'
  | 'collections'
  | 'leases'
  | 'bookings'
  | 'certificates'
  | 'notifications'
  | 'yards'
  | 'vendors';

export type ListEntitySpec = {
  modelName: string;
  collection: string;
  stateKey: ListEntityStateKey;
};

export const LIST_ENTITY_SPECS = [
  { modelName: 'PmsCustomer', collection: 'customers', stateKey: 'customers' },
  { modelName: 'PmsLot', collection: 'lots', stateKey: 'lots' },
  { modelName: 'PmsInvoice', collection: 'invoices', stateKey: 'invoices' },
  {
    modelName: 'PmsInvoiceLine',
    collection: 'invoice_lines',
    stateKey: 'invoiceLines',
  },
  {
    modelName: 'PmsPaymentApplication',
    collection: 'payment_applications',
    stateKey: 'paymentApplications',
  },
  { modelName: 'PmsMoveOut', collection: 'move_outs', stateKey: 'moveOuts' },
  { modelName: 'PmsEmailLog', collection: 'email_logs', stateKey: 'emailLogs' },
  { modelName: 'PmsQbSyncLog', collection: 'qb_sync_logs', stateKey: 'qbSyncLogs' },
  {
    modelName: 'PmsSupportLog',
    collection: 'support_logs',
    stateKey: 'supportLogs',
  },
  {
    modelName: 'PmsCancellation',
    collection: 'cancellations',
    stateKey: 'cancellations',
  },
  { modelName: 'PmsPayment', collection: 'payments', stateKey: 'payments' },
  {
    modelName: 'PmsCollectionAccount',
    collection: 'collection_accounts',
    stateKey: 'collections',
  },
  { modelName: 'PmsLease', collection: 'leases', stateKey: 'leases' },
  { modelName: 'PmsBooking', collection: 'bookings', stateKey: 'bookings' },
  {
    modelName: 'PmsCertificate',
    collection: 'certificates',
    stateKey: 'certificates',
  },
  {
    modelName: 'PmsNotification',
    collection: 'notifications',
    stateKey: 'notifications',
  },
  { modelName: 'PmsYard', collection: 'yards', stateKey: 'yards' },
  { modelName: 'PmsVendor', collection: 'vendors', stateKey: 'vendors' },
] as const satisfies readonly ListEntitySpec[];

export const MONGOOSE_ENTITY_FEATURES = LIST_ENTITY_SPECS.map((spec) => ({
  name: spec.modelName,
  schema: identifiedEntitySchema(spec.collection),
}));

export const STAFF_USER_MODEL = 'PmsStaffUser';
export const OPS_META_MODEL = 'PmsOpsMeta';
export const STAFF_USER_COLLECTION = 'staff_user';
export const OPS_META_COLLECTION = 'ops_meta';