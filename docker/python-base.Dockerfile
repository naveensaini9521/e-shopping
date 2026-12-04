FROM python:3.12-slim

WORKDIR /app

COPY shared /app/shared
COPY reqs /tmp/reqs

# All service requirements are installed once and shared by the service images.
RUN set -eu; for req in /tmp/reqs/*.txt; do pip install --no-cache-dir -r "$req"; done

COPY sitecustomize.py /usr/local/lib/python3.12/site-packages/sitecustomize.py

ENV PYTHONPATH=/app
