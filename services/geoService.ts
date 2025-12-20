
import { City } from "../components/FlightVisualizer";

/**
 * Resolves a city name to coordinates using the Open-Meteo Geocoding API.
 * This service is highly reliable, free, requires no API key, and is 
 * significantly more permissive with CORS than other public geocoders.
 */
export async function resolveCityCoordinates(cityName: string): Promise<City> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Geocoding service error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
      throw new Error(`No results found for "${cityName}". Please try a major city name.`);
    }

    const result = data.results[0];
    
    // Construct a clean label (e.g., "Paris, France")
    const cityLabel = result.name;
    const countryLabel = result.country ? `, ${result.country}` : '';

    return {
      label: `${cityLabel}${countryLabel}`,
      lat: result.latitude,
      lon: result.longitude,
      // Professional aesthetic color palette
      color: [0x6366f1, 0x8b5cf6, 0xec4899, 0x3b82f6, 0x10b981][Math.floor(Math.random() * 5)]
    };
  } catch (err) {
    console.error("Geocoding failure:", err);
    
    // If it's a real network block, provide context
    if (err instanceof TypeError && err.message === 'Failed to fetch') {
      throw new Error("Connection Blocked: The browser or network is preventing access to the geocoding service. Please check your firewall or try a different network.");
    }
    
    throw err instanceof Error ? err : new Error("Unknown geocoding error.");
  }
}
