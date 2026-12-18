"""Punto de entrada: recolecta métricas y las guarda en Google Sheets.

Uso:
  python -m src.main                         # últimos N días (config)
  python -m src.main --desde 2025-01-01      # carga histórica
  python -m src.main --fuentes youtube       # solo una red
"""
from __future__ import annotations

import argparse
import logging
import os
import sys
from datetime import date, timedelta
from pathlib import Path

import yaml

LLAVES = {
    "facebook_diario": ["fecha", "pagina_id"],
    "facebook_posts": ["post_id"],
    "instagram_diario": ["fecha", "ig_id"],
    "instagram_posts": ["post_id"],
    "youtube_diario": ["fecha", "canal"],
    "youtube_videos": ["video_id"],
    "seguidores": ["fecha", "plataforma", "cuenta"],
    "threads_diario": ["fecha", "usuario"],
    "threads_posts": ["post_id"],
    "tiktok_diario": ["fecha", "cuenta"],
    "tiktok_videos": ["video_id"],
}


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    log = logging.getLogger("metricas")

    cfg = yaml.safe_load(Path(__file__).resolve().parent.parent.joinpath("config.yaml").read_text())

    ap = argparse.ArgumentParser()
    ap.add_argument("--desde", help="AAAA-MM-DD")
    ap.add_argument("--hasta", help="AAAA-MM-DD (por defecto, ayer)")
    ap.add_argument("--fuentes", default="meta,youtube,threads,tiktok", help="meta,youtube,threads,tiktok")
    args = ap.parse_args()

    hasta = date.fromisoformat(args.hasta) if args.hasta else date.today() - timedelta(days=1)
    if args.desde:
        desde = date.fromisoformat(args.desde)
        desde_posts = desde
    else:
        desde = hasta - timedelta(days=cfg.get("dias_por_defecto", 7) - 1)
        desde_posts = hasta - timedelta(days=cfg.get("dias_publicaciones", 45))
    fuentes = {f.strip() for f in args.fuentes.split(",") if f.strip()}
    log.info("Periodo %s a %s | fuentes: %s", desde, hasta, ", ".join(sorted(fuentes)))

    from src.sheets import Almacen
    almacen = Almacen()

    errores = []
    tablas: dict[str, list[dict]] = {}

    def juntar(nuevas: dict[str, list[dict]]):
        for k, v in nuevas.items():
            tablas.setdefault(k, []).extend(v)

    if "meta" in fuentes:
        try:
            from src.meta import Meta
            meta = Meta(cfg["meta"], cfg["timezone"])
            juntar(meta.recolectar(desde, hasta, desde_posts))
            errores.extend(f"meta {e}" for e in meta.errores)
        except Exception as e:  # una red caída no debe frenar a las demás
            log.exception("Meta falló")
            errores.append(f"meta: {e}")

    if "youtube" in fuentes and cfg.get("youtube", {}).get("enabled", True):
        try:
            from src.youtube import YouTube
            juntar(YouTube(cfg["youtube"]).recolectar(desde, hasta))
        except Exception as e:
            log.exception("YouTube falló")
            errores.append(f"youtube: {e}")

    if "threads" in fuentes and cfg.get("threads", {}).get("enabled") and os.environ.get("THREADS_TOKEN"):
        try:
            from src.threads import Threads
            th = Threads(cfg["threads"], cfg["timezone"])
            juntar(th.recolectar(desde, hasta, desde_posts))
            errores.extend(f"threads {e}" for e in th.errores)
        except Exception as e:
            log.exception("Threads falló")
            errores.append(f"threads: {e}")

    if "tiktok" in fuentes and cfg.get("tiktok", {}).get("enabled") and os.environ.get("TIKTOK_REFRESH_TOKEN"):
        try:
            from src.tiktok import TikTok
            juntar(TikTok(cfg["tiktok"]).recolectar())
        except Exception as e:
            log.exception("TikTok falló")
            errores.append(f"tiktok: {e}")

    for nombre, filas in tablas.items():
        almacen.guardar(nombre, filas, LLAVES[nombre])

    if errores:
        log.error("Terminó con errores: %s", " | ".join(errores))
        return 1
    log.info("Listo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
