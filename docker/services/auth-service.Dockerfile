FROM shopping-mart/python-base:dev

COPY services/auth-service/app /app/app
COPY seed.py /app/seed.py

EXPOSE 5004

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5004"]
