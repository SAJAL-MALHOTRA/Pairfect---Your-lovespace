import { NextResponse } from "next/server";
import { findCity } from "@/lib/city-catalog";
import { getCachedWeather, setCachedWeather, WeatherData } from "@/lib/weather-cache";
import { getWeatherInfo } from "@/lib/weather-codes";

// Sliding-window rate limiter per client IP to protect upstream weather API
const weatherRateLimitMap = new Map<string, number[]>();
const WEATHER_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_WEATHER_REQUESTS_PER_MINUTE = 30; // Max 30 lookups per IP per minute

function isWeatherRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (weatherRateLimitMap.get(ip) || []).filter(
    (t) => now - t < WEATHER_WINDOW_MS
  );

  if (timestamps.length >= MAX_WEATHER_REQUESTS_PER_MINUTE) {
    weatherRateLimitMap.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  weatherRateLimitMap.set(ip, timestamps);

  if (weatherRateLimitMap.size > 5000) {
    for (const [key, times] of weatherRateLimitMap.entries()) {
      const valid = times.filter((t) => now - t < WEATHER_WINDOW_MS);
      if (valid.length === 0) {
        weatherRateLimitMap.delete(key);
      } else {
        weatherRateLimitMap.set(key, valid);
      }
    }
  }

  return false;
}

export async function GET(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      request.headers.get("x-real-ip") ||
      "anonymous";

    if (isWeatherRateLimited(ip)) {
      return NextResponse.json(
        { error: "Too many weather queries. Please pause before checking the weather again." },
        { status: 429 }
      );
    }
    const { searchParams } = new URL(request.url);
    const cityName = searchParams.get("city");
    const countryName = searchParams.get("country") || "India";

    if (!cityName) {
      return NextResponse.json({ error: "City parameter is required" }, { status: 400 });
    }

    // 1. Check in-memory weather cache first
    const cached = getCachedWeather(cityName, countryName);
    if (cached) {
      return NextResponse.json({ weather: cached, cached: true });
    }

    // 2. Look up internal server coordinates (NEVER exposed to client)
    const cityEntry = findCity(cityName, countryName);
    if (!cityEntry) return NextResponse.json({ error: "Weather is unavailable for this city." }, { status: 404 });
    const { latitude: lat, longitude: lng } = cityEntry;
    // 3. Fetch current weather from Open-Meteo (server-to-server request)
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day`;
    
    const weatherRes = await fetch(weatherUrl, { next: { revalidate: 900 } });

    if (!weatherRes.ok) {
      throw new Error(`Weather API returned status ${weatherRes.status}`);
    }

    const raw = await weatherRes.json();
    const current = raw.current;
    if (!current || !["temperature_2m", "apparent_temperature", "relative_humidity_2m", "wind_speed_10m", "precipitation", "weather_code", "is_day"].every(field => Number.isFinite(current[field]))) {
      throw new Error("Weather provider returned incomplete readings");
    }

    const info = getWeatherInfo(current.weather_code);

    const weatherData: WeatherData = {
      temperature: Math.round(current.temperature_2m),
      feelsLike: Math.round(current.apparent_temperature),
      humidity: Math.round(current.relative_humidity_2m),
      windSpeed: Math.round(current.wind_speed_10m),
      precipitation: Math.round(current.precipitation),
      weatherCode: current.weather_code,
      description: info.description,
      icon: info.icon,
      isDay: current.is_day === 1,
      updatedAt: new Date().toISOString(),
    };

    // 4. Store in server cache for 15 minutes
    setCachedWeather(cityName, countryName, weatherData);

    // 5. Return sanitized weather data (NO coordinates)
    return NextResponse.json({ weather: weatherData, cached: false });
  } catch {
    return NextResponse.json({ error: "Weather is temporarily unavailable." }, { status: 503 });
  }
}
