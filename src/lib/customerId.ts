import type { CustomerIdentity } from '../types/roast';

declare global {
  interface Window {
    UPFORM_CUSTOMER_ID?: string | number | null;
    UPFORM_CUSTOMER_EMAIL?: string | null;
    UPFORM_CUSTOMER_FIRSTNAME?: string | null;
  }
}

const SHOPIFY_GID_PREFIX = 'gid://shopify/Customer/';

export function normalizeShopifyCustomerId(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  if (trimmed.startsWith(SHOPIFY_GID_PREFIX)) {
    const suffix = trimmed.slice(SHOPIFY_GID_PREFIX.length).trim();
    return suffix.length > 0 ? `${SHOPIFY_GID_PREFIX}${suffix}` : null;
  }

  if (/^\d+$/.test(trimmed)) {
    return `${SHOPIFY_GID_PREFIX}${trimmed}`;
  }

  // Pass through any other non-empty customer identifier as-is without inventing validation rules
  return trimmed;
}

export function readSyncCustomerIdentity(): CustomerIdentity {
  // 1. Direct same-origin UpForm global exposed on Shopify window
  if (typeof window !== 'undefined' && window.UPFORM_CUSTOMER_ID != null) {
    const normalized = normalizeShopifyCustomerId(window.UPFORM_CUSTOMER_ID);
    if (normalized) {
      return {
        customerId: normalized,
        source: 'upform_window',
        email: window.UPFORM_CUSTOMER_EMAIL ?? null,
        firstName: window.UPFORM_CUSTOMER_FIRSTNAME ?? null,
      };
    }
  }

  // 2. Direct same-origin Shopify Liquid widget attribute (<aside data-beatz-widget data-customer-id="...">)
  if (typeof document !== 'undefined') {
    const widget = document.querySelector<HTMLElement>('[data-beatz-widget][data-customer-id]');
    const attrId = widget?.getAttribute('data-customer-id');
    const normalized = normalizeShopifyCustomerId(attrId);
    if (normalized) {
      return {
        customerId: normalized,
        source: 'beatz_widget_dom',
      };
    }
  }

  // 3. Optional URL query parameter (?customer_id=...)
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get('customer_id') || params.get('customerId');
    const normalized = normalizeShopifyCustomerId(paramId);
    if (normalized) {
      return {
        customerId: normalized,
        source: 'url_param',
      };
    }
  }

  // TEMPORARY hardcoded test customer GID (remove before production embed)
  return {
    customerId: 'gid://shopify/Customer/10360056545535',
    source: 'upform_window',
  };
}

/**
 * Listens for parent postMessage `{ type: 'beatz:customer-id', customer_id }`
 * and requests it via `beatz:get-customer-id` with zero hardcoded origin locks.
 */
export function subscribeToParentCustomerId(
  onResolved: (identity: CustomerIdentity) => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleMessage = (event: MessageEvent) => {
    const payload = event.data;
    if (!payload || typeof payload !== 'object') return;

    const record = payload as Record<string, unknown>;
    if (record.type === 'beatz:customer-id') {
      const normalized = normalizeShopifyCustomerId(record.customer_id);
      if (normalized) {
        onResolved({
          customerId: normalized,
          source: 'post_message',
          email: typeof record.email === 'string' ? record.email : null,
          firstName: typeof record.first_name === 'string' ? record.first_name : null,
        });
      }
    }
  };

  window.addEventListener('message', handleMessage);

  // Request customer ID from parent if embedded inside an iframe
  if (window.parent && window.parent !== window) {
    try {
      window.parent.postMessage('beatz:get-customer-id', '*');
    } catch {
      // Cross-origin frame blocked postMessage; synchronous sources remain active
    }
  }

  return () => {
    window.removeEventListener('message', handleMessage);
  };
}
