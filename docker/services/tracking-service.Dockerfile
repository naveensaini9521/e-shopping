FROM shopping-mart/python-base:dev
COPY services/tracking-service/app /app/app
EXPOSE 5010
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5010"]