// Astro settings. The address and base path come from site.config.json.
import { defineConfig } from "astro/config";
import cfg from "./site.config.json" with { type: "json" };
import repoFiles from "./src/integrations/repo-files.js";

export default defineConfig({
  site: cfg.site,
  base: cfg.base || "/",
  trailingSlash: "always",
  build: { format: "directory" },   // every page is <address>/index.html
  integrations: [repoFiles()]
});
