"""Envío de correos del bot RPA (opcional).

Si no se configura SMTP, el bot sigue funcionando y registra la notificación
únicamente en la plataforma (canal SISTEMA).
"""

from __future__ import annotations

import logging
import os
import smtplib
from email.message import EmailMessage

LOG = logging.getLogger("rpa.email")


class NotificadorEmail:
    def __init__(self) -> None:
        self.host = os.getenv("SMTP_HOST", "").strip()
        self.port = int(os.getenv("SMTP_PORT", "587"))
        self.usuario = os.getenv("SMTP_USER", "").strip()
        self.password = os.getenv("SMTP_PASSWORD", "")
        self.remitente = os.getenv("SMTP_FROM", self.usuario).strip()
        self.destinatarios = [
            correo.strip()
            for correo in os.getenv("SMTP_TO", "").split(",")
            if correo.strip()
        ]
        self.usar_tls = os.getenv("SMTP_TLS", "true").lower() != "false"
        self.usar_ssl = os.getenv("SMTP_SSL", "false").lower() == "true"

    @property
    def configurado(self) -> bool:
        return bool(self.host and self.remitente and self.destinatarios)

    def enviar(self, asunto: str, cuerpo: str) -> bool:
        if not self.configurado:
            LOG.info("SMTP no configurado; se omite el envío de correo")
            return False

        mensaje = EmailMessage()
        mensaje["Subject"] = asunto
        mensaje["From"] = self.remitente
        mensaje["To"] = ", ".join(self.destinatarios)
        mensaje.set_content(cuerpo)

        try:
            if self.usar_ssl:
                with smtplib.SMTP_SSL(self.host, self.port, timeout=20) as smtp:
                    if self.usuario:
                        smtp.login(self.usuario, self.password)
                    smtp.send_message(mensaje)
            else:
                with smtplib.SMTP(self.host, self.port, timeout=20) as smtp:
                    if self.usar_tls:
                        smtp.starttls()
                    if self.usuario:
                        smtp.login(self.usuario, self.password)
                    smtp.send_message(mensaje)
            LOG.info("Correo enviado a %s", ", ".join(self.destinatarios))
            return True
        except Exception as exc:  # noqa: BLE001 - el bot no debe caerse por SMTP
            LOG.error("No se pudo enviar el correo: %s", exc)
            return False
