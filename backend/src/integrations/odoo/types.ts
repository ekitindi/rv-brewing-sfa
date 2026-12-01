export interface OdooConfig {
  enabled: boolean;
  url: string;
  db: string;
  username: string;
  apiKey: string;
}

export interface OdooSyncEntityResult {
  externalId: string;
  syncedAt: Date;
}

export interface OdooPartnerPayload {
  name: string;
  phone?: string | null;
  isCompany: boolean;
  parentExternalId?: string | null;
  customerRank?: number;
  creditLimit?: number | null;
  externalId?: string | null;
}

export interface OdooSaleOrderLinePayload {
  productExternalId: string;
  productUomQty: number;
  priceUnit: number;
}

export interface OdooSaleOrderPayload {
  partnerExternalId: string;
  salespersonExternalId?: string | null;
  clientOrderRef: string;
  dateOrder: Date;
  lines: OdooSaleOrderLinePayload[];
}

export interface OdooPaymentPayload {
  partnerExternalId: string;
  amount: number;
  currency: string;
  paymentMethod: "cash" | "mpesa" | "cheque" | "bank_transfer";
  ref?: string | null;
  date: Date;
}

export interface OdooProductRecord {
  externalId: string;
  name: string;
  code: string | null;
  unitPrice: number;
  uom: string;
  active: boolean;
}

/**
 * Contract for ERP synchronization adapters.
 * Implemented by OdooJsonRpcClient (see docs/ODOO_INTEGRATION.md).
 */
export interface ErpAdapter {
  healthCheck(): Promise<boolean>;
  pullSkus(): Promise<OdooProductRecord[]>;
  pushOutlet(outlet: OdooPartnerPayload): Promise<OdooSyncEntityResult>;
  pushDeliveryOrder(order: OdooSaleOrderPayload): Promise<OdooSyncEntityResult>;
  pushCollection(payment: OdooPaymentPayload): Promise<OdooSyncEntityResult>;
}
