// =========================================================================
// CONFIGURATION API MAPTILER (GRATUIT)
// 1. Crée un compte gratuit sur https://www.maptiler.com/
// 2. Copie ta clé API et colle-la entre les guillemets ci-dessous.
// Tant que "TA_CLE_MAPTILER_ICI" n'est pas remplacé, la carte utilise
// automatiquement des fonds Carto gratuits sans clé.
// =========================================================================
const MAPTILER_KEY = "LbktyhPmvhyXGgY5mdxf";

// =========================================================================
// GESTION DU THÈME (CLAIR / SOMBRE) + AMPOULE INTERACTIVE
// =========================================================================
const htmlEl = document.documentElement;
const metaThemeColor = document.getElementById("meta-theme-color");
const lampToggle = document.getElementById("lamp-toggle");
const btnThemeMini = document.getElementById("btn-theme-mini");

let currentTheme = localStorage.getItem("atlasTheme") || "light";

function applyTheme(theme) {
  currentTheme = theme;
  htmlEl.setAttribute("data-theme", theme);
  localStorage.setItem("atlasTheme", theme);
  metaThemeColor.setAttribute("content", theme === "light" ? "#f5f3ef" : "#181a1b");
  if (btnThemeMini) {
    btnThemeMini.textContent = theme === "light" ? "Sombre" : "Clair";
  }
  updateMapTiles();
  if (countriesLayer) {
    countriesLayer.setStyle(getCountryStyle);
  }
}

function toggleThemeWithLamp() {
  if (lampToggle) {
    lampToggle.classList.remove("pulling");
    void lampToggle.offsetWidth;
    lampToggle.classList.add("pulling");
  }
  setTimeout(() => {
    applyTheme(currentTheme === "light" ? "dark" : "light");
  }, 150);
}

if (lampToggle) {
  lampToggle.addEventListener("click", toggleThemeWithLamp);
}
if (btnThemeMini) {
  btnThemeMini.addEventListener("click", () => {
    applyTheme(currentTheme === "light" ? "dark" : "light");
  });
}

// =========================================================================
// NAVIGATION ACCUEIL <-> CARTE
// =========================================================================
const homeScreen = document.getElementById("home-screen");
const mapScreen = document.getElementById("map-screen");
const btnVoyager = document.getElementById("btn-voyager");
const btnBackHome = document.getElementById("btn-back-home");

let map = null;
let tileLayer = null;
let countriesLayer = null;
let cityMarkersGroup = null;

btnVoyager.addEventListener("click", () => {
  homeScreen.classList.add("hidden");
  mapScreen.classList.remove("hidden");
  if (!map) {
    initMap();
  } else {
    setTimeout(() => map.invalidateSize(), 100);
  }
});

btnBackHome.addEventListener("click", () => {
  mapScreen.classList.add("hidden");
  homeScreen.classList.remove("hidden");
});

// =========================================================================
// COULEURS PASTEL & DONNÉES LOCALES
// =========================================================================
function getPalette() {
  if (currentTheme === "dark") {
    return {
      lived: "#6d96b8",
      visited: "#74a688",
      wishlist: "#d9a76c",
      none: "#2f3336",
      stroke: "#202325"
    };
  }
  return {
    lived: "#7ea8c8",
    visited: "#88b89a",
    wishlist: "#e6b87d",
    none: "#d8d4cb",
    stroke: "#fbfaf8"
  };
}

let userData = JSON.parse(localStorage.getItem("travelMapData") || "{}");
let customCities = JSON.parse(localStorage.getItem("travelMapCustomCities") || "[]");

function saveData() {
  try {
    localStorage.setItem("travelMapData", JSON.stringify(userData));
    localStorage.setItem("travelMapCustomCities", JSON.stringify(customCities));
  } catch (e) {
    alert("Espace de stockage plein. Supprimez quelques photos.");
  }
}

function getTileUrl() {
  const useMapTiler = MAPTILER_KEY && MAPTILER_KEY !== "TA_CLE_MAPTILER_ICI";
  if (useMapTiler) {
    return currentTheme === "light"
      ? `https://api.maptiler.com/maps/dataviz-light/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`
      : `https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`;
  }
  return currentTheme === "light"
    ? "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png"
    : "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png";
}

function updateMapTiles() {
  if (!map) return;
  if (tileLayer) map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(getTileUrl(), {
    attribution: "&copy; OpenStreetMap &copy; CARTO",
    maxZoom: 19
  }).addTo(map);
}

function getCountryStyle(feature) {
  const p = getPalette();
  const name = feature.properties.name || feature.properties.ADMIN || "Inconnu";
  const entry = userData[`country:${name}`];
  const status = entry ? entry.status : "none";
  return {
    fillColor: p[status] || p.none,
    weight: 1,
    opacity: 1,
    color: p.stroke,
    fillOpacity: status === "none" ? 0.5 : 0.85
  };
}

function initMap() {
  map = L.map("map", {
    center: [28, 8],
    zoom: 2,
    minZoom: 2,
    maxZoom: 16,
    worldCopyJump: true
  });

  updateMapTiles();
  cityMarkersGroup = L.layerGroup().addTo(map);

  fetch("https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json")
    .then((res) => res.json())
    .then((data) => {
      countriesLayer = L.geoJSON(data, {
        style: getCountryStyle,
        onEachFeature: (feature, layer) => {
          const name = feature.properties.name || "Inconnu";
          layer.on("click", () => openModal("country", name));
          layer.on("mouseover", () => {
            layer.setStyle({ weight: 1.8 });
          });
          layer.on("mouseout", () => {
            countriesLayer.resetStyle(layer);
          });
        }
      }).addTo(map);
    })
    .catch(() => {
      console.warn("Impossible de charger le GeoJSON des pays.");
    });

  map.on("zoomend", renderCities);
  renderCities();
}

// =========================================================================
// VILLES PROGRESSIVES SELON LE ZOOM
// =========================================================================
const BASE_CITIES = [
  { name: "Paris", lat: 48.8566, lng: 2.3522, minZoom: 2 },
  { name: "New York", lat: 40.7128, lng: -74.006, minZoom: 2 },
  { name: "Tokyo", lat: 35.6762, lng: 139.6503, minZoom: 2 },
  { name: "Londres", lat: 51.5074, lng: -0.1278, minZoom: 2 },
  { name: "Pékin", lat: 39.9042, lng: 116.4074, minZoom: 2 },
  { name: "Le Caire", lat: 30.0444, lng: 31.2357, minZoom: 2 },
  { name: "São Paulo", lat: -23.5505, lng: -46.6333, minZoom: 2 },
  { name: "Sydney", lat: -33.8688, lng: 151.2093, minZoom: 2 },
  { name: "Mexico", lat: 19.4326, lng: -99.1332, minZoom: 2 },
  { name: "Mumbai", lat: 19.076, lng: 72.8777, minZoom: 2 },

  { name: "Madrid", lat: 40.4168, lng: -3.7038, minZoom: 4 },
  { name: "Rome", lat: 41.9028, lng: 12.4964, minZoom: 4 },
  { name: "Berlin", lat: 52.52, lng: 13.405, minZoom: 4 },
  { name: "Lisbonne", lat: 38.7223, lng: -9.1393, minZoom: 4 },
  { name: "Amsterdam", lat: 52.3676, lng: 4.9041, minZoom: 4 },
  { name: "Bruxelles", lat: 50.8503, lng: 4.3517, minZoom: 4 },
  { name: "Athènes", lat: 37.9838, lng: 23.7275, minZoom: 4 },
  { name: "Istanbul", lat: 41.0082, lng: 28.9784, minZoom: 4 },
  { name: "Dubaï", lat: 25.2048, lng: 55.2708, minZoom: 4 },
  { name: "Bangkok", lat: 13.7563, lng: 100.5018, minZoom: 4 },
  { name: "Séoul", lat: 37.5665, lng: 126.978, minZoom: 4 },
  { name: "Singapour", lat: 1.3521, lng: 103.8198, minZoom: 4 },
  { name: "Los Angeles", lat: 34.0522, lng: -118.2437, minZoom: 4 },
  { name: "Montréal", lat: 45.5017, lng: -73.5673, minZoom: 4 },
  { name: "Buenos Aires", lat: -34.6037, lng: -58.3816, minZoom: 4 },
  { name: "Rio de Janeiro", lat: -22.9068, lng: -43.1729, minZoom: 4 },
  { name: "Marrakech", lat: 31.6295, lng: -7.9811, minZoom: 4 },
  { name: "Le Cap", lat: -33.9249, lng: 18.4241, minZoom: 4 },

  { name: "Toulouse", lat: 43.6047, lng: 1.4442, minZoom: 5 },
  { name: "Lyon", lat: 45.764, lng: 4.8357, minZoom: 5 },
  { name: "Marseille", lat: 43.2965, lng: 5.3698, minZoom: 5 },
  { name: "Bordeaux", lat: 44.8378, lng: -0.5792, minZoom: 6 },
  { name: "Nice", lat: 43.7102, lng: 7.262, minZoom: 6 },
  { name: "Nantes", lat: 47.2184, lng: -1.5536, minZoom: 6 },
  { name: "Strasbourg", lat: 48.5734, lng: 7.7521, minZoom: 6 },
  { name: "Lille", lat: 50.6292, lng: 3.0573, minZoom: 6 },
  { name: "Barcelone", lat: 41.3874, lng: 2.1686, minZoom: 5 },
  { name: "Milan", lat: 45.4642, lng: 9.19, minZoom: 5 },
  { name: "Venise", lat: 45.4408, lng: 12.3155, minZoom: 6 },
  { name: "Florence", lat: 43.7696, lng: 11.2558, minZoom: 6 },
  { name: "Porto", lat: 41.1579, lng: -8.6291, minZoom: 6 },
  { name: "Munich", lat: 48.1351, lng: 11.582, minZoom: 5 },
  { name: "Prague", lat: 50.0755, lng: 14.4378, minZoom: 5 },
  { name: "Vienne", lat: 48.2082, lng: 16.3738, minZoom: 5 },
  { name: "Genève", lat: 46.2044, lng: 6.1432, minZoom: 6 }
];

function renderCities() {
  if (!map || !cityMarkersGroup) return;
  const p = getPalette();
  const currentZoom = map.getZoom();
  cityMarkersGroup.clearLayers();

  const allCities = [...BASE_CITIES, ...customCities];
  allCities.forEach((city) => {
    if (currentZoom >= city.minZoom) {
      const entry = userData[`city:${city.name}`];
      const status = entry ? entry.status : "none";
      const dotColor = status === "none" ? "#9aa0a6" : p[status];

      const icon = L.divIcon({
        className: "",
        html: `<div class="city-marker"><span class="city-dot" style="background:${dotColor}"></span><span>${city.name}</span></div>`,
        iconSize: [null, null],
        iconAnchor: [10, 10]
      });

      const marker = L.marker([city.lat, city.lng], { icon });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        openModal("city", city.name);
      });
      marker.addTo(cityMarkersGroup);
    }
  });
}

// =========================================================================
// RECHERCHE DE VILLES
// =========================================================================
const searchInput = document.getElementById("city-search-input");
const searchBtn = document.getElementById("city-search-btn");
const searchResults = document.getElementById("search-results");

function performSearch() {
  const query = searchInput.value.trim();
  if (!query) return;

  searchResults.innerHTML = `<div class="search-result-item">Recherche en cours...</div>`;
  searchResults.classList.remove("hidden");

  const useMapTiler = MAPTILER_KEY && MAPTILER_KEY !== "TA_CLE_MAPTILER_ICI";
  const url = useMapTiler
    ? `https://api.maptiler.com/geocoding/${encodeURIComponent(query)}.json?key=${MAPTILER_KEY}&types=municipality,place&limit=5&language=fr`
    : `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&accept-language=fr`;

  fetch(url)
    .then((res) => res.json())
    .then((data) => {
      searchResults.innerHTML = "";
      let items = [];

      if (useMapTiler && data.features) {
        items = data.features.map((f) => ({
          name: f.text || f.place_name.split(",")[0],
          label: f.place_name,
          lat: f.center[1],
          lng: f.center[0]
        }));
      } else if (Array.isArray(data)) {
        items = data.map((d) => ({
          name: d.display_name.split(",")[0],
          label: d.display_name,
          lat: parseFloat(d.lat),
          lng: parseFloat(d.lon)
        }));
      }

      if (!items.length) {
        searchResults.innerHTML = `<div class="search-result-item">Aucun résultat trouvé.</div>`;
        return;
      }

      items.forEach((item) => {
        const div = document.createElement("div");
        div.className = "search-result-item";
        div.textContent = item.label;
        div.addEventListener("click", () => {
          searchResults.classList.add("hidden");
          searchInput.value = "";
          addOrFocusCity(item.name, item.lat, item.lng);
        });
        searchResults.appendChild(div);
      });
    })
    .catch(() => {
      searchResults.innerHTML = `<div class="search-result-item">Erreur de recherche. Vérifiez votre connexion.</div>`;
    });
}

function addOrFocusCity(name, lat, lng) {
  const existsInBase = BASE_CITIES.some((c) => c.name.toLowerCase() === name.toLowerCase());
  const existsInCustom = customCities.some((c) => c.name.toLowerCase() === name.toLowerCase());
  if (!existsInBase && !existsInCustom) {
    customCities.push({ name, lat, lng, minZoom: 4 });
    saveData();
  }
  map.setView([lat, lng], Math.max(map.getZoom(), 6));
  renderCities();
  openModal("city", name);
}

searchBtn.addEventListener("click", performSearch);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") performSearch();
});

// =========================================================================
// FENÊTRE MODALE & PHOTOS
// =========================================================================
const modal = document.getElementById("info-modal");
const modalType = document.getElementById("modal-type");
const modalTitle = document.getElementById("modal-title");
const closeModalBtn = document.getElementById("close-modal");
const statusBtns = document.querySelectorAll(".status-btn");
const photosSection = document.getElementById("photos-section");
const photoInput = document.getElementById("photo-input");
const photoGallery = document.getElementById("photo-gallery");
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const closeLightbox = document.getElementById("close-lightbox");

let activeKey = null;

function openModal(type, name) {
  activeKey = `${type}:${name}`;
  modalType.textContent = type === "country" ? "Pays" : "Ville";
  modalTitle.textContent = name;
  updateModalUI();
  modal.classList.remove("hidden");
}

function updateModalUI() {
  const entry = userData[activeKey] || { status: "none", photos: [] };
  statusBtns.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.status === entry.status);
  });

  if (entry.status === "visited") {
    photosSection.classList.remove("hidden");
    renderPhotos(entry.photos || []);
  } else {
    photosSection.classList.add("hidden");
  }
}

statusBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!activeKey) return;
    const newStatus = btn.dataset.status;
    if (!userData[activeKey]) {
      userData[activeKey] = { status: "none", photos: [] };
    }
    userData[activeKey].status = newStatus;
    saveData();
    updateModalUI();
    if (countriesLayer) {
      countriesLayer.setStyle(getCountryStyle);
    }
    renderCities();
  });
});

closeModalBtn.addEventListener("click", () => modal.classList.add("hidden"));
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.classList.add("hidden");
});

function renderPhotos(photos) {
  photoGallery.innerHTML = "";
  photos.forEach((src, index) => {
    const div = document.createElement("div");
    div.className = "photo-item";

    const img = document.createElement("img");
    img.src = src;
    img.alt = "Photo de voyage";
    img.addEventListener("click", () => {
      lightboxImg.src = src;
      lightbox.classList.remove("hidden");
    });

    const del = document.createElement("button");
    del.className = "photo-delete";
    del.textContent = "×";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      userData[activeKey].photos.splice(index, 1);
      saveData();
      renderPhotos(userData[activeKey].photos);
    });

    div.appendChild(img);
    div.appendChild(del);
    photoGallery.appendChild(div);
  });
}

photoInput.addEventListener("change", (e) => {
  const files = Array.from(e.target.files);
  if (!files.length || !activeKey) return;

  if (!userData[activeKey]) {
    userData[activeKey] = { status: "visited", photos: [] };
  }

  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      userData[activeKey].photos.push(ev.target.result);
      saveData();
      renderPhotos(userData[activeKey].photos);
    };
    reader.readAsDataURL(file);
  });

  photoInput.value = "";
});

closeLightbox.addEventListener("click", () => lightbox.classList.add("hidden"));
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) lightbox.classList.add("hidden");
});

// Enregistrement du Service Worker pour permettre l'installation PWA sur Android
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

// Application du thème sauvegardé au chargement
applyTheme(currentTheme);
