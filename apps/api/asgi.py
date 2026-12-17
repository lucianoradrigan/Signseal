"""Punto de entrada ASGI: uvicorn asgi:app"""
from signseal_api.main import create_app

app = create_app()
