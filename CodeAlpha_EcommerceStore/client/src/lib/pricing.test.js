import { describe, expect, test } from 'vitest';
import { FLAT_SHIPPING, FREE_SHIPPING_THRESHOLD, summarize } from './pricing.js';

describe('shop pricing', () => {
  test('charges flat shipping below the free threshold', () => {
    const totals = summarize([{ price: 2000, qty: 1 }]);
    expect(totals.subtotal).toBe(2000);
    expect(totals.shipping).toBe(FLAT_SHIPPING);
    expect(totals.tax).toBe(160);
    expect(totals.total).toBe(2000 + FLAT_SHIPPING + 160);
  });

  test('shipping is free once the bag reaches the threshold', () => {
    const totals = summarize([{ price: FREE_SHIPPING_THRESHOLD, qty: 1 }]);
    expect(totals.shipping).toBe(0);
    expect(totals.freeShippingRemaining).toBe(0);
    expect(totals.total).toBe(FREE_SHIPPING_THRESHOLD + Math.round(FREE_SHIPPING_THRESHOLD * 0.08));
  });

  test('an empty bag costs nothing', () => {
    expect(summarize([])).toMatchObject({ subtotal: 0, shipping: 0, tax: 0, total: 0, itemCount: 0 });
  });
});
