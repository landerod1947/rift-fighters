# Rift Fighters

Juego de peleas gratuito hecho por fans, basado en Ikemen GO (con rollback). Cientos de personajes, escenarios animados, Modo Smash para hasta 4 jugadores y partidas online.

## Cómo jugar

1. Descarga el lanzador (siempre la versión más nueva): **[RiftFighters.exe](https://github.com/landerod1947/rift-fighters/releases/latest/download/RiftFighters.exe)**
2. Ponlo en una carpeta vacía con **70 GB libres**.
3. Ábrelo y presiona **INSTALAR**. La primera descarga es de unos 49 GB.
4. Cuando termine, presiona **JUGAR**. Las próximas versiones se actualizan solas desde el mismo lanzador.

Solo funciona en Windows.

**Página del juego** (personajes, torneos y novedades): https://landerod1947.github.io/rift-fighters/web/

> Los enlaces de versiones anteriores ya no sirven para instalar. Usa siempre el de arriba.

## Comunidad

¿Dudas, bugs, ganas de jugar online? Únete al Discord:
**https://discord.gg/QrTWFFzZdZ**

- #descarga: la versión más reciente
- #reportes-de-bugs y #sugerencias
- #clips: comparte tus mejores momentos

---

## Para desarrolladores

Este repositorio guarda las **herramientas** del juego. Los archivos del juego se publican como paquetes en **Releases** (no van dentro del repositorio porque pesan varios GB).

## Carpetas
- `launcher/` - lanzador (Go, sin librerias externas). Revisa actualizaciones, verifica los archivos
  con SHA-256, descarga solo lo que cambio y abre el juego. Tambien trae el comando `publicar`.
- `web/` - pagina de estadisticas (winrate y pickrate por personaje, quien mainea a cada uno).
  Por ahora lee los archivos `save/rf_partidas.jsonl` que genera el juego.

## Compilar el lanzador
```
cd launcher
GOOS=windows GOARCH=amd64 go build -ldflags "-H windowsgui -s -w" -o RiftFighters.exe .
GOOS=windows GOARCH=amd64 go build -ldflags "-s -w" -o RiftFighters_publicar.exe .   (version de consola para publicar)
GOOS=darwin  GOARCH=arm64 go build -o RiftFighters_mac .
GOOS=linux   GOARCH=amd64 go build -o RiftFighters_linux .
```



## Licencias
El motor Ikemen GO es MIT (ver License.txt del juego). Los recursos de Elecbyte son CC BY-NC (no comercial).
Ver `RF_LICENCIAS.txt` en la carpeta del juego.
