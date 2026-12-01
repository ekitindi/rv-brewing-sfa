import { env } from "../../config/env";
import {
  ErpAdapter,
  OdooConfig,
  OdooPartnerPayload,
  OdooPaymentPayload,
  OdooProductRecord,
  OdooSaleOrderPayload,
  OdooSyncEntityResult,
} from "./types";

interface JsonRpcResponse<T> {
  jsonrpc: string;
  id: number;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: { message?: string; debug?: string };
  };
}

/**
 * Lightweight Odoo JSON-RPC 2.0 client using Node's built-in fetch.
 * Connects to `<ODOO_URL>/jsonrpc` with `common.authenticate` and `object.execute_kw`.
 */
export class OdooJsonRpcClient implements ErpAdapter {
  private uid: number | null = null;
  private requestId = 1;

  constructor(private readonly config: OdooConfig = env.odoo) {}

  private assertConfigured(): void {
    if (!this.config.enabled) {
      throw new Error("Odoo integration is disabled (set ODOO_ENABLED=true to enable)");
    }
    if (!this.config.url || !this.config.db || !this.config.username || !this.config.apiKey) {
      throw new Error(
        "Odoo integration is missing required configuration (ODOO_URL, ODOO_DB, ODOO_USERNAME, ODOO_API_KEY)"
      );
    }
  }

  private async rpc<T>(service: "common" | "object", method: string, args: unknown[]): Promise<T> {
    this.assertConfigured();
    const endpoint = `${this.config.url.replace(/\/+$/, "")}/jsonrpc`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "call",
        params: { service, method, args },
        id: this.requestId++,
      }),
    });

    if (!res.ok) {
      throw new Error(`Odoo HTTP error: ${res.status} ${res.statusText}`);
    }

    const body = (await res.json()) as JsonRpcResponse<T>;
    if (body.error) {
      const detail = body.error.data?.message || body.error.message;
      throw new Error(`Odoo RPC error: ${detail}`);
    }

    return body.result as T;
  }

  async authenticate(): Promise<number> {
    if (this.uid !== null) return this.uid;
    const uid = await this.rpc<number | false>("common", "authenticate", [
      this.config.db,
      this.config.username,
      this.config.apiKey,
      {},
    ]);
    if (!uid) {
      throw new Error("Odoo authentication failed — check ODOO_DB, ODOO_USERNAME, and ODOO_API_KEY");
    }
    this.uid = uid;
    return uid;
  }

  async executeKw<T>(
    model: string,
    method: string,
    args: unknown[],
    kwargs: Record<string, unknown> = {}
  ): Promise<T> {
    const uid = await this.authenticate();
    return this.rpc<T>("object", "execute_kw", [
      this.config.db,
      uid,
      this.config.apiKey,
      model,
      method,
      args,
      kwargs,
    ]);
  }

  async healthCheck(): Promise<boolean> {
    if (!this.config.enabled) return false;
    const uid = await this.authenticate();
    return uid > 0;
  }

  async pullSkus(): Promise<OdooProductRecord[]> {
    this.assertConfigured();
    const rows = await this.executeKw<
      Array<{
        id: number;
        name: string;
        default_code: string | false;
        list_price: number;
        uom_id: [number, string] | false;
        active: boolean;
      }>
    >(
      "product.product",
      "search_read",
      [[["sale_ok", "=", true]]],
      { fields: ["name", "default_code", "list_price", "uom_id", "active"] }
    );

    return rows.map((r) => ({
      externalId: String(r.id),
      name: r.name,
      code: r.default_code || null,
      unitPrice: r.list_price,
      uom: r.uom_id ? r.uom_id[1] : "box",
      active: r.active,
    }));
  }

  async pushOutlet(outlet: OdooPartnerPayload): Promise<OdooSyncEntityResult> {
    this.assertConfigured();
    const values: Record<string, unknown> = {
      name: outlet.name,
      phone: outlet.phone ?? false,
      is_company: outlet.isCompany,
      customer_rank: outlet.customerRank ?? 1,
    };
    if (outlet.parentExternalId) {
      values.parent_id = Number(outlet.parentExternalId);
    }

    if (outlet.externalId) {
      const partnerId = Number(outlet.externalId);
      await this.executeKw<boolean>("res.partner", "write", [[partnerId], values]);
      return { externalId: outlet.externalId, syncedAt: new Date() };
    }

    const partnerId = await this.executeKw<number>("res.partner", "create", [values]);
    return { externalId: String(partnerId), syncedAt: new Date() };
  }

  async pushDeliveryOrder(order: OdooSaleOrderPayload): Promise<OdooSyncEntityResult> {
    this.assertConfigured();
    const orderId = await this.executeKw<number>("sale.order", "create", [
      {
        partner_id: Number(order.partnerExternalId),
        user_id: order.salespersonExternalId ? Number(order.salespersonExternalId) : false,
        client_order_ref: order.clientOrderRef,
        date_order: order.dateOrder.toISOString().slice(0, 19).replace("T", " "),
        order_line: order.lines.map((line) => [
          0,
          0,
          {
            product_id: Number(line.productExternalId),
            product_uom_qty: line.productUomQty,
            price_unit: line.priceUnit,
          },
        ]),
      },
    ]);
    return { externalId: String(orderId), syncedAt: new Date() };
  }

  async pushCollection(payment: OdooPaymentPayload): Promise<OdooSyncEntityResult> {
    this.assertConfigured();
    const paymentId = await this.executeKw<number>("account.payment", "create", [
      {
        payment_type: "inbound",
        partner_type: "customer",
        partner_id: Number(payment.partnerExternalId),
        amount: payment.amount,
        date: payment.date.toISOString().slice(0, 10),
        ref: payment.ref ?? `${payment.paymentMethod.toUpperCase()}`,
      },
    ]);
    return { externalId: String(paymentId), syncedAt: new Date() };
  }
}
