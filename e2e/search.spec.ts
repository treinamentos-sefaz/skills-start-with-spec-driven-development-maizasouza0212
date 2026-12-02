import { type Page, expect, test } from "@playwright/test";

const location = {
  id: 1,
  name: "São Paulo",
  latitude: -23.55,
  longitude: -46.63,
  country: "Brasil",
  country_code: "BR",
  admin1: "São Paulo",
};

const dailyForecast = {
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

test.beforeEach(async ({ page }) => {
  await page.route("**/v1/search?**", (route) =>
    route.fulfill({ json: { results: [location] } }),
  );
  await page.route("**/v1/forecast?**", (route) =>
    route.fulfill({
      json: {
        current: {
          temperature_2m: 24,
          apparent_temperature: 25,
          weather_code: 1,
          wind_speed_10m: 10,
          relative_humidity_2m: 62,
        },
        daily: dailyForecast,
      },
    }),
  );
  await page.goto("/");
});

async function searchAndSelectCity(page: Page) {
  await page
    .getByRole("searchbox", { name: "Nome da cidade" })
    .fill("São Paulo");
  await page.getByRole("button", { name: "Buscar" }).click();
  await page
    .getByRole("button", { name: "Selecionar São Paulo, Brasil" })
    .click();
}

test("baseline: busca uma cidade e apresenta o clima atual", async ({
  page,
}) => {
  await searchAndSelectCity(page);

  const card = page.getByLabel("Clima atual para São Paulo");
  await expect(card).toBeVisible();
  await expect(card).toContainText("24°C");
  await expect(card).toContainText("Principalmente limpo");
  await expect(card).toContainText("Vento: 10 km/h");
  await expect(card).toContainText("Umidade: 62%");
});

test("CA5.1-CA5.3: apresenta sete dias de previsão após buscar e selecionar uma cidade", async ({
  page,
}) => {
  await searchAndSelectCity(page);

  const region = page.getByRole("region", {
    name: "Previsão de 7 dias para São Paulo",
  });
  await expect(region).toBeVisible();
  const days = region.getByRole("listitem");
  await expect(days).toHaveCount(7);

  const expectedDays = [
    { max: 10, min: 1, condition: "Céu limpo" },
    { max: 11, min: 2, condition: "Encoberto" },
    { max: 12, min: 3, condition: "Névoa" },
    { max: 13, min: 4, condition: "Chuva fraca" },
    { max: 14, min: 5, condition: "Pancadas leves" },
    { max: 15, min: 6, condition: "Tempestade" },
    { max: 16, min: 7, condition: "Parcialmente nublado" },
  ];
  for (const [index, expected] of expectedDays.entries()) {
    const day = days.nth(index);
    await expect(day).toContainText(`${expected.max}°C / ${expected.min}°C`);
    await expect(
      day.getByRole("img", { name: expected.condition }),
    ).toBeVisible();
  }
});

test("CA1.4: apresenta erro quando a busca de cidades falha", async ({
  page,
}) => {
  await page.unroute("**/v1/search?**");
  await page.route("**/v1/search?**", (route) =>
    route.fulfill({ status: 500 }),
  );

  await page
    .getByRole("searchbox", { name: "Nome da cidade" })
    .fill("São Paulo");
  await page.getByRole("button", { name: "Buscar" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    "Erro ao buscar localização: 500",
  );
});

test("CA2.5: apresenta loading enquanto consulta o clima", async ({ page }) => {
  await page.unroute("**/v1/forecast?**");
  let releaseForecast: () => void = () => {};
  const forecastRelease = new Promise<void>((resolve) => {
    releaseForecast = resolve;
  });
  await page.route("**/v1/forecast?**", async (route) => {
    await forecastRelease;
    await route.fulfill({
      json: {
        current: {
          temperature_2m: 24,
          apparent_temperature: 25,
          weather_code: 1,
          wind_speed_10m: 10,
          relative_humidity_2m: 62,
        },
      },
    });
  });

  const selection = searchAndSelectCity(page);
  await expect(page.getByText("Carregando clima...")).toBeVisible();
  releaseForecast();
  await selection;
  await expect(page.getByLabel("Clima atual para São Paulo")).toBeVisible();
});

test("CA2.6: apresenta erro quando a consulta do clima falha", async ({
  page,
}) => {
  await page.unroute("**/v1/forecast?**");
  await page.route("**/v1/forecast?**", (route) =>
    route.fulfill({ status: 503 }),
  );

  await searchAndSelectCity(page);

  await expect(page.getByRole("alert")).toHaveText("Erro ao buscar clima: 503");
});
