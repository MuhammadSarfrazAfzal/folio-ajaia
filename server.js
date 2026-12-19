const express = require("express");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const users = ["Maya Chen", "Leo Park", "Nina Patel"];
const formats = {
  bold: [true],
  italic: [true],
  underline: [true],
  header: [1, 2, 3],
  list: ["bullet", "ordered"],
};
function valid(ops) {
  return (
    Array.isArray(ops) &&
    ops.length <= 20000 &&
    ops.every(
      (op) =>
        typeof op?.insert === "string" &&
        Object.entries(op.attributes ?? {}).every(
          ([k, v]) => Object.hasOwn(formats, k) && formats[k].includes(v),
        ),
    ) &&
    ops.at(-1)?.insert.endsWith("\n")
  );
}
function sqlite(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS docs(
    id INTEGER PRIMARY KEY, owner INTEGER, title TEXT, body TEXT,
    version INTEGER DEFAULT 1, updated INTEGER);
    CREATE TABLE IF NOT EXISTS grants(doc INTEGER REFERENCES docs(id), member INTEGER,
      PRIMARY KEY(doc,member));`);
  const insert = db.prepare(
    "INSERT INTO docs(owner,title,body,updated) VALUES(?,?,?,?)",
  );
  if (!db.prepare("SELECT 1 FROM docs").get()) {
    const line = (insert, attributes) => [
      { insert },
      { insert: "\n", attributes },
    ];
    insert.run(
      0,
      "Launch brief",
      JSON.stringify([
        ...line("Introducing Spaces", { header: 1 }),
        ...line(
          "A home for every project, from the first sketch to launch day.",
        ),
        ...line("Why we’re building it", { header: 2 }),
        {
          insert: "Project context gets scattered. ",
          attributes: { bold: true },
        },
        ...line(
          "Spaces brings decisions, working notes and next steps together so teammates can catch up without another meeting.",
        ),
        ...line("Launch checklist", { header: 2 }),
        ...line("Invite five pilot teams", { list: "bullet" }),
        ...line("Publish the getting started guide", { list: "bullet" }),
        ...line("Schedule feedback sessions", { list: "bullet" }),
      ]),
      Date.now(),
    );
    insert.run(
      0,
      "Team retrospective",
      JSON.stringify(line("What should we keep, change or try next week?")),
      Date.now() - 3600000,
    );
    insert.run(
      1,
      "Research notes",
      JSON.stringify(line("How do teams find the latest project brief?")),
      Date.now() - 7200000,
    );
    db.exec("INSERT INTO grants VALUES(3,0)");
  }
  const accessible = "owner=? OR id IN (SELECT doc FROM grants WHERE member=?)";
  return {
    list: (user) =>
      db
        .prepare(
          "SELECT id,title,owner,updated FROM docs WHERE " +
            accessible +
            " ORDER BY updated DESC",
        )
        .all(user, user),
    get(id, user) {
      const doc = db
        .prepare("SELECT * FROM docs WHERE id=? AND (" + accessible + ")")
        .get(id, user, user);
      if (doc)
        return {
          ...doc,
          members: db
            .prepare("SELECT member FROM grants WHERE doc=?")
            .all(id)
            .map((r) => r.member),
        };
      return doc;
    },
    create: ({ owner, title, body, updated }) =>
      insert.run(owner, title, body, updated).lastInsertRowid,
    save: (doc, user, { title, body, updated }) =>
      db
        .prepare(
          "UPDATE docs SET title=?,body=?,updated=?,version=version+1 WHERE id=? AND version=? AND (" +
            accessible +
            ")",
        )
        .run(title, body, updated, doc.id, doc.version, user, user).changes,
    share(doc, member, grant) {
      db.prepare(
        grant
          ? "INSERT OR IGNORE INTO grants VALUES(?,?)"
          : "DELETE FROM grants WHERE doc=? AND member=?",
      ).run(doc.id, member);
      return true;
    },
  };
}
function createApp(
  file,
  store = file ? sqlite(file) : require("./supabase")(process.env),
  auth = file ? null : require("./identity")(process.env),
) {
  const app = express();
  app.use(express.static("public"));
  for (const [url, asset] of Object.entries(require("./assets.json")))
    app.get("/" + url, (_, res) =>
      res.sendFile(path.resolve("node_modules", asset)),
    );
  app.use("/api", express.json({ limit: "1mb" }), async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (req.path === "/config" && req.method === "GET")
      return res.json({ key: auth?.key || null });
    if (auth) {
      const account = await auth.authenticate(req.get("Authorization"));
      if (!account) return res.sendStatus(401);
      res.locals.account = account;
      req.user = account.id;
    } else {
      const id = req.get("X-User");
      if (!/^[012]$/.test(id)) return res.sendStatus(401);
      req.user = Number(id);
    }
    next();
  });
  app.use("/api/admin", (_req, res, next) => {
    if (!res.locals.account?.admin) return res.sendStatus(403);
    next();
  });
  app.get("/api/admin/users", async (req, res) => {
    const page = Number(req.query.page || 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 100000)
      return res.sendStatus(400);
    res.json(await auth.list(page, String(req.query.q || "").slice(0, 120)));
  });
  app.post("/api/admin/users/:id", async (req, res) => {
    if (req.params.id === res.locals.account.id) return res.sendStatus(403);
    const status = await auth.manage(req.params.id, req.body?.action);
    if (status !== 200) return res.sendStatus(status);
    res.json({ ok: true });
  });
  app.get("/api/docs", async (req, res) => {
    const docs = await store.list(req.user);
    res.json({
      users: auth ? { [req.user]: res.locals.account.email } : users,
      docs,
      account: res.locals.account,
    });
  });
  app.post("/api/docs", async (req, res) => {
    const { title, ops } = req.body ?? {};
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 100 ||
      !valid(ops)
    )
      return res.sendStatus(400);
    const id = await store.create({
      owner: req.user,
      title,
      body: JSON.stringify(ops),
      updated: Date.now(),
    });
    res.status(201).json({ id });
  });
  app.use("/api/docs/:id", async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647)
      return res.sendStatus(404);
    const doc = await store.get(id, req.user);
    if (!doc) return res.sendStatus(404);
    req.doc = doc;
    next();
  });
  app.get("/api/docs/:id", async ({ doc }, res) => {
    const { body, ...meta } = doc;
    res.json({
      ...meta,
      ops: JSON.parse(body),
      names: auth ? await auth.names([doc.owner, ...doc.members]) : undefined,
    });
  });
  app.put("/api/docs/:id", async ({ doc, body, user }, res) => {
    const { title, ops, version } = body ?? {};
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 100 ||
      !valid(ops)
    )
      return res.sendStatus(400);
    if (version !== doc.version) return res.sendStatus(409);
    const updated = Date.now();
    if (
      !(await store.save(doc, user, {
        title,
        body: JSON.stringify(ops),
        updated,
      }))
    )
      return res.sendStatus(409);
    res.json({ updated, version: version + 1 });
  });
  app.put("/api/docs/:id/access", async ({ doc, user, body }, res) => {
    if (doc.owner !== user) return res.sendStatus(403);
    const { grant, email } = body ?? {};
    if (typeof grant !== "boolean") return res.sendStatus(400);
    if (grant && doc.members.length >= 50) return res.sendStatus(400);
    const member = auth && grant ? await auth.recipient(email) : body?.member;
    if (auth) {
      if (!member || (!grant && !doc.members.includes(member)))
        return res.sendStatus(422);
    } else if (!Number.isInteger(member) || !users[member])
      return res.sendStatus(400);
    if (member === user) return res.sendStatus(400);
    if (!(await store.share(doc, member, grant))) return res.sendStatus(409);
    res.json({ ok: true, member });
  });
  app.use((err, req, res, next) => res.sendStatus(err.status || 500));
  return app;
}
module.exports = createApp;
if (require.main === module) {
  if (require("node:fs").existsSync(".env")) process.loadEnvFile();
  const cloud =
    process.env.SUPABASE_URL ||
    process.env.FOLIO_TOKEN ||
    process.env.SUPABASE_PUBLISHABLE_KEY;
  const file = cloud
    ? null
    : path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH || ".", "folio.sqlite");
  if (process.env.VERCEL && !cloud)
    throw Error("Database configuration required");
  createApp(file).listen(process.env.PORT || 3100, () =>
    console.log("Folio storage:", cloud ? "Supabase" : "SQLite"),
  );
}
