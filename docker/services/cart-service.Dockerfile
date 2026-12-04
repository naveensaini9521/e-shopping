FROM shopping-mart/python-base:dev

COPY services/cart-service/app /app/app

EXPOSE 5001

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5001"]
