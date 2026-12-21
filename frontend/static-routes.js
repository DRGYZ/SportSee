import { copyFile, mkdir } from "node:fs/promises";

// Serve public demo links as real HTML entries on directory-based static hosts.
for (const route of ["home", "settings", "community", "user/12", "user/18"]) {
  const directory = `dist/${route}`;
  await mkdir(directory, { recursive: true });
  await copyFile("dist/index.html", `${directory}/index.html`);
}
