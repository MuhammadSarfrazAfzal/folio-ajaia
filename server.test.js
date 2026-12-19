const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./server");
test("only owner manages access, edits persist, stale writes fail and revocation applies immediately", async (t) => {
  const server = app(":memory:").listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  if (typeof address === "string" || !address) throw Error("No TCP address");
  const request = (user, path, body, method = body ? "PUT" : "GET") =>
    fetch("http://127.0.0.1:" + address.port + "/api/docs" + path, {
      method,
      headers: { "X-User": String(user), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const data = {
    title: "Plan",
    ops: [{ insert: "Hello", attributes: { bold: true } }, { insert: "\n" }],
  };
  const { id } = await (await request(0, "", data, "POST")).json();
  const path = "/" + id;
  assert.equal((await request(1, path)).status, 404);
  const grant = { member: 1, grant: true };
  assert.equal((await request(0, path + "/access", grant)).status, 200);
  assert.equal(
    (await request(1, path + "/access", { ...grant, member: 2 })).status,
    403,
  );
  const edit = { ...data, title: "Revised", version: 1 };
  assert.equal((await request(1, path, edit)).status, 200);
  assert.equal((await request(0, path, edit)).status, 409);
  const saved = await (await request(0, path)).json();
  assert.deepEqual(saved.ops, data.ops);
  assert.equal(saved.title, "Revised");
  await request(0, path + "/access", { ...grant, grant: false });
  assert.equal((await request(1, path, { ...edit, version: 2 })).status, 404);
  assert.equal(
    (await request(0, path, { ...edit, ops: [{ insert: { image: "bad" } }] }))
      .status,
    400,
  );
});
