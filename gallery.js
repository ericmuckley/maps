const regionNav = document.querySelector("#region-nav");
const regionLinks = document.querySelector("#region-links");
const collection = document.querySelector("#collection");
const collectionStatus = document.querySelector("#collection-status");

const viewer = document.querySelector("#viewer");
const viewerTitle = document.querySelector("#viewer-title");
const viewerRegion = document.querySelector("#viewer-region");
const download = document.querySelector("#download");
const viewport = document.querySelector("#viewer-scroll");
const image = document.querySelector("#viewer-image");
const viewerStatus = document.querySelector("#viewer-status");
const pageControls = document.querySelector("#page-controls");
const pageNumber = document.querySelector("#page-number");
const previousPage = document.querySelector("#previous-page");
const nextPage = document.querySelector("#next-page");
const zoomOut = document.querySelector("#zoom-out");
const zoomIn = document.querySelector("#zoom-in");
const zoomFit = document.querySelector("#zoom-fit");
const zoomValue = document.querySelector("#zoom-value");

const zoomLevels = [1, 1.5, 2, 3, 4, 6, 8];
let currentMap;
let page = 0;
let zoom = 0;
let drag;

const byName = new Intl.Collator(undefined, { numeric: true });

function element(tag, className, text) {
  const result = document.createElement(tag);
  result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

function makeCard(map) {
  const card = element("button", "map-card");
  card.type = "button";
  card.addEventListener("click", () => openMap(map));

  const preview = element("span", "map-preview");
  const thumbnail = element("img", "map-thumbnail");
  thumbnail.src = map.thumbnail;
  thumbnail.alt = "";
  thumbnail.loading = "lazy";
  thumbnail.decoding = "async";
  preview.append(thumbnail);

  const details = element("span", "map-details");
  details.append(element("span", "map-name", map.location), element("span", "map-format", map.format));
  card.append(preview, details);
  return card;
}

function renderCollection(maps) {
  const regions = new Map();
  for (const map of maps) {
    if (!regions.has(map.region)) regions.set(map.region, []);
    regions.get(map.region).push(map);
  }

  for (const [region, entries] of [...regions].sort(([a], [b]) => byName.compare(a, b))) {
    const section = element("section", "region");
    section.id = `region-${encodeURIComponent(region)}`;
    const heading = element("h2", "region-title", region);
    const grid = element("div", "map-grid");
    entries.sort((a, b) => byName.compare(a.location, b.location) || byName.compare(a.format, b.format));
    grid.append(...entries.map(makeCard));
    section.append(heading, grid);
    collection.append(section);

    const item = document.createElement("li");
    const link = element("a", "region-link");
    link.href = `#${encodeURIComponent(section.id)}`;
    const count = element("span", "region-count", entries.length);
    count.setAttribute("aria-hidden", "true");
    link.append(element("span", "region-label", region), count);
    item.append(link);
    regionLinks.append(item);
  }

  regionNav.hidden = false;
  collectionStatus.hidden = true;

  if (location.hash) {
    try {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
  }
}

async function loadCollection() {
  collectionStatus.textContent = "Loading maps…";
  try {
    const response = await fetch("./maps.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
    const maps = await response.json();
    if (maps.length === 0) {
      collectionStatus.textContent = "No maps in the collection yet.";
      return;
    }
    renderCollection(maps);
  } catch (error) {
    console.error(error);
    collectionStatus.textContent = "The map collection could not be loaded.";
  }
}

function openMap(map) {
  currentMap = map;
  page = 0;
  viewerTitle.textContent = map.location;
  viewerRegion.textContent = map.region;
  download.href = map.url;
  download.download = map.filename;
  pageControls.hidden = map.pages.length < 2;
  viewer.showModal();
  showPage();
}

function showPage() {
  zoom = 0;
  image.hidden = true;
  viewerStatus.hidden = false;
  viewerStatus.textContent = "Loading map…";
  previousPage.disabled = page === 0;
  nextPage.disabled = page === currentMap.pages.length - 1;
  pageNumber.textContent = `Page ${page + 1} of ${currentMap.pages.length}`;
  image.alt = pageControls.hidden ? currentMap.location : `${currentMap.location}, page ${page + 1}`;
  updateZoomControls();
  image.src = currentMap.pages[page];
}

function updateZoomControls() {
  const unavailable = image.hidden;
  zoomOut.disabled = unavailable || zoom === 0;
  zoomIn.disabled = unavailable || zoom === zoomLevels.length - 1;
  zoomFit.disabled = unavailable || zoom === 0;
  zoomValue.textContent = `${zoomLevels[zoom] * 100}%`;
  viewport.classList.toggle("is-zoomed", zoom > 0 && !unavailable);
}

function sizeImage(keepCenter = false) {
  if (!viewer.open || image.hidden) return;
  const frame = viewport.getBoundingClientRect();
  const centerX = frame.left + viewport.clientWidth / 2;
  const centerY = frame.top + viewport.clientHeight / 2;
  const before = image.getBoundingClientRect();
  const x = keepCenter ? (centerX - before.left) / before.width : 0.5;
  const y = keepCenter ? (centerY - before.top) / before.height : 0.5;

  const stage = getComputedStyle(image.parentElement);
  const innerWidth = viewport.clientWidth - 2 * parseFloat(stage.paddingInlineStart);
  const innerHeight = viewport.clientHeight - 2 * parseFloat(stage.paddingBlockStart);
  const fit = Math.min(innerWidth / image.naturalWidth, innerHeight / image.naturalHeight, 1);
  image.style.width = `${Math.max(1, Math.floor(image.naturalWidth * fit * zoomLevels[zoom]))}px`;

  const after = image.getBoundingClientRect();
  viewport.scrollLeft += after.left + x * after.width - centerX;
  viewport.scrollTop += after.top + y * after.height - centerY;
}

function changeZoom(level) {
  zoom = level;
  updateZoomControls();
  sizeImage(zoom !== 0);
}

image.addEventListener("load", () => {
  viewerStatus.hidden = true;
  image.hidden = false;
  updateZoomControls();
  sizeImage();
});

image.addEventListener("error", () => {
  viewerStatus.textContent = "This preview could not be loaded. Download the original to open the map.";
});

viewer.addEventListener("close", () => {
  if (viewer.open) return;
  image.removeAttribute("src");
  image.hidden = true;
});

previousPage.addEventListener("click", () => {
  page -= 1;
  showPage();
});

nextPage.addEventListener("click", () => {
  page += 1;
  showPage();
});

zoomOut.addEventListener("click", () => changeZoom(zoom - 1));
zoomIn.addEventListener("click", () => changeZoom(zoom + 1));
zoomFit.addEventListener("click", () => changeZoom(0));
new ResizeObserver(() => sizeImage(true)).observe(viewport);

viewport.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "mouse" || event.button !== 0 || zoom === 0 || image.hidden) return;
  if (event.target !== image) return;
  viewport.setPointerCapture(event.pointerId);
  drag = {
    x: event.clientX + viewport.scrollLeft,
    y: event.clientY + viewport.scrollTop,
  };
  viewport.classList.add("is-dragging");
});

viewport.addEventListener("pointermove", (event) => {
  if (!drag) return;
  viewport.scrollLeft = drag.x - event.clientX;
  viewport.scrollTop = drag.y - event.clientY;
});

viewport.addEventListener("lostpointercapture", () => {
  drag = undefined;
  viewport.classList.remove("is-dragging");
});

loadCollection();
