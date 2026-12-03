# Weather App - Server

Express and MongoDB backend for the MERN weather app. It fetches data from OpenWeatherMap and stores favorite cities and recent searches.

## Structure

    weather-server/
    ├── models/
    │   ├── Favorite.js
    │   └── History.js
    ├── .env.example
    ├── .gitignore
    ├── index.js
    ├── package.json
    └── README.md

`package-lock.json` is created automatically when you run `npm install`.

## Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB Atlas connection string
- Free API key from https://openweathermap.org/api

## Setup

    npm install
    cp .env.example .env

On Windows, use `copy .env.example .env`.

Fill in `.env`:

    PORT=5000
    MONGO_URI=mongodb://127.0.0.1:27017/weatherapp
    WEATHER_API_KEY=your_openweathermap_api_key
    CLIENT_URL=http://localhost:5173

Run:

    npm run dev

For production use `npm start`.

## API Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| GET | /api/weather/current?city=Paris | Current weather by city |
| GET | /api/weather/current?lat=12.9&lon=77.6 | Current weather by coordinates |
| GET | /api/weather/forecast?city=Paris | Hourly and 5-day forecast |
| GET | /api/favorites | List favorites |
| POST | /api/favorites | Add favorite, body: {name, country} |
| DELETE | /api/favorites/:id | Remove favorite |
| GET | /api/history | List recent searches |
| DELETE | /api/history | Clear recent searches |
| GET | /api/health | Health check |

## Troubleshooting

- 401 error: the API key is wrong or not activated yet. Wait a few minutes.
- MongoDB connection failed: check that MongoDB is running and `MONGO_URI` is correct.
- CORS error: make sure `CLIENT_URL` matches the address of the client.
