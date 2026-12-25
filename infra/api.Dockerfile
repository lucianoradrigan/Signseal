# API de SignSeal (FastAPI). Las versiones exactas vienen de apps/api/pyproject.toml.
FROM python:3.12-slim
WORKDIR /app
COPY apps/api/pyproject.toml ./
COPY apps/api/signseal_api ./signseal_api
COPY apps/api/asgi.py apps/api/manage.py ./
RUN pip install --no-cache-dir . && useradd -r -u 10001 signseal && mkdir -p /data && chown signseal /data
# después de instalar: con otra carpeta al lado, setuptools no sabe cuál es el paquete
COPY packages/contracts/schemas ./schemas
USER signseal
ENV SIGNSEAL_DATA_DIR=/data SIGNSEAL_CACHE_DIR=/data/cache SIGNSEAL_SCHEMAS_DIR=/app/schemas
EXPOSE 8000
CMD ["uvicorn", "asgi:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
