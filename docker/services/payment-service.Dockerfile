FROM shopping-mart/python-base:dev

COPY services/payment-service/app /app/app

EXPOSE 5003

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5003"]
