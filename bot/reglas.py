"""Reglas de negocio del bot RPA.

Este módulo no depende de la red ni de la base de datos para poder probarse
con `unittest`. El bot lo usa para decidir qué incidencias requieren una alerta.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable

# Tiempo máximo de atención por prioridad (horas).
SLA_HORAS: dict[str, int] = {
    "CRITICA": 8,
    "ALTA": 24,
    "MEDIA": 48,
    "BAJA": 72,
}

ESTADOS_CERRADOS = {"RESUELTA", "CERRADA"}


@dataclass(frozen=True)
class Alerta:
    tipo: str
    mensaje: str
    limite: datetime | None
    horas_vencidas: float

    @property
    def clave(self) -> str:
        return self.tipo


def parse_fecha(valor: Any) -> datetime | None:
    """Convierte una fecha ISO-8601 del backend en datetime con zona UTC."""
    if valor is None or valor == "":
        return None
    if isinstance(valor, datetime):
        fecha = valor
    else:
        texto = str(valor).strip()
        if texto.endswith("Z"):
            texto = texto[:-1] + "+00:00"
        try:
            fecha = datetime.fromisoformat(texto)
        except ValueError:
            return None
    if fecha.tzinfo is None:
        fecha = fecha.replace(tzinfo=timezone.utc)
    return fecha.astimezone(timezone.utc)


def limite_atencion(incidencia: dict[str, Any]) -> datetime | None:
    """Usa `fechaLimite` si existe; si no, calcula creación + SLA."""
    limite = parse_fecha(incidencia.get("fechaLimite"))
    if limite is not None:
        return limite

    creacion = parse_fecha(incidencia.get("fechaCreacion"))
    if creacion is None:
        return None

    prioridad = str(incidencia.get("prioridad") or "MEDIA").upper()
    horas = SLA_HORAS.get(prioridad, SLA_HORAS["MEDIA"])
    return creacion + timedelta(hours=horas)


def horas_vencidas(incidencia: dict[str, Any], ahora: datetime | None = None) -> float:
    ahora = ahora or datetime.now(timezone.utc)
    limite = limite_atencion(incidencia)
    if limite is None:
        return 0.0
    diferencia = (ahora - limite).total_seconds() / 3600
    return round(max(0.0, diferencia), 2)


def tecnico_asignado(incidencia: dict[str, Any]) -> str | None:
    tecnico = incidencia.get("tecnicoAsignado")
    if tecnico is None:
        return None
    tecnico = str(tecnico).strip()
    if tecnico == "" or tecnico.lower() == "sin asignar":
        return None
    return tecnico


def evaluar_incidencia(
    incidencia: dict[str, Any],
    ahora: datetime | None = None,
    horas_pendiente_sin_asignar: float = 4.0,
    horas_por_vencer: float = 4.0,
) -> Alerta | None:
    """Devuelve la alerta que corresponde a una incidencia, o None.

    Prioridad de las reglas:
    1. VENCIMIENTO: ya superó el límite.
    2. POR_VENCER: está dentro de la ventana previa al límite.
    3. PENDIENTE: sigue sin técnico activo después del tiempo configurado.

    Así una incidencia sin técnico recibe la alerta más urgente que aplique.
    Con `horas_pendiente_sin_asignar=0` la alerta por falta de técnico es
    inmediata.
    """
    ahora = ahora or datetime.now(timezone.utc)

    estado = str(incidencia.get("estado") or "").upper()
    if estado in ESTADOS_CERRADOS:
        return None

    codigo = incidencia.get("codigo") or f"ID {incidencia.get('id')}"
    prioridad = str(incidencia.get("prioridad") or "MEDIA").upper()
    limite = limite_atencion(incidencia)
    tecnico = tecnico_asignado(incidencia)
    detalle_tecnico = f" Técnico: {tecnico}." if tecnico else " Sin técnico asignado."

    if limite is not None:
        horas_restantes = (limite - ahora).total_seconds() / 3600

        if horas_restantes <= 0:
            vencidas = round(abs(horas_restantes), 2)
            mensaje = (
                f"La incidencia {codigo} superó su tiempo máximo de atención por "
                f"{vencidas:.1f} h (límite: {limite:%Y-%m-%d %H:%M} UTC). "
                f"Prioridad: {prioridad}.{detalle_tecnico}"
            )
            return Alerta("VENCIMIENTO", mensaje, limite, vencidas)

        if horas_restantes <= horas_por_vencer:
            mensaje = (
                f"La incidencia {codigo} está por vencer: le quedan "
                f"{horas_restantes:.1f} h (límite: {limite:%Y-%m-%d %H:%M} UTC). "
                f"Prioridad: {prioridad}.{detalle_tecnico}"
            )
            return Alerta("POR_VENCER", mensaje, limite, 0.0)

    if tecnico is None:
        creacion = parse_fecha(incidencia.get("fechaCreacion"))
        if creacion is not None:
            horas_pendiente = (ahora - creacion).total_seconds() / 3600
            if horas_pendiente >= horas_pendiente_sin_asignar:
                mensaje = (
                    f"La incidencia {codigo} lleva {horas_pendiente:.1f} h pendiente "
                    f"y aún no tiene técnico asignado. Prioridad: {prioridad}."
                )
                return Alerta("PENDIENTE", mensaje, limite, 0.0)

    return None


def evaluar_incidencias(
    incidencias: Iterable[dict[str, Any]],
    ahora: datetime | None = None,
    horas_pendiente_sin_asignar: float = 4.0,
    horas_por_vencer: float = 4.0,
) -> list[tuple[dict[str, Any], Alerta]]:
    ahora = ahora or datetime.now(timezone.utc)
    resultados: list[tuple[dict[str, Any], Alerta]] = []
    for incidencia in incidencias:
        alerta = evaluar_incidencia(
            incidencia,
            ahora,
            horas_pendiente_sin_asignar,
            horas_por_vencer,
        )
        if alerta is not None:
            resultados.append((incidencia, alerta))
    return resultados


def resumen_alertas(alertas: Iterable[tuple[dict[str, Any], Alerta]]) -> dict[str, int]:
    resumen: dict[str, int] = {}
    for _, alerta in alertas:
        resumen[alerta.tipo] = resumen.get(alerta.tipo, 0) + 1
    return resumen
