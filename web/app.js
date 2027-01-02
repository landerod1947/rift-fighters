'use strict';
const REPO = 'landerod1947/rift-fighters', BAJAR = 'https://github.com/' + REPO + '/releases/latest/download/RiftFighters.exe';
const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const llano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mil = n => Number(n).toLocaleString('es-MX');
const plural = (n, a, b) => mil(n) + ' ' + (n === 1 ? a : b);
const palabras = s => llano(s).split(/\s+/).filter(Boolean);
const main = $('#contenido');
const VERS = ['ADC','Forms','Grappler','Counter','Combo','Heavy','Rushdown','Omega','Neo','Legacy','Classic','Arcade','Alpha'];
const MINIMO = 10;            // peleas para darle nivel a un personaje

/* ---------- datos ---------- */
const guardado = {};
const trae = u => guardado[u] || (guardado[u] = fetch(u + '?v=' + V).then(r => { if(!r.ok) throw Error('HTTP ' + r.status); return r.json(); }).catch(e => { delete guardado[u]; throw e; }));
let P = [], POR = Object.create(null), NOM = Object.create(null), PEL = null, TOR = null;
const quien = n => { n = String(n).toLowerCase(); return NOM[n] || NOM[n.replace(/ v(\d)$/, ' $1')] || NOM[n.replace(/ \(akof\)$/, '')]; };   // los nombres con V2 son de antes de la v51

async function personajes(){
  if(P.length) return P;
  const d = await trae('personajes.json'), re = new RegExp('^(.+)\\s+(' + VERS.join('|') + ')\\s+Mode$', 'i');
  P = d.map((a, k) => { const m = a[1].match(re);
    return {k, id:a[0], nom:a[1], base:m ? m[1] : a[1], cl:m ? m[2] : '', serie:a[2], ret:a[3] & 1, pie:a[3] & 2, mov:a[4], fo:a[6] || 0, w:0, n:0, vs:{}, tit:0, fin:0, pun:50, niv:'', bus:llano(a[1] + ' ' + a[2])}; });
  P.forEach(p => { POR[p.id] = p; NOM[p.nom.toLowerCase()] = p; });
  if(!NOM.link) NOM.link = NOM['link classic mode'];      // asi se llamaba cuando jugo esos torneos
  return P;
}
// peleas de la CPU: victorias, partidas y rivales de cada personaje desde el dia que se pida
async function peleas(desde = ''){
  await personajes(); PEL = PEL || await trae('peleas.json');
  P.forEach(p => { p.w = p.n = 0; p.vs = {}; p.niv = ''; p.lug = 0; });
  const q = PEL.p; let total = 0;
  for(let i = 0; i < q.length; i += 4){
    if(PEL.dias[q[i+3]] < desde) continue; total++;
    const a = P[q[i]], b = P[q[i+1]], g = q[i+2] === 1;
    a.n++; b.n++; (g ? a : b).w++;
    (a.vs[b.k] = a.vs[b.k] || [0, 0])[g ? 0 : 1]++;
    (b.vs[a.k] = b.vs[a.k] || [0, 0])[g ? 1 : 0]++;
  }
  P.forEach(p => p.pun = (p.w + 5) / (p.n + 10) * 100);   // asi 2 de 2 no vale mas que 18 de 20
  const o = P.filter(p => p.n >= MINIMO).sort((x, y) => y.pun - x.pun || y.n - x.n);
  o.forEach((p, i) => { const f = i / o.length; p.niv = f < .05 ? 'S' : f < .2 ? 'A' : f < .6 ? 'B' : f < .85 ? 'C' : 'D'; p.lug = i + 1; });
  return total;
}
async function torneos(){
  await personajes(); if(TOR) return TOR;
  const [T, S] = await Promise.all([trae('torneos.json'), pide('torneos_publicos').catch(() => [])]); if(TOR) return TOR;
  T.forEach(t => { t.id = t.f.replace(/\D/g, ''); t.j = []; });
  T.push(...S.map(delServidor).filter(Boolean)); T.sort((a, b) => new Date(b.f) - new Date(a.f));
  T.forEach(t => { const f = t.r[t.r.length-1], c = quien(t.c), s = quien(f[3-f[3]]); t.sub = f[3-f[3]]; if(c){ c.tit++; c.fin++; } if(s) s.fin++; });
  return TOR = T;
}
// torneo subido por un jugador: solo se acepta si la llave esta completa y lleva al campeon
function delServidor(x){
  try {
    const n = +x.lugares, R = x.peleas.map(p => { const o = [+p[0], String(p[1] || ''), String(p[2] || ''), +p[3] === 1 ? 1 : 2]; if(p.length > 5) o.push(+p[4] || 0, +p[5] || 0, String(p[6] || ''), '', +p[8] || 0); return o; });
    for(let k = n; k > 1; k /= 2){
      const a = R.filter(p => p[0] === k), b = R.filter(p => p[0] === k / 2); if(a.length !== k / 2) return null;
      if(k > 2 && !a.every((p, i) => b[i >> 1] && b[i >> 1][1 + i % 2] === p[p[3]])) return null;
    }
    const f = R.find(p => p[0] === 2); if(f[f[3]] !== x.campeon) return null;
    R.sort((a, b) => b[0] - a[0]);
    const j = (x.jugadores || []).map(z => ({n:String(z.n), j:String(z.j), c:!!z.c}));
    return {id:String(x.match_id).replace(/[^\w-]/g, ''), f:x.fecha, m:x.modo === 'smash' ? 'Smash' : 'Normal', n, c:x.campeon, r:R, j, online:!!x.online};
  } catch(_) { return null; }
}
async function pide(tabla){
  const c = window.RF_SERVIDOR; if(!c || !c.url || !c.key) return [];
  const r = await fetch(c.url.replace(/\/$/, '') + '/rest/v1/' + tabla + '?select=*&order=fecha.desc&limit=5000', {headers:{apikey:c.key, Authorization:'Bearer ' + c.key}, signal:AbortSignal.timeout(10000)});
  if(r.status === 404) return []; if(!r.ok) throw Error('HTTP ' + r.status);
  const FUERA = ['Maki Awakening'];        // personajes que ya no estan en el juego
  return (await r.json()).filter(x => ![].concat(x.p1 || [], x.p2 || [], x.jugadores || []).some(z => z && FUERA.some(f => f === z.name || f === z.char || f === z.nombre)));
}

/* ---------- piezas ---------- */
const retrato = (p, cl = 'mini') => p && p.ret ? `<img class="${cl}" src="retratos/${p.id}.webp" alt="" loading="lazy" decoding="async">` : `<span class="${cl}"></span>`;
const clase = p => p.cl ? `<span class="cl ${p.cl}">${esc(p.cl)}</span>` : '';
const tarjeta = p => `<a class="pj" href="#p-${p.id}"><i>${retrato(p, '')}</i><div><b>${esc(p.base)}</b>${clase(p)}<small>${esc(p.serie)}${p.fo ? ' · ' + plural(p.fo, 'forma', 'formas') : ''}</small></div></a>`;
const enlace = (n, ver = n) => { const p = quien(n); return p ? `<a class="q" href="#p-${p.id}">${retrato(p)}<span>${esc(ver)}</span></a>` : esc(ver); };
const fecha = f => { const d = new Date(f); return isNaN(d) ? '' : d.toLocaleDateString('es-MX', {day:'numeric', month:'long', year:'numeric'}); };
const hora = f => new Date(f).toLocaleTimeString('es-MX', {hour:'numeric', minute:'2-digit'});
const orden = L => [...L].sort((a, b) => a.localeCompare(b));
const series = () => orden(new Set(P.map(p => p.serie)));
const clases = () => [...new Set(P.map(p => p.cl).filter(Boolean))].sort((a, b) => VERS.indexOf(a) - VERS.indexOf(b));
const selClase = () => `<label class="c">Clase<select id="cl"><option value="">Todas</option>${clases().map(c => `<option>${esc(c)}</option>`).join('')}<option value="-">Versión única</option></select></label>`;
const selSerie = () => `<label class="c">Serie<select id="se"><option value="">Todas</option>${series().map(c => `<option>${esc(c)}</option>`).join('')}</select></label>`;
const pasa = (p, f) => (!f.fo || p.fo) && (!f.cl || (f.cl === '-' ? !p.cl : p.cl === f.cl)) && (!f.se || p.serie === f.se) && palabras(f.q).every(x => p.bus.includes(x));
const FLE = {U:'↑', D:'↓', F:'→', B:'←', UF:'↗', UB:'↖', DF:'↘', DB:'↙', XFF:'→→', XBB:'←←'};
function teclas(s){
  return s.replace(/\^([ABCXYZS])|_(XFF|XBB|AIR|[UD][FB]|[UDFB])(?![a-z])|~([UD][FB]|[UDFB]|[A-Z])|_(\+|-)|_([A-Z])|([^_^~]+)|./g, (m, bt, fl, man, u, bt2, txt) => {
    const t = bt || bt2;
    if(t) return `<i class="t ${t}">${t}</i>`;
    if(fl) return fl === 'AIR' ? '<em>en el aire</em>' : `<i>${FLE[fl]}</i>`;
    if(man) return `<em>mantén</em><i${FLE[man] ? '' : ' class="t ' + man + '"'}>${FLE[man] || man}</i>`;
    if(u) return u === '+' ? '<em>+</em>' : '<em>›</em>';
    if(txt){ const x = txt.trim(); return !x ? '' : x === '/' ? '<em>o</em>' : `<em>${esc(x === 'Automatico' ? 'Automático' : x)}</em>`; }
    return '';
  });
}
// en los textos, A B C X Y Z S sueltas son botones (misma regla que el juego)
const conBotones = s => esc(s).replace(/(^|[^\p{L}\d'^_;&#-])([ABCXYZS])(?![\p{L}\d'_])/gu, (m, a, b, i, t) => {
  const an = t.slice(0, i) + a, de = t.slice(i + m.length);
  return (b === 'A' && /^ [a-zá-ú]/i.test(de) && /(^|[.:!?])\s*$/.test(an)) || /Arma $/.test(an) ? m : `${a}<i class="t ${b} en">${b}</i>`;
});
function pinta(h, tit){ main.innerHTML = h; document.title = (tit ? tit + ' · ' : '') + 'Rift Fighters'; }
const falla = e => `<div class="av"><b>No se pudo cargar.</b> Revisa tu conexión y vuelve a intentar. <small>(${esc(e.message || e)})</small><br><button class="b s" style="margin-top:8px" onclick="ruta()">Reintentar</button></div>`;
const azar = (a, n) => { a = [...a]; const r = []; while(r.length < n && a.length) r.push(a.splice(Math.random() * a.length | 0, 1)[0]); return r; };

/* ---------- inicio ---------- */
async function inicio(){
  await Promise.all([personajes(), torneos()]);
  const G = [['especial','1 contra 1','Personajes de mundos que nunca se habían cruzado.'], ['pelea','Parry','Desvía el golpe justo a tiempo y contraataca.'], ['equipos','Equipos','Arma tu grupo y decide en qué orden pelean.'], ['smash','Modo Smash','Plataformas, vidas y mandar a volar al rival.'], ['arena','Arena 3D','Pelea moviéndote en todas direcciones.'], ['torneo','Torneos','Llaves de 4 a 64 lugares, solo o en línea.']];
  pinta(`<div class="hero"><div class="w"><h1>Todos los mundos, una sola pelea</h1>
    <p>Rift Fighters es un juego de peleas gratis para PC, hecho por fans. Busca a tu personaje, mira sus combos y descárgalo.</p>
    <div class="fila"><a class="b p" href="${BAJAR}">Descargar para Windows</a><a class="b" href="#personajes">Buscar personaje</a></div>
    <div class="peso"><span id="ult"></span>Descarga completa: unos 49 GB. Instalado ocupa unos 66 GB.</div></div></div>
  <div class="w"><div class="nums"><div><b>${mil(P.length)}</b><span>personajes y versiones</span></div><div><b>${mil(P.reduce((s, p) => s + p.mov, 0))}</b><span>movimientos explicados</span></div><div><b>${mil(series().length)}</b><span>series y grupos</span></div><div><b>${TOR.length}</b><span>torneos con su llave</span></div></div>
  <section><div class="cab"><div><h2>¿Los conoces?</h2><p class="sub" style="margin-bottom:0">Seis al azar. Toca uno para ver sus combos y datos curiosos.</p></div><button class="b s" id="otros">Mostrar otros</button></div><div class="rej" id="azar" style="margin-top:18px"></div></section>
  <section><h2>Así se juega</h2><p class="sub">Capturas del juego.</p><div class="gal">${G.map(g => `<figure><img src="img/${g[0]}.webp" alt="Captura del juego: ${g[1]}" width="960" height="540" loading="lazy"><figcaption>${g[1]}<span>${g[2]}</span></figcaption></figure>`).join('')}</div></section>
  <section><h2>Cómo instalarlo</h2><ol class="pasos"><li><b>Baja el lanzador</b>Es un solo archivo: <a href="${BAJAR}">RiftFighters.exe</a>.</li><li><b>Ponlo en una carpeta vacía</b>Ahí se instala el juego. Deja libres más de 70 GB.</li><li><b>Ábrelo</b>Descarga el juego y, desde entonces, busca las actualizaciones solo.</li></ol>
  <div class="av"><b>Windows puede decir «Windows protegió su PC»</b> la primera vez, porque el lanzador todavía no tiene firma digital. Descárgalo solo desde esta página. Para jugar en línea, los dos necesitan la misma versión.</div>
  <div class="av"><b>Jugar en línea con Steam (nuevo)</b> Con Steam abierto, toca «Conectar con Steam» en el lanzador y juega con tus amigos de Steam sin instalar una VPN. Si prefieren Radmin, sigue funcionando igual.</div></section></div>`);
  const L = P.filter(p => p.ret && p.mov > 5), otros = () => { $('#azar').innerHTML = azar(L, 6).map(tarjeta).join(''); };
  otros(); $('#otros').onclick = otros;
  versiones().then(v => { const u = $('#ult'); if(u && v[0]) u.innerHTML = `Última versión: <a href="#novedades">${esc(v[0].tag_name)}</a>, ${fecha(v[0].published_at)}.<br>`; }).catch(() => {});
}

/* ---------- personajes ---------- */
const CAT = {q:'', cl:'', se:'', fo:'', n:48, y:0};
async function catalogo(){
  await personajes();
  pinta(`<div class="w"><section class="uno"><h2>Personajes</h2><p class="sub" style="margin-bottom:0">Busca por nombre o serie y abre su ficha: combos, datos curiosos y contra quién gana o pierde.</p>
  <div class="filtros"><label class="c">Buscar<input type="search" id="q" placeholder="Ej.: goku, kof, bleach" autocomplete="off"></label>${selClase()}${selSerie()}<label class="c">Transformaciones<select id="fo"><option value="">Todos</option><option value="1">Que pueden empezar transformados</option></select></label><button class="b" id="azar">Al azar</button></div>
  <p class="cuenta" id="cu" aria-live="polite"></p><div class="rej" id="rej"></div><div class="mas"><button class="b" id="mas">Mostrar más</button></div></section></div>`, 'Personajes');
  $('#q').value = CAT.q; $('#cl').value = CAT.cl; $('#se').value = CAT.se; $('#fo').value = CAT.fo;
  let L = []; const boton = () => { $('#mas').style.display = L.length <= CAT.n ? 'none' : ''; };
  const ver = () => {
    const w = palabras(CAT.q); L = P.filter(p => pasa(p, CAT));
    if(w.length) L.sort((a, b) => llano(b.nom).startsWith(w[0]) - llano(a.nom).startsWith(w[0]));
    $('#cu').textContent = plural(L.length, 'personaje', 'personajes');
    $('#rej').innerHTML = L.length ? L.slice(0, CAT.n).map(tarjeta).join('') : '<p>Nadie coincide. Prueba con otra palabra o quita los filtros.</p>'; boton();
  };
  const cambia = () => { Object.assign(CAT, {q:$('#q').value, cl:$('#cl').value, se:$('#se').value, fo:$('#fo').value, n:48}); ver(); };
  $('#q').oninput = $('#cl').onchange = $('#se').onchange = $('#fo').onchange = cambia;
  $('#mas').onclick = () => { const a = CAT.n; CAT.n += 48; $('#rej').insertAdjacentHTML('beforeend', L.slice(a, CAT.n).map(tarjeta).join('')); boton(); };
  $('#azar').onclick = () => { if(L.length) location.hash = 'p-' + azar(L, 1)[0].id; };
  ver(); return CAT.y;
}
const raiz = p => llano(p.base).split(/[ (]/)[0];
async function ficha(id){
  await personajes(); const p = POR[id];
  if(!p) return pinta('<div class="w"><section><h2>Ese personaje no está</h2><p class="sub">Puede que haya salido del juego. <a href="#personajes">Ver todos</a></p></section></div>');
  const [f] = await Promise.all([trae('fichas/' + id + '.json').catch(() => ({c:[], d:[]})), peleas().catch(() => 0), torneos().catch(() => 0)]);
  const vs = Object.entries(p.vs).map(([k, v]) => ({p:P[k], w:v[0], l:v[1]}));
  const gana = vs.filter(v => v.w > v.l).sort((a, b) => (b.w + b.l) - (a.w + a.l) || b.p.pun - a.p.pun);
  const pierde = vs.filter(v => v.l > v.w).sort((a, b) => (b.w + b.l) - (a.w + a.l) || a.p.pun - b.p.pun);
  const riv = v => `<a class="riv" href="#p-${v.p.id}">${retrato(v.p)}<b>${esc(v.p.nom)}</b><span>${v.w} – ${v.l}</span></a>`;
  const lis = a => a.length ? a.slice(0, 6).map(riv).join('') + (a.length > 6 ? `<details class="g"><summary style="font-size:15px">Ver otros ${a.length - 6}</summary>${a.slice(6).map(riv).join('')}</details>` : '') : '<p class="sub">Ninguno todavía.</p>';
  const otras = P.filter(x => x !== p && (x.base === p.base || (x.serie === p.serie && raiz(p).length > 3 && raiz(x) === raiz(p)))).slice(0, 12);
  const mis = (TOR || []).filter(t => t.r.some(r => quien(r[1]) === p || quien(r[2]) === p));
  pinta(`<div class="w"><a class="volver" href="#personajes">← Personajes</a>
  <div class="fic"><div class="r">${retrato(p, '')}</div><div><h1>${esc(p.base)}</h1><p style="margin:8px 0 0">${clase(p)} <a href="#personajes" id="mserie">${esc(p.serie)}</a></p>
    <div class="d"><div><b>${p.n ? p.w + ' de ' + p.n : 'Sin peleas'}</b><span>ganadas entre CPU</span></div>${p.niv ? `<div><b>${p.niv}</b><span>nivel, lugar ${p.lug}</span></div>` : p.n ? '<div><b>?</b><span>pocas peleas para darle nivel</span></div>' : ''}${p.tit ? `<div><b>${p.tit}</b><span>${p.tit === 1 ? 'torneo ganado' : 'torneos ganados'}</span></div>` : ''}</div>
    <div class="fila"><button class="b s" id="cop">Copiar enlace</button>${p.pie ? `<img class="pie" src="pie/${p.id}.webp" alt="">` : ''}</div></div></div>
  ${f.f && f.f.length ? `<div class="pan"><h2 class="m">Puede empezar transformado</h2><p class="sub" style="margin:6px 0 12px;font-size:14px">Al elegirlo, escoge la forma junto al color. Así cambia contra la versión normal:</p>
    <div class="fms">${f.f.map((x, i) => `<div class="fm">${x[1] ? `<img src="formas/${x[1]}.webp" alt="" loading="lazy">` : '<span></span>'}<div><b>${esc(x[0])}</b>${x[3].map(t => `<p>${conBotones(t)}</p>`).join('')}${x[2].length ? `<button class="b s" data-fm="${i}">Ver sus ataques</button>` : ''}</div></div>`).join('')}</div></div>` : ''}
  <div class="dos"><div><div class="pan"><h2 class="m">Movimientos</h2><p class="sub" style="margin:6px 0 4px;font-size:14px">Mirando a la derecha: → es hacia el rival. Las letras son los botones del juego; en la pausa los ves con los de tu control.</p>
    ${f.c.length ? f.c.map((s, i) => `<details class="g" data-t="${esc(s[0])}" ${i < 3 || f.c.length < 6 ? 'open' : ''}><summary>${esc(s[0] || 'Movimientos')}<span>${s[1].length}</span></summary>${s[1].map(m => `<div class="mv"><span>${esc(m[0])}</span>${m[1] ? `<span class="k">${teclas(m[1])}</span>` : ''}</div>`).join('')}</details>`).join('') : '<p class="sub">Todavía no tiene lista de movimientos.</p>'}</div></div>
  <div>${f.d.length ? `<div class="pan"><h3>Datos curiosos</h3><ul class="dat">${f.d.map(x => `<li>${conBotones(x)}</li>`).join('')}</ul></div>` : ''}
    <div class="pan"><h3>Le ganó a</h3>${lis(gana)}</div><div class="pan"><h3>Perdió contra</h3>${lis(pierde)}<p class="sub" style="font-size:14px;margin-bottom:0">Son peleas de CPU contra CPU y casi todos los cruces son de una sola: tómalos como pista, no como regla.</p></div>
    ${mis.length ? `<div class="pan"><h3>Sus torneos</h3>${mis.map(t => `<a class="riv" href="#t-${t.id}"><b>${fecha(t.f)}</b><span>${quien(t.c) === p ? 'Campeón' : llego(t, p)}</span></a>`).join('')}</div>` : ''}</div></div>
  ${otras.length ? `<section><h2 class="m">Otras versiones y parecidos</h2><div class="rej" style="margin-top:14px">${otras.map(tarjeta).join('')}</div></section>` : ''}</div>`, p.nom);
  $('#cop').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(location.href); b.textContent = 'Enlace copiado'; } catch(_) { b.textContent = 'Copia la dirección del navegador'; } };
  $$('[data-fm]').forEach(b => b.onclick = () => {
    const D = $$('details.g').filter(d => f.f[b.dataset.fm][2].includes(d.dataset.t)); D.forEach(d => { d.open = true; }); if(D.length) D[D.length - 1].scrollIntoView({block:'center'});
  });
  $('#mserie').onclick = () => { Object.assign(CAT, {q:'', cl:'', se:p.serie, fo:'', n:48, y:0}); };
}

/* ---------- rendimiento ---------- */
const REN = {v:'cpu', q:'', cl:'', se:'', de:'', o:'pun', dir:-1, n:50, modo:'niveles'};
async function rendimiento(){
  const T = [['cpu','CPU contra CPU'], ['local','En la misma PC'], ['jug','En línea'], ['smash','Modo Smash']], v = REN.v;
  pinta(`<div class="w"><section class="uno"><h2>Rendimiento</h2><p class="sub" style="margin-bottom:0">Cómo le va a cada personaje, según de dónde salen las peleas.</p><div class="tabs">${T.map(t => `<button class="b" data-v="${t[0]}" aria-pressed="${v === t[0]}">${t[1]}</button>`).join('')}</div><div id="ren"><p class="sub">Cargando…</p></div></section></div>`, 'Rendimiento');
  $$('.tabs button').forEach(b => b.onclick = () => { REN.v = b.dataset.v; history.replaceState(null, '', '#rendimiento' + (REN.v === 'cpu' ? '' : '-' + REN.v)); rendimiento(); });
  try { await ({cpu:renCpu, jug:() => renJug('jug'), local:() => renJug('local'), smash:renSmash})[v](); } catch(e) { if(caja(v)) $('#ren').innerHTML = falla(e); }
}
const caja = v => REN.v === v && $('#ren');       // null si ya se cambio de pestana o de seccion
async function renCpu(){
  await torneos(); const total = await peleas(REN.de), c = caja('cpu'); if(!c) return;
  c.innerHTML = `<p class="sub" style="margin-top:0">${mil(total)} peleas de prueba en las que la computadora maneja a los dos. Mide lo bien que la CPU usa a cada personaje, no lo bueno que puede ser en tus manos. A varios se les ajustó la fuerza después de estas peleas.</p>
  <div class="filtros"><label class="c">Buscar<input type="search" id="q" placeholder="Nombre o serie" autocomplete="off"></label>${selClase()}${selSerie()}
  <label class="c">Peleas<select id="de"><option value="">Todas</option><option value="2026-12-25">Desde el 25 dic</option></select></label></div>
  <div class="fila" style="margin-bottom:14px"><button class="b s" id="mo"></button><span class="cuenta" style="margin:0" id="cu" aria-live="polite"></span></div><div id="res"></div>
  <details class="pan" style="margin-top:16px"><summary>Cómo se calcula el nivel</summary><p class="sub" style="margin-bottom:0">Puntaje = (victorias + 5) ÷ (peleas + 10) × 100. Así, ganar 2 de 2 no vale más que ganar 18 de 20. Con ese puntaje se ordenan los que tienen ${MINIMO} peleas o más: S es el 5 % de arriba, A el 15 % que sigue, B el 40 %, C el 25 % y D el 15 % final. Con menos de ${MINIMO} peleas no se les pone nivel.</p></details>`;
  for(const k of ['q','cl','se','de']) $('#' + k).value = REN[k];
  const COL = [['nom','Personaje'], ['niv','Nivel'], ['w','Ganó','n'], ['n','Peleas','n'], ['pun','Puntaje'], ['tit','Títulos','n no-cel'], ['fin','Finales','n no-cel']];
  const cab = x => `<a href="#p-${x.id}" title="${esc(x.nom)}: ganó ${x.w} de ${x.n}" aria-label="${esc(x.nom)}, ganó ${x.w} de ${x.n}">${retrato(x)}</a>`;
  const ver = () => {
    const L = P.filter(p => p.n && pasa(p, REN)), res = $('#res');
    $('#mo').textContent = REN.modo === 'niveles' ? 'Ver como tabla' : 'Ver por niveles';
    $('#cu').textContent = plural(L.length, 'personaje', 'personajes');
    if(!L.length){ res.innerHTML = '<p>Nadie coincide con esos filtros.</p>'; return; }
    if(REN.modo === 'niveles'){
      const de = n => L.filter(p => p.niv === n).sort((x, y) => y.pun - x.pun || y.n - x.n);
      res.innerHTML = ['S','A','B','C','D',''].map(n => { const a = de(n); return a.length ? `<div class="tier"><span class="niv ${n}">${n || '?'}</span><div><small>${n ? plural(a.length, 'personaje', 'personajes') : a.length + ' con menos de ' + MINIMO + ' peleas'}</small><p>${a.slice(0, 54).map(cab).join('')}</p>${a.length > 54 ? `<button class="b s" data-r="${n}" style="margin-top:8px">Mostrar los ${a.length}</button>` : ''}</div></div>` : ''; }).join('');
      $$('#res [data-r]').forEach(b => b.onclick = () => { b.previousElementSibling.innerHTML = de(b.dataset.r).map(cab).join(''); b.remove(); });
      return;
    }
    const v = p => REN.o === 'niv' ? (p.niv ? -p.lug : -9999) : p[REN.o];
    L.sort((a, b) => (REN.o === 'nom' ? a.nom.localeCompare(b.nom) : v(a) - v(b)) * REN.dir || b.pun - a.pun || b.n - a.n);
    res.innerHTML = `<div class="scroll"><table><thead><tr>${COL.map(c => `<th class="${c[2] || ''}" ${REN.o === c[0] ? `aria-sort="${REN.dir < 0 ? 'descending' : 'ascending'}"` : ''}><button data-o="${c[0]}">${c[1]}${REN.o === c[0] ? (REN.dir < 0 ? ' ↓' : ' ↑') : ''}</button></th>`).join('')}</tr></thead><tbody>${L.slice(0, REN.n).map(p => `<tr><td>${enlace(p.nom)}</td><td><span class="niv ${p.niv}">${p.niv || '?'}</span></td><td class="n">${p.w}</td><td class="n">${p.n}</td><td><span class="bar"><i style="width:${p.pun}%"></i></span>${p.pun.toFixed(0)}</td><td class="n no-cel">${p.tit || ''}</td><td class="n no-cel">${p.fin || ''}</td></tr>`).join('')}</tbody></table></div>${L.length > REN.n ? '<div class="mas"><button class="b" id="mas">Mostrar más</button></div>' : ''}`;
    $$('#res [data-o]').forEach(b => b.onclick = () => { REN.dir = REN.o === b.dataset.o ? -REN.dir : (b.dataset.o === 'nom' ? 1 : -1); REN.o = b.dataset.o; ver(); });
    if($('#mas')) $('#mas').onclick = () => { REN.n += 100; ver(); };
  };
  $('#q').oninput = $('#cl').onchange = $('#se').onchange = () => { Object.assign(REN, {q:$('#q').value, cl:$('#cl').value, se:$('#se').value, n:50}); ver(); };
  $('#de').onchange = () => { REN.de = $('#de').value; renCpu(); };
  $('#mo').onclick = () => { REN.modo = REN.modo === 'niveles' ? 'tabla' : 'niveles'; ver(); };
  ver();
}
const MIAS = {n:[], s:[]};         // partidas que el visitante abre desde su propio archivo
const nombres = a => (a || []).map(z => (z.name || z.char) + (z.forma ? ' (' + z.forma + ')' : '')).join(', ');
const deQuien = x => x.online ? 'linea' : x.tipo || (x.ia1 && x.ia2 ? 'cvc' : x.ia1 || x.ia2 ? 'jvc' : 'jvj');
async function renJug(v){
  const loc = v === 'local';
  await personajes(); const de = await pide(loc ? 'partidas_locales_publicas' : 'partidas_publicas'), c = caja(v); if(!c) return;
  const R = (loc ? de : de.map(x => ({...x, online:true}))).concat(MIAS.n).filter(x => loc ? ['jvj', 'jvc'].includes(deQuien(x)) : x.online).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))), d = {};
  R.forEach(r => [1, 2].forEach(s => (r['p' + s] || []).forEach(z => { const nb = z.name || z.char, n = nb + (z.forma ? ' (' + z.forma + ')' : ''), o = d[n] = d[n] || {n, nb, w:0, t:0}; o.t++; if(r.ganador === s) o.w++; })));
  const L = Object.values(d).sort((a, b) => b.t - a.t || b.w - a.w);
  const lado = (r, s) => `<div class="${r.ganador === s ? 'gan' : ''}">${esc(nombres(r['p' + s]))}${r.ganador === s ? ' ✓' : ''}${r['jugador' + s] ? `<br><small>${esc(r['jugador' + s])}</small>` : ''}</div>`;
  c.innerHTML = `<p class="sub" style="margin-top:0">${loc ? 'Dos personas en la misma computadora, o una persona contra la CPU.' : 'Peleas de gente real, en línea.'} Hay ${plural(R.length, 'registrada', 'registradas')}. Se suben solas al jugar${loc ? ', si dejas activado «Compartir mis partidas» en el lanzador' : ''}.</p>
  ${R.length ? R.slice(0, 40).map(r => `<div class="mt">${lado(r, 1)}<small>${loc ? (deQuien(r) === 'jvj' ? 'Jugador contra jugador' : 'Jugador contra CPU') + (r.jugador ? '<br>PC de ' + esc(r.jugador) : '') + '<br>' : ''}${fecha(r.fecha)}</small>${lado(r, 2)}</div>`).join('') : `<p>${loc ? 'Todavía nadie ha subido peleas de este tipo.' : 'Todavía no hay peleas.'}</p>`}
  ${L.length ? `<h3 style="margin:26px 0 10px">Personajes usados</h3><div class="scroll"><table><thead><tr><th>Personaje</th><th class="n">Ganó</th><th class="n">Peleas</th></tr></thead><tbody>${L.slice(0, 60).map(o => `<tr><td>${enlace(o.nb, o.n)}</td><td class="n">${o.w}</td><td class="n">${o.t}</td></tr>`).join('')}</tbody></table></div>` : ''}${misPartidas}`;
  ponArchivos();
}
async function renSmash(){
  await personajes(); const R = (await pide('smash_publicas')).concat(MIAS.s), pj = {}, ju = {}, c = caja('smash'); if(!c) return;
  R.forEach(r => (r.jugadores || []).filter(j => j.humano).forEach(j => { for(const [d, n] of [[pj, j.nombre || j.char], [ju, j.jugador]]){ if(!n) continue; const o = d[n] = d[n] || {n, t:0, w:0, d:0, k:0}; o.t++; if(j.gano) o.w++; o.d += j.dano || 0; o.k += j.kos || 0; } }));
  const tab = (d, t) => `<div class="scroll"><table><thead><tr><th>${t}</th><th class="n">Ganó</th><th class="n">Partidas</th><th class="n no-cel">Daño medio</th><th class="n">KO</th></tr></thead><tbody>${Object.values(d).sort((a, b) => b.t - a.t || b.w - a.w).map(o => `<tr><td>${t === 'Personaje' ? enlace(o.n) : esc(o.n)}</td><td class="n">${o.w}</td><td class="n">${o.t}</td><td class="n no-cel">${Math.round(o.d / o.t)}%</td><td class="n">${o.k}</td></tr>`).join('')}</tbody></table></div>`;
  c.innerHTML = `<p class="sub" style="margin-top:0">${plural(R.length, 'partida', 'partidas')} de Smash. Se suben solas al terminar. En las tablas solo cuentan los personajes que manejó una persona.</p>
  ${R.length ? `<div class="dos" style="margin-top:0"><div><h3 style="margin-bottom:10px">Personajes</h3>${tab(pj, 'Personaje')}</div><div><h3 style="margin:0 0 10px">Jugadores</h3>${tab(ju, 'Jugador')}</div></div>
  <h3 style="margin:26px 0 10px">Últimas partidas</h3>${R.slice(0, 20).map(r => `<div class="pan" style="margin-bottom:10px;padding:12px 16px"><small style="color:var(--mu)">${fecha(r.fecha)}${r.escenario ? ' · ' + esc(r.escenario) : ''}</small><br>${[...(r.jugadores || [])].sort((a, b) => a.lugar - b.lugar).map(x => `<span class="${x.gano ? 'gan' : ''}">${x.lugar ? x.lugar + '.º ' : ''}${esc(x.nombre || x.char)}${x.jugador ? ' (' + esc(x.jugador) + ')' : ''}</span>`).join(' · ')}</div>`).join('')}` : '<p>Todavía no hay partidas.</p>'}${misPartidas}`;
  ponArchivos();
}
const misPartidas = `<details class="pan" style="margin-top:22px"><summary>Ver mis propias partidas</summary><p class="sub">Elige <b>rf_partidas.jsonl</b> o <b>rf_smash.jsonl</b>, de la carpeta <b>save</b> del juego. Se quedan en tu navegador, no se suben.</p><input type="file" id="arch" aria-label="Archivo de partidas" multiple accept=".jsonl,.json,.txt"> <span id="arm" aria-live="polite"></span></details>`;
function ponArchivos(){
  $('#arch').onchange = async e => {
    const n = [], s = [];
    for(const f of e.target.files) for(const l of (await f.text()).split(/\r?\n/)){ try { const r = JSON.parse(l); if(Array.isArray(r.jugadores) && r.formato) s.push(r); else if(Array.isArray(r.p1) && Array.isArray(r.p2)) n.push(r); } catch(_) {} }
    if(!n.length && !s.length){ $('#arm').textContent = 'Ese archivo no tiene partidas del juego.'; return; }
    if(n.length) MIAS.n = n; if(s.length) MIAS.s = s;
    if(REN.v !== 'smash' && !n.length) REN.v = 'smash'; else if(n.length && REN.v !== 'jug') REN.v = n.some(x => x.online) && !n.some(x => !x.online && deQuien(x) !== 'cvc') ? 'jug' : s.length && REN.v === 'smash' ? 'smash' : 'local';
    rendimiento();
  };
}

/* ---------- torneos ---------- */
const RON = {64:'Treintaidosavos', 32:'Dieciseisavos', 16:'Octavos', 8:'Cuartos', 4:'Semifinal', 2:'Final'};
const llego = (t, p) => { const r = [...t.r].reverse().find(r => quien(r[1]) === p || quien(r[2]) === p); return !r ? '' : r[0] === 2 ? 'Subcampeón' : 'Llegó a ' + RON[r[0]].toLowerCase(); };
const tipo = t => { const g = t.j.find(z => z.c); return [t.online ? 'En línea' : '', t.m === 'Smash' ? 'Smash' : '', g ? 'Ganó ' + esc(g.j) : t.j.length ? 'Jugó ' + esc(t.j.map(z => z.j).join(', ')) : 'Solo CPU'].filter(Boolean).join(' · '); };
const marcador = r => r.length > 4 ? (r[3] === 1 ? r[4] + '–' + r[5] : r[5] + '–' + r[4]) : '';
async function listaTorneos(){
  await torneos();
  const top = P.filter(p => p.fin).sort((a, b) => b.tit - a.tit || b.fin - a.fin || a.nom.localeCompare(b.nom)).slice(0, 8);
  const comb = TOR.flatMap(t => t.r.filter(r => r[8]).map(r => ({t, r}))).sort((a, b) => b.r[8] - a.r[8]).slice(0, 5);
  const cerr = TOR.filter(t => { const f = t.r[t.r.length-1]; return f.length > 4 && Math.abs(f[4] - f[5]) === 1; });
  pinta(`<div class="w"><section class="uno"><h2>Torneos</h2><p class="sub">Torneos completos jugados en Rift Fighters. Abre uno para ver a sus participantes, la llave y el camino del campeón.</p>
  <div class="fila" style="margin-bottom:16px"><label class="c">Tamaño<select id="ta"><option value="">Todos</option>${[...new Set(TOR.map(t => t.n))].sort((a, b) => b - a).map(n => `<option value="${n}">${n} lugares</option>`).join('')}</select></label><label class="c">Quién jugó<select id="ti"><option value="">Todos</option><option value="j">Con jugadores</option><option value="o">En línea</option><option value="c">Solo CPU</option></select></label><label class="c" style="flex:1;max-width:340px">Buscar participante<input type="search" id="q" placeholder="Personaje o jugador" autocomplete="off"></label></div>
  <p class="cuenta" id="cu" aria-live="polite"></p><div class="tor" id="tor"></div></section>
  <section class="dos"><div><h2 class="m">Quién tiene más títulos</h2><div class="scroll" style="margin-top:12px"><table><thead><tr><th>Personaje</th><th class="n">Títulos</th><th class="n">Finales</th></tr></thead><tbody>${top.map(p => `<tr><td>${enlace(p.nom)}</td><td class="n">${p.tit}</td><td class="n">${p.fin}</td></tr>`).join('')}</tbody></table></div></div>
  <div><h2 class="m">Récords</h2><div class="pan" style="margin-top:12px"><h3>Combos más largos</h3>${comb.map(x => `<a class="riv" href="#t-${x.t.id}">${retrato(quien(x.r[x.r[3]]))}<b>${esc(x.r[x.r[3]])}</b><span>${x.r[8]} golpes</span></a>`).join('')}</div>
  ${cerr.length ? `<div class="pan"><h3>Finales más cerradas</h3>${cerr.slice(0, 5).map(t => `<a class="riv" href="#t-${t.id}">${retrato(quien(t.c))}<b>${esc(t.c)}</b><span>${marcador(t.r[t.r.length-1])}</span></a>`).join('')}</div>` : ''}<p class="sub" style="font-size:14px">De los torneos más antiguos solo se guardó el detalle de semifinales y finales.</p></div></section></div>`, 'Torneos');
  const ver = () => { const q = llano($('#q').value).trim(), n = +$('#ta').value, k = $('#ti').value;
    const L = TOR.filter(t => (!n || t.n === n) && (!k || (k === 'j' ? t.j.length : k === 'o' ? t.online : !t.j.length)) && (!q || t.j.some(z => llano(z.j).includes(q)) || t.r.some(r => llano(r[1]).includes(q) || llano(r[2]).includes(q))));
    $('#cu').textContent = plural(L.length, 'torneo', 'torneos');
    $('#tor').innerHTML = L.map(t => `<a class="tc" href="#t-${t.id}">${retrato(quien(t.c), '')}<span><small>${fecha(t.f)}, ${hora(t.f)}</small><b>${esc(t.c)}</b><small>Campeón de ${t.n} · final contra ${esc(t.sub)}</small><small>${tipo(t)}</small></span></a>`).join('') || '<p>Ningún torneo coincide.</p>'; };
  $('#q').oninput = $('#ta').onchange = $('#ti').onchange = ver; ver();
}
async function torneo(id){
  await torneos(); const t = TOR.find(x => x.id === id); if(!t) return listaTorneos();
  const K = [64, 32, 16, 8, 4, 2].filter(k => t.r.some(r => r[0] === k)), p = quien(t.c), fin = t.r[t.r.length-1];
  // de la final hacia atras: la pelea j sale de las peleas 2j y 2j+1 de la ronda anterior
  const camino = []; let j = 0; [...K].reverse().forEach(k => { const r = t.r.filter(r => r[0] === k)[j]; camino.unshift(r); j = j * 2 + r[3] - 1; });
  const cel = (r, s) => { const n = r[s]; if(!n) return '<a><span class="mini"></span><span>Pase libre</span></a>'; const q = quien(n), g = r[3] === s; return `<a class="${g ? 'g' : ''}" data-n="${esc(n)}" title="${esc(n)}" href="${q ? '#p-' + q.id : '#t-' + id}">${retrato(q)}<span>${esc(n)}</span>${r.length > 4 ? `<b>${r[3+s]}</b>` : ''}${g ? '<i style="font-style:normal" aria-label="ganó">✓</i>' : ''}</a>`; };
  const ini = t.r.filter(r => r[0] === K[0]).flatMap(r => [r[1], r[2]]).filter(Boolean);
  const verR = K[K.length > 3 ? K.length - 3 : 0];
  pinta(`<div class="w"><a class="volver" href="#torneos">← Torneos</a>
  <div class="fic"><div class="r">${retrato(p, '')}</div><div><small style="color:var(--mu)">Torneo del ${fecha(t.f)}, ${hora(t.f)}</small><h1>${p ? `<a href="#p-${p.id}" style="color:inherit;text-decoration:none">${esc(t.c)}</a>` : esc(t.c)}</h1><p style="margin:4px 0 0"><b class="gan">Campeón</b> · ${tipo(t)}</p>
    <div class="d"><div><b>${t.n}</b><span>lugares</span></div><div><b>${t.r.filter(r => r[1] && r[2]).length}</b><span>peleas</span></div><div><b style="font-size:20px">${esc(t.sub)}</b><span>subcampeón${fin.length > 4 ? ', final ' + marcador(fin) : ''}</span></div></div></div></div>
  <section><h2 class="m">Camino del campeón</h2><div class="scroll" style="margin-top:12px"><table><thead><tr><th>Ronda</th><th>Le ganó a</th><th>Rondas</th></tr></thead><tbody>${camino.map(r => `<tr><td>${RON[r[0]]}</td><td>${r[3-r[3]] ? enlace(r[3-r[3]]) : 'Pase libre'}</td><td>${marcador(r)}</td></tr>`).join('')}</tbody></table></div></section>
  <section><h2 class="m">Llave</h2><p class="sub no-cel" style="margin-bottom:8px">Pasa el cursor sobre un personaje para seguir su recorrido.</p>
  <div class="solo-cel"><div class="tabs" id="rs">${K.map(k => `<button class="b s" data-k="${k}" aria-pressed="${k === verR}">${RON[k]}</button>`).join('')}</div></div>
  <div class="ll" id="ll">${K.map(k => `<div data-k="${k}" class="${k === verR ? 'ver' : ''}"><h4>${RON[k]}</h4><section>${t.r.filter(r => r[0] === k).map(r => `<div class="pe">${cel(r, 1)}${cel(r, 2)}</div>`).join('')}</section></div>`).join('')}</div></section>
  ${t.j.length ? `<section><h2 class="m">Jugadores</h2><div class="part">${t.j.map(z => { const q = quien(z.n); return `<a class="riv" ${q ? `href="#p-${q.id}"` : ''}>${retrato(q)}<b>${esc(z.j)}</b><span>${esc(z.n)}${z.c ? ' · campeón' : ''}</span></a>`; }).join('')}</div></section>` : ''}
  <section><h2 class="m">Participantes</h2><div class="part">${orden(ini).map(n => { const q = quien(n); return `<a class="riv" ${q ? `href="#p-${q.id}"` : ''}>${retrato(q)}<b>${esc(n)}</b></a>`; }).join('')}</div></section></div>`, 'Torneo: ' + t.c);
  $$('#rs button').forEach(b => b.onclick = () => { $$('#rs button').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#ll>div').forEach(d => d.classList.toggle('ver', d.dataset.k === b.dataset.k)); });
  const L = $('#ll'), marca = e => { const a = e.type !== 'mouseleave' && e.target.closest('a[data-n]'); $$('a[data-n]', L).forEach(x => x.classList.toggle('sel', !!a && x.dataset.n === a.dataset.n)); };
  for(const ev of ['mouseover','mouseleave','focusin']) L.addEventListener(ev, marca);
}

/* ---------- escenarios ---------- */
const ESC = {q:'', n:24, y:0}, QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
async function escenarios(){
  const T = (await trae('escenarios.json')).map(a => ({id:a[0], nom:a[1], au:a[2], mov:a[3], bus:llano(a[1] + ' ' + a[2])}));
  pinta(`<div class="w"><section class="uno"><h2>Escenarios</h2><p class="sub" style="margin-bottom:0">El arte de cada lugar donde se pelea, con su movimiento. Toca uno para verlo en grande.</p>
  <div class="filtros fe"><label class="c">Buscar<input type="search" id="q" placeholder="Ej.: castillo, noche, templo" autocomplete="off"></label><button class="b" id="azar">Al azar</button></div>
  <p class="cuenta" id="cu" aria-live="polite"></p><div class="esr" id="rej"></div><div class="mas"><button class="b" id="mas">Mostrar más</button></div></section></div>
  <dialog class="ver" id="ver" aria-labelledby="vn"><img id="vi" alt="" width="1280" height="720"><div class="pv"><div><b id="vn"></b><small id="va"></small></div><div class="fila"><button class="b s" id="ant">Anterior</button><button class="b s" id="sig">Siguiente</button><button class="b s p" id="cer">Cerrar</button></div></div></dialog>`, 'Escenarios');
  let L = [], k = 0; const D = $('#ver');
  // solo se mueven los que estan a la vista
  const ojo = new IntersectionObserver(v => v.forEach(x => { const i = x.target, a = i.dataset.a; if(a) i.src = 'esc/' + a + (x.isIntersecting ? '' : 'm') + '.webp'; }), {threshold:.6});
  const carta = (e, i) => `<button class="es" data-i="${i}"><img src="esc/${e.id}m.webp" ${e.mov && !QUIETO ? `data-a="${e.id}"` : ''} alt="" width="640" height="360" loading="lazy" decoding="async"><b>${esc(e.nom)}</b></button>`;
  const pon = (a, b) => { const r = $('#rej'); r.insertAdjacentHTML('beforeend', L.slice(a, b).map((e, i) => carta(e, a + i)).join('')); $$('img[data-a]', r).slice(0).forEach(i => ojo.observe(i)); $('#mas').style.display = L.length <= b ? 'none' : ''; };
  const ver = () => { const w = palabras(ESC.q); L = T.filter(e => w.every(x => e.bus.includes(x))); ojo.disconnect(); $('#cu').textContent = plural(L.length, 'escenario', 'escenarios'); $('#rej').innerHTML = L.length ? '' : '<p>Ninguno coincide. Prueba con otra palabra.</p>'; pon(0, ESC.n); };
  const abre = i => { k = (i + L.length) % L.length; const e = L[k]; $('#vi').src = 'esc/' + e.id + '.webp'; $('#vi').alt = 'Escenario ' + e.nom; $('#vn').textContent = e.nom; $('#va').textContent = e.au ? 'Autor: ' + e.au : ''; if(!D.open) D.showModal(); };
  $('#q').value = ESC.q; $('#q').oninput = () => { ESC.q = $('#q').value; ESC.n = 24; ver(); };
  $('#mas').onclick = () => { const a = ESC.n; ESC.n += 24; pon(a, ESC.n); };
  $('#rej').onclick = e => { const b = e.target.closest('.es'); if(b) abre(+b.dataset.i); };
  $('#azar').onclick = () => { if(L.length) abre(Math.random() * L.length | 0); };
  $('#ant').onclick = () => abre(k - 1); $('#sig').onclick = () => abre(k + 1); $('#cer').onclick = () => D.close();
  D.onclick = e => { if(e.target === D) D.close(); }; D.onkeydown = e => { if(e.key === 'ArrowLeft') abre(k - 1); if(e.key === 'ArrowRight') abre(k + 1); };
  ver(); return ESC.y;
}

/* ---------- novedades ---------- */
let VER = null;
async function versiones(){
  if(VER) return VER;
  try { const g = JSON.parse(sessionStorage.getItem('rf_ver')); if(g && Date.now() - g.t < 6e5) return VER = g.v; } catch(_) {}
  const r = await fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=12'); if(!r.ok) throw Error('GitHub respondió ' + r.status);
  VER = (await r.json()).filter(x => !x.draft).map(({tag_name, published_at, body}) => ({tag_name, published_at, body}));
  try { sessionStorage.setItem('rf_ver', JSON.stringify({t:Date.now(), v:VER})); } catch(_) {}
  return VER;
}
function notas(md){
  let h = '', ul = false; const li = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<b>$1</b>');
  for(const l of String(md || '').split(/\r?\n/)){
    const m = l.match(/^\s*[-*] (.+)/); if(!m && ul){ h += '</ul>'; ul = false; }
    if(m){ if(!ul){ h += '<ul>'; ul = true; } h += '<li>' + li(m[1]) + '</li>'; }
    else if(/^# /.test(l)) continue;
    else if(/^#+ /.test(l)) h += '<h4>' + li(l.replace(/^#+ /, '')) + '</h4>';
    else if(l.trim()) h += '<p>' + li(l) + '</p>';
  }
  return h + (ul ? '</ul>' : '');
}
async function novedades(){
  pinta(`<div class="w"><section class="uno"><div class="cab"><h2>Novedades</h2><a class="b p s" href="${BAJAR}">Descargar la última</a></div><div id="nv" style="margin-top:18px"><p class="sub">Cargando…</p></div></section></div>`, 'Novedades');
  try { const v = await versiones(), c = $('#nv'); if(c) c.innerHTML = v.map((x, i) => `<details class="pan nota" ${i < 2 ? 'open' : ''}><summary><b>${esc(x.tag_name)}</b> <span>${fecha(x.published_at)}</span></summary>${notas((x.body || '').replace(/^> ## [\s\S]*?\n---\s*/, ''))}</details>`).join(''); }
  catch(e) { const c = $('#nv'); if(c) c.innerHTML = `<div class="av"><b>No se pudieron cargar las notas.</b> Míralas en <a href="https://github.com/${REPO}/releases">GitHub</a>.</div>`; }
}

/* ---------- rutas ---------- */
let antes = '', ocupada = false, otra = false;
async function ruta(){
  if(ocupada){ otra = true; return; }
  ocupada = true;
  let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch(_) {} h = h || 'inicio';
  // direcciones de la pagina anterior
  if(/^normal/.test(h)) h = /-jv/.test(h) ? 'rendimiento-jug' : 'rendimiento'; else if(/^smash/.test(h)) h = 'rendimiento-smash'; else if(/^torneo(-|$)/.test(h)) h = 'torneos';
  const m = h.match(/^rendimiento(?:-(local|jug|smash))?$/); if(m) REN.v = m[1] || 'cpu';
  const sec = h.startsWith('p-') ? 'personajes' : h.startsWith('t-') ? 'torneos' : m ? 'rendimiento' : h;
  $$('nav a').forEach(a => a.getAttribute('href') === '#' + sec ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  let y = 0; antes = '';
  try {
    if(h.startsWith('p-')) await ficha(h.slice(2)); else if(h.startsWith('t-')) await torneo(h.slice(2));
    else if(m) await rendimiento(); else await ({personajes:async () => { y = await catalogo(); }, escenarios:async () => { y = await escenarios(); }, torneos:listaTorneos, novedades}[h] || inicio)();
  } catch(e) { pinta(`<div class="w"><section class="uno">${falla(e)}</section></div>`); }
  ocupada = false; if(otra){ otra = false; return ruta(); }
  scrollTo({top:y, behavior:'instant'}); antes = h;
}
addEventListener('scroll', () => { if(antes === 'escenarios' && location.hash === '#escenarios') ESC.y = scrollY; if(antes === 'personajes' && location.hash === '#personajes') CAT.y = scrollY; }, {passive:true});
addEventListener('hashchange', ruta); ruta();
