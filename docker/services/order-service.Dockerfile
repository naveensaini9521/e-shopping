FROM shopping-mart/python-base:dev

COPY services/order-service/app /app/app

EXPOSE 5002

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5002"]
