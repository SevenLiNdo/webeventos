/* =====================================================
   Web Eventos - script compartilhado por todas as páginas
   (login, cadastro de conta, busca de artistas,
    detalhes de eventos e solicitação de apresentação)
===================================================== */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }

  function lerJSON(chave, padrao) {
    try {
      var v = JSON.parse(localStorage.getItem(chave));
      return v === null || v === undefined ? padrao : v;
    } catch (e) { return padrao; }
  }

  /* envia JSON para o servidor, que grava no banco de dados */
  function api(metodo, url, corpo) {
    var opcoes = { method: metodo, headers: { "Content-Type": "application/json" } };
    if (corpo !== undefined) opcoes.body = JSON.stringify(corpo);
    return fetch(url, opcoes).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (dados) {
        if (!r.ok) throw new Error(dados.erro || "Erro no servidor.");
        return dados;
      });
    }, function () {
      throw new Error("Não foi possível conectar ao servidor. Rode: python app.py");
    });
  }
  window.WebEventosAPI = api;

  function normalizar(t) {
    return String(t || "").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  }

  /* ---------- MODAIS DE LOGIN E CADASTRO ---------- */

  var HTML_MODAIS =
    '<div class="login-modal" id="loginModal"><div class="login-box">' +
    '<button class="close-login" id="closeLogin" type="button">×</button>' +
    '<h2>Entrar no Web Eventos</h2><p>Acesse sua conta para continuar.</p>' +
    '<form id="loginForm">' +
    '<input type="email" id="loginEmail" placeholder="Seu e-mail" required>' +
    '<input type="password" id="loginPassword" placeholder="Sua senha" required>' +
    '<button type="submit" class="btn-primary login-submit">Entrar</button></form>' +
    '<p id="loginMessage" class="login-message"></p>' +
    '<div class="login-register"><span>Ainda não possui uma conta?</span>' +
    '<button id="openRegister" type="button">Criar conta</button></div></div></div>' +

    '<div class="login-modal" id="registerModal"><div class="login-box">' +
    '<button class="close-login" id="closeRegister" type="button">×</button>' +
    '<h2>Criar conta</h2><p>Cadastre-se gratuitamente.</p>' +
    '<form id="registerForm">' +
    '<input type="text" id="registerName" placeholder="Nome completo" required>' +
    '<input type="email" id="registerEmail" placeholder="Seu e-mail" required>' +
    '<input type="password" id="registerPassword" placeholder="Crie uma senha" minlength="6" required>' +
    '<input type="password" id="registerPasswordConfirm" placeholder="Confirme sua senha" minlength="6" required>' +
    '<button type="submit" class="btn-primary login-submit">Criar conta</button></form>' +
    '<p id="registerMessage" class="login-message"></p></div></div>';

  function mensagem(el, texto, ok) {
    el.style.color = ok ? "#16a34a" : "#dc2626";
    el.textContent = texto;
  }

  function abrir(modal) { modal.classList.add("active"); }
  function fechar(modal) { modal.classList.remove("active"); }

  function usuarioLogado() {
    return localStorage.getItem("webEventosLogged") === "true";
  }

  /* ---------- MODAL GENÉRICO (detalhes / confirmações) ---------- */

  function mostrarModal(titulo, linhas) {
    var modal = document.createElement("div");
    modal.className = "login-modal";
    var box = document.createElement("div");
    box.className = "login-box";

    var x = document.createElement("button");
    x.className = "close-login";
    x.type = "button";
    x.textContent = "×";

    var h2 = document.createElement("h2");
    h2.textContent = titulo;

    box.appendChild(x);
    box.appendChild(h2);
    linhas.forEach(function (l) {
      var p = document.createElement("p");
      p.textContent = l;
      box.appendChild(p);
    });
    modal.appendChild(box);
    document.body.appendChild(modal);

    function remover() {
      modal.classList.remove("active");
      setTimeout(function () { modal.remove(); }, 300);
    }
    x.addEventListener("click", remover);
    modal.addEventListener("click", function (e) { if (e.target === modal) remover(); });
    requestAnimationFrame(function () { modal.classList.add("active"); });
  }

  /* ---------- INICIALIZAÇÃO ---------- */

  document.addEventListener("DOMContentLoaded", function () {

    if (!$("loginModal")) document.body.insertAdjacentHTML("beforeend", HTML_MODAIS);

    var loginModal = $("loginModal");
    var registerModal = $("registerModal");
    var loginMessage = $("loginMessage");
    var registerMessage = $("registerMessage");
    var btnLogin = document.querySelector("header .btn-login");

    /* abrir / fechar */
    if (btnLogin) btnLogin.addEventListener("click", function () { abrir(loginModal); });
    $("closeLogin").addEventListener("click", function () { fechar(loginModal); });
    $("closeRegister").addEventListener("click", function () { fechar(registerModal); });
    $("openRegister").addEventListener("click", function () {
      fechar(loginModal);
      abrir(registerModal);
    });
    [loginModal, registerModal].forEach(function (m) {
      m.addEventListener("click", function (e) { if (e.target === m) fechar(m); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        fechar(loginModal);
        fechar(registerModal);
      }
    });

    /* criar conta */
    $("registerForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var nome = $("registerName").value.trim();
      var email = $("registerEmail").value.trim();
      var senha = $("registerPassword").value;
      var confirmar = $("registerPasswordConfirm").value;

      if (!nome) { mensagem(registerMessage, "❌ Informe seu nome.", false); return; }
      if (senha !== confirmar) { mensagem(registerMessage, "❌ As senhas não são iguais.", false); return; }

      api("POST", "/api/usuarios", { name: nome, email: email, password: senha })
        .then(function () {
          mensagem(registerMessage, "✅ Conta criada com sucesso!", true);
          $("registerForm").reset();
          setTimeout(function () {
            fechar(registerModal);
            abrir(loginModal);
            mensagem(loginMessage, "Agora faça login.", true);
          }, 1200);
        })
        .catch(function (err) { mensagem(registerMessage, "❌ " + err.message, false); });
    });

    /* login */
    $("loginForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("loginEmail").value.trim();
      var senha = $("loginPassword").value;

      api("POST", "/api/login", { email: email, password: senha })
        .then(function (user) {
          localStorage.setItem("webEventosLogged", "true");
          localStorage.setItem("webEventosUserName", user.name);
          localStorage.setItem("webEventosUserEmail", user.email);
          mensagem(loginMessage, "✅ Login realizado!", true);
          $("loginForm").reset();
          setTimeout(function () {
            fechar(loginModal);
            atualizarUsuario();
          }, 800);
        })
        .catch(function (err) { mensagem(loginMessage, "❌ " + err.message, false); });
    });

    /* área do usuário */
    function atualizarUsuario() {
      if (!usuarioLogado() || !btnLogin) return;
      var menu = document.createElement("div");
      menu.className = "user-menu";
      var span = document.createElement("span");
      span.textContent = "👤 Olá, " + (localStorage.getItem("webEventosUserName") || "");
      var sair = document.createElement("button");
      sair.className = "btn-logout";
      sair.type = "button";
      sair.textContent = "Sair";
      sair.addEventListener("click", function () {
        localStorage.removeItem("webEventosLogged");
        localStorage.removeItem("webEventosUserName");
        localStorage.removeItem("webEventosUserEmail");
        location.reload();
      });
      menu.appendChild(span);
      menu.appendChild(sair);
      btnLogin.replaceWith(menu);
      btnLogin = null;
    }
    atualizarUsuario();

    iniciarBuscaArtistas();
    iniciarEventos();
    iniciarPerfil();
  });

  /* ---------- ARTISTAS: BUSCA E FILTROS ---------- */

  function iniciarBuscaArtistas() {
    var area = document.querySelector(".search-area");
    var grid = document.querySelector(".artist-grid");
    if (!area || !grid) return;

    var campo = area.querySelector("input");
    var selects = area.querySelectorAll("select");
    var botao = area.querySelector("button");
    var estilo = selects[0];
    var local = selects[1];
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".artist-card"));

    var vazio = document.createElement("p");
    vazio.className = "login-message";
    vazio.style.cssText = "grid-column:1/-1;text-align:center;display:none;";
    vazio.textContent = "Nenhum artista encontrado com esses filtros.";
    grid.appendChild(vazio);

    function filtrar() {
      var q = normalizar(campo.value);
      var est = estilo.selectedIndex > 0 ? normalizar(estilo.value) : "";
      var loc = local.selectedIndex > 0 ? normalizar(local.value) : "";
      var visiveis = 0;

      cards.forEach(function (card) {
        var nome = normalizar(card.querySelector("h3").textContent);
        var texto = normalizar(card.textContent);
        var tag = normalizar((card.querySelector(".tag") || {}).textContent);
        var ok = (!q || nome.indexOf(q) !== -1 || texto.indexOf(q) !== -1) &&
                 (!est || tag === est || texto.indexOf(est) !== -1) &&
                 (!loc || texto.indexOf(loc) !== -1);
        card.style.display = ok ? "" : "none";
        if (ok) visiveis++;
      });
      vazio.style.display = visiveis === 0 ? "block" : "none";
    }

    botao.addEventListener("click", filtrar);
    campo.addEventListener("input", filtrar);
    campo.addEventListener("keydown", function (e) { if (e.key === "Enter") filtrar(); });
    estilo.addEventListener("change", filtrar);
    local.addEventListener("change", filtrar);
  }

  /* ---------- EVENTOS: LISTA E DETALHES ---------- */

  var MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

  function criarCardEvento(ev) {
    var partes = String(ev.date || "").split("-");
    var dia = partes[2] || "--";
    var mes = MESES[parseInt(partes[1], 10) - 1] || "";

    var art = document.createElement("article");
    art.className = "event-card";

    var data = document.createElement("div");
    data.className = "event-date";
    var s = document.createElement("strong");
    s.textContent = dia;
    var sp = document.createElement("span");
    sp.textContent = mes;
    data.appendChild(s);
    data.appendChild(sp);

    var corpo = document.createElement("div");
    var tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = String(ev.type || "").toUpperCase();
    var h3 = document.createElement("h3");
    h3.textContent = ev.name;
    var p1 = document.createElement("p");
    p1.textContent = "📍 " + ev.location;
    var p2 = document.createElement("p");
    p2.textContent = "🕐 " + ev.time;
    var a = document.createElement("a");
    a.href = "#";
    a.className = "btn-card";
    a.textContent = "Ver evento";

    [tag, h3, p1, p2, a].forEach(function (n) { corpo.appendChild(n); });
    art.appendChild(data);
    art.appendChild(corpo);
    return art;
  }

  function iniciarEventos() {
    var grid = document.querySelector(".event-grid");
    if (!grid) return;

    /* eventos criados na página "Criar evento" (vêm do banco de dados) */
    api("GET", "/api/eventos").then(function (lista) {
      lista.forEach(function (ev) {
        var card = criarCardEvento(ev);
        card.dataset.descricao = ev.description || "";
        card.dataset.orcamento = ev.budget != null ? ev.budget : "";
        grid.appendChild(card);
      });
    }).catch(function () { /* servidor offline: mantém só os eventos fixos da página */ });

    /* botões "Ver evento" */
    grid.addEventListener("click", function (e) {
      var link = e.target.closest(".btn-card");
      if (!link) return;
      e.preventDefault();

      var card = link.closest(".event-card");
      var titulo = card.querySelector("h3").textContent;
      var tipo = card.querySelector(".tag").textContent;
      var dia = card.querySelector(".event-date strong").textContent;
      var mes = card.querySelector(".event-date span").textContent;
      var ps = card.querySelectorAll("div > p");

      var linhas = [
        "Tipo: " + tipo,
        "Data: " + dia + " de " + mes,
        ps[0].textContent,
        ps[1].textContent
      ];
      if (card.dataset.orcamento) linhas.push("💰 Orçamento: R$ " + card.dataset.orcamento);
      if (card.dataset.descricao) linhas.push(card.dataset.descricao);

      mostrarModal(titulo, linhas);
    });
  }

  /* ---------- PERFIL: SOLICITAR APRESENTAÇÃO ---------- */

  function iniciarPerfil() {
    var perfil = document.querySelector(".profile-content");
    if (!perfil) return;

    var botao = perfil.querySelector("button.btn-primary");
    var nome = perfil.querySelector("h1").textContent;

    botao.addEventListener("click", function () {
      if (!usuarioLogado()) {
        var modal = $("loginModal");
        mensagem($("loginMessage"), "Faça login para solicitar uma apresentação.", false);
        modal.classList.add("active");
        return;
      }

      api("POST", "/api/solicitacoes", {
        artist: nome,
        email: localStorage.getItem("webEventosUserEmail") || ""
      }).then(function () {
        mostrarModal("Solicitação enviada", [
          "✅ Sua solicitação para " + nome + " foi registrada.",
          "O artista entrará em contato em breve."
        ]);
      }).catch(function (err) {
        mostrarModal("Não foi possível enviar", ["❌ " + err.message]);
      });
    });
  }
})();
