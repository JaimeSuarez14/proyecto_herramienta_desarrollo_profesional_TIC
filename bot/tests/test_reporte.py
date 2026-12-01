import csv
import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from rpa_incidencias import Config, ejecutar, escribir_reporte  # noqa: E402


class EscribirReporteTest(unittest.TestCase):
    def test_genera_csv_con_resultado_y_detalle(self):
        ahora = datetime(2026, 12, 1, 2, 24, 8, tzinfo=timezone.utc)
        registro = {
            "codigo": "INC-2026-TEST",
            "id": 1,
            "estado": "PENDIENTE",
            "tipo_alerta": "PENDIENTE",
            "resultado": "YA_REGISTRADA",
            "notificacion_registrada": False,
        }

        with tempfile.TemporaryDirectory() as tmp:
            ruta_csv, ruta_json = escribir_reporte([registro], Path(tmp), ahora)

            with ruta_csv.open("r", encoding="utf-8-sig", newline="") as archivo:
                filas = list(csv.DictReader(archivo))

            self.assertEqual(len(filas), 1)
            self.assertEqual(filas[0]["codigo"], "INC-2026-TEST")
            self.assertEqual(filas[0]["resultado"], "YA_REGISTRADA")

            datos = json.loads(ruta_json.read_text(encoding="utf-8"))
            self.assertEqual(datos[0]["tipo_alerta"], "PENDIENTE")


class EjecutarTest(unittest.TestCase):
    def test_reporte_incluye_alerta_ya_registrada_hoy(self):
        ahora = datetime.now(timezone.utc)
        incidencia = {
            "id": 1,
            "codigo": "INC-2026-TEST",
            "titulo": "Sin internet",
            "estado": "PENDIENTE",
            "prioridad": "ALTA",
            "categoria": "Red y conectividad",
            "fechaCreacion": (ahora - timedelta(hours=5)).isoformat(),
            "fechaLimite": (ahora + timedelta(hours=48)).isoformat(),
            "tecnicoAsignado": "Sin asignar",
        }

        with tempfile.TemporaryDirectory() as tmp:
            output_dir = Path(tmp)
            state_file = output_dir / "estado_alertas.json"
            clave = f"1:PENDIENTE:{ahora.date().isoformat()}"
            state_file.write_text(json.dumps({clave: ahora.isoformat()}), encoding="utf-8")
            config = Config(
                api_url="http://test",
                username="bot.rpa",
                password="test",
                interval=0,
                horas_pendiente=0,
                horas_por_vencer=4,
                page_size=100,
                output_dir=output_dir,
                state_file=state_file,
            )

            with patch("rpa_incidencias.ClienteIncidencias") as cliente_cls, patch(
                "rpa_incidencias.NotificadorEmail"
            ):
                cliente = cliente_cls.return_value
                cliente.listar_incidencias.return_value = [incidencia]
                codigo = ejecutar(config, dry_run=False, forzar=False, sin_email=True)

            self.assertEqual(codigo, 0)
            cliente.registrar_notificacion.assert_not_called()

            ruta_csv = next(output_dir.glob("rpa_incidencias_*.csv"))
            with ruta_csv.open("r", encoding="utf-8-sig", newline="") as archivo:
                filas = list(csv.DictReader(archivo))

            self.assertEqual(len(filas), 1)
            self.assertEqual(filas[0]["tipo_alerta"], "PENDIENTE")
            self.assertEqual(filas[0]["resultado"], "YA_REGISTRADA")


if __name__ == "__main__":
    unittest.main()
