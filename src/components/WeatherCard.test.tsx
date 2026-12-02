import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DailyForecast, WeatherData } from "../types/weather";
import { WeatherCard } from "./WeatherCard";

const weather: WeatherData = {
  location: {
    id: 1,
    name: "São Paulo",
    latitude: -23.55,
    longitude: -46.63,
    country: "Brasil",
    country_code: "BR",
    admin1: "São Paulo",
  },
  current: {
    temperature_2m: 24,
    apparent_temperature: 25,
    weather_code: 1,
    wind_speed_10m: 10,
    relative_humidity_2m: 62,
  },
};

const forecast: DailyForecast = {
  time: [
    "2024-06-01",
    "2024-06-02",
    "2024-06-03",
    "2024-06-04",
    "2024-06-05",
    "2024-06-06",
    "2024-06-07",
  ],
  temperature_2m_max: [10, 11, 12, 13, 14, 15, 16],
  temperature_2m_min: [1, 2, 3, 4, 5, 6, 7],
  weather_code: [0, 3, 45, 61, 80, 95, 2],
};

describe("WeatherCard", () => {
  it("CA2.1-CA2.4: apresenta os dados observáveis do clima atual", () => {
    render(<WeatherCard data={weather} forecast={{ status: "idle" }} />);

    const card = screen.getByLabelText("Clima atual para São Paulo");
    expect(card).toHaveTextContent("24°C");
    expect(card).toHaveTextContent("Sensação: 25°C");
    expect(card).toHaveTextContent("Principalmente limpo");
    expect(card).toHaveTextContent("Vento: 10 km/h");
    expect(card).toHaveTextContent("Umidade: 62%");
  });

  it("CA5.1: apresenta exatamente sete entradas de previsão", () => {
    render(
      <WeatherCard
        data={weather}
        forecast={{ status: "success", data: forecast }}
      />,
    );

    const region = screen.getByRole("region", {
      name: "Previsão de 7 dias para São Paulo",
    });
    expect(within(region).getAllByRole("listitem")).toHaveLength(7);
  });

  it("CA5.2: apresenta máxima e mínima associadas a cada dia", () => {
    render(
      <WeatherCard
        data={weather}
        forecast={{ status: "success", data: forecast }}
      />,
    );

    const items = within(
      screen.getByRole("region", { name: "Previsão de 7 dias para São Paulo" }),
    ).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("10°C / 1°C");
    expect(items[3]).toHaveTextContent("13°C / 4°C");
    expect(items[6]).toHaveTextContent("16°C / 7°C");
  });

  it("CA5.3: apresenta a condição WMO de cada dia", () => {
    render(
      <WeatherCard
        data={weather}
        forecast={{ status: "success", data: forecast }}
      />,
    );

    const items = within(
      screen.getByRole("region", { name: "Previsão de 7 dias para São Paulo" }),
    ).getAllByRole("listitem");
    expect(
      within(items[0]).getByRole("img", { name: "Céu limpo" }),
    ).toBeInTheDocument();
    expect(
      within(items[5]).getByRole("img", { name: "Tempestade" }),
    ).toBeInTheDocument();
    expect(items[2]).toHaveTextContent("Névoa");
  });

  it("CA5.4: mostra erro da previsão sem ocultar o clima atual", () => {
    render(
      <WeatherCard
        data={weather}
        forecast={{ status: "error", message: "Erro ao buscar previsão: 500" }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Erro ao buscar previsão: 500",
    );
    expect(
      screen.getByLabelText("Clima atual para São Paulo"),
    ).toHaveTextContent("24°C");
  });
});
