import { NextResponse } from "next/server";

export type AddressSuggestion = {
  label: string;
  address: string;
  city: string;
};

export const dynamic = "force-dynamic";

type NominatimAddress = {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  postcode?: string;
};

type NominatimHit = {
  display_name: string;
  address?: NominatimAddress;
};

function streetLine(a: NominatimAddress, displayName: string) {
  const fromParts = [a.house_number, a.road ?? a.pedestrian].filter(Boolean).join(" ").trim();
  if (fromParts) return fromParts;
  return displayName.split(",")[0]?.trim() ?? "";
}

function cityLine(a: NominatimAddress) {
  const place = a.city || a.town || a.village || a.municipality || a.county || "";
  const state = a.state?.trim() ?? "";
  const zip = a.postcode?.trim() ?? "";
  const tail = [place, state].filter(Boolean).join(", ");
  return [tail, zip].filter(Boolean).join(" ").trim();
}

function formatHit(row: NominatimHit): AddressSuggestion | null {
  const a = row.address ?? {};
  const address = streetLine(a, row.display_name);
  const city = cityLine(a);
  if (!address) return null;
  const label = city ? `${address}, ${city}` : address;
  return { label, address, city: city || stateFromDisplay(row.display_name) };
}

function stateFromDisplay(displayName: string) {
  const parts = displayName.split(",").map((p) => p.trim());
  const stateZip = parts.find((p) => /\b[A-Z]{2}\b/.test(p) && /\d{5}/.test(p));
  if (stateZip) return stateZip;
  return parts.slice(-3, -1).join(", ") || "";
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3) return NextResponse.json([] satisfies AddressSuggestion[]);

  const params = new URLSearchParams({
    format: "json",
    addressdetails: "1",
    countrycodes: "us",
    limit: "8",
    q,
  });
  const url = `https://nominatim.openstreetmap.org/search?${params}`;

  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "User-Agent": "PaddockParking/1.0 (https://paddockparking.com; inventory-address)",
      },
    });
    if (!res.ok) return NextResponse.json([]);
    const data = (await res.json()) as NominatimHit[];
    const seen = new Set<string>();
    const out: AddressSuggestion[] = [];
    for (const row of data) {
      const hit = formatHit(row);
      if (!hit) continue;
      if (seen.has(hit.label)) continue;
      seen.add(hit.label);
      out.push(hit);
      if (out.length >= 6) break;
    }
    return NextResponse.json(out);
  } catch {
    return NextResponse.json([]);
  }
}