import assert from "node:assert/strict";

const USER_URL = "http://localhost:4101";
const ORDER_URL = "http://localhost:4102";
const PAYMENT_URL = "http://localhost:4103";

let passed = 0;

async function test(name, callback) {
  try {
    await callback();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    console.error(error.message);
    process.exitCode = 1;
  }
}

async function main() {
  console.log("\n========== PHASE 2 SMOKE TESTS ==========\n");

  await test("User Service health", async () => {
    const response = await fetch(`${USER_URL}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "healthy");
  });

  await test("Order Service health", async () => {
    const response = await fetch(`${ORDER_URL}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "healthy");
  });

  await test("Payment Service health", async () => {
    const response = await fetch(`${PAYMENT_URL}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "healthy");
  });

  await test("User lookup", async () => {
    const response = await fetch(`${USER_URL}/users/1`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.id, "1");
  });

  await test("Unknown user returns 404", async () => {
    const response = await fetch(`${USER_URL}/users/999`);

    assert.equal(response.status, 404);
  });

  await test("Successful order workflow", async () => {
    const response = await fetch(`${ORDER_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Request-ID": "phase2-success-test"
      },
      body: JSON.stringify({
        userId: "1",
        items: [
          {
            sku: "OBS-101",
            quantity: 1
          }
        ],
        totalAmount: 49.99
      })
    });

    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.status, "PAID");
    assert.equal(body.data.requestId, "phase2-success-test");
    assert.ok(body.data.paymentId);
    assert.ok(body.data.orderId);

    const orderResponse = await fetch(
      `${ORDER_URL}/orders/${body.data.orderId}`
    );

    const savedOrder = await orderResponse.json();

    assert.equal(orderResponse.status, 200);
    assert.equal(savedOrder.data.status, "PAID");
  });

  await test("Failed payment workflow", async () => {
    const response = await fetch(`${ORDER_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Request-ID": "phase2-failure-test"
      },
      body: JSON.stringify({
        userId: "1",
        items: [
          {
            sku: "OBS-102",
            quantity: 1
          }
        ],
        totalAmount: 99.99,
        simulateFailure: true
      })
    });

    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.data.status, "PAYMENT_FAILED");
    assert.equal(body.error.code, "PAYMENT_DECLINED");
  });

  await test("Invalid order returns 400", async () => {
    const response = await fetch(`${ORDER_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        userId: "1",
        items: [],
        totalAmount: 0
      })
    });

    assert.equal(response.status, 400);
  });

  console.log("\n========== TEST SUMMARY ==========");
  console.log(`Passed: ${passed}/8`);

  if (passed !== 8) {
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
