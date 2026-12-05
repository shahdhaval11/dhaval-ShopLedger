var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('FIXED BEHAVIOUR: inventory.check allows buying exactly the last sellable unit', function () {
  var products = [{ id: 1, name: 'Tea', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects buying more than the last sellable unit', function () {
  var products = [{ id: 1, name: 'Tea', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Tea is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity when sellable stock remains', function () {
  var products = [{ id: 1, name: 'Tea', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check allows the last unit after reservations are excluded', function () {
  var products = [{ id: 1, name: 'Tea', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock exactly once', function () {
  var product = { id: 7, sku: 'TEA-7', name: 'Tea', hsn: '0902', price: 12, stock: 5, reserved: 1 };
  var db = { products: [product], orders: [], nextOrderId: 1001 };
  var items = [{ id: 7, sku: 'TEA-7', name: 'Tea', hsn: '0902', price: 12, qty: 2 }];

  var before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, items);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var order = orders.add(db, {
    status: 'pending',
    items: items,
    subtotal: 24,
    discount: 0,
    tax: 0,
    total: 24
  });

  assert.deepEqual(orders.cancel(db, order.id, 'test cancellation').ok, true);
  var afterCancel = { stock: product.stock, reserved: product.reserved };
  assert.deepEqual(orders.cancel(db, order.id, 'duplicate cancellation').ok, false);
  var afterSecondCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual({ before: before, afterReserve: afterReserve, afterCancel: afterCancel, afterSecondCancel: afterSecondCancel }, {
    before: { stock: 5, reserved: 1 },
    afterReserve: { stock: 3, reserved: 1 },
    afterCancel: { stock: 5, reserved: 1 },
    afterSecondCancel: { stock: 5, reserved: 1 }
  });
});
