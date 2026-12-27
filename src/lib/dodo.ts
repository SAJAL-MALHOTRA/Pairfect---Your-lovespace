import DodoPayments from "dodopayments";
import { findEnvVar } from "@/lib/cashfree";

export type PaymentGateway = "cashfree" | "dodo";
export type DodoEnvironment = "live_mode" | "test_mode";

/**
 * Resolves the active payment gateway from server environment variables.
 * Set `PAYMENT_GATEWAY=dodo` (or `NEXT_PUBLIC_PAYMENT_GATEWAY=dodo`) to switch to Dodo Payments,
 * or `cashfree` (default) to use Cashfree.
 */
export function getActivePaymentGateway(): PaymentGateway {
  const configured = findEnvVar([
    "PAYMENT_GATEWAY",
    "NEXT_PUBLIC_PAYMENT_GATEWAY",
    "CHECKOUT_GATEWAY",
  ]).toLowerCase();

  if (configured === "dodo" || configured === "dodopayments" || configured === "dodo_payments") {
    return "dodo";
  }

  return "cashfree";
}

export function getResolvedDodoEnv(): DodoEnvironment {
  const explicit = findEnvVar([
    "DODO_PAYMENTS_ENVIRONMENT",
    "DODO_ENV",
    "NEXT_PUBLIC_DODO_ENV",
  ]).toLowerCase();

  if (explicit === "live_mode" || explicit === "live" || explicit === "production") {
    return "live_mode";
  }

  return "test_mode";
}

export function getDodoApiKey(): string {
  return findEnvVar([
    "DODO_PAYMENTS_API_KEY",
    "DODO_API_KEY",
    "DODO_BEARER_TOKEN",
  ]);
}

export function getDodoWebhookKey(): string {
  return findEnvVar([
    "DODO_PAYMENTS_WEBHOOK_KEY",
    "DODO_WEBHOOK_KEY",
    "DODO_WEBHOOK_SECRET",
  ]);
}

const PLAN_PRODUCT_ENV_MAP: Record<string, string[]> = {
  "plus-monthly": ["DODO_PRODUCT_PLUS_MONTHLY", "DODO_PRODUCT_MONTHLY"],
  "plus-quarterly": ["DODO_PRODUCT_PLUS_QUARTERLY", "DODO_PRODUCT_QUARTERLY"],
  "plus-annual": ["DODO_PRODUCT_PLUS_ANNUAL", "DODO_PRODUCT_ANNUAL"],
  "pairfect-forever": ["DODO_PRODUCT_PAIRFECT_FOREVER", "DODO_PRODUCT_FOREVER"],
  "micro-test": ["DODO_PRODUCT_MICRO_TEST", "DODO_PRODUCT_TEST"],
};

export function getDodoProductId(planId: string): string {
  const normalized = planId.trim().toLowerCase();
  const envKeys = PLAN_PRODUCT_ENV_MAP[normalized];
  if (envKeys) {
    const direct = findEnvVar(envKeys);
    if (direct) return direct;
  }

  // Optional JSON map fallback: DODO_PRODUCT_MAP='{"plus-monthly":"pdt_..."}'
  const rawMap = findEnvVar(["DODO_PRODUCT_MAP"]);
  if (rawMap) {
    try {
      const parsed = JSON.parse(rawMap) as Record<string, unknown>;
      const mapped = parsed[normalized];
      if (typeof mapped === "string" && mapped.trim()) {
        return mapped.trim();
      }
    } catch {
      console.warn("[Dodo] Invalid JSON in DODO_PRODUCT_MAP env var.");
    }
  }

  return "";
}

export function getDodoClient(): DodoPayments {
  const apiKey = getDodoApiKey();
  const webhookKey = getDodoWebhookKey();
  const environment = getResolvedDodoEnv();

  if (!apiKey) {
    console.warn("[Dodo Warning] DODO_PAYMENTS_API_KEY is not detected in server environment.");
  }

  return new DodoPayments({
    bearerToken: apiKey,
    environment,
    webhookKey: webhookKey || undefined,
  });
}

export interface CreateDodoCheckoutParams {
  orderId: string;
  productId: string;
  customerEmail?: string;
  customerName?: string;
  returnUrl: string;
  metadata: Record<string, string>;
}

export async function createDodoCheckoutSession(params: CreateDodoCheckoutParams) {
  const client = getDodoClient();

  const customer = params.customerEmail
    ? {
        email: params.customerEmail,
        ...(params.customerName ? { name: params.customerName } : {}),
      }
    : undefined;

  return client.checkoutSessions.create({
    product_cart: [{ product_id: params.productId, quantity: 1 }],
    customer,
    return_url: params.returnUrl,
    metadata: {
      order_id: params.orderId,
      ...params.metadata,
    },
  });
}

export async function fetchDodoCheckoutSession(sessionId: string) {
  const client = getDodoClient();
  return client.checkoutSessions.retrieve(sessionId);
}

export async function fetchDodoPayment(paymentId: string) {
  const client = getDodoClient();
  return client.payments.retrieve(paymentId);
}

export function verifyDodoWebhook(
  rawBody: string,
  headers: {
    "webhook-id": string;
    "webhook-signature": string;
    "webhook-timestamp": string;
  }
) {
  const webhookKey = getDodoWebhookKey();
  if (!webhookKey) {
    throw new Error("DODO_PAYMENTS_WEBHOOK_KEY is not configured.");
  }

  const client = getDodoClient();
  return client.webhooks.unwrap(rawBody, {
    headers,
    key: webhookKey,
  });
}
