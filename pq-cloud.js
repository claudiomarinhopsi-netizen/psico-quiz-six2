/* PsicoQuiz · login, conteúdo e progresso na nuvem (Supabase)
   Carregado no fim de cada página de módulo e no index da versão premium. */
(function () {
  "use strict";
  var SB_URL = "https://oqpukwjbfydukocsbynb.supabase.co";
  var SB_KEY = "sb_publishable_u-nQepoxN3Q8DUoNxlGRNg_5y2cFKtE";
  var LINK_COMPRA = (typeof LINK_VENDA !== "undefined" && LINK_VENDA) ? LINK_VENDA : "https://pay.kiwify.com.br/Q4aZkkY";
  var file = (location.pathname.split("/").pop() || "index.html");
  var IS_MODULE = /^quiz_.+\.html$/.test(file);
  var SLUG = IS_MODULE ? file.replace(/^quiz_/, "").replace(/\.html$/, "") : null;

  if (!window.supabase || !window.supabase.createClient) {
    console.error("[PsicoQuiz] supabase-js não carregou");
  }
  var sb = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  /* ---------- estilos e elementos ---------- */
  var css = document.createElement("style");
  css.textContent =
    "#pq-ov{position:fixed;inset:0;z-index:9999;background:var(--bg,#0f1117);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:48px 16px}" +
    "#pq-ov .pq-card{width:100%;max-width:400px;background:var(--surface,#181c27);border:1.5px solid var(--border,#2a3045);border-radius:14px;padding:28px 22px;color:var(--text,#e8eaf0);font-family:'DM Sans',sans-serif}" +
    "#pq-ov h2{font-family:'DM Serif Display',serif;font-size:26px;margin:0 0 6px;font-weight:400}" +
    "#pq-ov p{font-size:14px;line-height:1.55;color:var(--text-dim,#8892a4);margin:0 0 16px}" +
    "#pq-ov label{display:block;font-size:12px;font-weight:600;letter-spacing:.04em;margin:12px 0 6px;color:var(--text-dim,#8892a4)}" +
    "#pq-ov input{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:8px;border:1.5px solid var(--border,#2a3045);background:var(--surface2,#1f2535);color:var(--text,#e8eaf0);font-size:16px;font-family:inherit}" +
    "#pq-ov .pq-btn{width:100%;margin-top:18px;padding:13px;border:none;border-radius:8px;font-size:15px;font-weight:600;font-family:inherit;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--accent,#4f8ef7),var(--accent2,#7c5cbf))}" +
    "#pq-ov .pq-btn:disabled{opacity:.5}" +
    "#pq-ov .pq-link{background:none;border:none;color:var(--accent,#4f8ef7);font-size:13px;cursor:pointer;padding:8px 0;font-family:inherit;text-decoration:underline}" +
    "#pq-ov .pq-msg{font-size:13px;margin-top:12px;min-height:18px}" +
    "#pq-ov .pq-msg.err{color:var(--error,#f75f5f)}#pq-ov .pq-msg.ok{color:var(--success,#3ecf8e)}" +
    "#pq-ov .pq-row{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;margin-top:6px}" +
    "#pq-chip{position:fixed;bottom:12px;right:12px;z-index:9000;font-family:'DM Sans',sans-serif;font-size:12px;background:var(--surface,#181c27);border:1px solid var(--border,#2a3045);border-radius:20px;padding:6px 12px;color:var(--text-dim,#8892a4);display:flex;gap:8px;align-items:center;max-width:70vw}" +
    "#pq-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    "#pq-chip button{background:none;border:none;color:var(--accent,#4f8ef7);cursor:pointer;font-size:12px;font-family:inherit;padding:0}" +
    ".pq-best{display:block;margin-top:4px;font-size:10px;letter-spacing:.02em;text-transform:none;color:var(--text-dim,#8892a4);font-weight:500}" +
    ".pq-compare{display:block;margin-top:6px;font-size:13px;color:var(--text-dim,#8892a4)}";
  document.head.appendChild(css);

  var ov = null;
  function overlay(html) {
    if (!ov) { ov = document.createElement("div"); ov.id = "pq-ov"; document.body.appendChild(ov); }
    ov.innerHTML = '<div class="pq-card">' + html + "</div>";
    ov.style.display = "flex";
    return ov;
  }
  function closeOverlay() { if (ov) ov.style.display = "none"; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function msg(text, kind) { var m = document.getElementById("pq-msg"); if (m) { m.textContent = text || ""; m.className = "pq-msg " + (kind || ""); } }

  function traduz(e) {
    var t = (e && e.message) || String(e);
    if (/Invalid login credentials/i.test(t)) return "E-mail ou senha incorretos.";
    if (/Email not confirmed/i.test(t)) return "Confirme seu e-mail: abra o link que enviamos para a sua caixa de entrada.";
    if (/already registered|already been registered/i.test(t)) return "Este e-mail já tem conta. Use 'Entrar' ou 'Esqueci a senha'.";
    if (/Password should be at least/i.test(t)) return "A senha precisa ter pelo menos 6 caracteres.";
    if (/rate limit|too many/i.test(t)) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
    if (/Failed to fetch|NetworkError/i.test(t)) return "Sem conexão com o servidor. Verifique a internet.";
    return t;
  }

  /* ---------- telas ---------- */
  function telaLogin(modo) {
    modo = modo || "entrar";
    var titulo = modo === "criar" ? "Criar conta" : "Entrar";
    var sub = modo === "criar"
      ? "Use o mesmo e-mail da sua compra na Kiwify e escolha uma senha. O acesso é liberado na hora."
      : "Entre com o e-mail da sua compra para acessar os módulos e salvar seu progresso na nuvem.";
    overlay(
      '<h2>' + titulo + '</h2><p>' + sub + '</p>' +
      '<form id="pq-form"><label for="pq-email">E-mail</label><input id="pq-email" type="email" autocomplete="email" required>' +
      '<label for="pq-pass">Senha</label><input id="pq-pass" type="password" minlength="6" autocomplete="' + (modo === "criar" ? "new-password" : "current-password") + '" required>' +
      '<button class="pq-btn" id="pq-go" type="submit">' + titulo + '</button></form>' +
      '<div id="pq-msg" class="pq-msg"></div>' +
      '<div class="pq-row">' +
      (modo === "criar" ? '<button class="pq-link" id="pq-sw">Já tenho conta</button>' : '<button class="pq-link" id="pq-sw">Criar conta</button>') +
      '<button class="pq-link" id="pq-fg">Esqueci a senha</button></div>' +
      '<p style="margin-top:14px;font-size:12px">Ainda não comprou? <a href="' + esc(LINK_COMPRA) + '" style="color:var(--accent,#4f8ef7)">Liberar acesso completo</a></p>'
    );
    document.getElementById("pq-sw").onclick = function () { telaLogin(modo === "criar" ? "entrar" : "criar"); };
    document.getElementById("pq-fg").onclick = telaEsqueci;
    document.getElementById("pq-form").onsubmit = async function (ev) {
      ev.preventDefault();
      var email = document.getElementById("pq-email").value.trim().toLowerCase();
      var pass = document.getElementById("pq-pass").value;
      var b = document.getElementById("pq-go"); b.disabled = true; msg("Aguarde…");
      try {
        if (modo === "criar") {
          var c = await conta({ action: "signup", email: email, password: pass });
          if (c.error) throw new Error(c.error);
          var s1 = await sb.auth.signInWithPassword({ email: email, password: pass });
          if (s1.error) throw s1.error;
          await depoisDoLogin(s1.data.session);
          return;
        } else {
          var s = await sb.auth.signInWithPassword({ email: email, password: pass });
          if (s.error) throw s.error;
          await depoisDoLogin(s.data.session);
          return;
        }
      } catch (e) { msg(traduz(e), "err"); }
      b.disabled = false;
    };
  }

  async function conta(payload) {
    try {
      var r = await fetch(SB_URL + "/functions/v1/pq-account", { method: "POST", headers: { "Content-Type": "application/json", "apikey": SB_KEY }, body: JSON.stringify(payload) });
      return await r.json();
    } catch (e) { return { error: "Sem conexão com o servidor. Verifique a internet." }; }
  }

  function telaEsqueci() {
    overlay('<h2>Criar nova senha</h2><p>Informe o e-mail da compra e o código do pedido da Kiwify (aparece no e-mail de confirmação da compra). Depois escolha a nova senha.</p>' +
      '<form id="pq-form"><label for="pq-email">E-mail</label><input id="pq-email" type="email" autocomplete="email" required>' +
      '<label for="pq-order">Código do pedido</label><input id="pq-order" type="text" autocomplete="off" required>' +
      '<label for="pq-pass">Nova senha</label><input id="pq-pass" type="password" minlength="6" autocomplete="new-password" required>' +
      '<button class="pq-btn" id="pq-go" type="submit">Salvar nova senha</button></form><div id="pq-msg" class="pq-msg"></div>' +
      '<div class="pq-row"><button class="pq-link" id="pq-back">Voltar para entrar</button></div>');
    document.getElementById("pq-back").onclick = function () { telaLogin("entrar"); };
    document.getElementById("pq-form").onsubmit = async function (ev) {
      ev.preventDefault();
      var b = document.getElementById("pq-go"); b.disabled = true; msg("Aguarde…");
      var email = document.getElementById("pq-email").value.trim().toLowerCase();
      var pass = document.getElementById("pq-pass").value;
      var r = await conta({ action: "reset", email: email, order: document.getElementById("pq-order").value.trim(), password: pass });
      if (r.error) { msg(r.error, "err"); b.disabled = false; return; }
      var s = await sb.auth.signInWithPassword({ email: email, password: pass });
      if (s.error) { msg(traduz(s.error), "err"); b.disabled = false; return; }
      await depoisDoLogin(s.data.session);
    };
  }

  function telaNovaSenha() {
    overlay('<h2>Nova senha</h2><p>Digite a nova senha para a sua conta.</p>' +
      '<form id="pq-form"><label for="pq-pass">Nova senha</label><input id="pq-pass" type="password" minlength="6" autocomplete="new-password" required>' +
      '<button class="pq-btn" id="pq-go" type="submit">Salvar senha</button></form><div id="pq-msg" class="pq-msg"></div>');
    document.getElementById("pq-form").onsubmit = async function (ev) {
      ev.preventDefault();
      var b = document.getElementById("pq-go"); b.disabled = true;
      var r = await sb.auth.updateUser({ password: document.getElementById("pq-pass").value });
      if (r.error) { msg(traduz(r.error), "err"); b.disabled = false; return; }
      var s = await sb.auth.getSession();
      await depoisDoLogin(s.data.session);
    };
  }

  function telaSemAcesso(email) {
    overlay('<h2>Acesso ainda não liberado</h2><p>A conta <strong>' + esc(email) + '</strong> está ativa, mas este e-mail ainda não consta como comprador.</p>' +
      '<p>Se você já comprou, verifique se usou o mesmo e-mail da compra na Kiwify ou aguarde a liberação. Se ainda não comprou, o acesso completo está no link abaixo.</p>' +
      '<a class="pq-btn" style="display:block;text-align:center;text-decoration:none" href="' + esc(LINK_COMPRA) + '">Liberar acesso completo</a>' +
      '<div class="pq-row"><button class="pq-link" id="pq-retry">Já fui liberado, tentar de novo</button><button class="pq-link" id="pq-out">Sair</button></div>');
    document.getElementById("pq-retry").onclick = async function () { var s = await sb.auth.getSession(); depoisDoLogin(s.data.session); };
    document.getElementById("pq-out").onclick = sair;
  }

  function telaErro(texto) {
    overlay('<h2>Não foi possível carregar</h2><p>' + esc(texto) + '</p><button class="pq-btn" id="pq-reload">Tentar de novo</button>');
    document.getElementById("pq-reload").onclick = function () { location.reload(); };
  }

  async function sair() {
    await sb.auth.signOut();
    try { if (typeof SAVE_KEY !== "undefined") localStorage.removeItem(SAVE_KEY); } catch (e) {}
    location.reload();
  }

  function chip(email) {
    var c = document.getElementById("pq-chip");
    if (!c) { c = document.createElement("div"); c.id = "pq-chip"; document.body.appendChild(c); }
    c.innerHTML = "<span>" + esc(email) + "</span><button>Sair</button>";
    c.querySelector("button").onclick = sair;
  }

  /* ---------- progresso ---------- */
  var cloud = {}; // nível -> linha do progresso

  function marcaCards() {
    for (var k in cloud) {
      var st = document.getElementById("status-" + k);
      if (!st) continue;
      var r = cloud[k];
      if (!r || !r.attempts) continue;
      var old = st.querySelector(".pq-best"); if (old) old.remove();
      var tot = r.total || (LEVELS[k] && LEVELS[k].questions.length) || 10;
      var b = document.createElement("span"); b.className = "pq-best";
      b.textContent = "Melhor: " + r.best_score + "/" + tot + (r.last_score != null ? " · Última: " + r.last_score + "/" + tot : "");
      st.appendChild(b);
    }
  }

  function aplicaProgresso() {
    for (var k in cloud) {
      if (!cloud[k].completed) continue;
      completed[k] = true; unlocked[k] = true;
      var n = (+k) + 1; if (n <= MAX_LEVEL) unlocked[n] = true;
    }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ c: completed })); } catch (e) {}
  }

  async function sobeProgressoLocal(uid) {
    // níveis concluídos neste aparelho antes do login e que ainda não estão na nuvem
    var linhas = [];
    for (var k in completed) {
      if (completed[k] && !(cloud[k] && cloud[k].completed)) linhas.push({ user_id: uid, module: SLUG, level: +k, completed: true });
    }
    if (!linhas.length) return;
    var r = await sb.from("progress").upsert(linhas, { onConflict: "user_id,module,level" });
    if (!r.error) linhas.forEach(function (l) { cloud[l.level] = Object.assign({ best_score: 0, attempts: 0 }, cloud[l.level] || {}, { completed: true }); });
  }

  function instalaGanchos() {
    var origShow = window.showResult;
    window.showResult = function () {
      var lvl = state.currentLevel;
      var antes = cloud[lvl] && cloud[lvl].attempts ? cloud[lvl].last_score : null;
      origShow.apply(this, arguments);
      var total = LEVELS[lvl].questions.length;
      var score = state.score;
      var passed = Math.round((score / total) * 100) >= PASS;
      var lbl = document.getElementById("result-score-label");
      if (lbl) {
        var old = document.querySelector(".pq-compare"); if (old) old.remove();
        var cmp = document.createElement("span"); cmp.className = "pq-compare";
        if (antes != null) {
          var d = score - antes;
          cmp.textContent = "Antes: " + antes + "/" + total + " → Agora: " + score + "/" + total + (d ? " (" + (d > 0 ? "+" : "") + d + ")" : " (igual)");
        } else { cmp.textContent = "Primeira tentativa neste nível — salva na sua conta."; }
        lbl.appendChild(cmp);
      }
      var c = cloud[lvl] || { best_score: 0, attempts: 0, completed: false };
      cloud[lvl] = { completed: c.completed || passed, best_score: Math.max(c.best_score || 0, score), last_score: score, total: total, attempts: (c.attempts || 0) + 1 };
      sb.rpc("pq_save_attempt", { p_module: SLUG, p_level: lvl, p_score: score, p_total: total, p_passed: passed })
        .then(function (r) { if (r.error) console.warn("[PsicoQuiz] progresso não salvo", r.error); });
    };
    var origCards = window.updateLevelCards;
    window.updateLevelCards = function () { origCards.apply(this, arguments); marcaCards(); };
  }

  /* ---------- fluxo principal ---------- */
  var carregando = false, pronto = false;
  async function depoisDoLogin(session) {
    if (!session) { telaLogin("entrar"); return; }
    if (carregando || pronto) return;
    carregando = true;
    var email = session.user.email;
    chip(email);
    if (!IS_MODULE) { carregando = false; pronto = true; closeOverlay(); return; }
    overlay("<h2>Carregando…</h2><p>Buscando suas questões e seu progresso.</p>");
    try {
      var acc = await sb.rpc("pq_has_access");
      if (acc.error) throw acc.error;
      if (!acc.data) { carregando = false; telaSemAcesso(email); return; }
      var mod = await sb.from("modules").select("levels").eq("slug", SLUG).single();
      if (mod.error) throw mod.error;
      var L = mod.data.levels;
      for (var k in L) {
        if (LEVELS[k]) LEVELS[k].questions = L[k].questions; else LEVELS[k] = L[k];
      }
      var pr = await sb.from("progress").select("level,completed,best_score,last_score,total,attempts").eq("module", SLUG);
      if (pr.error) throw pr.error;
      cloud = {};
      (pr.data || []).forEach(function (r) { cloud[r.level] = r; });
      await sobeProgressoLocal(session.user.id);
      aplicaProgresso();
      instalaGanchos();
      pronto = true;
      if (typeof backToMenu === "function") backToMenu(); else updateLevelCards();
      closeOverlay();
    } catch (e) {
      console.error(e);
      telaErro(traduz(e));
    }
    carregando = false;
  }

  if (IS_MODULE) overlay("<h2>Carregando…</h2><p>Verificando seu acesso.</p>");

  sb.auth.onAuthStateChange(function (event, session) {
    if (event === "PASSWORD_RECOVERY") { telaNovaSenha(); return; }
    if (event === "SIGNED_IN" && session && !pronto) setTimeout(function () { depoisDoLogin(session); }, 0);
  });

  sb.auth.getSession().then(function (r) {
    var session = r.data && r.data.session;
    if (/type=recovery/.test(location.hash)) return; // tratado no evento PASSWORD_RECOVERY
    if (session) depoisDoLogin(session);
    else if (IS_MODULE) telaLogin("entrar");
  });
})();
