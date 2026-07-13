const indicatorInfo={
usuarios:{icon:"👥",title:"Usuarios",desc:"Visualizando la distribución territorial de usuarios."},
proyectos:{icon:"📁",title:"Proyectos",desc:"Visualizando la distribución territorial de proyectos."},
registros:{icon:"📋",title:"Registros",desc:"Visualizando la distribución territorial de registros."},
alertas:{icon:"🚨",title:"Alertas",desc:"Visualizando la distribución territorial de alertas."}
};
function actualizarIndicatorCard(){
 const v=document.getElementById("filtroDimension")?.value||"usuarios";
 const d=indicatorInfo[v]||indicatorInfo.usuarios;
 document.getElementById("indicatorIcon").textContent=d.icon;
 document.getElementById("indicatorTitle").textContent=d.title;
 document.getElementById("indicatorDesc").textContent=d.desc;
}
document.getElementById("filtroDimension")?.addEventListener("change",actualizarIndicatorCard);
window.addEventListener("load",actualizarIndicatorCard);


let datosGlobales = null;
let documentoMapa = null;
let comunaSeleccionada = "";
let elementoSeleccionado = null;

let graficoFichaLinea = null;
let graficoFichaBarras = null;
let graficoEstadisticasLinea = null;
let graficoEstadisticasBarras = null;

const coloresOriginales = new WeakMap();
const mapaObjeto = document.getElementById("mapaValparaiso");
const hoverCard = document.getElementById("hoverCard");

const aliasComunas = {
    la_calera: "calera",
    llayllay: "llaillay"
};

let mapaInicializado = false;

const configuracionIndicadores = {
    registros: { icono: "📋", titulo: "Registros" },
    usuarios: { icono: "👥", titulo: "Usuarios" },
    proyectos: { icono: "📁", titulo: "Proyectos" },
    alertas: { icono: "⚠️", titulo: "Alertas" }
};

function actualizarTarjetaIndicador(datos = obtenerDatosActuales()) {
    const selector = document.getElementById("filtroDimension");
    const tarjeta = document.getElementById("tarjetaIndicador");

    if (!selector || !tarjeta || !datos) {
        return;
    }

    const dimension = selector.value;
    const configuracion =
        configuracionIndicadores[dimension] ??
        configuracionIndicadores.registros;

    const indicadores =
        datos === datosGlobales
            ? datos.indicadores
            : datos;

    const territorio =
        datos === datosGlobales
            ? "Región de Valparaíso"
            : datos.nombre;

    ponerTexto("indicatorIcon", configuracion.icono);
    ponerTexto("indicatorTitle", configuracion.titulo);
    ponerTexto("indicatorTerritory", territorio);
    ponerNumero("indicatorValue", indicadores?.[dimension] ?? 0);
}


function normalizarSiglaComuna(sigla) {
    return aliasComunas[sigla] ?? sigla;
}

function obtenerDatosComuna(siglaSvg) {
    return datosGlobales?.comunas?.[normalizarSiglaComuna(siglaSvg)] ?? null;
}

function buscarElementoComuna(siglaDatos) {
    if (!documentoMapa) return null;

    const siglaSvg = Object.entries(aliasComunas)
        .find(([, valor]) => valor === siglaDatos)?.[0] ?? siglaDatos;

    return documentoMapa.querySelector(
        `[data-sigla="${CSS.escape(siglaSvg)}"]`
    );
}

function sincronizarLeyenda() {
    const leyenda = document.querySelector(".legend");

    if (!leyenda) {
        return;
    }

    leyenda.innerHTML = `
        <strong>Prioridad de Gestión Territorial</strong>
        <span><i style="background:#5dade2"></i> Gestión rutinaria</span>
        <span><i style="background:#7fbd68"></i> Gestión preventiva</span>
        <span><i style="background:#f4c542"></i> Gestión prioritaria</span>
        <span><i style="background:#f28c38"></i> Gestión intensiva</span>
        <span><i style="background:#d94b4b"></i> Gestión crítica</span>
    `;

    leyenda.title =
        "Índice Territorial ICIAR (0–100): combina alertas 40 %, " +
        "registros 25 %, usuarios 20 % y proyectos 15 %.";
}

function intentarInicializarMapa() {
    if (!mapaObjeto || mapaInicializado || !datosGlobales) {
        return;
    }

    const documentoCargado = mapaObjeto.contentDocument;

    if (!documentoCargado) {
        return;
    }

    const comunasDisponibles = documentoCargado.querySelectorAll(
        "[data-sigla][data-nombre]"
    );

    // contentDocument puede existir antes de que el SVG termine de cargarse.
    // Solo marcamos el mapa como inicializado cuando las comunas ya existen.
    if (!comunasDisponibles.length) {
        return;
    }

    documentoMapa = documentoCargado;
    mapaInicializado = true;

    inicializarMapa();
    sincronizarLeyenda();
}

fetch("datos.json")
    .then((respuesta) => {
        if (!respuesta.ok) {
            throw new Error("No se pudo cargar datos.json");
        }

        return respuesta.json();
    })
    .then((datos) => {
        datosGlobales = datos;
        llenarComunas();
        mostrarRegion();
        intentarInicializarMapa();
    })
    .catch((error) => {
        console.error(error);
        alert("No se pudo cargar datos.json. Utiliza Live Server.");
    });

document.querySelectorAll(".nav-btn").forEach((boton) => {
    boton.addEventListener("click", () => {
        document.querySelectorAll(".nav-btn").forEach((item) => {
            item.classList.remove("active");
        });

        document.querySelectorAll(".page-section").forEach((seccion) => {
            seccion.classList.remove("active");
        });

        boton.classList.add("active");
        document.getElementById(boton.dataset.section).classList.add("active");

        if (boton.dataset.section === "estadisticas") {
            actualizarEstadisticas();
        }

        if (boton.dataset.section === "proyectos") {
            cargarTablaProyectos();
        }
    });
});

if (mapaObjeto) {
    mapaObjeto.addEventListener("load", intentarInicializarMapa);
    intentarInicializarMapa();
}

function inicializarMapa() {
    const formasMapa = documentoMapa.querySelectorAll("path, polygon");
    const comunas = documentoMapa.querySelectorAll("[data-sigla][data-nombre]");

    // Suaviza tanto los límites internos como el contorno exterior original.
    formasMapa.forEach((forma) => {
        const estilo = documentoMapa.defaultView.getComputedStyle(forma);

        if (estilo.stroke && estilo.stroke !== "none") {
            forma.style.stroke = "#6f8290";
            forma.style.strokeWidth = "0.5";
            forma.style.strokeLinejoin = "round";
            forma.style.strokeLinecap = "round";
            forma.style.vectorEffect = "non-scaling-stroke";
        }
    });

    comunas.forEach((comuna) => {
        comuna.style.stroke = "#6f8290";
        comuna.style.strokeWidth = "0.5";
        comuna.style.vectorEffect = "non-scaling-stroke";
    });

    comunas.forEach((comuna) => {
        const estilo = documentoMapa.defaultView.getComputedStyle(comuna);
        coloresOriginales.set(comuna, estilo.fill);

        comuna.style.cursor = "pointer";
        comuna.style.transition = "fill .15s ease, opacity .15s ease";

        comuna.addEventListener("mouseenter", (evento) => {
            if (elementoSeleccionado !== comuna) {
                aplicarColorPrioridad(comuna);
                comuna.style.opacity = "1";
                comuna.style.stroke = "#163a59";
                comuna.style.strokeWidth = "0.8";
            }

            mostrarHover(comuna, evento);
        });

        comuna.addEventListener("mousemove", posicionarHover);

        comuna.addEventListener("mouseleave", () => {
            if (elementoSeleccionado !== comuna) {
                restaurarComuna(comuna);
            }

            hoverCard.hidden = true;
            actualizarFicha(obtenerDatosActuales(), false);
        });

        comuna.addEventListener("click", () => seleccionarComuna(comuna));

        comuna.addEventListener("dblclick", () => {
            const sigla = normalizarSiglaComuna(comuna.dataset.sigla);
            const url = `ficha-comuna.html?comuna=${encodeURIComponent(sigla)}`;
            window.open(url, "_blank", "noopener");
        });
    });

    colorearMapa();
}
function seleccionarComuna(comuna) {
    const sigla = normalizarSiglaComuna(comuna.dataset.sigla);

    if (elementoSeleccionado === comuna) {
        mostrarRegion();
        return;
    }

    if (elementoSeleccionado) {
        restaurarComuna(elementoSeleccionado);
    }

    elementoSeleccionado = comuna;
    comunaSeleccionada = sigla;

    aplicarColorPrioridad(comuna);
    comuna.style.opacity = "1";
    comuna.style.stroke = "#102a43";
    comuna.style.strokeWidth = "1.15";

    document.getElementById("filtroComuna").value = sigla;

    actualizarFicha(obtenerDatosActuales(), false);
    cargarTablaProyectos();
}

function restaurarComuna(comuna) {
    aplicarColorComuna(comuna);

    comuna.style.opacity = "1";
    comuna.style.stroke = "#6f8290";
    comuna.style.strokeWidth = "0.5";
}

function colorearMapa() {
    if (!documentoMapa || !datosGlobales) {
        return;
    }

    // Primero entrega un color neutro a cualquier forma territorial
    // que no tenga datos asociados. Así no quedan sectores grises.
    const formasTerritoriales = documentoMapa.querySelectorAll(
        "path, polygon"
    );

    formasTerritoriales.forEach((forma) => {
        const rellenoCalculado =
            documentoMapa.defaultView.getComputedStyle(forma).fill;

        const tieneRelleno =
            rellenoCalculado &&
            rellenoCalculado !== "none" &&
            rellenoCalculado !== "rgba(0, 0, 0, 0)";

        if (
            tieneRelleno &&
            !forma.matches("[data-sigla][data-nombre]") &&
            forma !== elementoSeleccionado
        ) {
            forma.style.fill = "#c7d5df";
            forma.style.opacity = "1";
        }
    });

    const comunas = documentoMapa.querySelectorAll(
        "[data-sigla][data-nombre]"
    );

    comunas.forEach((comuna) => {
        if (comuna !== elementoSeleccionado) {
            aplicarColorComuna(comuna);
        }
    });
}


function aplicarColorPrioridad(comuna) {
    const datosComuna = obtenerDatosComuna(comuna.dataset.sigla);

    if (!datosComuna) {
        comuna.style.fill = "#b8c9d5";
        comuna.style.opacity = "1";
        return;
    }

    const nivel = obtenerNivel(datosComuna);
    comuna.style.fill = nivel.mapa;
    comuna.style.opacity = "1";
}

function aplicarColorComuna(comuna) {
    if (!datosGlobales) return;

    const datosComuna = obtenerDatosComuna(comuna.dataset.sigla);

    comuna.style.fill = datosComuna ? "#63b4dc" : "#b8c9d5";
    comuna.style.opacity = "1";
}

function obtenerMaximoDimension(dimension) {
    const valores = Object.values(
        datosGlobales.comunas ?? {}
    ).map((comuna) =>
        Number(comuna[dimension] ?? 0)
    );

    return Math.max(...valores, 1);
}

function obtenerColorMapa(valor, maximo) {
    const porcentaje = maximo > 0
        ? valor / maximo
        : 0;

    if (porcentaje <= 0.2) {
        return "#d7ecd4";
    }

    if (porcentaje <= 0.4) {
        return "#9dcc8d";
    }

    if (porcentaje <= 0.6) {
        return "#efc541";
    }

    if (porcentaje <= 0.8) {
        return "#ee8737";
    }

    return "#d95050";
}

function mostrarHover(comuna, evento) {
    const datos = obtenerDatosComuna(comuna.dataset.sigla);

    if (!datos) {
        return;
    }

    ponerTexto("hoverNombre", datos.nombre);
    ponerNumero("hoverProyectos", datos.proyectos);
    ponerNumero("hoverUsuarios", datos.usuarios);
    ponerNumero("hoverRegistros", datos.registros);
    ponerNumero("hoverAlertas", datos.alertas);
    const nivelHover = obtenerNivel(datos);
    ponerTexto("hoverNivel", nivelHover.texto);
    const etiquetaHover = document.getElementById("hoverNivel");
    etiquetaHover.style.background = nivelHover.fondo;
    etiquetaHover.style.color = nivelHover.color;

    document.getElementById("hoverSparkline").innerHTML =
        crearSparkline(datos.grafico?.valores || []);

    document.getElementById("hoverBars").innerHTML =
        crearMiniBarras(
            datos.graficoBarras?.proyectos || [],
            datos.graficoBarras?.valores || []
        );

    actualizarFicha(datos, true);

    hoverCard.hidden = false;
    posicionarHover(evento);
}

function posicionarHover(evento) {
    if (hoverCard.hidden) {
        return;
    }

    const rect = mapaObjeto.getBoundingClientRect();
    let x = rect.left + evento.clientX + 18;
    let y = rect.top + evento.clientY + 18;

    const ancho = hoverCard.offsetWidth || 305;
    const alto = hoverCard.offsetHeight || 280;

    if (x + ancho > window.innerWidth - 12) {
        x = window.innerWidth - ancho - 12;
    }

    if (y + alto > window.innerHeight - 12) {
        y = window.innerHeight - alto - 12;
    }

    hoverCard.style.left = `${Math.max(12, x)}px`;
    hoverCard.style.top = `${Math.max(12, y)}px`;
}

function crearSparkline(valores) {
    if (!valores.length) {
        return "";
    }

    const ancho = 250;
    const alto = 45;
    const maximo = Math.max(...valores);
    const minimo = Math.min(...valores);
    const rango = Math.max(1, maximo - minimo);

    const puntos = valores.map((valor, indice) => {
        const x = indice / Math.max(1, valores.length - 1) * ancho;
        const y = alto - ((valor - minimo) / rango) * (alto - 8) - 4;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    return `
        <svg viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none">
            <polyline
                points="${puntos.join(" ")}"
                fill="none"
                stroke="#11898c"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round">
            </polyline>
        </svg>
    `;
}

function crearMiniBarras(etiquetas, valores) {
    const maximo = Math.max(1, ...valores);

    return etiquetas.map((etiqueta, indice) => {
        const valor = valores[indice] || 0;
        const porcentaje = valor / maximo * 100;

        return `
            <div class="mini-bar-row">
                <span>${etiqueta}</span>
                <div class="mini-track">
                    <div class="mini-fill" style="width:${porcentaje}%"></div>
                </div>
                <strong>${valor}</strong>
            </div>
        `;
    }).join("");
}

function actualizarFicha(datos, vistaPrevia) {
    if (!datos) {
        return;
    }

    const regional = datos === datosGlobales;
    const indicadores = regional ? datos.indicadores : datos;
    const nombre = regional ? "Región de Valparaíso" : datos.nombre;

    ponerTexto(
        "modoFicha",
        vistaPrevia
            ? "VISTA PREVIA"
            : regional
                ? "RESUMEN REGIONAL"
                : "COMUNA SELECCIONADA"
    );

    ponerTexto("nombreFicha", nombre);
    ponerNumero("fichaProyectos", indicadores.proyectos);
    ponerNumero("fichaUsuarios", indicadores.usuarios);
    ponerNumero("fichaRegistros", indicadores.registros);
    ponerNumero("fichaAlertas", indicadores.alertas);

    const nivel = obtenerNivel(datos);
    const estado = document.getElementById("estadoFicha");
    estado.textContent = nivel.texto;
    estado.style.background = nivel.fondo;
    estado.style.color = nivel.color;

    ponerTexto(
        "periodoFicha",
        document.getElementById("filtroPeriodo").value === "12"
            ? "Último año"
            : "Últimos 6 meses"
    );

    actualizarGraficosFicha(datos);
    cargarListaFicha(datos);
    actualizarTarjetaIndicador(datos);
}

function actualizarGraficosFicha(datos) {
    const periodo = document.getElementById("filtroPeriodo").value;
    const linea = periodo === "12" && datos.graficoAnual
        ? datos.graficoAnual
        : datos.grafico;

    if (!linea || !datos.graficoBarras) {
        return;
    }

    if (!graficoFichaLinea) {
        graficoFichaLinea = new Chart(
            document.getElementById("graficoFichaLinea"),
            {
                type: "line",
                data: {
                    labels: linea.meses,
                    datasets: [{
                        data: linea.valores,
                        borderColor: "#11898c",
                        backgroundColor: "rgba(17,137,140,.12)",
                        fill: true,
                        tension: .35,
                        pointRadius: 2,
                        borderWidth: 2
                    }]
                },
                options: opcionesGrafico()
            }
        );
    } else {
        graficoFichaLinea.data.labels = linea.meses;
        graficoFichaLinea.data.datasets[0].data = linea.valores;
        graficoFichaLinea.update();
    }

    if (!graficoFichaBarras) {
        graficoFichaBarras = new Chart(
            document.getElementById("graficoFichaBarras"),
            {
                type: "bar",
                data: {
                    labels: datos.graficoBarras.proyectos,
                    datasets: [{
                        data: datos.graficoBarras.valores,
                        backgroundColor: ["#11898c", "#e4b838", "#93a5b5"],
                        borderRadius: 6
                    }]
                },
                options: opcionesGrafico()
            }
        );
    } else {
        graficoFichaBarras.data.labels = datos.graficoBarras.proyectos;
        graficoFichaBarras.data.datasets[0].data = datos.graficoBarras.valores;
        graficoFichaBarras.update();
    }

    const valores = linea.valores;
    const cambio = valores.length > 1 ? valores[valores.length - 1] - valores[0] : 0;
    ponerTexto("variacionFicha", `${cambio >= 0 ? "+" : ""}${cambio}`);
}

function cargarListaFicha(datos) {
    const proyectos = datos === datosGlobales
        ? datosGlobales.proyectos || []
        : datos.proyectosDetalle || [];

    ponerTexto("cantidadProyectosFicha", `${proyectos.length} registros`);

    document.getElementById("listaProyectosFicha").innerHTML =
        proyectos.slice(0, 3).map((proyecto) => `
            <article class="project-item">
                <strong>${proyecto.nombre || "Sin nombre"}</strong>
                <span>
                    ${proyecto.responsable || "Sin responsable"} ·
                    ${proyecto.estado || "Sin estado"}
                </span>
            </article>
        `).join("") || `
            <article class="project-item">
                <strong>Sin proyectos disponibles</strong>
            </article>
        `;
}

function llenarComunas() {
    const selector = document.getElementById("filtroComuna");

    Object.entries(datosGlobales.comunas)
        .sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"))
        .forEach(([sigla, datos]) => {
            const opcion = document.createElement("option");
            opcion.value = sigla;
            opcion.textContent = datos.nombre;
            selector.appendChild(opcion);
        });
}

document.getElementById("aplicarFiltros")?.addEventListener("click", () => {
    const sigla = document.getElementById("filtroComuna").value;

    if (!sigla) {
        mostrarRegion();
        return;
    }

    const comuna = buscarElementoComuna(sigla);

    if (comuna) {
        seleccionarComuna(comuna);
    } else {
        comunaSeleccionada = sigla;
        actualizarFicha(obtenerDatosActuales(), false);
    }
});


// Sincronización inmediata entre el selector territorial y el mapa.
document.getElementById("filtroComuna").addEventListener("change", (evento) => {
    const sigla = evento.target.value;

    if (!sigla) {
        mostrarRegion();
        return;
    }

    const comuna = buscarElementoComuna(sigla);

    if (comuna) {
        seleccionarComuna(comuna);
        return;
    }

    // Respaldo para comunas disponibles en los datos pero no encontradas en el SVG.
    comunaSeleccionada = sigla;
    elementoSeleccionado = null;
    actualizarFicha(obtenerDatosActuales(), false);
    actualizarEstadisticas();
    cargarTablaProyectos();
});

document.getElementById("limpiarFiltros").addEventListener("click", mostrarRegion);
document.getElementById("limpiarSeleccion").addEventListener("click", mostrarRegion);

document.getElementById("filtroPeriodo").addEventListener("change", () => {
    actualizarFicha(obtenerDatosActuales(), false);
    actualizarEstadisticas();
});

document
    .getElementById("filtroDimension")
    ?.addEventListener("change", () => {
        actualizarTarjetaIndicador();
        colorearMapa();
    });

function mostrarRegion() {
    if (!datosGlobales) {
        return;
    }

    if (elementoSeleccionado) {
        restaurarComuna(elementoSeleccionado);
    }

    comunaSeleccionada = "";
    elementoSeleccionado = null;
    document.getElementById("filtroComuna").value = "";

    actualizarFicha(datosGlobales, false);
    actualizarEstadisticas();
    cargarTablaProyectos();
    colorearMapa();
}

function obtenerDatosActuales() {
    if (comunaSeleccionada && datosGlobales?.comunas?.[comunaSeleccionada]) {
        return datosGlobales.comunas[comunaSeleccionada];
    }

    return datosGlobales;
}

function actualizarEstadisticas() {
    if (!datosGlobales) {
        return;
    }

    const datos = obtenerDatosActuales();
    const indicadores = datos === datosGlobales ? datos.indicadores : datos;

    ponerNumero("estadisticaProyectos", indicadores.proyectos);
    ponerNumero("estadisticaUsuarios", indicadores.usuarios);
    ponerNumero("estadisticaRegistros", indicadores.registros);
    ponerNumero("estadisticaAlertas", indicadores.alertas);

    ponerTexto(
        "tituloEstadisticas",
        datos === datosGlobales
            ? "Resumen de la Región de Valparaíso."
            : `Indicadores correspondientes a ${datos.nombre}.`
    );

    const periodo = document.getElementById("filtroPeriodo").value;
    const linea = periodo === "12" && datos.graficoAnual
        ? datos.graficoAnual
        : datos.grafico;

    if (!graficoEstadisticasLinea) {
        graficoEstadisticasLinea = new Chart(
            document.getElementById("graficoEstadisticasLinea"),
            {
                type: "line",
                data: {
                    labels: linea.meses,
                    datasets: [{
                        label: "Registros",
                        data: linea.valores,
                        borderColor: "#11898c",
                        backgroundColor: "rgba(17,137,140,.12)",
                        fill: true,
                        tension: .35
                    }]
                },
                options: opcionesGrafico(true)
            }
        );
    } else {
        graficoEstadisticasLinea.data.labels = linea.meses;
        graficoEstadisticasLinea.data.datasets[0].data = linea.valores;
        graficoEstadisticasLinea.update();
    }

    if (!graficoEstadisticasBarras) {
        graficoEstadisticasBarras = new Chart(
            document.getElementById("graficoEstadisticasBarras"),
            {
                type: "bar",
                data: {
                    labels: datos.graficoBarras.proyectos,
                    datasets: [{
                        label: "Proyectos",
                        data: datos.graficoBarras.valores,
                        backgroundColor: ["#11898c", "#e4b838", "#93a5b5"],
                        borderRadius: 8
                    }]
                },
                options: opcionesGrafico(true)
            }
        );
    } else {
        graficoEstadisticasBarras.data.labels = datos.graficoBarras.proyectos;
        graficoEstadisticasBarras.data.datasets[0].data = datos.graficoBarras.valores;
        graficoEstadisticasBarras.update();
    }
}

function cargarTablaProyectos() {
    if (!datosGlobales) {
        return;
    }

    const datos = obtenerDatosActuales();
    const proyectos = datos === datosGlobales
        ? datosGlobales.proyectos || []
        : datos.proyectosDetalle || [];

    ponerTexto(
        "tituloProyectos",
        datos === datosGlobales
            ? "Proyectos consolidados de la región."
            : `Proyectos correspondientes a ${datos.nombre}.`
    );

    ponerTexto(
        "tituloReporte",
        datos === datosGlobales
            ? "Reporte regional"
            : `Reporte de ${datos.nombre}`
    );

    document.getElementById("tablaProyectos").innerHTML =
        proyectos.map((proyecto) => `
            <tr>
                <td>${proyecto.nombre || ""}</td>
                <td>${proyecto.comuna || datos.nombre || "Regional"}</td>
                <td>${proyecto.responsable || ""}</td>
                <td>${proyecto.estado || ""}</td>
                <td>${proyecto.fecha || ""}</td>
            </tr>
        `).join("");
}

function exportarActual() {
    const datos = obtenerDatosActuales();
    const proyectos = datos === datosGlobales
        ? datosGlobales.proyectos || []
        : datos.proyectosDetalle || [];

    const hoja = XLSX.utils.json_to_sheet(proyectos);
    const libro = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(libro, hoja, "Proyectos");

    XLSX.writeFile(
        libro,
        datos === datosGlobales
            ? "reporte_regional_iciar.xlsx"
            : `reporte_${datos.nombre.replaceAll(" ", "_")}.xlsx`
    );
}

document.getElementById("exportarSeleccion").addEventListener("click", exportarActual);
document.getElementById("exportarReporte").addEventListener("click", exportarActual);

function opcionesGrafico(mostrarLeyenda = false) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: mostrarLeyenda
            }
        },
        scales: {
            x: {
                grid: {
                    display: false
                }
            },
            y: {
                beginAtZero: true,
                ticks: {
                    precision: 0
                }
            }
        }
    };
}

/**
 * Calcula el Índice Territorial ICIAR (0 a 100).
 *
 * Ponderaciones piloto:
 * - Alertas:   40 %
 * - Registros: 25 %
 * - Usuarios:  20 %
 * - Proyectos: 15 %
 *
 * Cada indicador comunal se compara con el valor máximo de la región.
 * Para el resumen regional se utiliza el promedio de los índices comunales.
 */
function calcularIndiceTerritorial(datos) {
    if (!datosGlobales?.comunas) {
        return 0;
    }

    const comunas = Object.values(datosGlobales.comunas);

    if (!comunas.length) {
        return 0;
    }

    // El resumen regional representa el promedio territorial,
    // no la suma total de todos los indicadores.
    if (datos === datosGlobales) {
        const indices = comunas.map((comuna) =>
            calcularIndiceTerritorial(comuna)
        );

        const promedio =
            indices.reduce((acumulado, indice) => acumulado + indice, 0) /
            indices.length;

        return Math.round(promedio);
    }

    const maximos = {
        alertas: Math.max(
            1,
            ...comunas.map((comuna) => Number(comuna.alertas || 0))
        ),
        registros: Math.max(
            1,
            ...comunas.map((comuna) => Number(comuna.registros || 0))
        ),
        usuarios: Math.max(
            1,
            ...comunas.map((comuna) => Number(comuna.usuarios || 0))
        ),
        proyectos: Math.max(
            1,
            ...comunas.map((comuna) => Number(comuna.proyectos || 0))
        )
    };

    const normalizar = (valor, maximo) =>
        Math.min(1, Math.max(0, Number(valor || 0) / maximo));

    const indice =
        normalizar(datos.alertas, maximos.alertas) * 40 +
        normalizar(datos.registros, maximos.registros) * 25 +
        normalizar(datos.usuarios, maximos.usuarios) * 20 +
        normalizar(datos.proyectos, maximos.proyectos) * 15;

    return Math.round(indice);
}

function obtenerNivel(datos) {
    const indice = calcularIndiceTerritorial(datos);

    if (indice <= 20) {
        return {
            texto: "Gestión rutinaria",
            indice,
            fondo: "#dceef8",
            color: "#1d5f7a",
            mapa: "#5dade2"
        };
    }

    if (indice <= 40) {
        return {
            texto: "Gestión preventiva",
            indice,
            fondo: "#e1f1dc",
            color: "#356b2b",
            mapa: "#7fbd68"
        };
    }

    if (indice <= 60) {
        return {
            texto: "Gestión prioritaria",
            indice,
            fondo: "#fff3c4",
            color: "#765a00",
            mapa: "#f4c542"
        };
    }

    if (indice <= 80) {
        return {
            texto: "Gestión intensiva",
            indice,
            fondo: "#fde3cc",
            color: "#8a3e08",
            mapa: "#f28c38"
        };
    }

    return {
        texto: "Gestión crítica",
        indice,
        fondo: "#fad7d7",
        color: "#8e2020",
        mapa: "#d94b4b"
    };
}

function ponerTexto(id, valor) {
    const elemento = document.getElementById(id);

    if (elemento) {
        elemento.textContent = valor;
    }
}

function ponerNumero(id, valor) {
    ponerTexto(id, Number(valor || 0).toLocaleString("es-CL"));
}
