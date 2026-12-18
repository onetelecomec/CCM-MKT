"""Métricas orgánicas de YouTube (YouTube Analytics API + Data API)."""
from __future__ import annotations

import logging
import os
from datetime import date

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

log = logging.getLogger(__name__)

SCOPES = [
    "https://www.googleapis.com/auth/yt-analytics.readonly",
    "https://www.googleapis.com/auth/youtube.readonly",
]


class YouTube:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        cred = Credentials(
            None,
            refresh_token=os.environ["YT_REFRESH_TOKEN"],
            client_id=os.environ["YT_CLIENT_ID"],
            client_secret=os.environ["YT_CLIENT_SECRET"],
            token_uri="https://oauth2.googleapis.com/token",
            scopes=SCOPES,
        )
        self.analytics = build("youtubeAnalytics", "v2", credentials=cred, cache_discovery=False)
        self.data = build("youtube", "v3", credentials=cred, cache_discovery=False)

    def _canal(self) -> dict:
        r = self.data.channels().list(part="snippet,statistics", mine=True).execute()
        return r["items"][0]

    def _reporte(self, **kw) -> list[dict]:
        r = self.analytics.reports().query(ids="channel==MINE", **kw).execute()
        cols = [c["name"] for c in r.get("columnHeaders", [])]
        return [dict(zip(cols, fila)) for fila in r.get("rows", [])]

    def recolectar(self, desde: date, hasta: date) -> dict[str, list[dict]]:
        canal = self._canal()
        nombre = canal["snippet"]["title"]
        log.info("YouTube: canal %s", nombre)

        diario = self._reporte(
            startDate=desde.isoformat(), endDate=hasta.isoformat(),
            metrics=",".join(self.cfg["daily_metrics"]), dimensions="day", sort="day",
        )
        for f in diario:
            f["fecha"] = f.pop("day")
            f["canal"] = nombre

        # Videos: acumulado de toda la vida del canal, top 200 por vistas
        videos = self._reporte(
            startDate="2005-04-23", endDate=hasta.isoformat(),
            metrics=",".join(self.cfg["video_metrics"]), dimensions="video",
            sort="-views", maxResults=200,
        )
        ids = [v["video"] for v in videos]
        info = {}
        for i in range(0, len(ids), 50):
            r = self.data.videos().list(part="snippet,contentDetails", id=",".join(ids[i:i + 50])).execute()
            for it in r.get("items", []):
                info[it["id"]] = it
        hoy = date.today().isoformat()
        for v in videos:
            vid = v.pop("video")
            it = info.get(vid, {})
            v.update({
                "video_id": vid,
                "titulo": it.get("snippet", {}).get("title", ""),
                "fecha": it.get("snippet", {}).get("publishedAt", "")[:10],
                "duracion": it.get("contentDetails", {}).get("duration", ""),
                "link": f"https://youtu.be/{vid}",
                "actualizado": hoy,
            })

        est = canal.get("statistics", {})
        seguidores = [{
            "fecha": hoy, "plataforma": "youtube", "cuenta": nombre,
            "seguidores": est.get("subscriberCount"), "publicaciones": est.get("videoCount"),
        }]
        return {"youtube_diario": diario, "youtube_videos": videos, "seguidores": seguidores}
