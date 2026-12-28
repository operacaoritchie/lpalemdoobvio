/* Aviso de cookies do Além do Óbvio (Consent Mode v2).
   Depende de window.aoConsent, que o <head> define ANTES do GTM (ver o bloco "Consentimento" do HTML).
   Aqui fica só a interface: faixa inferior, foco, aviso para leitor de tela e o botão "Preferências de cookies". */
(function () {
  "use strict";
  var C = window.aoConsent;
  if (!C) return;

  var raiz = document.documentElement;
  var reduzido = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var caixa = null, btnRecusar = null, avisoSr = null;
  var cssCarregado = false, aberto = false, voltarPara = null;

  function garantirCss(pronto) {
    if (cssCarregado) { pronto(); return; }
    var feito = false;
    var l = document.createElement("link");
    function fim() { if (feito) return; feito = true; cssCarregado = true; pronto(); }
    l.rel = "stylesheet";
    l.href = "/v2/consent.css";
    l.onload = fim;
    l.onerror = fim;
    document.head.appendChild(l);
  }

  function criar() {
    if (caixa) return;
    caixa = document.createElement("section");
    caixa.id = "ao-cookies";
    caixa.className = "ao-cookies";
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-modal", "false");
    caixa.setAttribute("aria-labelledby", "ao-cookies-titulo");
    caixa.setAttribute("aria-describedby", "ao-cookies-desc");
    caixa.hidden = true;
    caixa.innerHTML =
      '<div class="ao-cookies__texto">' +
        '<p class="ao-cookies__titulo" id="ao-cookies-titulo">Cookies e privacidade</p>' +
        '<p class="ao-cookies__desc" id="ao-cookies-desc">Usamos cookies de medição (Google Analytics) e de anúncios (Google Ads e Meta) para entender o desempenho da página e dos anúncios. Se você preencher o formulário, o e-mail e o telefone vão com hash para o Google Ads, e o e-mail, o telefone, o nome e a cidade vão com hash para a Meta. Só são ativados se você aceitar. <a href="/politica-de-privacidade">Política de Privacidade</a>.</p>' +
      '</div>' +
      '<div class="ao-cookies__acoes">' +
        '<button type="button" class="ao-cookies__btn ao-cookies__btn--recusar" data-ao-escolha="denied">Recusar não essenciais</button>' +
        '<button type="button" class="ao-cookies__btn ao-cookies__btn--aceitar" data-ao-escolha="granted">Aceitar</button>' +
      '</div>';
    document.body.appendChild(caixa);
    btnRecusar = caixa.querySelector('[data-ao-escolha="denied"]');
    caixa.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("[data-ao-escolha]") : null;
      if (b) escolher(b.getAttribute("data-ao-escolha"));
    });
  }

  function medir() {
    if (caixa && !caixa.hidden) raiz.style.setProperty("--ao-cookie-h", caixa.offsetHeight + "px");
  }

  function anunciar(texto) {
    if (!avisoSr) {
      avisoSr = document.createElement("div");
      avisoSr.className = "ao-sr";
      avisoSr.setAttribute("role", "status");
      avisoSr.setAttribute("aria-live", "polite");
      document.body.appendChild(avisoSr);
    }
    avisoSr.textContent = "";
    setTimeout(function () { avisoSr.textContent = texto; }, 50);
  }

  function abrir() {
    if (aberto) return;
    aberto = true;
    voltarPara = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    garantirCss(function () {
      if (!aberto) return;
      criar();
      caixa.hidden = false;
      raiz.classList.add("ao-cookies-aberto");
      medir();
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          caixa.classList.add("ao-visivel");
          try { btnRecusar.focus({ preventScroll: true }); } catch (e) { btnRecusar.focus(); }
        });
      });
    });
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    raiz.classList.remove("ao-cookies-aberto");
    raiz.style.removeProperty("--ao-cookie-h");
    if (caixa) {
      caixa.classList.remove("ao-visivel");
      setTimeout(function () { if (!aberto) caixa.hidden = true; }, reduzido ? 0 : 480);
    }
    if (voltarPara && document.contains(voltarPara)) {
      try { voltarPara.focus({ preventScroll: true }); } catch (e) {}
    }
    voltarPara = null;
  }

  function escolher(estado) {
    C.definir(estado); // se havia aceite e a pessoa recusa, a página recarrega sem GTM nem Pixel
    fechar();
    anunciar(estado === "granted" ? "Cookies de medição e de anúncios aceitos." : "Cookies não essenciais recusados.");
  }

  // Botão "Preferências de cookies" (rodapé e política): reabre o aviso.
  document.addEventListener("click", function (ev) {
    var gatilho = ev.target.closest ? ev.target.closest("[data-ao-cookies]") : null;
    if (!gatilho) return;
    ev.preventDefault();
    abrir();
  });

  // Esc só fecha quando já existe uma escolha guardada (não vale como recusa nem como aceite).
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && aberto && C.estado()) fechar();
  });

  window.addEventListener("resize", medir);

  if (!C.estado()) abrir();
})();
