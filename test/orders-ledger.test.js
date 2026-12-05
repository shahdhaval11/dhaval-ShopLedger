const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeDb() {
  return {
    orders: [
      { id: 1001, date: '15/03/2022' },
      { id: 1002, date: '30/01/2022' },
      { id: 1003, date: '28/12/2021' }
    ],
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', function () {
  const db = makeDb();
  assert.deepStrictEqual(orders.list(db).map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD date-picker filters include dates in the requested calendar range', function () {
  const db = makeDb();
  assert.deepStrictEqual(orders.list(db, { from: '2022-01-01' }).map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022'
  ]);
  assert.deepStrictEqual(orders.list(db, { to: '2022-02-01' }).map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
  assert.deepStrictEqual(orders.list(db, { from: '2022-01-01', to: '2022-03-31' }).map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022'
  ]);
  assert.deepStrictEqual(orders.list(db, { to: '2022-01-31' }).map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates to DD/MM/YYYY strings', function () {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.strictEqual(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.strictEqual(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera balance to ₹732.01', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement "500" is treated as a number', function () {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: zero, negative and nonnumeric settlements are rejected without changing the ledger', function () {
  const zeroDb = makeDb();
  const negativeDb = makeDb();
  const invalidDb = makeDb();

  assert.deepStrictEqual(ledger.recordSettlement(zeroDb, 1, 0), {
    ok: false, error: 'Settlement amount must be greater than zero'
  });
  assert.deepStrictEqual(ledger.recordSettlement(negativeDb, 1, -5), {
    ok: false, error: 'Settlement amount must be greater than zero'
  });

  const result = ledger.recordSettlement(invalidDb, 1, 'not-a-number');
  assert.deepStrictEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.strictEqual(invalidDb.customers[0].totalSettled, 1200);
  assert.strictEqual(invalidDb.customers[0].balance, undefined);
  assert.strictEqual(invalidDb.settlements.length, 0);
});

test('Orders sort and filter by real dates, and settlements coerce numeric strings and reject invalid amounts', function () {
  const db = makeDb();

  assert.deepStrictEqual(orders.list(db).map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepStrictEqual(orders.list(db, { from: '2022-01-01', to: '2022-03-31' }).map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022'
  ]);
  assert.deepStrictEqual(orders.list(db, { to: '2022-01-31' }).map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);

  const settlementDb = makeDb();
  const settlement = ledger.recordSettlement(settlementDb, 1, '500', 'cash');
  assert.strictEqual(settlement.ok, true);
  assert.strictEqual(settlement.customer.totalSettled, 1700);
  assert.strictEqual(settlement.customer.balance, 732.01);
  assert.strictEqual(settlement.settlement.amount, 500);

  for (const invalidAmount of [0, -1, 'not-a-number']) {
    const invalidDb = makeDb();
    assert.strictEqual(ledger.recordSettlement(invalidDb, 1, invalidAmount).ok, false);
    assert.strictEqual(invalidDb.customers[0].totalSettled, 1200);
    assert.strictEqual(invalidDb.settlements.length, 0);
  }
});
