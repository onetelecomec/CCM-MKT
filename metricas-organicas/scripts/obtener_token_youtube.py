"""Se corre UNA sola vez en tu computadora para autorizar YouTube.

1. Descarga el archivo de credenciales OAuth (tipo "App de escritorio")
   desde Google Cloud y guárdalo junto a este script como client_secret.json
2. pip install google-auth-oauthlib
3. python scripts/obtener_token_youtube.py
4. Se abre el navegador: entra con la cuenta dueña del canal y acepta.
5. Copia los tres valores que imprime en los Secrets del repo.
"""
import json
from pathlib import Path

from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = [
    "https://www.googleapis.com/auth/yt-analytics.readonly",
    "https://www.googleapis.com/auth/youtube.readonly",
]

archivo = Path(__file__).with_name("client_secret.json")
flow = InstalledAppFlow.from_client_secrets_file(str(archivo), SCOPES)
cred = flow.run_local_server(port=0, prompt="consent", access_type="offline")
cliente = json.loads(archivo.read_text())["installed"]

print("\nCopia estos valores en GitHub > Settings > Secrets and variables > Actions:\n")
print("YT_CLIENT_ID     =", cliente["client_id"])
print("YT_CLIENT_SECRET =", cliente["client_secret"])
print("YT_REFRESH_TOKEN =", cred.refresh_token)
