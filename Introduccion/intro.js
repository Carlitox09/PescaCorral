/* ============================================================================
 *  PescaCorral · Introducción de la defensa: motor de diapositivas (sin
 *  librerías). Avanza con →, ↓, espacio, Enter o AvPág (un presentador
 *  inalámbrico manda esas teclas) y retrocede con ←, ↑, RePág o Retroceso;
 *  Inicio y Fin van a la primera y a la última; F, pantalla completa. Los
 *  elementos con data-paso aparecen de a uno, como los clics de PowerPoint.
 *  El número de diapositiva va en la dirección (#5): una recarga vuelve a ella.
 * ========================================================================== */
(function () {
  "use strict";
  const lienzo = document.getElementById("lienzo");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const total = slides.length;
  const contador = document.getElementById("contador");
  const barraProgreso = document.querySelector("#progreso span");
  const anuncio = document.getElementById("anuncio");
  const btnPortada = document.getElementById("btn-portada");
  const btnAnterior = document.getElementById("btn-anterior");
  const btnSiguiente = document.getElementById("btn-siguiente");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let actual = -1;
  let paso = 0;
  slides.forEach((s, i) => {
    s.setAttribute("role", "group");
    s.setAttribute("aria-roledescription", "diapositiva");
    s.setAttribute("aria-label", `${i + 1} de ${total}: ${s.dataset.titulo || ""}`);
  });

  // La introducción se abre desde el modo presentación (/Defensa); fuera de él,
  // "Ir al sistema" lleva al ingreso del modo presentación.
  const enPresentacion = (() => {
    try { return sessionStorage.getItem("pescacorral.presentacion") === "1"; } catch (e) { return false; }
  })();
  document.querySelectorAll("[data-ir-sistema]").forEach((a) => { a.href = enPresentacion ? "../#/home" : "../Defensa/"; });

  /* Lienzo de 1280 × 720 escalado a la ventana (con bandas si la proporción no es 16:9). */
  function escalar() {
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    lienzo.style.transform = `translate(-50%, -50%) scale(${k})`;
  }

  const pasosDe = (s) => Array.from(s.querySelectorAll("[data-paso]")).reduce((m, e) => Math.max(m, Number(e.dataset.paso) || 1), 0);

  /* Números que cuentan hasta su valor (data-contar). */
  function contar(el) {
    const fin = Number(el.dataset.contar);
    const fmt = (v) => Math.round(v).toLocaleString("es-AR");
    if (sinMovimiento || !fin) { el.textContent = fmt(fin); return; }
    const t0 = performance.now(), dur = 1300;
    const tic = (t) => {
      const x = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(fin * (1 - Math.pow(1 - x, 3)));
      if (x < 1) requestAnimationFrame(tic);
    };
    el.textContent = "0";
    requestAnimationFrame(tic);
  }
  const contarEn = (raiz) => raiz.querySelectorAll("[data-contar]").forEach((el) => {
    const enPaso = el.closest("[data-paso]");
    if (!enPaso || enPaso.classList.contains("visible")) contar(el);
  });

  function aplicarPaso(s, n) {
    s.querySelectorAll("[data-paso]").forEach((e) => {
      const ver = Number(e.dataset.paso) <= n;
      const nuevo = ver && !e.classList.contains("visible");
      e.classList.toggle("visible", ver);
      if (nuevo) e.querySelectorAll("[data-contar]").forEach(contar);
    });
    for (let k = 1; k <= pasosDe(s); k++) s.classList.toggle(`en-paso-${k}`, k <= n);
  }

  function irA(n, p = 0) {
    n = Math.max(0, Math.min(total - 1, n));
    const cambia = n !== actual;
    if (cambia) {
      slides.forEach((s, i) => {
        const on = i === n;
        s.classList.toggle("activa", on);
        s.setAttribute("aria-hidden", String(!on));
        s.inert = !on;
      });
      actual = n;
      anuncio.textContent = `Diapositiva ${n + 1} de ${total}: ${slides[n].dataset.titulo || ""}`;
    }
    paso = Math.max(0, Math.min(pasosDe(slides[n]), p));
    aplicarPaso(slides[n], paso);
    if (cambia) contarEn(slides[n]);
    contador.textContent = `${n + 1} / ${total}`;
    barraProgreso.style.width = `${((n + 1) / total) * 100}%`;
    btnPortada.disabled = btnAnterior.disabled = n === 0 && paso === 0;
    btnSiguiente.disabled = n === total - 1 && paso === pasosDe(slides[n]);
    if (location.hash !== `#${n + 1}`) history.replaceState(null, "", `#${n + 1}`);
    try { sessionStorage.setItem(ULTIMA_KEY, `${n}:${paso}`); } catch (e) { /* sin almacenamiento */ }
  }
  function siguiente() {
    if (paso < pasosDe(slides[actual])) irA(actual, paso + 1);
    else if (actual < total - 1) irA(actual + 1, 0);
  }
  function anterior() {
    if (paso > 0) irA(actual, paso - 1);
    else if (actual > 0) irA(actual - 1, pasosDe(slides[actual - 1]));
  }
  /* Diapositiva inicial: la de la dirección (#5) o, si no tiene, la última vista
   * en esta pestaña ("diapositiva:paso"): al volver de la demo se sigue donde se
   * dejó, con los pasos que ya se habían mostrado (también al recargar). */
  const ULTIMA_KEY = "pescacorral.intro";
  const guardada = () => {
    try { return (sessionStorage.getItem(ULTIMA_KEY) || "").split(":").map((x) => parseInt(x, 10)); } catch (e) { return []; }
  };
  const desdeDireccion = () => {
    const n = parseInt(location.hash.slice(1), 10);
    const [u, p] = guardada();
    const pasoGuardado = Number.isFinite(p) ? p : 0;
    if (Number.isFinite(n)) return [n - 1, n - 1 === u ? pasoGuardado : 0];
    return Number.isFinite(u) ? [u, pasoGuardado] : [0, 0];
  };

  function pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  /* ------------------------------ Teclado -------------------------------- */
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const enControl = e.target.closest?.("a, button");
    switch (e.key) {
      case "ArrowRight": case "ArrowDown": case "PageDown": siguiente(); break;
      case " ": case "Enter": if (enControl) return; siguiente(); break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": case "Backspace": anterior(); break;
      case "Home": irA(0); break;
      case "End": irA(total - 1, pasosDe(slides[total - 1])); break;
      case "f": case "F": pantallaCompleta(); break;
      default: return;
    }
    e.preventDefault();
  });

  /* --------------------------- Pantalla táctil ---------------------------- */
  let x0 = null, y0 = null;
  document.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? siguiente : anterior)();
    x0 = null;
  }, { passive: true });

  /* ------------- Controles: se ocultan si el mouse no se mueve ------------ */
  let quieto = null;
  const despertar = () => {
    document.body.classList.remove("quieto");
    clearTimeout(quieto);
    quieto = setTimeout(() => {
      if (!document.querySelector(".controles").contains(document.activeElement)) document.body.classList.add("quieto");
    }, 2800);
  };
  ["mousemove", "pointerdown"].forEach((ev) => document.addEventListener(ev, despertar, { passive: true }));
  document.querySelector(".controles").addEventListener("focusin", despertar);
  // Con el mouse, el botón no se queda con el foco: así los controles se pueden ocultar.
  const conClic = (fn) => (e) => { fn(); if (e.detail > 0) e.currentTarget.blur(); };
  btnPortada.addEventListener("click", conClic(() => irA(0, 0)));
  btnAnterior.addEventListener("click", conClic(anterior));
  btnSiguiente.addEventListener("click", conClic(siguiente));
  document.getElementById("btn-completa").addEventListener("click", conClic(pantallaCompleta));

  /* ------------- Mapa: los dos lagos a la misma escala (OSM) -------------- */
  fetch("lagos.json").then((r) => r.json()).then((L) => {
    [["cc", L.cabra_corral], ["sr", L.san_roque]].forEach(([id, lago]) => {
      const p = document.getElementById(`lago-${id}`);
      if (!p || !lago) return;
      p.setAttribute("d", lago.d);
      p.style.setProperty("--len", String(Math.ceil(p.getTotalLength())));
    });
  }).catch(() => {
    const aviso = document.getElementById("mapa-aviso");
    if (aviso) aviso.style.display = "";
  });

  /* ---------------- QR para que el tribunal pruebe la app ----------------- */
  const qr = document.getElementById("qr");
  if (qr && window.qrcode) {
    const url = new URL("../Defensa/", location.href).href;
    try {
      const q = window.qrcode(0, "M");
      q.addData(url);
      q.make();
      qr.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
      qr.querySelector("svg")?.setAttribute("aria-hidden", "true");
    } catch (e) { qr.textContent = url; }
    const txt = document.getElementById("qr-url");
    if (txt) txt.textContent = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  }

  window.addEventListener("resize", escalar);
  window.addEventListener("hashchange", () => {
    const n = parseInt(location.hash.slice(1), 10) - 1;
    if (Number.isFinite(n) && n !== actual) irA(n);
  });
  escalar();
  irA(...desdeDireccion());
  despertar();
})();
