"""Arma productos.json a partir de los formularios (issues) abiertos del repositorio.

Un formulario abierto = una prenda publicada. Cada ejecución rearma todo el
catálogo, así que no importa si se agregan varias prendas seguidas.
"""
import hashlib, html, io, json, os, re, sys, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FOTOS = RAIZ / "fotos"
CONFIABLES = {"OWNER", "MEMBER", "COLLABORATOR"}
CAMPOS = ["Nombre", "Precio", "Tipo", "Tallas", "Fotos", "Colores", "Medidas", "Descripción", "Estado"]
URL_FOTO = re.compile(r"https://(?:github\.com/user-attachments/assets/[\w-]+|user-images\.githubusercontent\.com/[\w./%-]+)")


class Problema(Exception):
    """Algo que la persona puede corregir en el formulario."""


def leer_campos(cuerpo):
    partes = re.split(r"^### (%s)[ \t]*$" % "|".join(CAMPOS), (cuerpo or "").replace("\r", ""), flags=re.M)
    campos = {k: v.strip() for k, v in zip(partes[1::2], partes[2::2])}
    return {k: "" if v == "_No response_" else v for k, v in campos.items()}


def lista(texto):
    return list(dict.fromkeys(x.strip() for x in re.split(r"[,;\n]", texto) if x.strip()))


def leer_precio(texto):
    limpio = re.sub(r"[\s$]", "", texto)
    if not re.fullmatch(r"\d+|\d{1,3}([.,]\d{3})+", limpio) or int(re.sub(r"\D", "", limpio)) == 0:
        raise Problema(f"No entendí el precio «{texto}». Escribe solo el número, por ejemplo 24.990.")
    return int(re.sub(r"\D", "", limpio))


def leer_medidas(texto):
    salida = {}
    for linea in filter(str.strip, texto.splitlines()):
        talla, sep, resto = linea.partition(":")
        if not sep or not resto.strip():
            raise Problema(f"No entendí la medida «{linea.strip()}». Usa el formato 50: busto 116, cintura 104.")
        salida[re.sub(r"(?i)^\s*talla\s+", "", talla).strip(" -*")] = resto.strip()
    return salida


def bajar_foto(url):
    from PIL import Image, ImageOps
    nombre = hashlib.sha256(url.encode()).hexdigest()[:16] + ".jpg"
    destino = FOTOS / nombre
    if not destino.exists():
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                datos = r.read(30_000_000)
            # Se guarda de nuevo: queda liviana, derecha y sin la ubicación del celular.
            img = ImageOps.exif_transpose(Image.open(io.BytesIO(datos)))
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
                fondo = Image.new("RGBA", img.size, "white")
                img = Image.alpha_composite(fondo, img)
            img = img.convert("RGB")
            img.thumbnail((1200, 1500))
            img.save(destino, "JPEG", quality=82, optimize=True, progressive=True)
        except Exception as e:
            print(f"Foto {url}: {e!r}", file=sys.stderr)
            raise Problema("No pude abrir una de las fotos. Súbela de nuevo en formato JPG o PNG.")
    return f"fotos/{nombre}"


def leer_prenda(issue, foto=bajar_foto):
    c = leer_campos(issue["body"])
    for campo in ("Nombre", "Precio", "Tallas"):
        if not c.get(campo):
            raise Problema(f"Falta completar «{campo}».")
    urls = list(dict.fromkeys(URL_FOTO.findall(html.unescape(c.get("Fotos", "")))))
    if not urls:
        raise Problema("No encontré ninguna foto. Adjúntala en el cuadro «Fotos» y espera a que termine de subir antes de guardar.")
    return {
        "id": issue["number"],
        "nombre": c["Nombre"],
        "precio": leer_precio(c["Precio"]),
        "tipo": c.get("Tipo") or "Otros",
        "tallas": lista(c["Tallas"]),
        "colores": lista(c.get("Colores", "")),
        "medidas": leer_medidas(c.get("Medidas", "")),
        "descripcion": c.get("Descripción", ""),
        "agotada": c.get("Estado", "").lower().startswith("agotad"),
        "fotos": [foto(u) for u in urls],
    }


def api(ruta, datos=None):
    pedido = urllib.request.Request(
        f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/{ruta}",
        data=json.dumps(datos).encode() if datos else None,
        headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(pedido, timeout=60) as r:
        return json.load(r)


def es_prenda(i):
    return ("pull_request" not in i and i["author_association"] in CONFIABLES
            and "Nombre" in leer_campos(i["body"]))


def armar(issues, anterior, foto=bajar_foto):
    """Devuelve (catálogo, problemas por número de formulario)."""
    prendas = [i for i in issues if es_prenda(i)]
    if not prendas:  # todavía no se agrega ninguna: se muestran los ejemplos
        return json.loads((RAIZ / "ejemplos.json").read_text("utf-8")), {}
    previas = {} if anterior.get("ejemplo") else {p["id"]: p for p in anterior.get("prendas", [])}
    salida, problemas = [], {}
    for i in sorted((i for i in prendas if i["state"] == "open"), key=lambda i: -i["number"]):
        try:
            salida.append(leer_prenda(i, foto))
        except Problema as e:
            problemas[i["number"]] = str(e)
            if i["number"] in previas:  # se mantiene la última versión buena
                salida.append(previas[i["number"]])
    return {"ejemplo": False, "prendas": salida}, problemas


def main():
    issues, pagina = [], 1
    while True:
        lote = api(f"issues?state=all&per_page=100&page={pagina}")
        issues += lote
        if len(lote) < 100:
            break
        pagina += 1
    archivo = RAIZ / "productos.json"
    anterior = json.loads(archivo.read_text("utf-8")) if archivo.exists() else {}
    catalogo, problemas = armar(issues, anterior)
    archivo.write_text(json.dumps(catalogo, ensure_ascii=False, indent=2) + "\n", "utf-8")

    usadas = {f for p in catalogo["prendas"] for f in p["fotos"]}
    for f in FOTOS.glob("*.jpg"):
        # Solo las fotos que bajó este script (nombre de 16 caracteres); no toca el logo ni el banner.
        if re.fullmatch(r"[0-9a-f]{16}", f.stem) and f"fotos/{f.name}" not in usadas:
            f.unlink()

    print(f"{len(catalogo['prendas'])} prendas, {len(problemas)} con problemas")
    evento = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text("utf-8"))
    numero = evento.get("issue", {}).get("number")
    if numero in problemas:
        api(f"issues/{numero}/comments", {"body": f"Esta prenda no se actualizó en la página. {problemas[numero]}\n\nPara corregirla, edita el formulario de arriba."})
    elif numero and evento.get("action") == "opened":
        api(f"issues/{numero}/comments", {"body": "Prenda agregada. Aparece en la página en un par de minutos.\n\n- **Cambiar precio, tallas o marcarla «Agotada»:** edita el formulario de arriba.\n- **Sacarla de la página:** cierra este formulario. Si lo reabres, vuelve."})


if __name__ == "__main__":
    main()
