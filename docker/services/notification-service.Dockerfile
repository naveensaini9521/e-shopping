FROM shopping-mart/python-base:dev
COPY services/notification-service/app /app/app
EXPOSE 5008
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5008"]