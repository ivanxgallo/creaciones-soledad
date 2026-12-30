(async () => {
  const $ = id => document.getElementById(id);
  const pesos = n => "$" + String(n).replace(/\B(?=(\d{3})+$)/g, ".");
  const el = (tag, props = {}, ...hijos) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...hijos.filter(h => h != null && h !== ""));
    return e;
  };
  const traer = async f => {
    const r = await fetch(f, { cache: "no-cache" });
    if (!r.ok) throw new Error(f);
    return r.json();
  };

  let cfg, datos;
  try {
    [cfg, datos] = window.DATOS || await Promise.all([traer("config.json"), traer("productos.json")]);
  } catch {
    $("cuenta").textContent = "No se pudo cargar el catálogo. Revisa tu conexión y vuelve a abrir la página.";
    return;
  }
  const prendas = datos.prendas;
  $("logo").alt = cfg.nombre;
  if (cfg.banner) { $("banner").src = cfg.banner; $("banner").hidden = false; }
  $("bajada").textContent = cfg.bajada;
  $("lugar").textContent = [cfg.direccion, cfg.horario].filter(Boolean).join(". ");
  $("aviso").hidden = !datos.ejemplo;

  // El pedido se recuerda en el teléfono de la clienta.
  const CLAVE = "pedido-soledad";
  let pedido = [];
  try {
    pedido = JSON.parse(localStorage.getItem(CLAVE)) || [];
    pedido = pedido.filter(l => prendas.some(p => p.id === l.id && !p.agotada && p.tallas.includes(l.talla) && (!p.colores.length || p.colores.includes(l.color))));
  } catch { pedido = []; }
  const prenda = id => prendas.find(p => p.id === id);
  const total = () => pedido.reduce((s, l) => s + prenda(l.id).precio, 0);
  const guardar = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify(pedido)); } catch {}
    $("barra").hidden = !pedido.length;
    $("barra").replaceChildren(el("span", { textContent: `Ver mi pedido (${pedido.length})` }), el("span", { textContent: pesos(total()) }));
  };

  let talla = null, tipo = null;
  const tallas = [...new Set(prendas.flatMap(p => p.tallas))].sort((a, b) => {
    const orden = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
    const v = t => orden.includes(t.toUpperCase()) ? orden.indexOf(t.toUpperCase()) - 100 : parseFloat(t);
    return (v(a) - v(b)) || a.localeCompare(b, "es", { numeric: true });
  });
  const tipos = [...new Set(prendas.map(p => p.tipo))];

  function botones(caja, valores, actual, elegir) {
    caja.replaceChildren(...[null, ...valores].map(v => {
      const b = el("button", { type: "button", textContent: v ?? "Todas", onclick: () => {
        elegir(v);
        [...caja.children].forEach(x => x.setAttribute("aria-pressed", x === b));
        pintar();
      } });
      b.setAttribute("aria-pressed", v === actual);
      return b;
    }));
  }
  botones($("tallas"), tallas, talla, v => talla = v);
  botones($("tipos"), tipos, tipo, v => tipo = v);
  $("tipos").hidden = tipos.length < 2;

  function pintar() {
    const ver = prendas.filter(p => (!talla || p.tallas.includes(talla)) && (!tipo || p.tipo === tipo))
      .sort((a, b) => a.agotada - b.agotada);
    $("cuenta").textContent = ver.length
      ? `${ver.length} ${ver.length === 1 ? "prenda" : "prendas"}${talla ? ` en talla ${talla}` : ""}`
      : prendas.length ? "No hay prendas con esa combinación. Prueba con otra talla u otro tipo." : "Pronto habrá prendas nuevas.";
    $("catalogo").replaceChildren(...ver.map(p => el("li", {},
      el("button", { type: "button", className: "prenda" + (p.agotada ? " agotada" : ""), onclick: () => abrir(p) },
        el("img", { src: p.fotos[0], alt: "", loading: "lazy" }),
        el("strong", { textContent: p.nombre }),
        el("b", { textContent: pesos(p.precio) }),
        el("small", { textContent: p.agotada ? "Agotada" : "Tallas " + p.tallas.join(", ") })))));
  }

  const cerrar = d => {
    const b = el("button", { type: "button", className: "cerrar", textContent: "×", onclick: () => d.close() });
    b.setAttribute("aria-label", "Cerrar");
    return b;
  };
  for (const d of [$("ficha"), $("pedido")])
    d.addEventListener("click", e => { if (e.target === d) d.close(); });

  function opciones(titulo, nombre, valores, elegido, cambio) {
    return el("fieldset", {}, el("legend", { textContent: titulo }),
      el("div", { className: "opciones" }, ...valores.map(v => el("label", {},
        el("input", { type: "radio", name: nombre, value: v, checked: v === elegido, onchange: () => cambio(v) }),
        el("span", { textContent: v })))));
  }

  function abrir(p) {
    const d = $("ficha");
    let t = p.tallas.includes(talla) ? talla : p.tallas.length === 1 ? p.tallas[0] : null;
    let c = p.colores.length === 1 ? p.colores[0] : null;
    const medidas = el("p", { className: "medidas" }), error = el("p", { className: "error", hidden: true });
    error.setAttribute("role", "alert");
    const verMedidas = () => medidas.textContent = t && p.medidas[t] ? `Medidas talla ${t}, en cm: ${p.medidas[t]}` : "";
    verMedidas();
    d.replaceChildren(cerrar(d),
      el("div", { className: "fotos" }, ...p.fotos.map((f, i) => el("img", { src: f, alt: `${p.nombre}, foto ${i + 1}` }))),
      el("div", { className: "cuerpo" },
        el("h2", { id: "f-nombre", textContent: p.nombre }),
        el("p", { className: "precio", textContent: pesos(p.precio) }),
        opciones("Talla", "talla", p.tallas, t, v => { t = v; error.hidden = true; verMedidas(); }),
        medidas,
        p.colores.length ? opciones("Color", "color", p.colores, c, v => { c = v; error.hidden = true; }) : null,
        p.descripcion ? el("p", { className: "descripcion", textContent: p.descripcion }) : null,
        error,
        p.agotada ? el("p", { className: "error", textContent: "Esta prenda está agotada." })
          : el("button", { type: "button", className: "principal", textContent: "Agregar a mi pedido", onclick: () => {
            const falta = [!t && "una talla", p.colores.length && !c && "un color"].filter(Boolean);
            if (falta.length) { error.textContent = `Elige ${falta.join(" y ")}.`; error.hidden = false; return; }
            pedido.push({ id: p.id, talla: t, color: c });
            guardar();
            d.close();
          } })));
    d.showModal();
    d.scrollTop = 0;
  }

  function enlace() {
    let n = String(cfg.whatsapp || "").replace(/\D/g, "");
    if (n.length === 9) n = "56" + n;
    const lineas = pedido.map((l, i) => {
      const p = prenda(l.id);
      return `${i + 1}. ${p.nombre}, talla ${l.talla}${l.color ? ", " + l.color.toLowerCase() : ""}: ${pesos(p.precio)}`;
    });
    const texto = `Hola, vi el catálogo y me interesa:\n\n${lineas.join("\n")}\n\nTotal: ${pesos(total())}\n\n¿Están disponibles?`;
    return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
  }

  function verPedido() {
    const d = $("pedido");
    if (!pedido.length) { d.close(); return; }
    d.replaceChildren(cerrar(d), el("div", { className: "cuerpo" },
      el("h2", { id: "p-titulo", textContent: "Mi pedido" }),
      el("ul", { className: "lineas" }, ...pedido.map((l, i) => {
        const p = prenda(l.id);
        const quitar = el("button", { type: "button", textContent: "Quitar", onclick: () => { pedido.splice(i, 1); guardar(); verPedido(); } });
        quitar.setAttribute("aria-label", `Quitar ${p.nombre}`);
        return el("li", {}, el("img", { src: p.fotos[0], alt: "" }),
          el("div", {}, p.nombre, el("small", { textContent: `Talla ${l.talla}${l.color ? ", " + l.color.toLowerCase() : ""}` }), el("strong", { textContent: pesos(p.precio) })),
          quitar);
      })),
      el("p", { className: "total" }, el("span", { textContent: "Total" }), el("span", { textContent: pesos(total()) })),
      el("a", { className: "principal wsp", href: enlace(), target: "_blank", rel: "noopener", textContent: "Pedir por WhatsApp" }),
      el("p", { className: "nota", textContent: "Se abre WhatsApp con tu pedido escrito. Solo tienes que enviarlo." })));
    if (!d.open) d.showModal();
  }
  $("barra").onclick = verPedido;

  guardar();
  pintar();
})();
