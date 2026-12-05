const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = {
  1001: {
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
      { name: 'Ghee', price: 200, qty: 1, hsn: '0405', gstRate: 12 }
    ]
  },
  1002: {
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 600, qty: 1, hsn: '1006', gstRate: 5 }]
  },
  1004: {
    coupon: 'SAVE10',
    items: [{ name: 'Grocery basket', price: 2240, qty: 1, hsn: '1006', gstRate: 5 }]
  },
  1008: {
    items: [
      { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Coffee', price: 250, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  }
};

test('CURRENT BEHAVIOUR: invoice figures for order #1001 use mixed 5% and 12% item rates', function () {
  const order = orders[1001];
  const result = invoice.computeInvoiceFigures(order);
  pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(result, {
    subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 2, price: 100, gstPercent: 5, line: 200, lineTax: 10 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 24 }
    ]
  });
});

test('FIXED BEHAVIOUR: invoice figures for order #1002 use the checkout discount before GST', function () {
  const order = orders[1002];
  const result = invoice.computeInvoiceFigures(order);
  pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(result, {
    subtotal: 600, discount: 60, tax: 27, cgst: 13.5, sgst: 13.5, total: 567,
    rows: [{ name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 600, gstPercent: 5, line: 600, lineTax: 27 }]
  });
});

test('FIXED BEHAVIOUR: invoice figures for order #1004 apply the SAVE10 ₹150 cap before GST', function () {
  const order = orders[1004];
  const result = invoice.computeInvoiceFigures(order);
  pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(result, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [{ name: 'Grocery basket', sku: '-', hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
});

test('CURRENT BEHAVIOUR: invoice figures for order #1008 use 18% for all items without a coupon', function () {
  const order = orders[1008];
  const result = invoice.computeInvoiceFigures(order);
  pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(result, {
    subtotal: 450, discount: 0, tax: 81, cgst: 40.5, sgst: 40.5, total: 531,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 2, price: 100, gstPercent: 18, line: 200, lineTax: 36 },
      { name: 'Coffee', sku: '-', hsn: '0901', qty: 1, price: 250, gstPercent: 18, line: 250, lineTax: 45 }
    ]
  });
});

test('Invoice figures match checkout totals, discount, GST and line breakdown for orders #1001, #1002, #1004 and #1008', function () {
  for (const id of [1001, 1002, 1004, 1008]) {
    const order = orders[id];
    const actual = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      lines: actual.rows.map(function (row) {
        return { hsn: row.hsn, gstPercent: row.gstPercent, gross: row.line, tax: row.lineTax };
      })
    }, {
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total,
      lines: billed.lines.map(function (line) {
        return { hsn: line.hsn, gstPercent: line.gstPercent, gross: line.gross, tax: line.tax };
      })
    }, 'order #' + id);
  }
});
