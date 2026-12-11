import { cacheLife } from "next/cache";
import { APP_NAME } from "./brand";

export type LandingPhoto = {
  id: string;
  src: string;
  alt: string;
  photographer: string;
  photographerUrl: string;
};

// Change this to change which photos appear.
const QUERY = "shoes sandals heels";

export const UNSPLASH_UTM = `utm_source=${encodeURIComponent(
  APP_NAME.toLowerCase().replace(/\s+/g, "_")
)}&utm_medium=referral`;

type ApiPhoto = {
  id: string;
  alt_description: string | null;
  urls: { regular: string };
  user: { name: string; links: { html: string } };
};

async function fetchPhotos(): Promise<LandingPhoto[]> {
  "use cache";
  cacheLife("hours");

  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) throw new Error("UNSPLASH_ACCESS_KEY is not set.");

  // Optional: point this at a collection you curated on Unsplash for a consistent look.
  const collectionId = process.env.UNSPLASH_COLLECTION_ID;
  const url = collectionId
    ? `https://api.unsplash.com/collections/${encodeURIComponent(collectionId)}/photos?per_page=10&orientation=portrait`
    : `https://api.unsplash.com/search/photos?query=${encodeURIComponent(QUERY)}&per_page=10&orientation=portrait&content_filter=high`;

  const res = await fetch(url, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
  });
  if (!res.ok) throw new Error(`Unsplash responded with ${res.status}.`);

  const data: ApiPhoto[] | { results: ApiPhoto[] } = await res.json();
  const photos = Array.isArray(data) ? data : data.results;

  return photos.slice(0, 8).map((photo) => ({
    id: photo.id,
    src: photo.urls.regular,
    alt: photo.alt_description ?? "A pair of shoes",
    photographer: photo.user.name,
    photographerUrl: photo.user.links.html,
  }));
}

// A failure shows the plain placeholder instead of breaking the page.
export async function getLandingPhotos(): Promise<LandingPhoto[]> {
  try {
    return await fetchPhotos();
  } catch (error) {
    console.error("Could not load landing photos:", error);
    return [];
  }
}