import { hydrateRoot } from "react-dom/client";
import { Site, type SitePage } from "./site";

const container = document.getElementById("site");
const data = document.getElementById("page-data");
if (container && data?.textContent) {
  const page: SitePage = JSON.parse(data.textContent);
  hydrateRoot(container, <Site {...page} />);
}
