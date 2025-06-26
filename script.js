let map, positionMarker, routeLayer, poiLayer;
let currentLat = 0, currentLon = 0;
let destinationSet = false;
let simMarker, simLayer, simIndex = 0, simCoords = [];
let hybridLayer = null;

// Clock
setInterval(() => {
  const now = new Date();
  document.getElementById("clock").textContent = now.toLocaleTimeString("en-IN", {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata'
  });
}, 1000);

// Theme
function updateTheme() {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 18) {
    document.body.style.setProperty('--bg-color', '#ffffff');
    document.body.style.setProperty('--text-color', '#000000');
  } else {
    document.body.style.setProperty('--bg-color', '#0f0f0f');
    document.body.style.setProperty('--text-color', '#ffffff');
  }
}
setInterval(updateTheme, 60000); updateTheme();

// My Location Button
function centerOnUser() {
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    const coord = ol.proj.fromLonLat([lon, lat]);
    map.getView().setCenter(coord);
    updateInfoPanelOnly(pos);
    fetchNearestLocationName(lat, lon);
  }, () => {
    alert("Unable to fetch your current location.");
  });
}

function updateInfoPanelOnly(pos) {
  const speed = (pos.coords.speed || 0) * 3.6;
  const direction = pos.coords.heading || '--';
  document.getElementById("speed").textContent = speed.toFixed(2);
  document.getElementById("direction").textContent = direction;
  document.getElementById("eta").textContent = "You are here.";
  document.getElementById("distance").textContent = "--";
}

function fetchNearestLocationName(lat, lon) {
  const reverseURL = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
  fetch(reverseURL)
    .then(res => res.json())
    .then(data => {
      const place = data.display_name || "Unknown location";
      document.getElementById("eta").textContent = `You are here: ${place}`;
    })
    .catch(() => {
      document.getElementById("eta").textContent = "Unable to fetch place name";
    });
}

function showNearbyPOIs() {
  if (!map) return;
  if (poiLayer) map.removeLayer(poiLayer);

  const overpassURL = `https://nominatim.openstreetmap.org/search?format=json&q=bus stop near ${currentLat},${currentLon}&limit=10`;

  fetch(overpassURL)
    .then(res => res.json())
    .then(data => {
      const features = data.map(place => {
        const coord = ol.proj.fromLonLat([parseFloat(place.lon), parseFloat(place.lat)]);
        const feature = new ol.Feature({
          geometry: new ol.geom.Point(coord),
          name: place.display_name
        });

        feature.setStyle(new ol.style.Style({
          image: new ol.style.Icon({
            src: "https://cdn-icons-png.flaticon.com/512/61/61205.png",
            scale: 0.05
          }),
          text: new ol.style.Text({
            text: place.type,
            offsetY: 20,
            font: "bold 12px Arial",
            fill: new ol.style.Fill({ color: "#ffffff" }),
            stroke: new ol.style.Stroke({ color: "#000", width: 2 })
          })
        }));

        return feature;
      });

      poiLayer = new ol.layer.Vector({
        source: new ol.source.Vector({ features })
      });

      map.addLayer(poiLayer);

      const firstPlace = data[0]?.display_name || "No nearby places found.";
      document.getElementById("distance").textContent = `Nearby: ${firstPlace}`;
    })
    .catch(() => alert("Could not load nearby places."));
}

function switchMapStyle() {
  if (hybridLayer) {
    map.getLayers().removeAt(0);
    map.getLayers().insertAt(0, new ol.layer.Tile({ source: new ol.source.OSM() }));
    hybridLayer = null;
  } else {
    hybridLayer = new ol.layer.Tile({
      source: new ol.source.XYZ({
        url: 'https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png'
      })
    });
    map.getLayers().removeAt(0);
    map.getLayers().insertAt(0, hybridLayer);
  }
}

function simulateRoute() {
  if (!routeLayer || !routeLayer.getSource().getFeatures().length) {
    alert("No route to simulate!");
    return;
  }

  if (simLayer) map.removeLayer(simLayer);

  simCoords = routeLayer.getSource().getFeatures()[0].getGeometry().getCoordinates();
  simIndex = 0;

  const feature = new ol.Feature({
    geometry: new ol.geom.Point(simCoords[0])
  });

  feature.setStyle(new ol.style.Style({
    image: new ol.style.Icon({
      src: "https://cdn-icons-png.flaticon.com/512/31/31173.png",
      scale: 0.05
    })
  }));

  simLayer = new ol.layer.Vector({
    source: new ol.source.Vector({ features: [feature] })
  });

  map.addLayer(simLayer);
  simMarker = feature;
  animateSimulation();
}

function animateSimulation() {
  if (simIndex >= simCoords.length) return;
  simMarker.setGeometry(new ol.geom.Point(simCoords[simIndex]));
  simIndex++;
  setTimeout(animateSimulation, 500);
}

function initMap(lat, lon) {
  currentLat = lat;
  currentLon = lon;

  const view = new ol.View({
    center: ol.proj.fromLonLat([lon, lat]),
    zoom: 16
  });

  positionMarker = new ol.Feature({
    geometry: new ol.geom.Point(ol.proj.fromLonLat([lon, lat]))
  });

  const vectorLayer = new ol.layer.Vector({
    source: new ol.source.Vector({ features: [positionMarker] }),
    style: new ol.style.Style({
      image: new ol.style.Circle({
        radius: 6,
        fill: new ol.style.Fill({ color: '#FF0000' })
      })
    })
  });

  routeLayer = new ol.layer.Vector({
    source: new ol.source.Vector(),
    style: new ol.style.Style({
      stroke: new ol.style.Stroke({
        color: '#00FF00',
        width: 4
      })
    })
  });

  map = new ol.Map({
    target: 'map',
    layers: [
      new ol.layer.Tile({ source: new ol.source.OSM() }),
      vectorLayer,
      routeLayer
    ],
    view: view
  });
}

function updatePosition(pos) {
  const lat = pos.coords.latitude;
  const lon = pos.coords.longitude;
  const speed = (pos.coords.speed || 0) * 3.6;
  const direction = pos.coords.heading || '--';

  currentLat = lat;
  currentLon = lon;

  const coord = ol.proj.fromLonLat([lon, lat]);
  positionMarker.setGeometry(new ol.geom.Point(coord));
  map.getView().setCenter(coord);

  document.getElementById("speed").textContent = speed.toFixed(2);
  document.getElementById("direction").textContent = direction;
}

navigator.geolocation.watchPosition(updatePosition, console.error, {
  enableHighAccuracy: true,
  maximumAge: 1000
});

navigator.geolocation.getCurrentPosition(pos => {
  initMap(pos.coords.latitude, pos.coords.longitude);
});

async function calculateRoute() {
  const destination = document.getElementById("destination").value;
  if (!destination) return alert("Enter a destination");

  const geoURL = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(destination)}`;
  const geoRes = await fetch(geoURL);
  const geoData = await geoRes.json();
  if (!geoData.length) return alert("Location not found");

  const destLat = parseFloat(geoData[0].lat);
  const destLon = parseFloat(geoData[0].lon);

  const orsURL = `https://api.openrouteservice.org/v2/directions/driving-car/geojson`;
  const result = await fetch(orsURL, {
    method: 'POST',
    headers: {
      'Authorization': '5b3ce3597851110001cf62485e3f287109dc4e478369aecfdc1b4601',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      coordinates: [
        [currentLon, currentLat],
        [destLon, destLat]
      ]
    })
  });

  const routeData = await result.json();
  const coords = routeData.features[0].geometry.coordinates;
  const lineCoords = coords.map(coord => ol.proj.fromLonLat(coord));

  const routeFeature = new ol.Feature({
    geometry: new ol.geom.LineString(lineCoords)
  });

  routeLayer.getSource().clear();
  routeLayer.getSource().addFeature(routeFeature);

  const summary = routeData.features[0].properties.summary;
  const distance = summary.distance / 1000;
  const duration = summary.duration / 60;

  document.getElementById("distance").textContent = distance.toFixed(2);
  document.getElementById("eta").textContent = duration.toFixed(1) + " mins";

  destinationSet = true;
}
