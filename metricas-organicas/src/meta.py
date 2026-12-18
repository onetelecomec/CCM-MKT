"""Métricas orgánicas de Facebook e Instagram (API Graph de Meta)."""
from __future__ import annotations

import logging
import os
import time
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import requests

log = logging.getLogger(__name__)

ERRORES_DE_LIMITE = {4, 17, 32, 613, 80001, 80002}


class ErrorMeta(Exception):
    def __init__(self, mensaje: str, codigo: int | None = None):
        super().__init__(mensaje)
        self.codigo = codigo


class Meta:
    def __init__(self, cfg: dict, tz: str, token: str | None = None):
        self.cfg = cfg
        self.tz = ZoneInfo(tz)
        self.token_usuario = token or os.environ["META_ACCESS_TOKEN"]
        self.base = f"https://graph.facebook.com/{cfg.get('api_version', 'v23.0')}"
        self.sesion = requests.Session()

    # ---------- llamadas ----------
    def _get(self, ruta: str, token: str, **params) -> dict:
        params["access_token"] = token
        url = ruta if ruta.startswith("http") else f"{self.base}/{ruta}"
        for intento in range(6):
            r = self.sesion.get(url, params=params if not ruta.startswith("http") else None, timeout=60)
            datos = r.json()
            if "error" not in datos:
                return datos
            err = datos["error"]
            codigo = err.get("code")
            if codigo in ERRORES_DE_LIMITE and intento < 5:
                espera = 120 * (intento + 1)
                log.warning("Meta pide bajar el ritmo (código %s); espero %d s", codigo, espera)
                time.sleep(espera)
                continue
            raise ErrorMeta(err.get("message", str(err)), codigo)
        raise ErrorMeta("Demasiados reintentos")

    def _paginas(self) -> list[dict]:
        salida = []
        for p in self.cfg["pages"]:
            info = self._get(
                p["page_id"], self.token_usuario,
                fields="name,access_token,followers_count,fan_count,"
                       "instagram_business_account{id,username,followers_count,media_count}",
            )
            salida.append(info)
        return salida

    def _ts(self, d: date) -> int:
        return int(datetime(d.year, d.month, d.day, tzinfo=self.tz).timestamp())

    # ---------- Facebook ----------
    def facebook_diario(self, pagina: dict, desde: date, hasta: date) -> list[dict]:
        token = pagina["access_token"]
        filas: dict[str, dict] = {}
        for metrica in self.cfg["facebook_metrics"]:
            inicio = desde
            while inicio <= hasta:
                fin = min(inicio + timedelta(days=89), hasta)
                try:
                    datos = self._get(
                        f"{pagina['id']}/insights/{metrica}", token, period="day",
                        since=self._ts(inicio), until=self._ts(fin + timedelta(days=1)),
                    )
                except ErrorMeta as e:
                    log.warning("Facebook: métrica %s no disponible (%s). La salto.", metrica, e)
                    break
                for serie in datos.get("data", []):
                    for v in serie.get("values", []):
                        # end_time es la medianoche (hora de la página) que cierra el día:
                        # el dato corresponde al día anterior a esa fecha
                        dia = (date.fromisoformat(v["end_time"][:10]) - timedelta(days=1)).isoformat()
                        fila = filas.setdefault(dia, {"fecha": dia, "pagina_id": pagina["id"], "pagina": pagina["name"]})
                        _poner(fila, metrica, v.get("value"))
                inicio = fin + timedelta(days=1)
        return [f for f in filas.values() if desde.isoformat() <= f["fecha"] <= hasta.isoformat()]

    def facebook_posts(self, pagina: dict, desde: date) -> list[dict]:
        token = pagina["access_token"]
        campos = ("id,message,created_time,permalink_url,status_type,shares,"
                  "reactions.summary(true).limit(0),comments.summary(true).limit(0)")
        filas = []
        datos = self._get(f"{pagina['id']}/published_posts", token, fields=campos, limit=100,
                          since=self._ts(desde))
        hoy = date.today().isoformat()
        while True:
            for p in datos.get("data", []):
                filas.append({
                    "post_id": p["id"],
                    "pagina": pagina["name"],
                    "fecha": p["created_time"][:10],
                    "tipo": p.get("status_type", ""),
                    "texto": (p.get("message") or "")[:300],
                    "link": p.get("permalink_url", ""),
                    "reacciones": p.get("reactions", {}).get("summary", {}).get("total_count", 0),
                    "comentarios": p.get("comments", {}).get("summary", {}).get("total_count", 0),
                    "compartidos": p.get("shares", {}).get("count", 0),
                    "actualizado": hoy,
                })
            siguiente = datos.get("paging", {}).get("next")
            if not siguiente:
                break
            datos = self._get(siguiente, token)
        return filas

    # ---------- Instagram ----------
    def instagram_diario(self, pagina: dict, desde: date, hasta: date) -> list[dict]:
        ig = pagina.get("instagram_business_account")
        if not ig:
            return []
        token = pagina["access_token"]
        metricas = self.cfg["instagram_metrics"]
        filas = []
        dia = desde
        while dia <= hasta:
            fila = {"fecha": dia.isoformat(), "ig_id": ig["id"], "usuario": ig.get("username", "")}
            params = dict(period="day", metric_type="total_value",
                          since=self._ts(dia), until=self._ts(dia + timedelta(days=1)))
            try:
                datos = self._get(f"{ig['id']}/insights", token, metric=",".join(metricas), **params)
                resultados = datos.get("data", [])
            except ErrorMeta:
                # alguna métrica falló: las pido una por una para no perder las demás
                resultados = []
                for m in metricas:
                    try:
                        resultados += self._get(f"{ig['id']}/insights", token, metric=m, **params).get("data", [])
                    except ErrorMeta as e:
                        log.debug("Instagram %s %s: %s", dia, m, e)
            for r in resultados:
                fila[r["name"]] = r.get("total_value", {}).get("value")
            filas.append(fila)
            dia += timedelta(days=1)
        return filas

    def instagram_posts(self, pagina: dict, desde: date) -> list[dict]:
        ig = pagina.get("instagram_business_account")
        if not ig:
            return []
        token = pagina["access_token"]
        metricas = self.cfg["instagram_post_metrics"]
        campos = "id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count"
        datos = self._get(f"{ig['id']}/media", token, fields=campos, limit=100)
        hoy = date.today().isoformat()
        filas = []
        while True:
            seguir = True
            for m in datos.get("data", []):
                if m["timestamp"][:10] < desde.isoformat():
                    seguir = False
                    break
                fila = {
                    "post_id": m["id"],
                    "usuario": ig.get("username", ""),
                    "fecha": m["timestamp"][:10],
                    "formato": m.get("media_product_type") or m.get("media_type"),
                    "tipo_medio": m.get("media_type"),
                    "texto": (m.get("caption") or "")[:300],
                    "link": m.get("permalink", ""),
                    "actualizado": hoy,
                }
                fila.update(self._insights_post(m["id"], token, metricas))
                filas.append(fila)
            siguiente = datos.get("paging", {}).get("next")
            if not seguir or not siguiente:
                break
            datos = self._get(siguiente, token)
        return filas

    def _insights_post(self, media_id: str, token: str, metricas: list[str]) -> dict:
        try:
            datos = self._get(f"{media_id}/insights", token, metric=",".join(metricas)).get("data", [])
        except ErrorMeta:
            datos = []
            for m in metricas:
                try:
                    datos += self._get(f"{media_id}/insights", token, metric=m).get("data", [])
                except ErrorMeta:
                    pass
        salida = {}
        for d in datos:
            valores = d.get("values") or [{}]
            salida[d["name"]] = d.get("total_value", {}).get("value", valores[0].get("value"))
        return salida

    # ---------- todo junto ----------
    def recolectar(self, desde: date, hasta: date, desde_posts: date) -> dict[str, list[dict]]:
        tablas = {k: [] for k in ("facebook_diario", "facebook_posts", "instagram_diario",
                                  "instagram_posts", "seguidores")}
        hoy = date.today().isoformat()
        self.errores: list[str] = []

        def intentar(nombre: str, fn, *args):
            # Si una parte falla (p. ej. falta un permiso), las demás siguen
            try:
                tablas[nombre] += fn(*args)
            except ErrorMeta as e:
                log.error("Meta %s falló: %s", nombre, e)
                self.errores.append(f"{nombre}: {e}")

        for p in self._paginas():
            log.info("Meta: página %s", p["name"])
            intentar("facebook_diario", self.facebook_diario, p, desde, hasta)
            intentar("facebook_posts", self.facebook_posts, p, desde_posts)
            tablas["seguidores"].append({
                "fecha": hoy, "plataforma": "facebook", "cuenta": p["name"],
                "seguidores": p.get("followers_count", p.get("fan_count")), "publicaciones": "",
            })
            ig = p.get("instagram_business_account")
            if ig:
                log.info("Meta: Instagram @%s", ig.get("username"))
                intentar("instagram_diario", self.instagram_diario, p, desde, hasta)
                intentar("instagram_posts", self.instagram_posts, p, desde_posts)
                tablas["seguidores"].append({
                    "fecha": hoy, "plataforma": "instagram", "cuenta": ig.get("username", ""),
                    "seguidores": ig.get("followers_count"), "publicaciones": ig.get("media_count"),
                })
        return tablas


def _poner(fila: dict, metrica: str, valor) -> None:
    """Algunas métricas vienen desglosadas (dict); las aplano en columnas."""
    if isinstance(valor, dict):
        for k, v in valor.items():
            fila[f"{metrica}.{k}"] = v
    else:
        fila[metrica] = valor
