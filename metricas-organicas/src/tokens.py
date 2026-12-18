"""Guarda tokens que cambian (Threads, TikTok) como Secrets del repositorio.

Algunas plataformas entregan un token nuevo cada vez que se renueva. Para no
perderlo, el script lo vuelve a guardar en GitHub con `gh secret set`, usando
el secret GH_PAT (token personal de GitHub con permiso de escribir Secrets
solo en este repositorio). Nunca se imprime el valor.
"""
from __future__ import annotations

import logging
import os
import subprocess

log = logging.getLogger(__name__)


def guardar_secret(nombre: str, valor: str) -> bool:
    pat = os.environ.get("GH_PAT")
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not pat or not repo:
        log.warning("No hay GH_PAT o GITHUB_REPOSITORY: no se pudo guardar %s", nombre)
        return False
    r = subprocess.run(
        ["gh", "secret", "set", nombre, "--repo", repo, "--body", valor],
        env={**os.environ, "GH_TOKEN": pat}, capture_output=True, text=True,
    )
    if r.returncode != 0:
        log.error("No se pudo guardar %s en GitHub: %s", nombre, r.stderr.strip()[:300])
        return False
    log.info("Secret %s actualizado", nombre)
    return True
