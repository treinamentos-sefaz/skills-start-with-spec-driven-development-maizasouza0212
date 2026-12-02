import { afterEach, describe, expect, it, vi } from "vitest";
import type { Location } from "../types/weather";
import { fetchDailyForecast, fetchWeather, searchLocations } from "./weather";

afterEach(() => vi.restoreAllMocks());

const location: Location = {
  id: 1,
  name: "São Paulo",
  latitude: -23.55,
  longitude: -46.63,
  country: "Brasil",
  country_code: "BR",
  admin1: "São Paulo",
};

describe("searchLocations", () => {
  it("CA1.2: busca até cinco localizações em português", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ results: [location] }), { status: 200 }),
      );

    await expect(searchLocations(" São Paulo ")).resolves.toEqual([location]);

    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.hostname).toBe("geocoding-api.open-meteo.com");
    expect(url.searchParams.get("name")).toBe("São Paulo");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("language")).toBe("pt");
  });

  it("não chama a rede para uma busca vazia", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(searchLocations("   ")).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("CA1.4: informa o status quando a geocodificação falha", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 503 }),
    );
    await expect(searchLocations("São Paulo")).rejects.toThrow(/503/);
  });
});

describe("fetchWeather", () => {
  it("CA2.1-CA2.4: solicita somente o clima atual", async () => {
    const current = {
      temperature_2m: 24,
      apparent_temperature: 25,
      weather_code: 1,
      wind_speed_10m: 10,
      relative_humidity_2m: 62,
    };
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ current }), { status: 200 }),
      );

    await expect(fetchWeather(location)).resolves.toEqual({
      location,
      current,
    });

    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.hostname).toBe("api.open-meteo.com");
    expect(url.searchParams.get("current")).toContain("temperature_2m");
    expect(url.searchParams.get("timezone")).toBe("auto");
  });

  it("CA2.6: informa o status quando a consulta do clima falha", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 500 }),
    );
    await expect(fetchWeather(location)).rejects.toThrow(/500/);
  });
});

describe("fetchDailyForecast", () => {
  const daily = {
    time: [
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
    ],
    temperature_2m_max: [31, 29.5, 27, 33.2, 25.1, 30, 22.4],
    temperature_2m_min: [20, 19.8, 17.3, 21.6, 16, 18.9, 14.2],
    weather_code: [0, 3, 61, 95, 2, 45, 71],
  };

  it("CA5.1-CA5.3: solicita sete dias com máxima, mínima e código WMO", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ daily }), { status: 200 }),
      );

    const result = await fetchDailyForecast(location);

    expect(result.time).toHaveLength(7);
    expect(result.temperature_2m_max).toEqual(daily.temperature_2m_max);
    expect(result.temperature_2m_min).toEqual(daily.temperature_2m_min);
    expect(result.weather_code).toEqual(daily.weather_code);

    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.hostname).toBe("api.open-meteo.com");
    expect(url.searchParams.get("daily")).toBe(
      "temperature_2m_max,temperature_2m_min,weather_code",
    );
    expect(url.searchParams.get("forecast_days")).toBe("7");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.has("current")).toBe(false);
  });

  it("CA5.4: informa o status quando a previsão falha, sem alterar o clima atual", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 500 }),
    );
    await expect(fetchDailyForecast(location)).rejects.toThrow(/500/);
  });

  it("CA5.4: trata resposta sem dados diários como falha da previsão", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ current: {} }), { status: 200 }),
    );
    await expect(fetchDailyForecast(location)).rejects.toThrow(
      /sem dados diários/,
    );
  });
});
