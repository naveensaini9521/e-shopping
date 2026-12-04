FROM shopping-mart/python-base:dev

COPY services/store-service/app /app/app

EXPOSE 5005

# The upstream Dockerfile exposes 5005 but starts uvicorn on 5006; we use 5005.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5005"]
