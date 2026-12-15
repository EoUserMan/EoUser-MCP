const SUPABASE_URL = "https://hgfegckrukgzrlluoqnp.supabase.co";
const SUPABASE_KEY = "sb_publishable_gM_qdg5qgwjJ1UzBZ-ghrA_l-OCBhjX";
const SESSION_KEY = "eouserbr_auth_session";

let session = readSession();
let currentUser = null;
let signupMode = false;

const $ = (id) => document.getElementById(id);
const notice = (message, bad = false) => {
  $("notice").textContent = message;
  $("notice").style.color = bad ? "#ff9999" : "#d4d4d4";
};
function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
}
function saveSession(value) {
  session = value;
  if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
  else sessionStorage.removeItem(SESSION_KEY);
}
function headers(token = session?.access_token, extra = {}) {
  return { apikey: SUPABASE_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}
async function request(path, options = {}, token = session?.access_token) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: headers(token, options.headers || {}),
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.msg || data?.message || data?.error_description || data?.error || `Falha HTTP ${response.status}`);
  return data;
}
async function refreshSession() {
  if (!session?.refresh_token) return false;
  try {
    const next = await request("/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    }, null);
    saveSession(next);
    return true;
  } catch {
    saveSession(null);
    return false;
  }
}
async function getUser() {
  if (!session?.access_token) return null;
  try { return await request("/auth/v1/user", {}, session.access_token); }
  catch (error) {
    if (await refreshSession()) return request("/auth/v1/user", {}, session.access_token);
    throw error;
  }
}
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const statusLabel = (s) => ({ pending:"Em análise", approved:"Aprovado", rejected:"Rejeitado", revoked:"Revogado" }[s] || "Sem solicitação");
const dateLabel = (v) => v ? new Date(v).toLocaleString("pt-BR") : "—";
const safeHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? esc(url.href) : "#";
  } catch { return "#"; }
};

async function loadMembership() {
  const response = await fetch("/api/cc/status", {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || "Não foi possível consultar o CC.");
  const membership = data.membership || null;
  const status = data.status || "none";
  $("membership-title").textContent = status === "approved" ? "CC aprovado" : status === "revoked" ? "CC revogado" : "Você ainda não possui CC";
  $("membership-description").textContent = status === "approved"
    ? "Sua autorização está ativa no UserMods e no EoUser-BR."
    : status === "revoked" ? "A equipe revogou sua autorização para usar recursos CC."
    : "Envie uma solicitação abaixo. A equipe analisará seu canal.";
  $("membership").querySelector(".membership-icon").textContent = status === "approved" ? "✓ CC" : "CC";
  $("membership").style.borderColor = status === "approved" ? "#356642" : status === "revoked" ? "#744" : "#383838";
}
async function loadMyRequests() {
  const rows = await request(`/rest/v1/cc_requests?select=id,friend_id,channel_name,subscribers,channel_url,reason,status,created_at,reviewed_at&user_id=eq.${encodeURIComponent(currentUser.id)}&order=created_at.desc`);
  $("my-requests").innerHTML = rows.length ? rows.map((r) => `
    <article class="item">
      <div class="item-head"><strong>${esc(r.channel_name)}</strong><span class="pill ${esc(r.status)}">${esc(statusLabel(r.status))}</span></div>
      <p class="meta">${esc(r.subscribers)} inscritos · ${esc(r.friend_id)} · ${esc(dateLabel(r.created_at))}</p>
      <a class="meta" href="${safeHttpUrl(r.channel_url)}" target="_blank" rel="noopener noreferrer">Abrir canal</a>
      <p class="reason">${esc(r.reason)}</p>
    </article>`).join("") : '<p class="muted">Você ainda não enviou uma solicitação.</p>';
}
async function loadAdmin() {
  if (currentUser?.app_metadata?.role !== "owner") return;
  $("admin-view").hidden = false;
  const [requests, memberships] = await Promise.all([
    request("/rest/v1/cc_requests?select=*&order=created_at.desc"),
    request("/rest/v1/cc_memberships?select=user_id,status,approved_at,revoked_at,updated_at&order=updated_at.desc"),
  ]);
  $("admin-requests").innerHTML = requests.length ? requests.map((r) => `
    <article class="item">
      <div class="item-head"><strong>${esc(r.channel_name)}</strong><span class="pill ${esc(r.status)}">${esc(statusLabel(r.status))}</span></div>
      <p class="meta">User ID: ${esc(r.user_id)}</p>
      <p class="meta">Friend ID: ${esc(r.friend_id)} · ${esc(r.subscribers)} inscritos</p>
      <a class="meta" href="${safeHttpUrl(r.channel_url)}" target="_blank" rel="noopener noreferrer">Abrir canal</a>
      <p class="reason">${esc(r.reason)}</p>
      <p class="meta">Enviado: ${esc(dateLabel(r.created_at))}</p>
      ${r.status === "pending" ? `<div class="actions"><button class="secondary" data-review="rejected" data-id="${esc(r.id)}">Rejeitar</button><button class="primary" data-review="approved" data-id="${esc(r.id)}">Aprovar CC</button></div>` : ""}
    </article>`).join("") : '<p class="muted">Nenhuma solicitação recebida.</p>';
  $("admin-memberships").innerHTML = memberships.length ? memberships.map((m) => `
    <article class="item">
      <div class="item-head"><strong>${esc(m.user_id)}</strong><span class="pill ${esc(m.status)}">${esc(statusLabel(m.status))}</span></div>
      <p class="meta">Atualizado: ${esc(dateLabel(m.updated_at))}</p>
      ${m.status === "approved" ? `<div class="actions"><button class="secondary" data-revoke="${esc(m.user_id)}">Revogar CC</button></div>` : ""}
    </article>`).join("") : '<p class="muted">Nenhum CC autorizado ainda.</p>';
}
async function refreshDashboard() {
  currentUser = await getUser();
  $("auth-view").hidden = !!currentUser;
  $("account-view").hidden = !currentUser;
  $("admin-view").hidden = true;
  if (!currentUser) return;
  $("account-email").textContent = currentUser.email || "Conta conectada";
  await Promise.all([loadMembership(), loadMyRequests()]);
  await loadAdmin();
}
async function reviewRequest(requestId, decision) {
  await request("/functions/v1/review-cc-request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ request_id: requestId, decision }),
  });
  notice(decision === "approved" ? "Solicitação aprovada. A autorização CC já foi sincronizada." : "Solicitação rejeitada.");
  await refreshDashboard();
}
async function revokeMembership(userId) {
  await request("/functions/v1/review-cc-request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, decision: "revoked" }),
  });
  notice("Autorização CC revogada.");
  await refreshDashboard();
}

$("login-tab").addEventListener("click", () => {
  signupMode = false; $("login-tab").classList.add("active"); $("signup-tab").classList.remove("active");
  $("auth-submit").textContent = "Entrar"; $("password").autocomplete = "current-password";
});
$("signup-tab").addEventListener("click", () => {
  signupMode = true; $("signup-tab").classList.add("active"); $("login-tab").classList.remove("active");
  $("auth-submit").textContent = "Criar conta"; $("password").autocomplete = "new-password";
});
$("auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("auth-submit"); button.disabled = true;
  try {
    const email = $("email").value.trim(); const password = $("password").value;
    if (signupMode) {
      const result = await request("/auth/v1/signup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      }, null);
      if (result.access_token) {
        saveSession(result); await refreshDashboard(); notice("Conta criada e login realizado.");
      } else notice("Conta criada. Confirme seu e-mail e depois entre.");
    } else {
      const result = await request("/auth/v1/token?grant_type=password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      }, null);
      saveSession(result); await refreshDashboard(); notice("Login realizado.");
    }
  } catch (error) { notice(error.message, true); }
  finally { button.disabled = false; }
});
$("logout").addEventListener("click", async () => {
  try { await request("/auth/v1/logout", { method: "POST" }); } catch {}
  saveSession(null); currentUser = null; await refreshDashboard(); notice("Você saiu da conta.");
});
$("request-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter; button.disabled = true;
  try {
    await request("/rest/v1/cc_requests", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: currentUser.id,
        friend_id: $("friend-id").value.trim(),
        channel_name: $("channel-name").value.trim(),
        platform: "YouTube",
        subscribers: Number($("subscribers").value),
        channel_url: $("channel-url").value.trim(),
        reason: $("reason").value.trim(),
      }),
    });
    $("request-form").reset(); notice("Solicitação enviada! Ela já aparece na fila compartilhada do UserMods.");
    await loadMyRequests();
  } catch (error) { notice(error.message, true); }
  finally { button.disabled = false; }
});
document.addEventListener("click", async (event) => {
  const review = event.target.closest("[data-review]");
  const revoke = event.target.closest("[data-revoke]");
  try {
    if (review) await reviewRequest(review.dataset.id, review.dataset.review);
    if (revoke && confirm("Revogar o CC deste usuário?")) await revokeMembership(revoke.dataset.revoke);
  } catch (error) { notice(error.message, true); }
});
(async () => {
  try {
    if (session?.refresh_token) await refreshSession();
    await refreshDashboard();
    $("connection-dot").style.color = "#a3e6b0";
  } catch (error) {
    saveSession(null); $("connection-dot").style.color = "#ff9999";
    notice("Não foi possível carregar a conta: " + error.message, true);
  }
})();
