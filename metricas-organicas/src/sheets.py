"""Guarda tablas en pestañas de una hoja de Google Sheets.

Cada pestaña funciona como una tabla con llave: si una fila con la misma
llave ya existe, se reemplaza (así las corridas repetidas no duplican nada).
"""
from __future__ import annotations

import json
import logging
import os
import time

import gspread
import pandas as pd

log = logging.getLogger(__name__)


class Almacen:
    def __init__(self, sheet_id: str | None = None, credenciales_json: str | None = None):
        sheet_id = sheet_id or os.environ["SHEET_ID"]
        credenciales_json = credenciales_json or os.environ["GOOGLE_SERVICE_ACCOUNT_JSON"]
        cliente = gspread.service_account_from_dict(json.loads(credenciales_json))
        self.libro = cliente.open_by_key(sheet_id)

    def _pestana(self, nombre: str):
        try:
            return self.libro.worksheet(nombre)
        except gspread.WorksheetNotFound:
            log.info("Creando pestaña %s", nombre)
            return self.libro.add_worksheet(title=nombre, rows=100, cols=20)

    def guardar(self, nombre: str, filas: list[dict], llaves: list[str]) -> int:
        if not filas:
            log.info("%s: nada nuevo que guardar", nombre)
            return 0
        hoja = self._pestana(nombre)
        actuales = pd.DataFrame(hoja.get_all_records())
        nuevas = pd.DataFrame(filas)
        tabla = fusionar(actuales, nuevas, llaves)
        valores = [list(tabla.columns)] + tabla.astype(object).where(tabla.notna(), "").values.tolist()
        for intento in range(3):
            try:
                hoja.clear()
                hoja.update(valores, value_input_option="RAW")
                break
            except gspread.exceptions.APIError as e:
                if intento == 2:
                    raise
                log.warning("Sheets respondió %s, reintento en 30 s", e)
                time.sleep(30)
        log.info("%s: %d filas recibidas, %d en total", nombre, len(nuevas), len(tabla))
        return len(nuevas)


def fusionar(actuales: pd.DataFrame, nuevas: pd.DataFrame, llaves: list[str]) -> pd.DataFrame:
    """Une lo existente con lo nuevo; lo nuevo gana cuando la llave coincide."""
    for df in (actuales, nuevas):
        for k in llaves:
            if k in df.columns:
                df[k] = df[k].astype(str)
    if actuales.empty:
        tabla = nuevas
    else:
        tabla = pd.concat([actuales, nuevas], ignore_index=True)
    tabla = tabla.drop_duplicates(subset=llaves, keep="last")
    columnas = llaves + [c for c in tabla.columns if c not in llaves]
    return tabla[columnas].sort_values(llaves).reset_index(drop=True)
