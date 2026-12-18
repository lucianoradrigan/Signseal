# API de SignSeal (FastAPI). Las versiones exactas vienen de apps/api/pyproject.toml.
FROM python:3.12-slim
WORKDIR /app
COPY apps/api/pyproject.toml ./
COPY apps/api/signseal_api ./signseal_api
COPY apps/api/asgi.py apps/api/manage.py ./
RUN pip install --no-cache-dir . && useradd -r -u 10001 signseal && mkdir -p /data && chown signseal /data
USER signseal
ENV SIGNSEAL_DATA_DIR=/data SIGNSEAL_CACHE_DIR=/data/cache
EXPOSE 8000
CMD ["uvicorn", "asgi:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
