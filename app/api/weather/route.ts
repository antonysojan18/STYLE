import { NextRequest, NextResponse } from "next/server";
import { buildFallbackWeather, fetchOpenMeteoWeather } from "@/lib/weather";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const locationParam = searchParams.get("location");
  const locationKey =
    locationParam === "palakkad" || locationParam === "geolocation"
      ? locationParam
      : "toowoomba";

  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");
  const placeParam = searchParams.get("place") ?? undefined;

  const lat = latParam !== null ? Number(latParam) : undefined;
  const lon = lonParam !== null ? Number(lonParam) : undefined;

  try {
    const weather = await fetchOpenMeteoWeather({
      locationKey,
      lat,
      lon,
      place: placeParam,
    });
    return NextResponse.json(weather);
  } catch (error) {
    console.warn("Weather API fallback activated:", error);
    const fallback = buildFallbackWeather(locationKey === "palakkad" ? "palakkad" : "toowoomba");
    return NextResponse.json(fallback);
  }
}
