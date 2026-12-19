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
async function api(url = "", body, method = body ? "PUT" : "GET") {
  const res = await fetch("/api/docs" + url, {
    method,
    headers: { "X-User": user, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw new Error(
      {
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
    users = list.users;
    docs = list.docs;
    doc = current;
    dirty = conflict = false;
    sessionStorage.user = user;
    sessionStorage["doc" + user] = doc?.id || 0;
    picker.replaceChildren(...users.map((name, i) => new Option(name, i)));
    picker.value = user;
    $("#name").textContent = users[user];
    $("#avatar").textContent = users[user]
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
      ? "Owner · " + users[doc.owner]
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
  if (e.key === "Enter") editor.focus();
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
  users.forEach((name, i) => {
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
navigate(() => Number(sessionStorage["doc" + user]));
