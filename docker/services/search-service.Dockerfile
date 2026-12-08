FROM shopping-mart/python-base:dev
COPY services/search-service/app /app/app
EXPOSE 5009
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5009"]