"use strict";

const $ = (id) => document.getElementById(id);
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Con ?prueba al final de la dirección, el contador arranca en 8 segundos.
const prueba = new URLSearchParams(location.search).has("prueba");
const enMiCompu = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);

const DIA = 86400000;
const apertura = prueba ? Date.now() + 8000 : new Date(DATOS.apertura).getTime();
const diasJuntos = Math.round((new Date(DATOS.apertura) - new Date(DATOS.comienzo)) / DIA);

/* ---------------- Textos ---------------- */
$("titulo").textContent = `Dos años con vos, ${DATOS.nombre}`;
$("dias").textContent = `Son ${diasJuntos} días.`;
$("sobre-nombre").textContent = DATOS.nombre;
const cancionDesde = DATOS.cancionDesde ?? 0;
$("cancion-enlace").href = `https://www.youtube.com/watch?v=${DATOS.cancion}&t=${cancionDesde}s`;

function parrafo(texto, clase) {
  const p = document.createElement("p");
  p.textContent = texto;
  if (clase) p.className = clase;
  return p;
}
$("carta").append(
  parrafo(`${DATOS.nombre}:`, "carta__nombre"),
  ...DATOS.carta.trim().split(/\n\s*\n/).map((t) => parrafo(t.trim())),
  parrafo(DATOS.firma, "carta__firma"),
);

/* ---------------- Corazones ---------------- */
const lienzo = $("lluvia");
const ctx = lienzo.getContext("2d");
const COLORES = ["#db1239", "#db1239", "#ff5c82", "#fff6f8", "#860b28"];
const FORMA = new Path2D("M50 90C18 66 2 48 2 28 2 13 13 2 27 2 37 2 45 7 50 16 55 7 63 2 73 2 87 2 98 13 98 28 98 48 82 66 50 90Z");
const sellos = COLORES.map((color) => {
  const c = document.createElement("canvas");
  c.width = 100;
  c.height = 92;
  const x = c.getContext("2d");
  x.fillStyle = color;
  x.fill(FORMA);
  return c;
});

let corazones = [];
let cuadro = 0;
let antes = 0;
let escala = 1;

function medirLienzo() {
  escala = Math.min(devicePixelRatio || 1, 2);
  lienzo.width = innerWidth * escala;
  lienzo.height = innerHeight * escala;
}
addEventListener("resize", medirLienzo);
medirLienzo();

function tirarCorazones(cantidad, x, y, fuerza = 1) {
  const alcance = Math.max(innerWidth, innerHeight);
  for (let i = 0; i < cantidad; i++) {
    const angulo = Math.random() * Math.PI * 2;
    const rapidez = (0.15 + Math.random() * 1.5) * alcance * fuerza;
    const lejos = quieto ? Math.random() * 0.55 * alcance * fuerza : 0;
    corazones.push({
      x: x + Math.cos(angulo) * lejos,
      y: y + Math.sin(angulo) * lejos,
      vx: quieto ? 0 : Math.cos(angulo) * rapidez,
      vy: quieto ? 0 : Math.sin(angulo) * rapidez - alcance * 0.25 * fuerza,
      tam: 10 + Math.random() ** 2 * 30,
      giro: (Math.random() - 0.5) * 1.2,
      vgiro: quieto ? 0 : (Math.random() - 0.5) * 3,
      sello: sellos[(Math.random() * sellos.length) | 0],
      edad: quieto ? 0 : -Math.random() * Math.min(0.9, cantidad / 500),
      vida: quieto ? 1.8 : 2.6 + Math.random() * 2.6,
    });
  }
  if (!cuadro) {
    antes = performance.now();
    cuadro = requestAnimationFrame(dibujar);
  }
}

function dibujar(ahora) {
  const dt = Math.min((ahora - antes) / 1000, 0.05);
  antes = ahora;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  const freno = Math.exp(-2.1 * dt);

  corazones = corazones.filter((c) => {
    c.edad += dt;
    if (c.edad < 0) return true;
    if (c.edad > c.vida || c.y > innerHeight + 60) return false;
    if (!quieto) {
      c.vx *= freno;
      c.vy = c.vy * freno + 330 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.giro += c.vgiro * dt;
    }
    const cos = Math.cos(c.giro) * escala;
    const sen = Math.sin(c.giro) * escala;
    ctx.globalAlpha = Math.min(1, (c.vida - c.edad) / 0.7);
    ctx.setTransform(cos, sen, -sen, cos, c.x * escala, c.y * escala);
    ctx.drawImage(c.sello, -c.tam / 2, -c.tam * 0.46, c.tam, c.tam * 0.92);
    return true;
  });
  ctx.globalAlpha = 1;
  cuadro = corazones.length ? requestAnimationFrame(dibujar) : 0;
}

function centroDe(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

/* ---------------- Canción ---------------- */
let video = null;
let videoListo = false;
let quiereSonar = false;

function sinVideo() {
  $("cancion-enlace").hidden = false;
  $("musica").hidden = true;
}

function prepararCancion() {
  // YouTube no funciona si se abre el archivo con doble clic: hace falta un sitio publicado.
  if (location.protocol === "file:") return sinVideo();
  window.onYouTubeIframeAPIReady = () => {
    video = new YT.Player("reproductor", {
      videoId: DATOS.cancion,
      playerVars: { playsinline: 1, rel: 0, start: cancionDesde },
      events: {
        onReady: () => {
          videoListo = true;
          if (quiereSonar) video.playVideo();
        },
        onStateChange: ({ data }) => {
          // Al terminar vuelve a empezar, también desde ese segundo.
          if (data === 0) {
            video.seekTo(cancionDesde, true);
            video.playVideo();
          }
          $("musica").textContent = data === 1 || data === 3 ? "Pausar" : "Poner música";
        },
        onError: sinVideo,
      },
    });
  };
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  s.onerror = sinVideo;
  document.head.append(s);
}

$("musica").addEventListener("click", () => {
  if (!videoListo) return;
  const estado = video.getPlayerState();
  if (estado === 1 || estado === 3) video.pauseVideo();
  else video.playVideo();
});

// El botón flotante aparece solo cuando el video ya no se ve.
const vigia = new IntersectionObserver(([e]) => {
  $("musica").hidden = e.isIntersecting || !videoListo || !$("cancion-enlace").hidden;
});

/* ---------------- Fotos ---------------- */
const fotos = []; // en orden: 1, 2, 3...
function cargarImagen(src) {
  return new Promise((bien, mal) => {
    const img = new Image();
    img.onload = () => bien(img);
    img.onerror = mal;
    img.src = src;
  });
}

async function buscarFoto(n) {
  for (const ext of ["jpg", "jpeg", "png", "webp", "JPG", "JPEG", "PNG"]) {
    try {
      return await cargarImagen(`fotos/${n}.${ext}`);
    } catch { /* probamos con la siguiente extensión */ }
  }
  return null;
}

async function prepararFotos() {
  const lista = $("fotos-lista");
  let n = 1;
  for (let img; (img = await buscarFoto(n)); n++) {
    const texto = DATOS.textosFotos[n];
    const figura = document.createElement("figure");
    const boton = document.createElement("button");
    figura.className = "foto";
    boton.type = "button";
    boton.setAttribute("aria-label", texto ? `Ampliar foto: ${texto}` : `Ampliar foto ${n}`);
    img.alt = texto || `Foto ${n} de los dos`;
    img.width = img.naturalWidth;
    img.height = img.naturalHeight;
    boton.append(img);
    const lugar = fotos.push(img) - 1;
    boton.addEventListener("click", () => abrirVisor(lugar));
    figura.append(boton);
    if (texto) {
      const pie = document.createElement("figcaption");
      pie.textContent = texto;
      figura.append(pie);
    }
    lista.append(figura);
    $("fotos").hidden = false;
  }

  // Sin fotos todavía: mostramos los huecos solo mientras se está armando la página.
  if (n === 1 && (prueba || enMiCompu)) {
    ["3 / 4", "1 / 1", "4 / 3", "3 / 4"].forEach((forma, i) => {
      const hueco = document.createElement("div");
      hueco.className = "foto foto--vacia";
      hueco.style.aspectRatio = forma;
      hueco.textContent = `Acá va fotos/${i + 1}.jpg`;
      lista.append(hueco);
    });
    $("fotos").hidden = false;
  }
}

/* ---------------- Foto ampliada ---------------- */
const DURACION_PASE = 1200; // milisegundos que tarda en pasar de una foto a otra
let fotoAbierta = 0;
let pasando = false;

function copiaDe(lugar) {
  const img = new Image();
  img.src = fotos[lugar].src;
  img.alt = fotos[lugar].alt;
  img.draggable = false;
  return img;
}

// Deja listas la foto anterior y la siguiente, así el toque responde enseguida.
let vecinas = new Map();
function prepararVecinas() {
  const listas = new Map();
  for (const lugar of [fotoAbierta - 1, fotoAbierta + 1]) {
    if (!fotos[lugar]) continue;
    const img = vecinas.get(lugar) || copiaDe(lugar);
    img.decode().catch(() => {});
    listas.set(lugar, img);
  }
  vecinas = listas;
}

function abrirVisor(lugar) {
  fotoAbierta = lugar;
  pasando = false;
  $("visor-fotos").replaceChildren(copiaDe(lugar));
  $("visor").showModal();
  prepararVecinas();
}

// paso: 1 avanza, -1 vuelve. Mientras dura el pase, los toques no cuentan.
async function pasarFoto(paso) {
  const destino = fotoAbierta + paso;
  if (pasando || destino < 0 || destino >= fotos.length) return;
  pasando = true;

  const vieja = $("visor-fotos").firstElementChild;
  const nueva = vecinas.get(destino) || copiaDe(destino);
  await nueva.decode().catch(() => {});
  if (!vieja.isConnected || !$("visor").open) return; // la cerró mientras cargaba

  fotoAbierta = destino;
  $("visor-fotos").append(nueva);
  const corrida = quieto ? 0 : 40 * paso;
  const tiempo = { duration: DURACION_PASE, easing: "ease-in-out", fill: "both" };
  vieja.animate({ opacity: [1, 0], transform: ["none", `translateX(${-corrida}px)`] }, tiempo);
  const entrada = nueva.animate({ opacity: [0, 1], transform: [`translateX(${corrida}px)`, "none"] }, tiempo);
  await entrada.finished.catch(() => {});
  if (!nueva.isConnected) return; // la cerró en el medio del pase

  vieja.remove();
  entrada.cancel(); // la foto ya quedó en su lugar, no hace falta la animación
  pasando = false;
  prepararVecinas();
}

$("visor").addEventListener("click", (e) => {
  if (e.target.closest("#visor-cerrar")) $("visor").close();
  else pasarFoto(e.clientX >= innerWidth / 2 ? 1 : -1);
});
$("visor").addEventListener("close", () => {
  $("visor-fotos").replaceChildren();
  vecinas = new Map();
});

/* ---------------- Carta ---------------- */
$("sobre").addEventListener("click", () => {
  const sobre = $("sobre");
  if (sobre.classList.contains("abierto")) return;
  sobre.classList.add("abierto");
  tirarCorazones(40, ...centroDe(sobre), 0.45);
  setTimeout(() => {
    sobre.hidden = true;
    $("carta").hidden = false;
    $("cierre").hidden = false;
    $("carta").focus({ preventScroll: true });
    // offsetTop ignora la animación de entrada, así la carta queda desde el principio.
    scrollTo({ top: $("carta").offsetTop - 20, behavior: quieto ? "auto" : "smooth" });
  }, quieto ? 0 : 850);
});

$("mas").addEventListener("click", () => tirarCorazones(120, ...centroDe($("mas")), 0.9));

/* ---------------- Candado y contador ---------------- */
const candado = $("candado");
const corazon = $("corazon");
let estado = "cerrado"; // cerrado, listo, abierto
let ultimoSegundo = null;
let reloj = 0;

const fechaLinda = new Date(DATOS.apertura).toLocaleDateString("es-AR", {
  day: "numeric",
  month: "long",
  timeZone: "America/Argentina/Buenos_Aires",
});
const notaCerrado = `Se abre el ${fechaLinda} a las 00:00`;

function unidad(id, valor, singular, plural, dosCifras) {
  const el = $(id);
  el.querySelector("b").textContent = dosCifras ? String(valor).padStart(2, "0") : valor;
  el.querySelector("small").textContent = valor === 1 ? singular : plural;
}

function actualizar() {
  const falta = apertura - Date.now();
  if (falta <= 0) return dejarListo();
  const total = Math.ceil(falta / 1000);
  if (total === ultimoSegundo) return;
  ultimoSegundo = total;

  // El corazón se va llenando durante los últimos tres días.
  const lleno = Math.max(0.08, 1 - falta / (prueba ? 8000 : 3 * DIA));
  $("nivel").style.transform = `translateY(${92 - lleno * 94}px)`;

  const dias = Math.floor(total / 86400);
  const horas = Math.floor(total / 3600) % 24;
  const minutos = Math.floor(total / 60) % 60;
  const ultimoMinuto = total <= 60;

  $("cuenta").hidden = ultimoMinuto;
  $("final").hidden = !ultimoMinuto;
  if (ultimoMinuto) {
    $("final").textContent = total;
    corazon.setAttribute("aria-label", "Falta menos de un minuto");
    return;
  }
  $("u-dias").hidden = dias === 0;
  unidad("u-dias", dias, "día", "días");
  unidad("u-horas", horas, "hora", "horas", true);
  unidad("u-minutos", minutos, "minuto", "minutos", true);
  unidad("u-segundos", total % 60, "segundo", "segundos", true);
  corazon.setAttribute("aria-label", `Faltan ${dias} días, ${horas} horas y ${minutos} minutos`);
}

function dejarListo() {
  if (estado !== "cerrado") return;
  estado = "listo";
  clearInterval(reloj);
  candado.classList.add("listo");
  $("nivel").style.transform = "translateY(-8px)";
  $("cuenta").hidden = true;
  $("final").hidden = false;
  $("final").textContent = "Abrime";
  $("candado-titulo").textContent = `Llegó el día, ${DATOS.nombre}`;
  $("candado-nota").textContent = "Subí el volumen y tocá el corazón";
  corazon.setAttribute("aria-label", "Abrir el regalo");
  tirarCorazones(90, ...centroDe(corazon), 0.8);
}

function abrir() {
  estado = "abierto";
  // La canción arranca acá porque los celulares solo permiten sonido después de un toque.
  quiereSonar = true;
  if (videoListo) video.playVideo();

  scrollTo(0, 0);
  candado.classList.add("abriendo");
  tirarCorazones(diasJuntos, ...centroDe(corazon));
  $("regalo").inert = false;
  document.documentElement.classList.remove("cerrado");
  document.title = `Para ${DATOS.nombre}`;
  setTimeout(() => {
    candado.hidden = true;
    vigia.observe($("cancion"));
  }, 800);
}

function todaviaNo() {
  corazon.classList.remove("no");
  void corazon.offsetWidth; // reinicia la animación
  corazon.classList.add("no");
  tirarCorazones(3, ...centroDe(corazon), 0.5);
  $("candado-nota").textContent = "Todavía no, ansiosa";
  clearTimeout(todaviaNo.espera);
  todaviaNo.espera = setTimeout(() => {
    if (estado === "cerrado") $("candado-nota").textContent = notaCerrado;
  }, 2200);
}

corazon.addEventListener("click", () => {
  if (estado === "listo") abrir();
  else if (estado === "cerrado") todaviaNo();
});

$("candado-titulo").textContent = `Falta poco, ${DATOS.nombre}`;
$("candado-nota").textContent = notaCerrado;
prepararCancion();
prepararFotos();
reloj = setInterval(actualizar, 200);
actualizar();
