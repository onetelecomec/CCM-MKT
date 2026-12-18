"""Cambia el código de autorización por un token y lo guarda en GitHub.

Se usa una sola vez por red, desde el flujo "Conectar cuenta":
  python -m src.conectar threads <codigo>
  python -m src.conectar tiktok <codigo>
El código sale en la barra de direcciones después de autorizar la app.
"""
from __future__ import annotations

import logging
import os
import sys
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

import requests
import yaml

from src.tokens import guardar_secret

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("conectar")


def limpiar(codigo: str) -> str:
    """Acepta el código solo o la dirección completa que se pegó."""
    codigo = codigo.strip()
    if codigo.startswith("http"):
        codigo = parse_qs(urlparse(codigo).query).get("code", [""])[0]
    return unquote(codigo).split("#")[0]


def threads(codigo: str, redirect: str) -> None:
    app_id, secreto = os.environ["THREADS_APP_ID"], os.environ["THREADS_APP_SECRET"]
    r = requests.post("https://graph.threads.net/oauth/access_token", data={
        "client_id": app_id, "client_secret": secreto, "grant_type": "authorization_code",
        "redirect_uri": redirect, "code": codigo}, timeout=60).json()
    if "access_token" not in r:
        sys.exit(f"Threads rechazó el código: {r.get('error_message') or r.get('error') or r}")
    largo = requests.get("https://graph.threads.net/access_token", params={
        "grant_type": "th_exchange_token", "client_secret": secreto, "access_token": r["access_token"]}, timeout=60).json()
    if "access_token" not in largo:
        sys.exit(f"Threads no dio el token de 60 días: {largo.get('error', largo)}")
    if not guardar_secret("THREADS_TOKEN", largo["access_token"]):
        sys.exit("No se pudo guardar THREADS_TOKEN en GitHub (revisa el secret GH_PAT).")
    log.info("Threads conectado.")


def tiktok(codigo: str, redirect: str) -> None:
    r = requests.post("https://open.tiktokapis.com/v2/oauth/token/", data={
        "client_key": os.environ["TIKTOK_CLIENT_KEY"], "client_secret": os.environ["TIKTOK_CLIENT_SECRET"],
        "code": codigo, "grant_type": "authorization_code", "redirect_uri": redirect},
        headers={"Content-Type": "application/x-www-form-urlencoded"}, timeout=60).json()
    if "refresh_token" not in r:
        sys.exit(f"TikTok rechazó el código: {r.get('error_description') or r}")
    if not guardar_secret("TIKTOK_REFRESH_TOKEN", r["refresh_token"]):
        sys.exit("No se pudo guardar TIKTOK_REFRESH_TOKEN en GitHub (revisa el secret GH_PAT).")
    log.info("TikTok conectado. Permisos: %s", r.get("scope"))


if __name__ == "__main__":
    red, codigo = sys.argv[1], limpiar(sys.argv[2])
    cfg = yaml.safe_load(Path(__file__).resolve().parent.parent.joinpath("config.yaml").read_text())
    {"threads": threads, "tiktok": tiktok}[red](codigo, cfg[red]["redirect_uri"])
