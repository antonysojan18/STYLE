import type { WeatherContext } from "@/types/wardrobe";

export const PRESET_LOCATIONS = {
  toowoomba: {
    locationKey: "toowoomba" as const,
    place: "Toowoomba, AU",
    latitude: -27.5598,
    longitude: 151.9507,
  },
  palakkad: {
    locationKey: "palakkad" as const,
    place: "Palakkad, IN",
    latitude: 10.7867,
    longitude: 76.6548,
  },
};

function describeWeatherCode(code: number, tempC: number): { condition: "sun" | "cloud" | "rain"; detail: string } {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 99)) {
    return { condition: "rain", detail: "Showers likely" };
  }
  if (code >= 1 && code <= 48) {
    return {
      condition: "cloud",
      detail: tempC <= 18 ? "Crisp & overcast" : "Partly cloudy",
    };
  }
  return {
    condition: "sun",
    detail: tempC >= 28 ? "Warm & bright" : tempC <= 18 ? "Crisp & clear" : "Mild & clear",
  };
}

export function buildFallbackWeather(key: "toowoomba" | "palakkad"): WeatherContext {
  if (key === "palakkad") {
    return {
      locationKey: "palakkad",
      place: "Palakkad, IN",
      latitude: PRESET_LOCATIONS.palakkad.latitude,
      longitude: PRESET_LOCATIONS.palakkad.longitude,
      temperatureC: 31,
      apparentTemperatureC: 34,
      minTempC: 25,
      maxTempC: 34,
      rainProbability: 20,
      condition: "sun",
      detail: "Humid afternoon",
      note: "31°C (feels 34°C) · Humid afternoon · 25–34°C · 20% rain",
      timezone: "Asia/Kolkata",
      isFallback: true,
    };
  }
  return {
    locationKey: "toowoomba",
    place: "Toowoomba, AU",
    latitude: PRESET_LOCATIONS.toowoomba.latitude,
    longitude: PRESET_LOCATIONS.toowoomba.longitude,
    temperatureC: 16,
    apparentTemperatureC: 14,
    minTempC: 11,
    maxTempC: 21,
    rainProbability: 10,
    condition: "cloud",
    detail: "Chilly morning",
    note: "16°C (feels 14°C) · Chilly morning · 11–21°C · 10% rain",
    timezone: "Australia/Brisbane",
    isFallback: true,
  };
}

export async function fetchOpenMeteoWeather(params: {
  locationKey?: "toowoomba" | "palakkad" | "geolocation";
  lat?: number;
  lon?: number;
  place?: string;
}): Promise<WeatherContext> {
  const key = params.locationKey ?? "toowoomba";
  const preset = key === "palakkad" ? PRESET_LOCATIONS.palakkad : PRESET_LOCATIONS.toowoomba;

  const latitude = typeof params.lat === "number" && Number.isFinite(params.lat) ? params.lat : preset.latitude;
  const longitude = typeof params.lon === "number" && Number.isFinite(params.lon) ? params.lon : preset.longitude;
  const place = params.place?.trim() || (key === "geolocation" ? "Current location" : preset.place);

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("current", "temperature_2m,apparent_temperature,weather_code");
  url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min,precipitation_probability_max");
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "1");

  const response = await fetch(url.toString(), {
    next: { revalidate: 900 },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo returned ${response.status}`);
  }

  const data = (await response.json()) as {
    timezone?: string;
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      weather_code?: number;
    };
    daily?: {
      temperature_2m_min?: number[];
      temperature_2m_max?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const temperatureC = Math.round(data.current?.temperature_2m ?? 18);
  const apparentTemperatureC = Math.round(data.current?.apparent_temperature ?? temperatureC);
  const weatherCode = data.current?.weather_code ?? 0;
  const minTempC = Math.round(data.daily?.temperature_2m_min?.[0] ?? temperatureC - 3);
  const maxTempC = Math.round(data.daily?.temperature_2m_max?.[0] ?? temperatureC + 4);
  const rainProbability = Math.round(data.daily?.precipitation_probability_max?.[0] ?? 0);

  const { condition, detail } = describeWeatherCode(weatherCode, temperatureC);
  const note = `${temperatureC}°C (feels ${apparentTemperatureC}°C) · ${detail} · ${minTempC}–${maxTempC}°C · ${rainProbability}% rain`;

  return {
    locationKey: key,
    place,
    latitude,
    longitude,
    temperatureC,
    apparentTemperatureC,
    minTempC,
    maxTempC,
    rainProbability,
    condition,
    detail,
    note,
    timezone: data.timezone || (key === "palakkad" ? "Asia/Kolkata" : key === "toowoomba" ? "Australia/Brisbane" : undefined),
    isFallback: false,
  };
}
