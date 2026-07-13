let datosGlobales = null;
let graficoLinea = null;
let graficoBarras = null;

const parametros = new URLSearchParams(window.location.search);
const siglaComuna = parametros.get("comuna");

document.getElementById("cerrarVentana").addEventListener("click", () => {
    window.close();
});

fetch("datos.json")
    .then((respuesta) => {
        if (!respuesta.ok) {
            throw new Error("No se pudo cargar datos.json");
        }

        return respuesta.json();
    })
    .then((datos) => {
        datosGlobales = datos;
        cargarFichaComunal();
    })
    .catch((error) => {
        console.error(error);
        mostrarError(
            "No fue posible cargar la información territorial. " +
            "Abra el proyecto mediante Live Server."
        );
    });

function cargarFichaComunal() {
    const comuna = datosGlobales?.comunas?.[siglaComuna];

    if (!siglaComuna || !comuna) {
        mostrarError("La comuna solicitada no existe en los datos disponibles.");
        return;
    }

    document.title = `${comuna.nombre} | Ficha territorial ICIAR`;

    ponerTexto("nombreComuna", comuna.nombre);
    ponerNumero("kpiProyectos", comuna.proyectos);
    ponerNumero("kpiUsuarios", comuna.usuarios);
    ponerNumero("kpiRegistros", comuna.registros);
    ponerNumero("kpiAlertas", comuna.alertas);

    const nivel = obtenerNivel(comuna);
    const badge = document.getElementById("nivelGestion");
    badge.textContent = nivel.texto;
    badge.style.background = nivel.fondo;
    badge.style.color = nivel.color;

    crearGraficoLinea(comuna);
    crearGraficoBarras(comuna);
    cargarProyectos(comuna);
}

function crearGraficoLinea(comuna) {
    const grafico = comuna.grafico;

    graficoLinea = new Chart(
        document.getElementById("graficoLinea"),
        {
            type: "line",
            data: {
                labels: grafico.meses,
                datasets: [{
                    label: "Registros",
                    data: grafico.valores,
                    borderColor: "#0476D9",
                    backgroundColor: "rgba(4,118,217,.12)",
                    fill: true,
                    tension: .35,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    borderWidth: 3
                }]
            },
            options: opcionesGrafico()
        }
    );
}

function crearGraficoBarras(comuna) {
    const grafico = comuna.graficoBarras;

    graficoBarras = new Chart(
        document.getElementById("graficoBarras"),
        {
            type: "bar",
            data: {
                labels: grafico.proyectos,
                datasets: [{
                    label: "Proyectos",
                    data: grafico.valores,
                    backgroundColor: ["#0476D9", "#F1BC32", "#8FA4B6"],
                    borderRadius: 8
                }]
            },
            options: opcionesGrafico()
        }
    );
}

function opcionesGrafico() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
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

function cargarProyectos(comuna) {
    const proyectos = comuna.proyectosDetalle || [];

    ponerTexto(
        "cantidadProyectos",
        `${proyectos.length} ${proyectos.length === 1 ? "proyecto" : "proyectos"}`
    );

    const cuerpo = document.getElementById("tablaProyectos");

    if (!proyectos.length) {
        cuerpo.innerHTML = `
            <tr>
                <td colspan="4" class="empty-state">
                    No existen proyectos asociados a esta comuna.
                </td>
            </tr>
        `;
        return;
    }

    cuerpo.innerHTML = proyectos.map((proyecto) => `
        <tr>
            <td><strong>${proyecto.nombre || "Sin nombre"}</strong></td>
            <td>${proyecto.responsable || "Sin responsable"}</td>
            <td>${proyecto.estado || "Sin estado"}</td>
            <td>${proyecto.fecha || "Sin fecha"}</td>
        </tr>
    `).join("");
}

function calcularIndiceTerritorial(datos) {
    const comunas = Object.values(datosGlobales?.comunas || {});

    if (!comunas.length) {
        return 0;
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

    return Math.round(
        normalizar(datos.alertas, maximos.alertas) * 40 +
        normalizar(datos.registros, maximos.registros) * 25 +
        normalizar(datos.usuarios, maximos.usuarios) * 20 +
        normalizar(datos.proyectos, maximos.proyectos) * 15
    );
}

function obtenerNivel(datos) {
    const indice = calcularIndiceTerritorial(datos);

    if (indice <= 20) {
        return {
            texto: "Gestión rutinaria",
            fondo: "#DCEEF8",
            color: "#1D5F7A"
        };
    }

    if (indice <= 40) {
        return {
            texto: "Gestión preventiva",
            fondo: "#E1F1DC",
            color: "#356B2B"
        };
    }

    if (indice <= 60) {
        return {
            texto: "Gestión prioritaria",
            fondo: "#FFF3C4",
            color: "#765A00"
        };
    }

    if (indice <= 80) {
        return {
            texto: "Gestión intensiva",
            fondo: "#FDE3CC",
            color: "#8A3E08"
        };
    }

    return {
        texto: "Gestión crítica",
        fondo: "#FAD7D7",
        color: "#8E2020"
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

function mostrarError(mensaje) {
    document.querySelector(".detail-page").innerHTML = `
        <section class="error-box">
            <h1>No fue posible abrir la ficha</h1>
            <p>${mensaje}</p>
        </section>
    `;
}
