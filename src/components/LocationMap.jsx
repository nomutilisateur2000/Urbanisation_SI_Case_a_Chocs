
import { useMemo, useEffect, useState } from "react";

import {
  MapContainer,
  TileLayer,
  GeoJSON,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import {
  aggregateLocationStatsByMunicipality,
} from "../services/geoService";

import "./LocationMap.css";

// Couleur selon le volume de billets
function getColor(value, max) {
  if (value === 0 || max === 0) return "#eeeeee";

  const ratio = value / max;

  if (ratio > 0.8) return "#800026";
  if (ratio > 0.6) return "#BD0026";
  if (ratio > 0.4) return "#E31A1C";
  if (ratio > 0.2) return "#FC4E2A";

  return "#FD8D3C";
}

export default function LocationMap({ locationStats = [] }) {

  // États
  const [communes, setCommunes] = useState(null);
  const [postcodeMapping, setPostcodeMapping] = useState(null);
  const [geoData, setGeoData] = useState([]);

  // Chargement des fichiers géographiques
  useEffect(() => {
    Promise.all([
      fetch("/data/communes.geojson").then((r) => {
        if (!r.ok) throw new Error("Erreur communes.geojson");
        return r.json();
      }),

      fetch("/data/postcode-municipality.json").then((r) => {
        if (!r.ok) throw new Error("Erreur postcode-municipality.json");
        return r.json();
      }),
    ])
      .then(([communesData, postcodeData]) => {
        setCommunes(communesData);
        setPostcodeMapping(postcodeData);
      })
      .catch((error) => {
        console.error("Erreur chargement données :", error);
      });
  }, []);

  // Calcul des statistiques par commune
  useEffect(() => {
    if (!communes || !postcodeMapping) {
      setGeoData([]);
      return;
    }

    const result = aggregateLocationStatsByMunicipality(
    locationStats,
    communes,
    postcodeMapping
    );

    if (!Array.isArray(result)) {
    console.error("Résultat GeoJSON invalide :", result);
    setGeoData([]);
    return;
    }

    setGeoData(result);
  }, [locationStats, communes, postcodeMapping]);

  // Nombre maximal de billets
  const maxTickets = useMemo(
    () =>
      Math.max(
        0,
        ...geoData.map(
          (feature) => feature.properties.ticketCount
        )
      ),
    [geoData]
  );

  // Style des communes
  const styleFeature = (feature) => ({
    fillColor: getColor(
      feature.properties.ticketCount,
      maxTickets
    ),
    weight: 0.6,
    opacity: 1,
    color: "#555555",
    fillOpacity: 0.75,
  });

  // Infobulle au survol
  const onEachFeature = (feature, layer) => {
    const name = feature.properties.name;
    const tickets = feature.properties.ticketCount;

    layer.bindTooltip(
      `<strong>${name}</strong><br/>` +
      `${tickets.toFixed(1)} billets estimés`
    );
  };

  return (
    <div className="location-map-container">

      <MapContainer
        center={[46.8, 8.2]}
        zoom={8}
        scrollWheelZoom={true}
        className="location-map"
      >

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {geoData.length > 0 && (
          <GeoJSON
            key={geoData.length + "-" + maxTickets}
            data={{
              type: "FeatureCollection",
              features: geoData,
            }}
            style={styleFeature}
            onEachFeature={onEachFeature}
          />
        )}

      </MapContainer>

      <div className="location-map-legend">
        <strong>Billets estimés</strong>

        <div className="legend-items">
          <span><i style={{ background: "#eeeeee" }} /> 0</span>
          <span><i style={{ background: "#FD8D3C" }} /> Faible</span>
          <span><i style={{ background: "#FC4E2A" }} /> Moyen</span>
          <span><i style={{ background: "#E31A1C" }} /> Élevé</span>
          <span><i style={{ background: "#800026" }} /> Très élevé</span>
        </div>
      </div>

    </div>
  );
}
