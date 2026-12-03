FROM shopping-mart/python-base:dev
COPY services/product-service/app /app/app
EXPOSE 5006
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5006"]