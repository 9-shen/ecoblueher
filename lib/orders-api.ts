import { apiFetch } from './api-client';
import type { CurrencyCode, OrderStatus, PaymentMethod } from './types';

export interface PlaceOrderPayload {
  orderType?: 'retail' | 'wholesale';
  items: Array<{
    productId: string;
    variationId?: string;
    quantity: number;
  }>;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    country: string;
    city: string;
    line1: string;
    line2?: string;
    postalCode: string;
  };
  paymentMethod: PaymentMethod;
  useWalletBalance?: boolean;
  couponCode?: string;
  affiliateCode?: string;
  currency?: CurrencyCode;
}

export async function validateCouponWithApi(code: string, subtotal: number) {
  return apiFetch<{
    code: string;
    type: 'percentage' | 'fixed';
    value: number;
    discountAmount: number;
  }>('/api/v1/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ code, subtotal }),
  });
}

export async function placeOrderWithApi(payload: PlaceOrderPayload) {
  return apiFetch<unknown>('/api/v1/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
}

export async function fetchMyOrdersWithApi() {
  return apiFetch<unknown[]>('/api/v1/orders/me', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function updateAdminOrderStatusWithApi(
  orderId: string,
  status: OrderStatus,
  note?: string,
) {
  return apiFetch<unknown>(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note }),
    cache: 'no-store',
  });
}
