"""Métricas orgánicas de Threads (API de Threads de Meta)."""
from __future__ import annotations

import logging
import os
import time
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import requests

from src.tokens import guardar_secret

log = logging.getLogger(__name__)
BASE = "https://graph.threads.net/v1.0"
# La API de Threads no da estadísticas anteriores a esta fecha
MINIMO = date(2024, 4, 13)


class ErrorThreads(Exception):
    pass


class Threads:
    def __init__(self, cfg: dict, tz: str):
        self.cfg = cfg
        self.tz = ZoneInfo(tz)
        self.token = os.environ["THREADS_TOKEN"]
        self.s = requests.Session()
        self._renovar()

    def _renovar(self):
        """El token dura 60 días; se renueva en cada corrida y se guarda el nuevo."""
        r = self.s.get("https://graph.threads.net/refresh_access_token",
                       params={"grant_type": "th_refresh_token", "access_token": self.token}, timeout=60)
        d = r.json()
        if "access_token" in d:
            self.token = d["access_token"]
            guardar_secret("THREADS_TOKEN", self.token)
        else:
            log.warning("Threads: no se renovó el token (%s). Sigo con el actual.",
                        d.get("error", {}).get("message", d))

    def _get(self, ruta: str, **params) -> dict:
        params["access_token"] = self.token
        url = ruta if ruta.startswith("http") else f"{BASE}/{ruta}"
        for intento in range(5):
            r = self.s.get(url, params=None if ruta.startswith("http") else params, timeout=60)
            d = r.json()
            if "error" not in d:
                return d
            err = d["error"]
            if err.get("code") in (4, 17, 32, 613) and intento < 4:
                time.sleep(120 * (intento + 1))
                continue
            raise ErrorThreads(err.get("message", str(err)))
        raise ErrorThreads("Demasiados reintentos")

    def _ts(self, d: date) -> int:
        return int(datetime(d.year, d.month, d.day, tzinfo=self.tz).timestamp())

    def diario(self, perfil: dict, desde: date, hasta: date) -> list[dict]:
        metricas = self.cfg.get("metrics", ["views", "likes", "replies", "reposts", "quotes"])
        filas = []
        dia = max(desde, MINIMO)
        while dia <= hasta:
            fila = {"fecha": dia.isoformat(), "usuario": perfil.get("username", "")}
            params = dict(since=self._ts(dia), until=self._ts(dia + timedelta(days=1)) - 1)
            try:
                datos = self._get("me/threads_insights", metric=",".join(metricas), **params).get("data", [])
            except ErrorThreads:
                datos = []
                for m in metricas:
                    try:
                        datos += self._get("me/threads_insights", metric=m, **params).get("data", [])
                    except ErrorThreads as e:
                        log.debug("Threads %s %s: %s", dia, m, e)
            for x in datos:
                if "total_value" in x:
                    fila[x["name"]] = x["total_value"].get("value")
                else:
                    fila[x["name"]] = sum(v.get("value") or 0 for v in x.get("values", []))
            filas.append(fila)
            dia += timedelta(days=1)
        return filas

    def posts(self, perfil: dict, desde: date) -> list[dict]:
        campos = "id,text,media_type,media_product_type,permalink,timestamp,is_quote_post"
        datos = self._get("me/threads", fields=campos, limit=100, since=self._ts(max(desde, MINIMO)))
        hoy = date.today().isoformat()
        filas = []
        while True:
            for m in datos.get("data", []):
                if m.get("media_product_type") not in (None, "THREADS"):
                    continue
                fila = {
                    "post_id": m["id"],
                    "usuario": perfil.get("username", ""),
                    "fecha": m.get("timestamp", "")[:10],
                    "tipo": m.get("media_type", ""),
                    "texto": (m.get("text") or "")[:300],
                    "link": m.get("permalink", ""),
                    "actualizado": hoy,
                }
                try:
                    for x in self._get(f"{m['id']}/insights", metric="views,likes,replies,reposts,quotes,shares").get("data", []):
                        vals = x.get("values") or [{}]
                        fila[x["name"]] = x.get("total_value", {}).get("value", vals[0].get("value"))
                except ErrorThreads as e:
                    log.debug("Threads post %s: %s", m["id"], e)
                filas.append(fila)
            sig = datos.get("paging", {}).get("next")
            if not sig:
                break
            datos = self._get(sig)
        return filas

    def recolectar(self, desde: date, hasta: date, desde_posts: date) -> dict[str, list[dict]]:
        perfil = self._get("me", fields="id,username")
        log.info("Threads: @%s", perfil.get("username"))
        tablas = {"threads_diario": [], "threads_posts": [], "seguidores": []}
        self.errores: list[str] = []
        for nombre, fn, args in (("threads_diario", self.diario, (perfil, desde, hasta)),
                                 ("threads_posts", self.posts, (perfil, desde_posts))):
            try:
                tablas[nombre] = fn(*args)
            except ErrorThreads as e:
                log.error("Threads %s falló: %s", nombre, e)
                self.errores.append(f"{nombre}: {e}")
        try:
            fc = self._get("me/threads_insights", metric="followers_count").get("data", [])
            seg = fc[0].get("total_value", {}).get("value") if fc else None
            tablas["seguidores"].append({"fecha": date.today().isoformat(), "plataforma": "threads",
                                         "cuenta": perfil.get("username", ""), "seguidores": seg, "publicaciones": ""})
        except ErrorThreads as e:
            log.warning("Threads seguidores: %s", e)
        return tablas
