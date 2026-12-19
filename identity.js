const { createClerkClient, verifyToken } = require("@clerk/backend");
const validId = (id) =>
  typeof id === "string" && /^user_[a-zA-Z0-9]{1,100}$/.test(id);
const verifiedEmail = (u) =>
  u.primaryEmailAddress?.verification?.status === "verified"
    ? u.primaryEmailAddress.emailAddress.toLowerCase()
    : null;

function identity(env, client, verify = verifyToken) {
  const key =
    env.CLERK_PUBLISHABLE_KEY || env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const secretKey = env.CLERK_SECRET_KEY;
  if (!key || !secretKey) throw Error("Missing Clerk configuration");
  client ||= createClerkClient({ publishableKey: key, secretKey });
  const admins = new Set(
    (env.FOLIO_ADMIN_EMAILS || "")
      .toLowerCase()
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  );
  const isAdmin = (u) => !!verifiedEmail(u) && admins.has(verifiedEmail(u));
  const origins = [env.FOLIO_ORIGIN || "https://folio-ajaia-six.vercel.app"];
  if (!env.VERCEL)
    origins.push("http://localhost:3100", "http://127.0.0.1:3100");
  return {
    key,
    async authenticate(header) {
      if (!header?.startsWith("Bearer ")) return null;
      let jwt;
      try {
        jwt = await verify(header.slice(7), {
          secretKey,
          authorizedParties: origins,
        });
      } catch {
        return null;
      }
      if (
        !validId(jwt.sub) ||
        !jwt.sid ||
        jwt.act ||
        !origins.includes(jwt.azp)
      )
        return null;
      const [account, session] = await Promise.all([
        client.users.getUser(jwt.sub),
        client.sessions.getSession(jwt.sid),
      ]);
      if (
        session.status !== "active" ||
        session.userId !== jwt.sub ||
        account.banned ||
        !verifiedEmail(account)
      )
        return null;
      return {
        id: account.id,
        email: verifiedEmail(account),
        admin: isAdmin(account),
      };
    },
    async names(ids) {
      const users = {};
      for (let i = 0; i < ids.length; i += 100) {
        const { data } = await client.users.getUserList({
          userId: ids.slice(i, i + 100),
          limit: 100,
        });
        for (const u of data)
          users[u.id] = verifiedEmail(u) || "Unavailable account";
      }
      return users;
    },
    async recipient(email) {
      if (
        typeof email !== "string" ||
        email.length > 254 ||
        !email.includes("@")
      )
        return null;
      const address = email.trim().toLowerCase();
      const { data } = await client.users.getUserList({
        emailAddress: [address],
      });
      return data.find((u) => verifiedEmail(u) === address && !u.banned)?.id;
    },
    async list(page, query) {
      const { data, totalCount } = await client.users.getUserList({
        limit: 20,
        offset: page * 20,
        orderBy: "-created_at",
        query: query || undefined,
      });
      return {
        totalCount,
        accounts: data.map((u) => ({
          id: u.id,
          email: u.primaryEmailAddress?.emailAddress || "No email",
          verified: !!verifiedEmail(u),
          admin: isAdmin(u),
          created: u.createdAt,
          last: u.lastSignInAt,
          banned: u.banned,
          password: u.passwordEnabled,
          google: u.externalAccounts.some((a) => a.provider === "oauth_google"),
        })),
      };
    },
    async manage(id, action) {
      if (
        !validId(id) ||
        !["suspend", "restore", "reset", "signout"].includes(action)
      )
        return 400;
      const target = await client.users.getUser(id);
      if (isAdmin(target)) return 403;
      if (action === "suspend") await client.users.banUser(id);
      if (action === "restore") await client.users.unbanUser(id);
      if (action === "reset") {
        if (!target.passwordEnabled) return 400;
        await client.users.setPasswordCompromised(id, {
          revokeAllSessions: true,
        });
      }
      if (action === "signout") {
        const { data } = await client.sessions.getSessionList({
          userId: id,
          status: "active",
          limit: 100,
        });
        await Promise.all(data.map((s) => client.sessions.revokeSession(s.id)));
      }
      return 200;
    },
  };
}
module.exports = identity;
