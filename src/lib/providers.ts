import { PROVIDERS } from "../data/mockProviders.js";
import { ProviderDetail, ProviderSummary } from "../types.js";

export interface SearchProvidersInput {
  q?: string;
  city?: string;
  priceMax?: number;
}

export function toSummary(provider: ProviderDetail): ProviderSummary {
  const { bio: _bio, modalities: _modalities, languages: _languages, ...summary } = provider;
  return summary;
}

export function getProviderById(id: string): ProviderDetail | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function listAllProviders(): ProviderDetail[] {
  return [...PROVIDERS];
}

export function searchProviders(input: SearchProvidersInput): ProviderDetail[] {
  const { q, city, priceMax } = input;
  const normalizedQuery = q?.trim().toLowerCase() ?? "";
  const normalizedCity = city?.trim().toLowerCase();

  const matches: ProviderDetail[] = [];

  for (const provider of PROVIDERS) {
    if (normalizedCity && provider.city.toLowerCase() !== normalizedCity) {
      continue;
    }

    if (typeof priceMax === "number" && provider.price_usd > priceMax) {
      continue;
    }

    if (normalizedQuery) {
      const haystack = [
        provider.name,
        provider.city,
        provider.state,
        provider.specialties.join(" "),
        provider.modalities.join(" "),
        provider.languages.join(" ")
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(normalizedQuery)) {
        continue;
      }
    }

    matches.push(provider);
  }

  return matches.sort((a, b) => b.rating - a.rating).slice(0, 10);
}
