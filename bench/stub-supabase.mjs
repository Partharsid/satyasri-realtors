// Local fake of the Supabase REST/auth endpoints this site reads, with fixed (seeded) data. Never talks to the live backend.
//   node bench/stub-supabase.mjs   (port 4510)
import http from "node:http";

export const STUB_PORT = 4510;
const AREAS = ["hitech-city", "gachibowli", "kondapur", "kokapet", "manikonda", "financial-district"];
const PHOTOS = ["interior-living", "interior-bedroom", "interior-kitchen", "interior-lounge", "interior-luxury", "villa-modern", "land-plots", "land-fields"].map((n) => `/media/photos/${n}.jpg`);
const TYPES = ["Apartment", "Villa", "Land", "Commercial"];
const lorem = "Well connected gated community close to the IT corridor, with 24x7 security, power backup and a clubhouse. ".repeat(6);

const listings = Array.from({ length: 48 }, (_, i) => ({
  id: `l${i}`, slug: `bench-listing-${i}`, title: `Bench ${TYPES[i % 4]} ${i} in ${AREAS[i % 6]}`,
  summary: lorem.slice(0, 160), description: lorem.repeat(3), price: `₹${(40 + i) * 100000}`, price_value: (40 + i) * 100000,
  price_unit: "total", type: TYPES[i % 4], transaction: i % 5 === 0 ? "Rent" : "Sale", status: i % 9 === 0 ? "sold" : "available",
  isFeatured: i % 6 === 0, sort_order: i, area_key: AREAS[i % 6], thumbnail: PHOTOS[i % 8],
  images: Array.from({ length: 8 }, (_, k) => PHOTOS[(i + k) % 8]),
  location_area: AREAS[i % 6], location_city: "Hyderabad", location_state: "Telangana", location_full_address: "Bench Road, Hyderabad",
  specs_area: "1800 sq ft", specs_bedrooms: 3, specs_bathrooms: 3, specs_facing: "East", specs_floor: "5", specs_furnishing: "Semi", specs_parking: "2", specs_availability: "Ready", specs_tenant_restriction: null,
  features: ["Gated", "Park"], amenities: ["Pool", "Gym", "Clubhouse", "Security"], created_at: "2026-01-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z",
}));
const md = (i) => `## Section ${i}\n\n${"Hyderabad real estate keeps moving; here is what buyers should check before booking. ".repeat(20)}\n\n- Point one\n- Point two\n- Point three\n\n${"More detail on registration, RERA and loans. ".repeat(30)}\n\n### Sub\n\n${lorem.repeat(4)}`;
const posts = Array.from({ length: 14 }, (_, i) => ({
  id: `p${i}`, slug: `bench-post-${i}`, title: `Bench post ${i}`, excerpt: lorem.slice(0, 140), content: [1, 2, 3, 4].map(md).join("\n\n"),
  cover: PHOTOS[i % 8], published: true, published_at: `2026-0${(i % 9) + 1}-10T00:00:00Z`, updated_at: "2026-11-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z",
}));
const reviews = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, author: `Client ${i}`, body: lorem.slice(0, 220), rating: 5, year: 2025, source: "Google", sort_order: i, visible: true }));
const settings = [{ key: "rera_number", value: "P0000000" }, { key: "google_rating", value: "4.9" }, { key: "google_review_count", value: "63" }];
const leads = Array.from({ length: 120 }, (_, i) => ({ id: `ld${i}`, name: `Lead ${i}`, phone: "9000000000", email: null, requirement: "Buy", location: null, budget: null, message: "hi", property: null, source_page: "/en", lang: "en", status: "new", created_at: "2026-11-01T00:00:00Z" }));
const tables = { listings, blog_posts: posts, reviews, settings, leads };

export function start() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const u = new URL(req.url, "http://x");
      const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
      if (u.pathname === "/auth/v1/user") return send(200, { id: "u1", aud: "authenticated", role: "authenticated", email: "bench@example.test" });
      if (u.pathname === "/rest/v1/rpc/is_admin") return send(200, true);
      const m = u.pathname.match(/^\/rest\/v1\/(\w+)$/);
      if (m && req.method === "GET") return send(200, tables[m[1]] ?? []);
      if (m) { req.resume(); return req.on("end", () => { res.writeHead(201); res.end(); }); }
      send(404, {});
    });
    s.listen(STUB_PORT, "127.0.0.1", () => resolve(s));
  });
}
if (process.argv[2] === "--serve") { await start(); console.log("stub on", STUB_PORT); }
