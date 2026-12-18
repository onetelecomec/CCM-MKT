"""Métricas orgánicas de TikTok (TikTok Display API).

La API da los totales actuales de la cuenta y de cada video, no historia
día por día. Por eso cada corrida guarda una "foto" del día, y la hoja va
armando el histórico desde que se conecta.
"""
from __future__ import annotations

import logging
import time
import os
from datetime import date, datetime, timezone

import requests

from src.tokens import guardar_secret

log = logging.getLogger(__name__)
API = "https://open.tiktokapis.com/v2"


class ErrorTikTok(Exception):
    pass


class TikTok:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.s = requests.Session()
        self.token = self._renovar()

    def _renovar(self) -> str:
        """El token de acceso dura 24 h: se pide uno nuevo con el refresh token y se guarda el refresh nuevo."""
        r = self.s.post(f"{API}/oauth/token/", data={
            "client_key": os.environ["TIKTOK_CLIENT_KEY"],
            "client_secret": os.environ["TIKTOK_CLIENT_SECRET"],
            "grant_type": "refresh_token",
            "refresh_token": os.environ["TIKTOK_REFRESH_TOKEN"],
        }, headers={"Content-Type": "application/x-www-form-urlencoded"}, timeout=60)
        d = r.json()
        if "access_token" not in d:
            raise ErrorTikTok(f"No se pudo renovar el token: {d.get('error_description') or d}")
        if d.get("refresh_token") and d["refresh_token"] != os.environ["TIKTOK_REFRESH_TOKEN"]:
            guardar_secret("TIKTOK_REFRESH_TOKEN", d["refresh_token"])
        return d["access_token"]

    def _h(self):
        return {"Authorization": f"Bearer {self.token}"}

    def _check(self, d: dict) -> dict:
        err = d.get("error") or {}
        if err.get("code") not in (None, "ok"):
            raise ErrorTikTok(err.get("message") or err.get("code"))
        return d.get("data") or {}

    def recolectar(self) -> dict[str, list[dict]]:
        hoy = date.today().isoformat()
        u = self._check(self.s.get(f"{API}/user/info/", headers=self._h(), timeout=60, params={
            "fields": "open_id,display_name,follower_count,following_count,likes_count,video_count"}).json()).get("user", {})
        cuenta = u.get("display_name", "")
        log.info("TikTok: @%s", cuenta)

        campos = "id,title,video_description,create_time,share_url,duration,view_count,like_count,comment_count,share_count"
        videos, cursor = [], None
        for _ in range(int(self.cfg.get("max_paginas", 50))):
            body = {"max_count": 20}
            if cursor:
                body["cursor"] = cursor
            for intento in range(6):
                r = self.s.post(f"{API}/video/list/", headers={**self._h(), "Content-Type": "application/json"},
                                params={"fields": campos}, json=body, timeout=60).json()
                if (r.get("error") or {}).get("code") == "rate_limit_exceeded" and intento < 5:
                    log.warning("TikTok pide bajar el ritmo; espero %d s", 60 * (intento + 1))
                    time.sleep(60 * (intento + 1))
                    continue
                break
            d = self._check(r)
            time.sleep(2)
            for v in d.get("videos", []):
                videos.append({
                    "video_id": str(v["id"]),
                    "cuenta": cuenta,
                    "fecha": datetime.fromtimestamp(v.get("create_time", 0), tz=timezone.utc).date().isoformat(),
                    "texto": (v.get("title") or v.get("video_description") or "")[:300],
                    "link": v.get("share_url", ""),
                    "duracion": v.get("duration"),
                    "views": v.get("view_count"),
                    "likes": v.get("like_count"),
                    "comments": v.get("comment_count"),
                    "shares": v.get("share_count"),
                    "actualizado": hoy,
                })
            if not d.get("has_more"):
                break
            cursor = d.get("cursor")

        foto = {
            "fecha": hoy, "cuenta": cuenta,
            "seguidores": u.get("follower_count"), "siguiendo": u.get("following_count"),
            "likes_totales": u.get("likes_count"), "videos": u.get("video_count"),
            "vistas_totales": sum(v["views"] or 0 for v in videos),
            "comentarios_totales": sum(v["comments"] or 0 for v in videos),
            "compartidos_totales": sum(v["shares"] or 0 for v in videos),
        }
        return {
            "tiktok_diario": [foto],
            "tiktok_videos": videos,
            "seguidores": [{"fecha": hoy, "plataforma": "tiktok", "cuenta": cuenta,
                            "seguidores": u.get("follower_count"), "publicaciones": u.get("video_count")}],
        }
