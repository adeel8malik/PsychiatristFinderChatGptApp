export interface ProviderSummary {
  id: string;
  name: string;
  photo_url: string;
  rating: number;
  price_usd: number;
  city: string;
  state: string;
  specialties: string[];
}

export interface ProviderDetail extends ProviderSummary {
  bio: string;
  modalities: string[];
  languages: string[];
}

export interface Slot {
  iso: string;
  label: string;
}

export interface BookingRecord {
  id: string;
  provider_id: string;
  slot_iso: string;
  status: "confirmed";
}
