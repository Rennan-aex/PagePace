import topography from "../first-use-topography.svg?raw";
import { vectorIcon } from "../ui";

export function libraryTopography() {
  const { documentElement } = new DOMParser().parseFromString(topography, "image/svg+xml");
  return documentElement;
}

export function libraryDocumentIcon() {
  const graphic = vectorIcon(
    "M5 4h9l5 5v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14 4v5h5M12 13v5M9.5 15.5h5",
  );
  graphic.classList.add("empty-document-glyph");
  return graphic;
}
