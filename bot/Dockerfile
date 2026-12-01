# ============================================================
# Bot RPA de incidencias - Python
# ============================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    BOT_OUTPUT_DIR=/app/reportes

WORKDIR /app

RUN useradd --create-home --shell /usr/sbin/nologin bot

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY *.py ./

RUN mkdir -p /app/reportes && chown -R bot:bot /app

USER bot

# Por defecto revisa cada hora; se puede sobrescribir con `command`.
CMD ["python", "rpa_incidencias.py", "--interval", "3600"]
