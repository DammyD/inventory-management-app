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

const FALLBACK_PHOTOS: LandingPhoto[] = [
  {
    id: "9urrzNhb3PU",
    src: "https://images.unsplash.com/photo-1590099033615-be195f8d575c?auto=format&fit=crop&w=1080&q=80",
    alt: "Gray leather peep toe sandals",
    photographer: "Chitto Cancio",
    photographerUrl: "https://unsplash.com/@chitz201",
  },
  {
    id: "be4eoee4who",
    src: "https://images.unsplash.com/photo-1613987876445-fcb353cd8e27?auto=format&fit=crop&w=1080&q=80",
    alt: "Red and white shoe by a table",
    photographer: "Mona Siswanto",
    photographerUrl: "https://unsplash.com/@monsswnt",
  },
  {
    id: "_pdbqMcNWus",
    src: "https://images.unsplash.com/photo-1553545985-1e0d8781d5db?auto=format&fit=crop&w=1080&q=80",
    alt: "Woman wearing brown leather sandals",
    photographer: "Apostolos Vamvouras",
    photographerUrl: "https://unsplash.com/@apostolosv",
  },
  {
    id: "s7TceQs70xs",
    src: "https://images.unsplash.com/photo-1585488434451-7ee645d0574b?auto=format&fit=crop&w=1080&q=80",
    alt: "Black and pink peep toe sandals",
    photographer: "Trinh Minh Thu",
    photographerUrl: "https://unsplash.com/@imdauphong",
  },
  {
    id: "BaPZMnH2o-s",
    src: "https://images.unsplash.com/photo-1662132090920-060bba5cdf18?auto=format&fit=crop&w=1080&q=80",
    alt: "A close-up of a person's feet",
    photographer: "Konstantin Shmatov",
    photographerUrl: "https://unsplash.com/@shmatov",
  },
  {
    id: "RGYBDUHYbyM",
    src: "https://images.unsplash.com/photo-1627141792925-eddee39cf275?auto=format&fit=crop&w=1080&q=80",
    alt: "Woman in black leather peep toe heeled shoes",
    photographer: "Femme Spirit",
    photographerUrl: "https://unsplash.com/@femmespirit",
  },
  {
    id: "62GjTkG9_dM",
    src: "https://images.unsplash.com/photo-1614634717465-eb3d6bc8d930?auto=format&fit=crop&w=1080&q=80",
    alt: "Woman in white peep toe heeled sandals",
    photographer: "Eugenia Pan'kiv",
    photographerUrl: "https://unsplash.com/@eugenivy_now",
  },
  {
    id: "r0YH_Dz_Zw4",
    src: "https://images.unsplash.com/photo-1563112643-5b286536a949?auto=format&fit=crop&w=1080&q=80",
    alt: "Grayscale photo of woman's foot wearing open toe sandals",
    photographer: "Jackson Sylvester",
    photographerUrl: "https://unsplash.com/@jahkey87",
  },
];

async function fetchPhotos(): Promise<LandingPhoto[]> {
  "use cache";
  cacheLife("hours");

  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return FALLBACK_PHOTOS;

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
    return FALLBACK_PHOTOS;
  }
}