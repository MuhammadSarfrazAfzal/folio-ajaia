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

test("private APIs reject spoofed identities and restrict management to verified administrators", async (t) => {
  const createIdentity = require("./identity");
  const calls = [];
  const profile = (id) => ({
    id,
    primaryEmailAddress: {
      emailAddress: id + "@example.com",
      verification: {
        status: id === "user_unverified" ? "unverified" : "verified",
      },
    },
    externalAccounts: [],
    passwordEnabled: true,
    banned: id === "user_banned",
  });
  const provider = {
    users: {
      getUser: async (id) => profile(id),
      getUserList: async () => ({
        data: [profile("user_writer")],
        totalCount: 1,
      }),
      setPasswordCompromised: async (...args) => calls.push(args),
      banUser: async (id) => calls.push(id),
    },
    sessions: {
      getSession: async (id) => ({
        status: id === "user_expired" ? "revoked" : "active",
        userId: id,
      }),
    },
  };
  const identity = createIdentity(
    {
      CLERK_PUBLISHABLE_KEY: "pk_test_fake",
      CLERK_SECRET_KEY: "fake",
      FOLIO_ADMIN_EMAILS: "user_admin@example.com",
    },
    provider,
    async (id) => ({ sub: id, sid: id, azp: "http://localhost:3100" }),
  );
  const server = app(":memory:", undefined, identity).listen(
    0,
    "127.0.0.1",
  );
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Missing test port");
  const request = (id, path, action = undefined) =>
    fetch("http://127.0.0.1:" + address.port + "/api/" + path, {
      headers: {
        "X-User": "0",
        Authorization: id ? "Bearer " + id : "",
        "Content-Type": "application/json",
      },
      method: action ? "POST" : "GET",
      body: action ? JSON.stringify({ action }) : undefined,
    });
  for (const id of ["", "user_banned", "user_expired", "user_unverified"])
    assert.equal((await request(id, "docs")).status, 401);
  assert.equal((await request("user_writer", "docs")).status, 200);
  assert.equal((await request("user_writer", "admin/users")).status, 403);
  assert.equal(
    (await request("user_writer", "admin/users/user_admin", "suspend")).status,
    403,
  );
  assert.equal(
    (await request("user_admin", "admin/users/user_admin", "suspend")).status,
    403,
  );
  assert.equal(
    (await request("user_admin", "admin/users/user_writer", "reset")).status,
    200,
  );
  assert.deepEqual(calls, [["user_writer", { revokeAllSessions: true }]]);
  const { accounts } = await (
    await request("user_admin", "admin/users")
  ).json();
  assert.equal(accounts[0].email, "user_writer@example.com");
});
