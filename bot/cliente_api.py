"""Cliente HTTP del bot RPA para consumir la API de incidencias."""

from __future__ import annotations

import logging
from typing import Any

import requests

LOG = logging.getLogger("rpa.api")


class ApiError(RuntimeError):
    pass


class ClienteIncidencias:
    def __init__(
        self,
        base_url: str,
        username: str,
        password: str,
        timeout: float = 20.0,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.username = username
        self.password = password
        self.timeout = timeout
        self._session = requests.Session()
        self._token: str | None = None

    def login(self) -> None:
        url = f"{self.base_url}/api/auth/login"
        respuesta = self._session.post(
            url,
            json={"username": self.username, "password": self.password},
            timeout=self.timeout,
        )
        if respuesta.status_code >= 400:
            raise ApiError(
                f"No se pudo iniciar sesión ({respuesta.status_code}): {respuesta.text[:300]}"
            )
        datos = respuesta.json()
        token = datos.get("token")
        if not token:
            raise ApiError("La respuesta de login no contiene el token JWT")
        self._token = token
        LOG.info("Sesión iniciada como %s", self.username)

    def _headers(self) -> dict[str, str]:
        if not self._token:
            self.login()
        return {
            "Authorization": f"Bearer {self._token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _request(self, metodo: str, ruta: str, **kwargs: Any) -> requests.Response:
        url = f"{self.base_url}{ruta}"
        respuesta = self._session.request(
            metodo,
            url,
            headers=self._headers(),
            timeout=self.timeout,
            **kwargs,
        )
        if respuesta.status_code == 401:
            LOG.warning("Token expirado o inválido; renovando sesión")
            self.login()
            respuesta = self._session.request(
                metodo,
                url,
                headers=self._headers(),
                timeout=self.timeout,
                **kwargs,
            )
        if respuesta.status_code >= 400:
            raise ApiError(
                f"{metodo} {ruta} falló ({respuesta.status_code}): {respuesta.text[:300]}"
            )
        return respuesta

    def listar_incidencias(self, page_size: int = 100) -> list[dict[str, Any]]:
        incidencias: list[dict[str, Any]] = []
        pagina = 0
        while True:
            respuesta = self._request(
                "GET",
                "/api/incidencias",
                params={
                    "page": pagina,
                    "size": page_size,
                    "sort": "fechaCreacion,desc",
                },
            )
            datos = respuesta.json()
            contenido = datos.get("content", [])
            incidencias.extend(contenido)

            total_paginas = datos.get("totalPages", 1)
            ultima = datos.get("last", pagina + 1 >= total_paginas)
            LOG.info(
                "Página %s/%s leída (%s incidencias)",
                pagina + 1,
                total_paginas,
                len(contenido),
            )
            if ultima or pagina + 1 >= total_paginas:
                break
            pagina += 1
        return incidencias

    def registrar_notificacion(
        self,
        incidencia_id: int,
        tipo: str,
        mensaje: str,
        canal: str = "SISTEMA",
    ) -> dict[str, Any]:
        respuesta = self._request(
            "POST",
            f"/api/incidencias/{incidencia_id}/notificaciones",
            json={
                "tipo": tipo,
                "canal": canal,
                "mensaje": mensaje,
            },
        )
        return respuesta.json()

    def cerrar(self) -> None:
        self._session.close()
