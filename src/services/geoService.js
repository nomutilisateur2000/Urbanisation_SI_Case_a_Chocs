
import {
  collection,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../firestore/config";

/**
 * Répartit les billets par commune à partir des codes postaux.
 */
export function aggregateLocationStatsByMunicipality(
  locationStats = [],
  communesGeoJSON,
  postcodeMapping
) {
  if (!communesGeoJSON?.features || !postcodeMapping) return [];

  const municipalityTotals = {};

  locationStats.forEach((stat) => {
    const postcode = String(stat.postcode ?? "").trim();
    const ticketCount = Number(stat.ticketCount) || 0;

    if (!postcode || ticketCount <= 0) return;

    const municipalities = postcodeMapping[postcode] || [];

    municipalities.forEach((municipality) => {
      const municipalityId = String(municipality.municipalityId);

      const allocatedTickets =
        ticketCount * Number(municipality.share);

      if (!municipalityTotals[municipalityId]) {
        municipalityTotals[municipalityId] = {
          municipalityId,
          municipalityName: municipality.municipalityName,
          ticketCount: 0,
        };
      }

      municipalityTotals[municipalityId].ticketCount += allocatedTickets;
    });
  });

  return communesGeoJSON.features.map((feature) => {
    const municipalityId = String(feature.properties.municipalityId);
    const statistics = municipalityTotals[municipalityId];

    return {
      ...feature,
      properties: {
        ...feature.properties,
        ticketCount: statistics?.ticketCount ?? 0,
      },
    };
  });
}

/**
 * Statistiques géographiques de tous les événements.
 */
export function subscribeToGlobalLocationStats(
  callback,
  onError
) {
  const statsRef = collection(db, "eventLocationStats");

  return onSnapshot(
    statsRef,
    (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      callback(data);
    },
    onError
  );
}


