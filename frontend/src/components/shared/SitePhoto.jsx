import "./site-photo.css";

/**
 * Site photographs live in src/assets/site. A slot fills itself when a file with its name is
 * there (webp, jpg, jpeg or png); until then it shows the fallback illustration, or nothing.
 */
const files = import.meta.glob("../../assets/site/*.{webp,jpg,jpeg,png}", { eager: true, query: "?url", import: "default" });
const photos = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split("/").pop().replace(/\.\w+$/, ""), url]));

export default function SitePhoto({ name, alt, fallback, fallbackAlt = "", lazy = true, crop = true }) {
  const photo = photos[name];
  if (!photo && !fallback) return null;
  return (
    <div className={`mk-plate${crop ? " crop" : ""}${photo ? " is-photo" : ""}`}>
      <img src={photo || fallback} alt={photo ? alt : fallbackAlt} width={1200} height={800} loading={lazy ? "lazy" : undefined} decoding="async" />
    </div>
  );
}

export const hasSitePhoto = (name) => Boolean(photos[name]);
