FROM shopping-mart/python-base:dev
COPY services/media-service/app /app/app
EXPOSE 5007
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5007"]