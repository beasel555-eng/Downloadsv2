(() => {
  const cfg = window.DIAMOND_CONFIG || {};
  const ready = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("PASTE_") && !cfg.SUPABASE_ANON_KEY.includes("PASTE_");
  const $ = id => document.getElementById(id);
  $("year").textContent = new Date().getFullYear();

  if (!ready || !window.supabase) {
    $("authMessage").textContent = "Setup needed: add your Supabase URL and anon key in config.js.";
    $("authForm").addEventListener("submit", e => e.preventDefault());
    return;
  }

  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  let currentUser = null;
  let isAdmin = false;
  const bucket = cfg.STORAGE_BUCKET || "diamond-downloads";

  const msg = (id, text) => { $(id).textContent = text || ""; };
  const prettySize = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n/1024).toFixed(1)} KB` : `${(n/1048576).toFixed(1)} MB`;

  async function refreshSession() {
    const { data } = await db.auth.getSession();
    if (data.session) await onSignedIn(data.session.user);
    else showSignedOut();
  }
  function showSignedOut() {
    currentUser = null; isAdmin = false;
    $("authPanel").classList.remove("hidden");
    $("library").classList.add("hidden");
    $("signOutBtn").classList.add("hidden");
    $("adminPanel").classList.add("hidden");
  }
  async function onSignedIn(user) {
    currentUser = user;
    $("authPanel").classList.add("hidden");
    $("library").classList.remove("hidden");
    $("signOutBtn").classList.remove("hidden");
    $("memberLabel").textContent = user.email || "MEMBER";
    const { data: profile, error } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (error) console.warn("Could not read member role:", error.message);
    isAdmin = profile?.role === "admin";
    $("adminPanel").classList.toggle("hidden", !isAdmin);
    await loadFiles();
  }
  async function loadFiles() {
    msg("libraryMessage", "");
    $("fileList").innerHTML = '<div class="empty">Loading archive…</div>';
    const { data, error } = await db.from("files").select("id,name,storage_path,size_bytes,created_at").order("created_at", {ascending:false});
    if (error) {
      $("fileList").innerHTML = '<div class="empty">Could not load the archive. Check your Supabase setup and database policies.</div>';
      msg("libraryMessage", error.message);
      return;
    }
    if (!data?.length) {
      $("fileList").innerHTML = '<div class="empty">No files have been posted yet. Check back soon.</div>';
      return;
    }
    $("fileList").innerHTML = "";
    for (const file of data) {
      const row = document.createElement("article");
      row.className = "file-row";
      const info = document.createElement("div"); info.className = "file-info";
      const name = document.createElement("div"); name.className = "file-name"; name.textContent = file.name;
      const meta = document.createElement("div"); meta.className = "file-meta";
      meta.textContent = `${prettySize(file.size_bytes || 0)}  •  ${new Date(file.created_at).toLocaleDateString()}`;
      info.append(name, meta);
      const actions = document.createElement("div"); actions.className = "file-actions";
      const download = document.createElement("button"); download.className = "download"; download.textContent = "DOWNLOAD ↓";
      download.addEventListener("click", async () => {
        download.disabled = true; download.textContent = "PREPARING…";
        const { data: signed, error: signError } = await db.storage.from(bucket).createSignedUrl(file.storage_path, 60);
        if (signError) { msg("libraryMessage", signError.message); }
        else { const a = document.createElement("a"); a.href = signed.signedUrl; a.download = file.name; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
        download.disabled = false; download.textContent = "DOWNLOAD ↓";
      });
      actions.append(download);
      if (isAdmin) {
        const del = document.createElement("button"); del.className = "delete"; del.textContent = "REMOVE";
        del.addEventListener("click", async () => {
          if (!confirm(`Remove "${file.name}" from the archive?`)) return;
          const { error: storageError } = await db.storage.from(bucket).remove([file.storage_path]);
          if (storageError) { msg("libraryMessage", storageError.message); return; }
          const { error: rowError } = await db.from("files").delete().eq("id", file.id);
          if (rowError) msg("libraryMessage", rowError.message);
          await loadFiles();
        });
        actions.append(del);
      }
      row.append(info, actions); $("fileList").append(row);
    }
  }

  $("authForm").addEventListener("submit", async e => {
    e.preventDefault(); msg("authMessage", "Checking access…");
    const { data, error } = await db.auth.signInWithPassword({email:$("email").value.trim(), password:$("password").value});
    if (error) { msg("authMessage", error.message); return; }
    msg("authMessage", "Access granted."); await onSignedIn(data.user);
  });
  $("signOutBtn").addEventListener("click", async () => { await db.auth.signOut(); showSignedOut(); });
  $("uploadForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!isAdmin) return;
    const file = $("fileInput").files[0]; if (!file) return;
    msg("uploadMessage", "Uploading…");
    const safeName = file.name.replace(/[^\w.\-() ]/g, "_");
    const path = `${currentUser.id}/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await db.storage.from(bucket).upload(path, file, {upsert:false});
    if (uploadError) { msg("uploadMessage", uploadError.message); return; }
    const displayName = $("fileName").value.trim() || file.name;
    const { error: insertError } = await db.from("files").insert({name:displayName, storage_path:path, size_bytes:file.size, uploaded_by:currentUser.id});
    if (insertError) {
      await db.storage.from(bucket).remove([path]);
      msg("uploadMessage", insertError.message); return;
    }
    $("uploadForm").reset(); msg("uploadMessage", "Upload complete."); await loadFiles();
  });
  db.auth.onAuthStateChange((_event, session) => {
    if (session?.user && session.user.id !== currentUser?.id) onSignedIn(session.user);
    else if (!session) showSignedOut();
  });
  refreshSession();
})();
