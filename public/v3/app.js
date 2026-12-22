/* Além do Óbvio · variação v3 · comportamento
   Rastreamento, autoavaliação e formulário em etapas são os mesmos da v2 (mesmos eventos, mesmo webhook /api/alem-do-obvio, mesmo número de WhatsApp).
   O resto é novo e curto: revelação leve e barra fixa. */
(function(){
  "use strict";
  var reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var WA = "https://wa.me/5511936206406";

  /* --- 0. Rastreamento (igual ao site anterior): UTMs, ângulo do anúncio e Pixel da Meta --- */
  var TRACKING_KEYS = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","angulo","campaign_name","campaign_id","adset_name","adset_id","ad_name","ad_id","campaign.name","campaign.id","adset.name","adset.id","ad.name","ad.id","fbclid"];
  var PIXEL_ID = "28204701035866392";
  // Em prévia (preview) o Pixel não carrega: teste interno não suja a conta de anúncios.
  var PROD = /^(alemdoobvio\.drritchiealves\.com\.br|lpalemdoobvio\.vercel\.app)$/.test(window.location.hostname);
  function hex(n){
    try { return crypto.randomUUID().replace(/-/g, "").slice(0, n); }
    catch (e) { var o = ""; while (o.length < n) o += Math.floor(Math.random()*16).toString(16); return o; }
  }
  function lerRastreio(){
    var t = {};
    try {
      var params = new URLSearchParams(window.location.search);
      TRACKING_KEYS.forEach(function(k){ if (params.get(k)) t[k] = params.get(k); });
      document.cookie.split(";").forEach(function(item){
        var partes = item.trim().split("="), k = partes.shift();
        if ((k === "_fbp" || k === "_fbc") && partes.length) t[k] = partes.join("=");
      });
    } catch (e) {}
    try {
      var anterior = JSON.parse(sessionStorage.getItem("ao_tracking") || "{}"), junto = {}, k;
      for (k in anterior) junto[k] = anterior[k];
      for (k in t) junto[k] = t[k];
      t = junto;
      sessionStorage.setItem("ao_tracking", JSON.stringify(t));
      document.cookie = "ao_tracking=" + encodeURIComponent(JSON.stringify(t)) + "; Max-Age=1800; Path=/; SameSite=Lax";
    } catch (e) {}
    return t;
  }
  var rastreio = lerRastreio();
  var referencia = "AO-" + hex(4).toUpperCase();

  // Teste dinâmico: a headline do topo muda conforme o ângulo do anúncio (utm_content, utm_term ou angulo).
  var ANGULOS = {
    dualidade: { h1: "Conhecer a técnica é uma coisa. Compreender o raciocínio é outra.", lead: "Três dias de imersão presencial em Full Face com o Dr. Ritchie, com prática em pacientes reais." },
    pergunta: { h1: "Você já atende. Mas o Full Face ainda não sai do papel?", lead: "Em três dias, com o Dr. Ritchie ao seu lado e pacientes reais, você aprende a planejar, avaliar e conduzir." },
    consciencia: { h1: "O resultado do Full Face não está só na técnica. Está na decisão clínica.", lead: "É essa decisão que o Dr. Ritchie ensina de perto, no Além do Óbvio." },
    historia: { h1: "Três dias ao lado do Dr. Ritchie, com pacientes reais.", lead: "Uma turma de no máximo 12 alunos, para você sair da imersão executando com segurança." }
  };
  (function(){
    var bruto = (rastreio.angulo || rastreio.utm_content || rastreio.utm_term || "").toLowerCase();
    var chave = Object.keys(ANGULOS).filter(function(k){ return bruto.indexOf(k) >= 0; })[0];
    if (!chave) return;
    var h1 = document.querySelector(".titulo-abertura"), lead = document.querySelector(".abertura .lead");
    if (h1) { h1.innerHTML = ANGULOS[chave].h1; h1.removeAttribute("aria-label"); h1.classList.add("titulo-angulo"); }
    if (lead && ANGULOS[chave].lead) lead.textContent = ANGULOS[chave].lead;
    rastreio.angulo = chave;
  })();

  if (PROD) (function(f, b, e, v){
    if (f.fbq) return;
    var n = f.fbq = function(){ n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n;
    n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    var t = b.createElement(e); t.async = true; t.src = v;
    var s0 = b.getElementsByTagName(e)[0]; s0.parentNode.insertBefore(t, s0);
  })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  var idPagina = "pv-" + hex(12);
  try {
    window.fbq("init", PIXEL_ID);
    var pv = { content_name: "Além do Óbvio", content_category: "Imersão presencial", page_url: window.location.href, referrer: document.referrer || undefined };
    for (var kr in rastreio) pv[kr] = rastreio[kr];
    window.fbq("track", "PageView", pv, { eventID: idPagina });
  } catch (e) {}
  function camada(evento, extra){
    if (!window.dataLayer) return;
    var o = { event: evento }, k;
    for (k in extra) o[k] = extra[k];
    for (k in rastreio) o[k] = rastreio[k];
    window.dataLayer.push(o);
  }
  camada("ao_page_view", { event_id: idPagina });

  /* --- 1. Revelação leve (movimento 2): só opacidade e 12px, uma vez por bloco --- */
  var blocos = document.querySelectorAll("[data-reveal]");
  if (reduzido || !("IntersectionObserver" in window)) {
    blocos.forEach(function(b){ b.classList.add("is-in"); });
  } else {
    var revela = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add("is-in"); revela.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    blocos.forEach(function(b){ revela.observe(b); });
  }

  /* --- 2. Barra fixa de ação: aparece depois da abertura e some onde já há botão à vista --- */
  var barra = document.getElementById("barra"), abertura = document.getElementById("abertura");
  var evitar = new Set(), ctasVisiveis = new Set();
  ["voce", "investimento", "convite"].forEach(function(id){
    var alvo = document.getElementById(id); if (!alvo) return;
    new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting) evitar.add(id); else evitar.delete(id); });
      atualizarTopo();
    }, { threshold: 0 }).observe(alvo);
  });
  var olhoCta = new IntersectionObserver(function(es){
    es.forEach(function(e){ if (e.isIntersecting) ctasVisiveis.add(e.target); else ctasVisiveis.delete(e.target); });
    atualizarTopo();
  }, { threshold: 0.6 });
  document.querySelectorAll("main .btn.abre-form").forEach(function(b){ olhoCta.observe(b); });
  function atualizarTopo(){
    var passou = window.scrollY > abertura.offsetHeight * 0.9;
    barra.classList.toggle("ativa", passou && evitar.size === 0 && ctasVisiveis.size === 0 && !document.getElementById("form").open);
  }
  window.addEventListener("scroll", atualizarTopo, { passive: true }); atualizarTopo();

  /* --- 4. Autoavaliação: devolutiva real da página original --- */
  var marcas = document.querySelectorAll("#marcas input");
  var contagem = document.getElementById("contagem"), devol = document.getElementById("devolutiva");
  var arco = document.getElementById("arco"), btnDev = document.getElementById("btn-devolutiva");
  var C = 603.19;
  function ler(){
    var n = 0; marcas.forEach(function(m){ if (m.checked) n++; });
    contagem.textContent = n;
    document.getElementById("contagem-movel").textContent = n;
    document.getElementById("ver-resultado").hidden = n === 0;
    arco.style.strokeDashoffset = (C - C*n/8).toFixed(2);
    if (n === 0){ devol.textContent = "Marque ao menos um item para ver o resultado."; devol.classList.add("vazia"); btnDev.hidden = true; return; }
    devol.classList.remove("vazia"); btnDev.hidden = false;
    var pre = "Você marcou " + n + " de 8. ";
    if (n <= 2) devol.textContent = pre + "Já existe um ponto claro para evoluir, e é exatamente isso que trabalhamos de perto nos três dias.";
    else if (n <= 5) devol.textContent = pre + "O Além do Óbvio foi desenhado para esse momento: prática em pacientes reais e o raciocínio por trás de cada decisão.";
    else devol.textContent = pre + "Esse é o perfil de quem mais aproveita a imersão. Vale conversar com a equipe sobre a turma de fevereiro de 2027.";
  }
  marcas.forEach(function(m){ m.addEventListener("change", ler); });

  /* --- 5. Formulário → grava o lead (webhook da equipe) e segue para o WhatsApp --- */
  var dialogo = document.getElementById("form"), form = document.getElementById("form-lead"), erro = document.getElementById("form-erro");
  var enviar = document.getElementById("form-enviar"), rotuloEnviar = enviar.querySelector("span"), campoOutra = document.getElementById("campo-outra");
  var ctaAtual = "cta", enviando = false;
  document.querySelectorAll(".abre-form").forEach(function(a){
    a.addEventListener("click", function(ev){
      if (typeof dialogo.showModal !== "function") return; // sem suporte: segue o link direto
      ev.preventDefault(); erro.textContent = "";
      ctaAtual = a.dataset.evt || "cta";
      camada("ao_form_open", { cta: ctaAtual });
      dialogo.showModal(); atualizarTopo();
    });
  });
  dialogo.querySelector("[data-fechar]").addEventListener("click", function(){ dialogo.close(); });
  dialogo.addEventListener("click", function(ev){ if (ev.target === dialogo) dialogo.close(); });
  dialogo.addEventListener("close", atualizarTopo);
  // voltou do WhatsApp: o botão volta ao normal e as respostas continuam preenchidas
  window.addEventListener("pageshow", function(){ enviando = false; enviar.disabled = false; rotuloEnviar.textContent = "Continuar no WhatsApp"; });
  form.querySelectorAll('input[name="profession"]').forEach(function(r){
    r.addEventListener("change", function(){ campoOutra.hidden = form.elements.profession.value !== "Outra"; });
  });

  /* Etapas: 4 telas curtas; cada uma é validada antes de seguir */
  var passos = Array.prototype.slice.call(form.querySelectorAll(".passo")), total = passos.length, atual = 1;
  var avancar = document.getElementById("form-avancar"), voltar = document.getElementById("form-voltar");
  var rotuloEtapa = document.getElementById("form-etapa"), tracos = form.querySelectorAll(".progresso i");
  function passoDe(el){ var sec = el.closest(".passo"); return sec ? +sec.dataset.passo : total; }
  function irPara(n, opcoes){
    opcoes = opcoes || {};
    var antes = atual; atual = Math.max(1, Math.min(total, n));
    passos.forEach(function(sec){
      var este = +sec.dataset.passo === atual;
      sec.hidden = !este;
      sec.classList.remove("entra", "de-volta");
      if (este && antes !== atual && !reduzido) { void sec.offsetWidth; sec.classList.add("entra"); if (atual < antes) sec.classList.add("de-volta"); }
    });
    tracos.forEach(function(t, i){ t.classList.toggle("feito", i < atual); });
    rotuloEtapa.textContent = "Etapa " + atual + " de " + total;
    voltar.hidden = atual === 1;
    avancar.hidden = atual === total;
    enviar.hidden = atual !== total;
    erro.textContent = "";
    dialogo.scrollTop = 0;
    if (opcoes.foco !== false) {
      var sec = passos[atual - 1], texto = sec.querySelector('input[type=text],input[type=tel],input[type=email]');
      // nas etapas de digitar, o cursor já vai para o primeiro campo vazio; nas de toque, para o título
      var vazio = Array.prototype.filter.call(sec.querySelectorAll('input[type=text],input[type=tel],input[type=email]'), function(i){ return !i.closest("[hidden]") && !i.value; })[0];
      ((texto && vazio) || sec.querySelector("h2")).focus({preventScroll:true});
    }
    if (antes !== atual) camada("ao_form_step", { step: atual, cta: ctaAtual });
  }
  function mostrarFalhas(falhas){
    form.querySelectorAll(".erro-campo").forEach(function(p){ p.remove(); });
    falhas.forEach(function(x, n){ marcarErro(x[0], x[1], n); });
    erro.textContent = falhas.length === 1 ? "Falta 1 resposta nesta etapa. Ela está marcada abaixo." : "Faltam " + falhas.length + " respostas nesta etapa. Elas estão marcadas abaixo.";
    falhas[0][0].focus({preventScroll:true});
    (falhas[0][0].closest(".campo") || falhas[0][0]).scrollIntoView({block:"center", behavior: reduzido ? "auto" : "smooth"});
  }
  function falhasDoPasso(n){ return validar().filter(function(x){ return passoDe(x[0]) === n; }); }
  function seguir(){
    var f = falhasDoPasso(atual);
    if (f.length) { mostrarFalhas(f); return; }
    form.querySelectorAll(".erro-campo").forEach(function(p){ p.remove(); });
    irPara(atual + 1);
  }
  irPara(1, { foco: false });
  avancar.addEventListener("click", seguir);
  voltar.addEventListener("click", function(){ irPara(atual - 1); });
  // Enter num campo de texto avança a etapa, em vez de enviar o formulário inteiro
  form.addEventListener("keydown", function(ev){
    if (ev.key === "Enter" && atual < total && ev.target.matches("input") && ev.target.type !== "checkbox") { ev.preventDefault(); seguir(); }
  });
  // Etapas só de toque: quando a última pergunta é respondida, segue sozinho
  var completa = {};
  function etapaDeToque(n){ return !passos[n - 1].querySelector('input[type=text]:not([name=professionOther]),input[type=tel],input[type=email]'); }
  form.addEventListener("change", function(ev){
    if (ev.target.type !== "radio") return;
    var n = passoDe(ev.target), estava = completa[n], agora = !falhasDoPasso(n).length;
    completa[n] = agora;
    if (agora && !estava && n === atual && etapaDeToque(n) && valor("profession") !== "Outra") {
      setTimeout(function(){ if (atual === n && !falhasDoPasso(n).length) irPara(n + 1); }, reduzido ? 150 : 420);
    }
  });

  function telefone(bruto){
    var v = String(bruto).trim(), d = v.replace(/\D/g, "");
    if (v.charAt(0) === "+") return d.length >= 10 && d.length <= 15 ? d : null;
    d = d.replace(/^0+/, "");
    if (d.length === 10 || d.length === 11) return "55" + d;
    if ((d.length === 12 || d.length === 13) && d.indexOf("55") === 0) return d;
    return null;
  }
  var campoWhats = document.getElementById("f-whats");
  campoWhats.addEventListener("input", function(){
    var v = campoWhats.value;
    if (v.trim().charAt(0) === "+") return; // número internacional: deixa como a pessoa escreveu
    var d = v.replace(/\D/g, "").slice(0, 11), o = d;
    if (d.length > 2) o = "(" + d.slice(0,2) + ") " + d.slice(2);
    if (d.length > 6) o = "(" + d.slice(0,2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4);
    campoWhats.value = o;
  });
  function valor(nome){ var c = form.elements[nome]; return c ? String(c.value || "").trim() : ""; }
  function validar(){
    var f = [], aceite = document.getElementById("f-aceite");
    if (valor("name").split(/\s+/).filter(Boolean).length < 2) f.push([form.elements.name, "Escreva nome e sobrenome."]);
    if (!telefone(valor("whatsapp"))) f.push([form.elements.whatsapp, "Escreva o WhatsApp com DDD, por exemplo (11) 99999-9999."]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor("email"))) f.push([form.elements.email, "Confira o e-mail: falta o @ ou o domínio."]);
    if (valor("city").length < 2) f.push([form.elements.city, "Escreva a sua cidade."]);
    [["profession","a sua profissão"],["experience","há quanto tempo você atua"],["fullFace","se você já faz harmonização"],["difficulty","a sua maior dificuldade"],["revenue","a média do seu faturamento anual"],["attended","se já fez curso com o Dr. Ritchie"]].forEach(function(e){
      if (!valor(e[0])) f.push([form.querySelector('input[name="' + e[0] + '"]'), "Escolha " + e[1] + "."]);
      else if (e[0] === "profession" && valor("profession") === "Outra" && !valor("professionOther")) f.push([form.elements.professionOther, "Conte qual é a sua profissão."]);
    });
    if (!aceite.checked) f.push([aceite, "Marque o aceite para a equipe falar com você pelo WhatsApp."]);
    return f;
  }
  function limparErro(campo){
    var caixa = campo.closest(".campo") || campo.closest(".aceite");
    if (!caixa) return;
    var p = caixa.querySelector(".erro-campo") || (caixa.nextElementSibling && caixa.nextElementSibling.classList.contains("erro-campo") ? caixa.nextElementSibling : null);
    if (p) p.remove();
    caixa.removeAttribute("aria-invalid"); caixa.classList.remove("invalido");
    caixa.querySelectorAll("input").forEach(function(i){ i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby"); });
  }
  function marcarErro(campo, msg, n){
    var caixa = campo.closest(".campo") || campo.closest(".aceite");
    limparErro(campo);
    var p = document.createElement("p"); p.className = "erro-campo"; p.id = "erro-" + n; p.textContent = msg;
    if (caixa.classList.contains("aceite")) { caixa.classList.add("invalido"); caixa.after(p); }
    else caixa.appendChild(p);
    if (caixa.tagName === "FIELDSET") caixa.setAttribute("aria-invalid", "true");
    caixa.querySelectorAll("input").forEach(function(i){ i.setAttribute("aria-invalid", "true"); i.setAttribute("aria-describedby", p.id); });
  }
  form.addEventListener("input", function(ev){ limparErro(ev.target); if (!form.querySelector(".erro-campo")) erro.textContent = ""; });
  form.addEventListener("change", function(ev){ limparErro(ev.target); if (!form.querySelector(".erro-campo")) erro.textContent = ""; });

  // Codifica o rastreio em caracteres de largura zero (4 por byte): nada aparece na mensagem do WhatsApp.
  var LARGURA_ZERO = ["​", "‌", "‍", "⁠"];
  function fichaInvisivel(obj){
    var bytes = new TextEncoder().encode(JSON.stringify(obj)), out = "⁣";
    bytes.forEach(function(b){ out += LARGURA_ZERO[(b >> 6) & 3] + LARGURA_ZERO[(b >> 4) & 3] + LARGURA_ZERO[(b >> 2) & 3] + LARGURA_ZERO[b & 3]; });
    return out + "⁣";
  }
  function urlWhatsapp(d, ref, cta, gravou){
    var ficha = {}, k; for (k in rastreio) ficha[k] = rastreio[k]; ficha.ref = ref; ficha.cta = cta;
    var linhas = [
      "EU QUERO - Além do Óbvio (26, 27 e 28 de fevereiro de 2027)" + fichaInvisivel(ficha),
      "Quero saber valores e condições.",
      d.name ? "Sou " + d.name + (d.profession ? ", " + d.profession : "") + (d.city ? ", de " + d.city : "") + "." : "",
      d.difficulty ? "Minha maior dificuldade hoje: " + d.difficulty + "." : ""
    ];
    if (!gravou) linhas.push( // o envio automático falhou: as respostas seguem na própria mensagem
      "WhatsApp: " + d.whatsapp, "E-mail: " + d.email, "Tempo de atuação: " + d.experience,
      "Harmonização facial: " + d.fullFace, "Faturamento anual: " + d.revenue, "Já fez curso com o Dr. Ritchie: " + d.attended,
      d.instagram ? "Instagram: " + d.instagram : "", d.registry ? "Registro profissional: " + d.registry : "");
    linhas.push("Ref: " + ref);
    return WA + "?text=" + encodeURIComponent(linhas.filter(Boolean).join("\n"));
  }

  form.addEventListener("submit", function(ev){
    ev.preventDefault();
    if (enviando) return;
    form.querySelectorAll(".erro-campo").forEach(function(p){ p.remove(); });
    if (atual < total) { seguir(); return; }
    var falhas = validar();
    if (falhas.length){
      var primeiro = passoDe(falhas[0][0]);
      if (primeiro !== atual) irPara(primeiro, { foco: false });
      mostrarFalhas(falhas.filter(function(x){ return passoDe(x[0]) === primeiro; }));
      return;
    }
    erro.textContent = "";
    var d = {
      name: valor("name"), whatsapp: telefone(valor("whatsapp")), email: valor("email"), city: valor("city"),
      profession: valor("profession") === "Outra" ? "Outra: " + valor("professionOther") : valor("profession"),
      experience: valor("experience"), fullFace: valor("fullFace"), difficulty: valor("difficulty"), revenue: valor("revenue"), attended: valor("attended"),
      instagram: valor("instagram"), registry: valor("registry")
    };
    var corpo = { type: "lead", reference: referencia, cta: ctaAtual, tracking: rastreio, page: window.location.href, consent: true }, k;
    for (k in d) corpo[k] = d[k];
    enviando = true; enviar.disabled = true; rotuloEnviar.textContent = "Enviando…";
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var prazo = setTimeout(function(){ if (ctrl) ctrl.abort(); }, 9000);
    fetch("/api/alem-do-obvio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: ctrl ? ctrl.signal : undefined })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(b){ return { ok: r.ok && b.ok === true, ref: b.reference }; }); })
      .catch(function(){ return { ok: false }; })
      .then(function(res){
        clearTimeout(prazo);
        var ref = res.ref || referencia, cta = ctaAtual;
        camada("click_whatsapp", { cta: cta, reference: ref });
        try {
          window.fbq("track", "Lead", { content_name: "Além do Óbvio", cta: cta }, { eventID: ref + "-lead" });
          window.fbq("track", "Contact", { content_name: "Além do Óbvio", cta: cta }, { eventID: ref + "-contact" });
          var lw = { content_name: "Além do Óbvio", cta: cta, reference: ref }; for (var kk in rastreio) lw[kk] = rastreio[kk];
          window.fbq("trackCustom", "LeadWhatsApp", lw, { eventID: ref + "-leadwhatsapp" });
        } catch (e) {}
        if (window.gtag) { try { var g = { cta: cta, event_id: ref }; for (var kg in rastreio) g[kg] = rastreio[kg]; window.gtag("event", "generate_lead", g); } catch (e) {} }
        var destino = urlWhatsapp(d, ref, cta, res.ok);
        rotuloEnviar.textContent = "Abrindo o WhatsApp…";
        // Pequena espera para o Pixel disparar antes de sair da página.
        setTimeout(function(){ window.location.href = destino; }, 400);
      });
  });
})();
