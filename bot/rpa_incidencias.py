#!/usr/bin/env python3
"""Bot RPA de seguimiento de incidencias TI.

Consulta periódicamente las incidencias, detecta las que superaron su tiempo
máximo de atención o llevan demasiado tiempo sin asignación, registra la alerta
en el backend (historial con actor BOT) y envía un correo al equipo de soporte
si SMTP está configurado.

Uso:
    python rpa_incidencias.py --once
    python rpa_incidencias.py --interval 900
    python rpa_incidencias.py --once --dry-run
"""

from __future__ import annotations

import argparse
import csv
import json
import logging
import os
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # la dependencia es opcional para ejecuciones mínimas
    pass

from cliente_api import ApiError, ClienteIncidencias
from notificador import NotificadorEmail
from reglas import Alerta, evaluar_incidencias, resumen_alertas

LOG = logging.getLogger("rpa")


@dataclass
class Config:
    api_url: str
    username: str
    password: str
    interval: int
    horas_pendiente: float
    horas_por_vencer: float
    page_size: int
    output_dir: Path
    state_file: Path


def cargar_config() -> Config:
    output_dir = Path(os.getenv("BOT_OUTPUT_DIR", "reportes")).resolve()
    return Config(
        api_url=os.getenv("API_URL", "http://localhost:8080").strip(),
        username=os.getenv("BOT_USERNAME", "bot.rpa").strip(),
        password=os.getenv("BOT_PASSWORD", "12345678"),
        interval=int(os.getenv("BOT_INTERVAL", "0")),
        horas_pendiente=float(os.getenv("BOT_HORAS_PENDIENTE", "0")),
        horas_por_vencer=float(os.getenv("BOT_HORAS_POR_VENCER", "4")),
        page_size=int(os.getenv("BOT_PAGE_SIZE", "100")),
        output_dir=output_dir,
        state_file=output_dir / "estado_alertas.json",
    )


def configurar_logging(output_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    formato = logging.Formatter("%(asctime)s | %(levelname)-7s | %(name)s | %(message)s")

    consola = logging.StreamHandler(sys.stdout)
    consola.setFormatter(formato)

    archivo = RotatingFileHandler(
        output_dir / "rpa.log",
        maxBytes=1_000_000,
        backupCount=3,
        encoding="utf-8",
    )
    archivo.setFormatter(formato)

    root = logging.getLogger()
    root.setLevel(logging.INFO)
    root.handlers.clear()
    root.addHandler(consola)
    root.addHandler(archivo)


def cargar_estado(ruta: Path) -> dict[str, str]:
    if not ruta.exists():
        return {}
    try:
        with ruta.open("r", encoding="utf-8") as archivo:
            datos = json.load(archivo)
        return datos if isinstance(datos, dict) else {}
    except (OSError, json.JSONDecodeError):
        LOG.warning("No se pudo leer el estado de alertas; se reinicia")
        return {}


def guardar_estado(ruta: Path, estado: dict[str, str]) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with ruta.open("w", encoding="utf-8") as archivo:
        json.dump(estado, archivo, ensure_ascii=False, indent=2)


def clave_alerta(incidencia: dict[str, Any], alerta: Alerta, ahora: datetime) -> str:
    return f"{incidencia.get('id')}:{alerta.tipo}:{ahora.date().isoformat()}"


def escribir_reporte(
    registros: list[dict[str, Any]],
    output_dir: Path,
    ahora: datetime,
) -> tuple[Path, Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    marca = ahora.strftime("%Y%m%d_%H%M%S")
    ruta_csv = output_dir / f"rpa_incidencias_{marca}.csv"
    ruta_json = output_dir / f"rpa_incidencias_{marca}.json"

    campos = [
        "codigo",
        "id",
        "titulo",
        "estado",
        "prioridad",
        "categoria",
        "tecnico",
        "fecha_creacion",
        "fecha_limite",
        "horas_vencidas",
        "tipo_alerta",
        "resultado",
        "mensaje",
        "notificacion_registrada",
        "email_enviado",
        "error",
    ]

    with ruta_csv.open("w", newline="", encoding="utf-8-sig") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=campos)
        escritor.writeheader()
        for registro in registros:
            escritor.writerow({campo: registro.get(campo, "") for campo in campos})

    with ruta_json.open("w", encoding="utf-8") as archivo:
        json.dump(registros, archivo, ensure_ascii=False, indent=2)

    return ruta_csv, ruta_json


def construir_registro(
    incidencia: dict[str, Any],
    alerta: Alerta,
    *,
    resultado: str,
    email_enviado: bool = False,
) -> dict[str, Any]:
    return {
        "codigo": incidencia.get("codigo"),
        "id": incidencia.get("id"),
        "titulo": incidencia.get("titulo"),
        "estado": incidencia.get("estado"),
        "prioridad": incidencia.get("prioridad"),
        "categoria": incidencia.get("categoria"),
        "tecnico": incidencia.get("tecnicoAsignado") or "Sin asignar",
        "fecha_creacion": incidencia.get("fechaCreacion"),
        "fecha_limite": incidencia.get("fechaLimite"),
        "horas_vencidas": alerta.horas_vencidas,
        "tipo_alerta": alerta.tipo,
        "resultado": resultado,
        "mensaje": alerta.mensaje,
        "notificacion_registrada": False,
        "email_enviado": email_enviado,
        "error": "",
    }


def construir_correo(
    alertas: list[tuple[dict[str, Any], Alerta]],
    ahora: datetime,
) -> tuple[str, str]:
    asunto = f"[RPA] {len(alertas)} alerta(s) de incidencias - {ahora:%Y-%m-%d %H:%M} UTC"
    lineas = [
        "Reporte automático de seguimiento de incidencias TI",
        f"Generado: {ahora:%Y-%m-%d %H:%M} UTC",
        f"Alertas detectadas: {len(alertas)}",
        "",
    ]
    for incidencia, alerta in alertas:
        lineas.extend(
            [
                f"- [{alerta.tipo}] {incidencia.get('codigo')} · {incidencia.get('titulo')}",
                f"  Estado: {incidencia.get('estado')} | Prioridad: {incidencia.get('prioridad')}",
                f"  Técnico: {incidencia.get('tecnicoAsignado') or 'Sin asignar'}",
                f"  {alerta.mensaje}",
                "",
            ]
        )
    lineas.append("Este mensaje fue generado automáticamente por el bot RPA.")
    return asunto, "\n".join(lineas)


def ejecutar(config: Config, dry_run: bool, forzar: bool, sin_email: bool) -> int:
    ahora = datetime.now(timezone.utc)
    LOG.info("Iniciando revisión de incidencias (dry_run=%s)", dry_run)

    cliente = ClienteIncidencias(
        base_url=config.api_url,
        username=config.username,
        password=config.password,
    )
    notificador = NotificadorEmail()

    try:
        cliente.login()
        incidencias = cliente.listar_incidencias(page_size=config.page_size)
    except (ApiError, OSError) as exc:
        LOG.error("No se pudo consultar la API: %s", exc)
        cliente.cerrar()
        return 1

    alertas = evaluar_incidencias(
        incidencias,
        ahora=ahora,
        horas_pendiente_sin_asignar=config.horas_pendiente,
        horas_por_vencer=config.horas_por_vencer,
    )
    LOG.info(
        "Incidencias revisadas: %s | Alertas: %s | %s",
        len(incidencias),
        len(alertas),
        resumen_alertas(alertas),
    )

    estado = cargar_estado(config.state_file)
    nuevas: list[tuple[dict[str, Any], Alerta]] = []
    omitidas: list[tuple[dict[str, Any], Alerta]] = []
    for incidencia, alerta in alertas:
        clave = clave_alerta(incidencia, alerta, ahora)
        if not forzar and clave in estado:
            LOG.info(
                "Alerta ya registrada hoy para %s (%s); se omite",
                incidencia.get("codigo"),
                alerta.tipo,
            )
            omitidas.append((incidencia, alerta))
        else:
            nuevas.append((incidencia, alerta))

    email_enviado = False
    if nuevas and not dry_run and not sin_email and notificador.configurado:
        asunto, cuerpo = construir_correo(nuevas, ahora)
        email_enviado = notificador.enviar(asunto, cuerpo)
    elif nuevas and not dry_run and not sin_email:
        LOG.info("Correo no configurado; las alertas solo se registrarán en el sistema")

    registros: list[dict[str, Any]] = []
    for incidencia, alerta in omitidas:
        registros.append(
            construir_registro(
                incidencia,
                alerta,
                resultado="YA_REGISTRADA",
                email_enviado=False,
            )
        )

    for incidencia, alerta in nuevas:
        registro = construir_registro(
            incidencia,
            alerta,
            resultado="SIMULADA" if dry_run else "PENDIENTE",
            email_enviado=email_enviado,
        )

        if dry_run:
            LOG.info("[DRY-RUN] %s: %s", incidencia.get("codigo"), alerta.mensaje)
            registros.append(registro)
            continue

        canal = "EMAIL" if email_enviado else "SISTEMA"
        try:
            cliente.registrar_notificacion(
                incidencia_id=int(incidencia["id"]),
                tipo=alerta.tipo,
                mensaje=alerta.mensaje,
                canal=canal,
            )
            registro["notificacion_registrada"] = True
            registro["resultado"] = "REGISTRADA"
            estado[clave_alerta(incidencia, alerta, ahora)] = ahora.isoformat()
            LOG.info("Alerta registrada para %s (%s)", incidencia.get("codigo"), alerta.tipo)
        except (ApiError, KeyError, ValueError) as exc:
            registro["resultado"] = "ERROR"
            registro["error"] = str(exc)
            LOG.error(
                "No se pudo registrar la alerta de %s: %s",
                incidencia.get("codigo"),
                exc,
            )
        registros.append(registro)

    if not dry_run:
        guardar_estado(config.state_file, estado)

    ruta_csv, ruta_json = escribir_reporte(registros, config.output_dir, ahora)
    LOG.info("Reporte CSV: %s", ruta_csv)
    LOG.info("Reporte JSON: %s", ruta_json)
    if not alertas:
        LOG.info("No se detectaron alertas en esta revisión")
    elif not nuevas:
        LOG.info("No hay alertas nuevas; el reporte incluye las ya registradas hoy")

    cliente.cerrar()
    errores = sum(1 for registro in registros if registro["error"])
    LOG.info(
        "Revisión finalizada: %s alertas procesadas, %s errores",
        len(registros),
        errores,
    )
    return 1 if errores else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Bot RPA de incidencias TI")
    parser.add_argument("--once", action="store_true", help="Ejecuta una sola revisión")
    parser.add_argument(
        "--interval",
        type=int,
        default=None,
        help="Segundos entre revisiones (0 = una sola vez)",
    )
    parser.add_argument("--dry-run", action="store_true", help="No registra ni envía nada")
    parser.add_argument("--forzar", action="store_true", help="Ignora el estado de alertas")
    parser.add_argument("--sin-email", action="store_true", help="No envía correos")
    args = parser.parse_args()

    config = cargar_config()
    configurar_logging(config.output_dir)

    intervalo = 0 if args.once else (args.interval if args.interval is not None else config.interval)

    if intervalo <= 0:
        return ejecutar(config, args.dry_run, args.forzar, args.sin_email)

    LOG.info("Modo programado: revisión cada %s segundos", intervalo)
    while True:
        codigo = ejecutar(config, args.dry_run, args.forzar, args.sin_email)
        if codigo != 0:
            LOG.warning("La revisión terminó con errores (código %s)", codigo)
        try:
            time.sleep(intervalo)
        except KeyboardInterrupt:
            LOG.info("Bot detenido por el usuario")
            return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        print("\nBot detenido.")
        raise SystemExit(130)
