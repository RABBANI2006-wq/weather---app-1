import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import axios from "axios";
import Favorite from "./models/Favorite.js";
import History from "./models/History.js";

const app = express();
const BASE_URL = "https://api.openweathermap.org/data/2.5";

app.use(cors({ origin: process.env.CLIENT_URL || "*" }));
app.use(express.json());

function buildParams(query) {
  const { city, lat, lon } = query;
  const params = { appid: process.env.WEATHER_API_KEY, units: "metric" };
  if (city && city.trim()) {
    params.q = city.trim();
  } else if (lat && lon) {
    params.lat = lat;
    params.lon = lon;
  } else {
    return null;
  }
  return params;
}

function handleError(res, err) {
  if (err.response) {
    const status = err.response.status;
    const message = status === 404 ? "City not found" : err.response.data.message || "Weather service error";
    return res.status(status).json({ message });
  }
  return res.status(500).json({ message: "Server error" });
}

async function saveHistory(entry) {
  try {
    await History.deleteMany({ name: entry.name, country: entry.country });
    await History.create(entry);
    const old = await History.find().sort({ createdAt: -1 }).skip(8).select("_id");
    if (old.length) {
      await History.deleteMany({ _id: { $in: old.map((o) => o._id) } });
    }
  } catch (err) {
    console.error("History save failed:", err.message);
  }
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/weather/current", async (req, res) => {
  const params = buildParams(req.query);
  if (!params) return res.status(400).json({ message: "City or coordinates required" });

  try {
    const { data: d } = await axios.get(`${BASE_URL}/weather`, { params });

    const result = {
      name: d.name,
      country: d.sys.country,
      temp: Math.round(d.main.temp),
      feelsLike: Math.round(d.main.feels_like),
      tempMin: Math.round(d.main.temp_min),
      tempMax: Math.round(d.main.temp_max),
      humidity: d.main.humidity,
      pressure: d.main.pressure,
      windSpeed: d.wind.speed,
      visibility: d.visibility,
      clouds: d.clouds.all,
      main: d.weather[0].main,
      description: d.weather[0].description,
      icon: d.weather[0].icon,
      sunrise: d.sys.sunrise,
      sunset: d.sys.sunset,
      timezone: d.timezone,
      lat: d.coord.lat,
      lon: d.coord.lon
    };

    await saveHistory({
      name: result.name,
      country: result.country,
      temp: result.temp,
      description: result.description,
      icon: result.icon
    });

    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/weather/forecast", async (req, res) => {
  const params = buildParams(req.query);
  if (!params) return res.status(400).json({ message: "City or coordinates required" });

  try {
    const { data } = await axios.get(`${BASE_URL}/forecast`, { params });
    const tz = data.city.timezone;
    const days = {};

    data.list.forEach((item) => {
      const local = new Date((item.dt + tz) * 1000).toISOString();
      const date = local.slice(0, 10);
      const hour = parseInt(local.slice(11, 13), 10);
      const gap = Math.abs(hour - 12);

      if (!days[date]) {
        days[date] = { date, min: Infinity, max: -Infinity, best: item, bestGap: gap };
      }

      const day = days[date];
      day.min = Math.min(day.min, item.main.temp_min);
      day.max = Math.max(day.max, item.main.temp_max);
      if (gap < day.bestGap) {
        day.best = item;
        day.bestGap = gap;
      }
    });

    const daily = Object.values(days)
      .slice(0, 5)
      .map((d) => ({
        date: d.date,
        min: Math.round(d.min),
        max: Math.round(d.max),
        description: d.best.weather[0].description,
        icon: d.best.weather[0].icon,
        pop: Math.round((d.best.pop || 0) * 100)
      }));

    const hourly = data.list.slice(0, 8).map((i) => ({
      dt: i.dt,
      temp: Math.round(i.main.temp),
      icon: i.weather[0].icon,
      pop: Math.round((i.pop || 0) * 100)
    }));

    res.json({ timezone: tz, daily, hourly });
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/favorites", async (req, res) => {
  try {
    const items = await Favorite.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: "Could not load favorites" });
  }
});

app.post("/api/favorites", async (req, res) => {
  try {
    const { name, country } = req.body;
    if (!name) return res.status(400).json({ message: "City name required" });
    const item = await Favorite.create({ name, country: country || "" });
    res.status(201).json(item);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "Already in favorites" });
    res.status(500).json({ message: "Could not add favorite" });
  }
});

app.delete("/api/favorites/:id", async (req, res) => {
  try {
    const item = await Favorite.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Favorite not found" });
    res.json({ message: "Removed" });
  } catch (err) {
    res.status(500).json({ message: "Could not remove favorite" });
  }
});

app.get("/api/history", async (req, res) => {
  try {
    const items = await History.find().sort({ createdAt: -1 }).limit(8);
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: "Could not load history" });
  }
});

app.delete("/api/history", async (req, res) => {
  try {
    await History.deleteMany({});
    res.json({ message: "History cleared" });
  } catch (err) {
    res.status(500).json({ message: "Could not clear history" });
  }
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
