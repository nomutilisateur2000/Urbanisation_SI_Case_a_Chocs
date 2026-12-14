
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebase";

// Statistiques globales des événements
export function subscribeToEventStats(callback, onError) {
  const statsRef = collection(db, "eventStats");

  return onSnapshot(
    statsRef,
    (snapshot) => {
      const statistics = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      callback(statistics);
    },
    (error) => {
      console.error("Erreur récupération statistiques :", error);

      if (onError) {
        onError(error);
      }
    }
  );
}

// Statistiques mensuelles de l'année demandée, tous événements confondus côté UI.
export function subscribeToMonthlyStats(year, callback, onError) {
  const statsRef = collection(db, "monthlyStats");
  const q = query(statsRef, where("year", "==", year));

  return onSnapshot(
    q,
    (snapshot) => {
      callback(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
    },
    (error) => {
      console.error("Erreur statistiques mensuelles :", error);
      if (onError) onError(error);
    }
  );
}

// Statistiques quotidiennes d'un événement
export function subscribeToDailyStats(eventId, callback, onError) {
  const statsRef = collection(db, "eventDailyStats");

  const q = query(
    statsRef,
    where("eventId", "==", eventId),
    orderBy("date", "asc")
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const data = snapshot.docs.map((doc) => {
        const item = doc.data();

        return {
          id: doc.id,
          ...item,
          revenue: (Number(item.totalRevenueCents) || 0) / 100,
          tickets: Number(item.totalTickets) || 0,
        };
      });

      callback(data);
    },
    (error) => {
      console.error("Erreur statistiques quotidiennes :", error);

      if (onError) {
        onError(error);
      }
    }
  );
}

// Statistiques horaires d'un événement
export function subscribeToHourlyStats(eventId, callback, onError) {
  const statsRef = collection(db, "eventHourlyStats");

  const q = query(
    statsRef,
    where("eventId", "==", eventId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const hourlyData = {};

      snapshot.docs.forEach((doc) => {
        const item = doc.data();
        const hour = Number(item.hour);

        if (!hourlyData[hour]) {
          hourlyData[hour] = {
            hour: `${String(hour).padStart(2, "0")}h`,
            hourNumber: hour,
            tickets: 0,
            revenue: 0,
          };
        }

        hourlyData[hour].tickets +=
          Number(item.totalTickets) || 0;

        hourlyData[hour].revenue +=
          (Number(item.totalRevenueCents) || 0) / 100;
      });

      const statistics = Object.values(hourlyData).sort(
        (a, b) => a.hourNumber - b.hourNumber
      );

      callback(statistics);
    },
    (error) => {
      console.error("Erreur statistiques horaires :", error);

      if (onError) {
        onError(error);
      }
    }
  );
}

//Récupération des donneés de localisation
export function subscribeToLocationStats(
  eventId,
  callback,
  onError
) {
  const statsRef = collection(db, "eventLocationStats");

  const q = query(
    statsRef,
    where("eventId", "==", eventId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      callback(data);
    },
    (error) => {
      console.error(
        "Erreur statistiques géographiques :",
        error
      );

      if (onError) onError(error);
    }
  );
}
