function supabase(env) {
  const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: key,
    FOLIO_TOKEN: token,
  } = env;
  if (
    !url?.startsWith("https://") ||
    !key?.startsWith("sb_publishable_") ||
    !token
  )
    throw Error("Missing Folio Supabase configuration");
  async function request(query, method = "GET", body) {
    const response = await fetch(url + "/rest/v1/folio_private_documents?" + query, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      headers: {
        apikey: key,
        "x-folio-token": token,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      console.error(
        "Folio storage error",
        response.status,
        (await response.json().catch(() => ({}))).code,
      );
      throw Error("Database request failed");
    }
    return response.json();
  }
  const visible = (user) =>
    "or=(owner.eq." + user + ",members.cs.{" + user + "})";
  return {
    list: (user) =>
      request(
        "select=id,title,owner,updated&order=updated.desc&" + visible(user),
      ),
    get: async (id, user) =>
      (await request("id=eq." + id + "&" + visible(user)))[0],
    create: async (data) => (await request("", "POST", data))[0].id,
    save: async (doc, user, data) =>
      (
        await request(
          "id=eq." +
            doc.id +
            "&version=eq." +
            doc.version +
            "&" +
            visible(user),
          "PATCH",
          { ...data, version: doc.version + 1 },
        )
      ).length,
    share: async (doc, member, grant) => {
      const members = grant
        ? [...new Set([...doc.members, member])]
        : doc.members.filter((m) => m !== member);
      return (
        await request(
          "id=eq." +
            doc.id +
            "&owner=eq." +
            doc.owner +
            "&members=eq.{" +
            doc.members.join(",") +
            "}",
          "PATCH",
          { members },
        )
      ).length;
    },
  };
}
module.exports = supabase;
