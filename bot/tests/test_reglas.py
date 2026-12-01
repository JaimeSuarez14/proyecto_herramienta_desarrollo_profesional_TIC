import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from reglas import (  # noqa: E402
    Alerta,
    evaluar_incidencia,
    evaluar_incidencias,
    horas_vencidas,
    limite_atencion,
    parse_fecha,
    resumen_alertas,
)


def incidencia(**cambios):
    base = {
        "id": 1,
        "codigo": "INC-2026-TEST",
        "titulo": "Sin internet",
        "estado": "PENDIENTE",
        "prioridad": "ALTA",
        "categoria": "Red y conectividad",
        "fechaCreacion": "2026-01-01T00:00:00Z",
        "fechaLimite": None,
        "tecnicoAsignado": "Sin asignar",
    }
    base.update(cambios)
    return base


class ParseFechaTest(unittest.TestCase):
    def test_interpreta_z_como_utc(self):
        fecha = parse_fecha("2026-01-01T10:30:00Z")
        self.assertIsNotNone(fecha)
        self.assertEqual(fecha.tzinfo, timezone.utc)
        self.assertEqual(fecha.hour, 10)

    def test_devuelve_none_para_valor_invalido(self):
        self.assertIsNone(parse_fecha("no-es-fecha"))
        self.assertIsNone(parse_fecha(None))


class LimiteAtencionTest(unittest.TestCase):
    def test_usa_fecha_limite_cuando_existe(self):
        limite = limite_atencion(incidencia(fechaLimite="2026-01-02T00:00:00Z"))
        self.assertEqual(limite, datetime(2026, 1, 2, tzinfo=timezone.utc))

    def test_calcula_sla_por_prioridad(self):
        self.assertEqual(
            limite_atencion(incidencia(prioridad="CRITICA")),
            datetime(2026, 1, 1, 8, tzinfo=timezone.utc),
        )
        self.assertEqual(
            limite_atencion(incidencia(prioridad="BAJA")),
            datetime(2026, 1, 4, 0, tzinfo=timezone.utc),
        )


class EvaluarIncidenciaTest(unittest.TestCase):
    def test_detecta_vencimiento_con_fecha_limite(self):
        ahora = datetime(2026, 1, 2, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(fechaLimite="2026-01-01T00:00:00Z"),
            ahora=ahora,
        )
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "VENCIMIENTO")
        self.assertEqual(alerta.horas_vencidas, 24.0)
        self.assertIn("INC-2026-TEST", alerta.mensaje)

    def test_detecta_vencimiento_por_sla(self):
        ahora = datetime(2026, 1, 2, 1, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(incidencia(prioridad="ALTA"), ahora=ahora)
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "VENCIMIENTO")
        self.assertEqual(alerta.horas_vencidas, 1.0)

    def test_alerta_pendiente_sin_tecnico(self):
        ahora = datetime(2026, 1, 1, 5, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(incidencia(), ahora=ahora)
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "PENDIENTE")
        self.assertIn("no tiene técnico", alerta.mensaje.lower())

    def test_alerta_por_vencer(self):
        ahora = datetime(2026, 1, 1, 20, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(
                estado="ASIGNADA",
                tecnicoAsignado="Ana Pérez",
                fechaLimite="2026-01-02T00:00:00Z",
            ),
            ahora=ahora,
            horas_por_vencer=4,
        )
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "POR_VENCER")
        self.assertIn("por vencer", alerta.mensaje.lower())
        self.assertIn("Ana Pérez", alerta.mensaje)

    def test_no_alerta_por_vencer_fuera_de_la_ventana(self):
        ahora = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(
                estado="ASIGNADA",
                tecnicoAsignado="Ana Pérez",
                fechaLimite="2026-01-02T00:00:00Z",
            ),
            ahora=ahora,
            horas_por_vencer=4,
        )
        self.assertIsNone(alerta)

    def test_por_vencer_tiene_prioridad_sobre_pendiente_sin_tecnico(self):
        ahora = datetime(2026, 1, 1, 22, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(fechaLimite="2026-01-02T00:00:00Z"),
            ahora=ahora,
            horas_por_vencer=4,
        )
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "POR_VENCER")
        self.assertIn("Sin técnico asignado", alerta.mensaje)

    def test_alerta_inmediata_sin_tecnico_con_umbral_cero(self):
        ahora = datetime(2026, 1, 1, 0, 30, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(),
            ahora=ahora,
            horas_pendiente_sin_asignar=0,
        )
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "PENDIENTE")
        self.assertIn("no tiene técnico", alerta.mensaje.lower())

    def test_alerta_sin_tecnico_aunque_el_estado_no_sea_pendiente(self):
        ahora = datetime(2026, 1, 1, 5, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(estado="ASIGNADA", tecnicoAsignado="Sin asignar"),
            ahora=ahora,
        )
        self.assertIsNotNone(alerta)
        self.assertEqual(alerta.tipo, "PENDIENTE")

    def test_no_alerta_si_ya_tiene_tecnico(self):
        ahora = datetime(2026, 1, 1, 5, tzinfo=timezone.utc)
        alerta = evaluar_incidencia(
            incidencia(estado="ASIGNADA", tecnicoAsignado="Ana Pérez"),
            ahora=ahora,
        )
        self.assertIsNone(alerta)

    def test_ignora_incidencias_cerradas(self):
        ahora = datetime(2026, 2, 1, tzinfo=timezone.utc)
        for estado in ("RESUELTA", "CERRADA"):
            self.assertIsNone(evaluar_incidencia(incidencia(estado=estado), ahora=ahora))

    def test_no_alerta_antes_del_limite(self):
        ahora = datetime(2026, 1, 1, 2, tzinfo=timezone.utc)
        self.assertIsNone(evaluar_incidencia(incidencia(), ahora=ahora))

    def test_horas_vencidas_nunca_es_negativo(self):
        ahora = datetime(2025, 12, 31, tzinfo=timezone.utc)
        self.assertEqual(horas_vencidas(incidencia(), ahora), 0.0)


class EvaluarIncidenciasTest(unittest.TestCase):
    def test_resumen_por_tipo(self):
        ahora = datetime(2026, 1, 3, tzinfo=timezone.utc)
        incidencias = [
            incidencia(id=1, codigo="INC-1", fechaLimite="2026-01-02T00:00:00Z"),
            incidencia(id=2, codigo="INC-2", fechaLimite="2026-01-02T00:00:00Z"),
            incidencia(id=3, codigo="INC-3", estado="CERRADA"),
        ]
        alertas = evaluar_incidencias(incidencias, ahora=ahora)
        self.assertEqual(len(alertas), 2)
        self.assertEqual(resumen_alertas(alertas), {"VENCIMIENTO": 2})

    def test_alerta_es_inmutable(self):
        alerta = Alerta("VENCIMIENTO", "mensaje", None, 1.0)
        with self.assertRaises(Exception):
            alerta.tipo = "OTRO"  # type: ignore[misc]


if __name__ == "__main__":
    unittest.main()
