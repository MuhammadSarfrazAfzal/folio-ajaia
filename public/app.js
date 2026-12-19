const $ = (selector) => document.querySelector(selector);
const icons = () => lucide.createIcons();
icons();
const editor = new Quill("#editor", {
  theme: "snow",
  placeholder: "Start writing…",
  formats: ["bold", "italic", "underline", "header", "list"],
  modules: {
    toolbar: {
      container: "#bar",
      handlers: {
        undo: () => editor.history.undo(),
        redo: () => editor.history.redo(),
      },
    },
  },
});
const title = $("#title"),
  statusEl = $("#status"),
  picker = $("#user");
let user = Number(sessionStorage.user || 0),
  users = [],
  docs = [],
  doc;
let dirty = false,
  saving,
  timer,
  notice,
  conflict = false;
let secured = false;
async function api(
  url = "",
  body,
  method = body ? "PUT" : "GET",
  base = "/api/docs",
) {
  let authHeader = { "X-User": user };
  if (secured) {
    if (Clerk.user?.id !== user)
      throw Error("Your account changed. Reload this page.");
    authHeader = {
      Authorization: "Bearer " + (await Clerk.session.getToken()),
    };
  }
  const res = await fetch(base + url, {
    method,
    headers: { ...authHeader, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw new Error(
      {
        401: "Your session expired. Sign in again.",
        403: "Access denied.",
        422: "Enter the primary email of an active Folio account.",
        409: "Newer edits exist. Save a copy to keep yours.",
        404: "Document unavailable. Access may have changed.",
        413: "Document too large. Shorten it and retry.",
        400: "Invalid document or formatting.",
      }[res.status] || "Request failed. Please retry.",
      { cause: res.status },
    );
  return res.json();
}
function warn(e) {
  const box = $("[role=alert]");
  box.textContent = e.message;
  box.hidden = false;
  clearTimeout(notice);
  notice = setTimeout(() => (box.hidden = true), 5500);
}
function render() {
  const nav = $("nav");
  nav.replaceChildren();
  for (const own of [true, false]) {
    const heading = document.createElement("h4");
    heading.textContent = own ? "My documents" : "Shared with me";
    nav.append(heading);
    const rows = docs.filter(
      (d) =>
        (d.owner === user) === own &&
        d.title.toLowerCase().includes($("#search").value.toLowerCase()),
    );
    if (!rows.length)
      nav.append(
        Object.assign(document.createElement("small"), {
          textContent: "No documents",
        }),
      );
    for (const d of rows) {
      const button = document.createElement("button");
      button.innerHTML = '<i data-lucide="file-text"></i><span></span>';
      button.lastChild.textContent = button.title = d.title;
      if (d.id === doc?.id) button.className = "active";
      button.onclick = () => navigate(() => d.id);
      nav.append(button);
    }
  }
  icons();
}
function count() {
  const n = editor.getText().match(/\S+/g)?.length || 0;
  $("#words").textContent = n + (n === 1 ? " word" : " words");
}
function changed() {
  dirty = true;
  count();
  if (conflict) return;
  statusEl.textContent = "Saving…";
  clearTimeout(timer);
  timer = setTimeout(() => flush().catch(warn), 500);
}
function snapshot() {
  return {
    title: title.value.trim() || "Untitled document",
    ops: editor.getContents().ops,
  };
}
async function flush() {
  clearTimeout(timer);
  if (saving) return saving;
  if (conflict) throw Error("Save a copy before switching.");
  saving = (async () => {
    while (dirty) {
      const data = snapshot();
      dirty = false;
      try {
        const result = await api("/" + doc.id, {
          ...data,
          version: doc.version,
        });
        Object.assign(doc, result, { title: data.title });
        Object.assign(
          docs.find((d) => d.id === doc.id),
          result,
          { title: data.title },
        );
        docs.sort((a, b) => b.updated - a.updated);
        render();
      } catch (e) {
        dirty = true;
        conflict = [404, 409].includes(e.cause);
        statusEl.textContent = conflict ? "Save copy" : "Retry save";
        throw e;
      }
    }
    statusEl.innerHTML = '<i data-lucide="cloud-check"></i>Saved';
    icons();
  })();
  try {
    await saving;
  } finally {
    saving = null;
  }
}
async function navigate(action, next = user, copy = false) {
  document.body.inert = true;
  title.disabled = true;
  const old = user;
  try {
    if (!copy) await flush();
    const id = await action();
    user = next;
    const list = await api();
    const selected = list.docs.find((d) => d.id === id) || list.docs[0];
    const current = selected ? await api("/" + selected.id) : null;
    users = secured ? { ...list.users, ...current?.names } : list.users;
    $("#admin").hidden = !list.account?.admin;
    docs = list.docs;
    doc = current;
    dirty = conflict = false;
    if (!secured) sessionStorage.user = user;
    sessionStorage["doc" + user] = doc?.id || 0;
    if (!secured)
      picker.replaceChildren(...users.map((name, i) => new Option(name, i)));
    picker.value = user;
    $("#name").textContent = users[user];
    $("#avatar").textContent = secured
      ? users[user].slice(0, 2).toUpperCase()
      : users[user]
          .split(" ")
          .map((s) => s[0])
          .join("");
    $("#search").value = "";
    title.disabled = $("#share").disabled = !doc;
    title.value = doc?.title || "";
    editor.enable(!!doc);
    editor.setContents(
      doc?.ops || [{ insert: "Create a new document to get started.\n" }],
      "silent",
    );
    editor.history.clear();
    editor.getModule("toolbar").update({ index: 0, length: 0 });
    $("[role=alert]").hidden = true;
    $("section").scrollTop = 0;
    $("#owner").textContent = doc
      ? "Owner · " + (users[doc.owner] || "Unavailable account")
      : "No documents";
    $("#share").lastChild.textContent =
      doc?.owner === user ? "Share" : "Access";
    document.body.classList.remove("open");
    count();
    render();
    await flush();
    if (!doc) statusEl.textContent = "";
  } catch (e) {
    user = old;
    picker.value = user;
    warn(e);
    if (!doc) {
      statusEl.textContent = "Reload";
      editor.disable();
      title.disabled = true;
    }
  } finally {
    document.body.inert = false;
    title.disabled = !doc;
  }
}
function create(
  data = { title: "Untitled document", ops: [{ insert: "\n" }] },
  copy = false,
) {
  return navigate(
    async () => (await api("", data, "POST")).id,
    user,
    copy,
  ).then(() => {
    if (doc && !dirty) {
      title.focus();
      title.select();
    }
  });
}
statusEl.onclick = () => {
  if (!doc) return location.reload();
  if (conflict)
    return create(
      { ...snapshot(), title: ("Copy of " + snapshot().title).slice(0, 100) },
      true,
    );
  flush().catch(warn);
};
$("#create").onclick = () => create();
$("#import").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (!/\.txt$/i.test(file.name) || file.size > 102400)
      throw Error("Choose a UTF-8 .txt file up to 100 KB.");
    const text = new TextDecoder("utf-8", { fatal: true })
      .decode(await file.arrayBuffer())
      .replace(/\r\n?/g, "\n");
    if (text.includes("\0")) throw Error("Choose plain UTF-8 text.");
    create({
      title: file.name.slice(0, -4).trim().slice(0, 100) || "Imported text",
      ops: [{ insert: text + "\n" }],
    });
  } catch (err) {
    warn(err);
  }
};
picker.onchange = () =>
  navigate(
    () => Number(sessionStorage["doc" + picker.value]),
    Number(picker.value),
  );
$("#search").oninput = render;
$("#menu").onclick = () => document.body.classList.add("open");
$("#close").onclick = () => document.body.classList.remove("open");
title.oninput = changed;
title.onblur = () => {
  title.value = title.value.trim() || "Untitled document";
};
title.onkeydown = (e) => {
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    editor.focus();
  }
};
editor.on("text-change", changed);
window.onbeforeunload = (e) => {
  if (dirty || saving) e.preventDefault();
};
document.onkeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    flush().catch(warn);
  }
};
const dialog = $("dialog");
$("#done").onclick = () => dialog.close();
function access() {
  const owner = doc.owner === user;
  $("dialog p").textContent = owner
    ? "Choose who can edit this document."
    : "Only the owner can change access.";
  $("#people").replaceChildren();
  if (secured && owner) {
    const form = document.createElement("form");
    form.innerHTML =
      '<input type="email" required maxlength="254" placeholder="Registered email" aria-label="Editor email"><button class="primary">Share</button>';
    form.onsubmit = async (e) => {
      e.preventDefault();
      form.lastChild.disabled = true;
      const email = form.firstChild.value.trim();
      const target = doc;
      try {
        const { member } = await api("/" + target.id + "/access", {
          grant: true,
          email,
        });
        if (doc !== target) return;
        users[member] = email;
        if (!doc.members.includes(member)) doc.members.push(member);
        access();
      } catch (err) {
        $("dialog p").textContent = err.message;
        form.lastChild.disabled = false;
      }
    };
    $("#people").append(form);
  }
  Object.entries(users).forEach(([key, name]) => {
    const i = secured ? key : Number(key);
    if (secured && i !== doc.owner && !doc.members.includes(i)) return;
    const granted = doc.members.includes(i);
    if (!owner && !granted && i !== doc.owner) return;
    const row = document.createElement("div");
    row.textContent = name + (i === user ? " (you)" : "");
    const action = document.createElement(
      i === doc.owner || !owner ? "span" : "button",
    );
    action.textContent =
      i === doc.owner
        ? "Owner"
        : !owner
          ? "Editor"
          : granted
            ? "Remove access"
            : "Grant access";
    if (action.tagName === "BUTTON")
      action.onclick = async () => {
        const current = doc;
        action.disabled = true;
        try {
          await api("/" + current.id + "/access", {
            member: i,
            grant: !granted,
          });
          current.members = granted
            ? current.members.filter((m) => m !== i)
            : [...current.members, i];
          if (doc === current) access();
        } catch (e) {
          dialog.close();
          warn(e);
        }
      };
    row.append(action);
    $("#people").append(row);
  });
}
$("#share").onclick = () => {
  if (doc) {
    access();
    dialog.showModal();
  }
};

const panel = $("#panel");
let page = 0,
  requestId = 0;
$("#admin").onclick = () => {
  panel.showModal();
  page = 0;
  loadUsers();
};
$("#exit").onclick = () => panel.close();
$("#prev").onclick = () => {
  page--;
  loadUsers();
};
$("#next").onclick = () => {
  page++;
  loadUsers();
};
let searchTimer;
$("#findUser").oninput = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    page = 0;
    loadUsers();
  }, 350);
};
async function loadUsers(message = "") {
  const ticket = ++requestId;
  const summary = $("#summary");
  summary.textContent = "Loading accounts…";
  $("#accounts").replaceChildren();
  $("#prev").disabled = $("#next").disabled = true;
  try {
    const result = await api(
      "?page=" + page + "&q=" + encodeURIComponent($("#findUser").value),
      undefined,
      "GET",
      "/api/admin/users",
    );
    if (ticket !== requestId) return;
    summary.textContent =
      message + result.totalCount + " accounts · Page " + (page + 1);
    $("#prev").disabled = page === 0;
    $("#next").disabled = (page + 1) * 20 >= result.totalCount;
    for (const u of result.accounts) {
      const row = document.createElement("div");
      row.innerHTML = "<strong></strong><small></small><div></div>";
      row.firstChild.textContent =
        u.email +
        " · " +
        (u.admin
          ? "Admin"
          : u.banned
            ? "Suspended"
            : u.verified
              ? "Active"
              : "Unverified");
      const date = (n) => (n ? new Date(n).toLocaleString() : "Never");
      row.children[1].textContent =
        "Joined " +
        date(u.created) +
        " · Last sign-in " +
        date(u.last) +
        (u.google ? " · Google" : "") +
        (u.password ? " · Password" : "");
      const actions = u.banned
        ? { restore: "Restore access" }
        : {
            signout: "Sign out everywhere",
            ...(u.password ? { reset: "Require password reset" } : {}),
            suspend: "Suspend",
          };
      if (!u.admin)
        for (const [action, label] of Object.entries(actions)) {
          const button = document.createElement("button");
          button.textContent = label;
          button.onclick = async () => {
            if (
              !confirm(
                label +
                  " for " +
                  u.email +
                  "?" +
                  (action === "reset"
                    ? " This signs them out and requires a new password on their next password sign-in."
                    : ""),
              )
            )
              return;
            button.disabled = true;
            try {
              await api("/" + u.id, { action }, "POST", "/api/admin/users");
              await loadUsers("Account updated. ");
            } catch (e) {
              summary.textContent = e.message;
              button.disabled = false;
            }
          };
          row.lastChild.append(button);
        }
      $("#accounts").append(row);
    }
  } catch (e) {
    if (ticket === requestId) summary.textContent = e.message;
  }
}
function script(url, key) {
  return new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = url;
    tag.crossOrigin = "anonymous";
    if (key) tag.dataset.clerkPublishableKey = key;
    tag.onload = resolve;
    tag.onerror = () => reject(Error("Sign-in could not load."));
    document.head.append(tag);
  });
}
async function start() {
  const { key } = await (await fetch("/api/config")).json();
  if (key) {
    secured = true;
    const domain = atob(key.split("_")[2]).replace(/\$$/, "");
    const base = "https://" + domain + "/npm/@clerk/";
    await script(base + "ui@1/dist/ui.browser.js");
    await script(base + "clerk-js@6/dist/clerk.browser.js", key);
    await Clerk.load({
      appearance: {
        variables: {
          fontFamily: "Plex, sans-serif",
          colorPrimary: "var(--hover)",
          colorBackground: "var(--surface)",
          colorForeground: "var(--text)",
          colorMutedForeground: "var(--muted)",
          colorInput: "var(--surface)",
          colorInputForeground: "var(--text)",
          colorNeutral: "var(--text)",
          colorDanger: "var(--danger)",
          borderRadius: "8px",
        },
      },
      localization: {
        signIn: {
          start: {
            title: "Sign in to Folio",
            titleCombined: "Sign in to Folio",
          },
        },
        signUp: { start: { title: "Create a Folio account" } },
      },
      ui: { ClerkUI: window.__internal_ClerkUICtor },
    });
    if (!Clerk.user || !Clerk.session || Clerk.session.status !== "active") {
      $("#login").replaceChildren();
      const options = { routing: "hash", forceRedirectUrl: location.origin };
      if (new URLSearchParams(location.search).has("signup")) {
        Clerk.mountSignUp($("#login"), {
          ...options,
          signInUrl: location.origin + "/",
          signInForceRedirectUrl: location.origin,
        });
      } else {
        Clerk.mountSignIn($("#login"), {
          ...options,
          signUpUrl: location.origin + "/?signup",
          signUpForceRedirectUrl: location.origin,
        });
      }
      return;
    }
    user = Clerk.user.id;
    picker.remove();
    $(".profile svg")?.remove();
    $(".profile small").textContent = "Manage account";
    $(".profile").role = "button";
    $(".profile").tabIndex = 0;
    $(".profile").onclick = () => Clerk.openUserProfile();
    $(".profile").onkeydown = (e) => {
      if (e.key === "Enter") Clerk.openUserProfile();
    };
    let signingOut = false;
    $("#logout").hidden = false;
    $("#logout").onclick = async () => {
      try {
        await flush();
        signingOut = true;
        document.body.classList.add("locked");
        $("#login").textContent = "Signing out…";
        await Clerk.signOut({ redirectUrl: location.origin });
      } catch (e) {
        signingOut = false;
        document.body.classList.remove("locked");
        warn(e);
      }
    };
    Clerk.addListener(({ user: active }) => {
      if (!signingOut && active?.id !== user) {
        document.body.classList.add("locked");
        location.reload();
      }
    });
  }
  document.body.classList.remove("locked");
  await navigate(() => Number(sessionStorage["doc" + user]));
}
start().catch(() => {
  $("#login").textContent =
    "Unable to open Folio. Refresh the page to try again.";
});
