
import { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import LocationMap from "../components/LocationMap";

import {
  Search,
  CalendarDays,
  Ticket,
  Banknote,
  ArrowUpDown,
  Music,
  ArrowLeft,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import {
  subscribeToEventStats,
  subscribeToHourlyStats,
  subscribeToDailyStats,
  subscribeToLocationStats,
} from "../services/statisticsService";

import {
  subscribeToGlobalLocationStats
} from "../services/geoService"

import "./Events.css";

const formatNumber = (value) =>
  new Intl.NumberFormat("fr-CH").format(value);

const formatCurrency = (value) =>
  new Intl.NumberFormat("fr-CH", {
    style: "currency",
    currency: "CHF",
    maximumFractionDigits: 2,
  }).format(value);

const formatBasket = (tickets, orders) =>
  orders > 0
    ? `${new Intl.NumberFormat("fr-CH", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(tickets / orders)} billets / commande`
    : "—";

function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("tickets");
  const [dailyStats, setDailyStats] = useState([]);
  const [hourlyStats, setHourlyStats] = useState([]);
  const [chartsLoading, setChartsLoading] = useState(false);
  const [chartsError, setChartsError] = useState(null);
  const [locationStats, setLocationStats] = useState([]);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState(null);

  // Événement actuellement sélectionné
  const [selectedEvent, setSelectedEvent] = useState(null);

  const cumulativeDailyStats = useMemo(() => {
    return [...dailyStats]
      .sort((a, b) => a.date.localeCompare(b.date))
      .reduce((accumulator, item) => {
        const previousTotal =
          accumulator.length > 0
            ? accumulator[accumulator.length - 1].cumulativeTickets
            : 0;

        return [
          ...accumulator,
          {
            ...item,
            cumulativeTickets:
              previousTotal + (Number(item.tickets) || 0),
          },
        ];
      }, []);
  }, [dailyStats]);

  // Récupération des statistiques depuis Firestore
  
useEffect(() => {
  const eventId = selectedEvent?.eventId;

  if (!eventId) {
    setDailyStats([]);
    setHourlyStats([]);
    setChartsLoading(false);
    return;
  }

  setDailyStats([]);
  setHourlyStats([]);
  setChartsLoading(true);
  setChartsError(null);

  let dailyLoaded = false;
  let hourlyLoaded = false;
  let active = true;

  const checkLoading = () => {
    if (dailyLoaded && hourlyLoaded && active) {
      setChartsLoading(false);
    }
  };

  const unsubscribeDaily = subscribeToDailyStats(
    eventId,
    (data) => {
      if (!active) return;

      setDailyStats(data);
      dailyLoaded = true;
      checkLoading();
    },
    (error) => {
      if (!active) return;
      setChartsError(error.message);
      setChartsLoading(false);
    }
  );

  const unsubscribeHourly = subscribeToHourlyStats(
    eventId,
    (data) => {
      if (!active) return;

      setHourlyStats(data);
      hourlyLoaded = true;
      checkLoading();
    },
    (error) => {
      if (!active) return;
      setChartsError(error.message);
      setChartsLoading(false);
    }
  );

  return () => {
    active = false;
    unsubscribeDaily();
    unsubscribeHourly();
  };
}, [selectedEvent?.eventId]);

useEffect(() => {
  const unsubscribe = subscribeToEventStats(
    (data) => {
      console.log("Événements récupérés :", data);
      setEvents(data);
      setLastSyncedAt(new Date());
      setSelectedEvent((current) =>
        current
          ? data.find((event) => event.eventId === current.eventId) || current
          : null
      );
      setLoading(false);
      setError(null);
    },
    (error) => {
      console.error("Erreur récupération événements :", error);
      setError(error.message);
      setLoading(false);
    }
  );

  return () => {
    unsubscribe();
  };
}, []);

useEffect(() => {
  const eventId = selectedEvent?.eventId;

  if (!eventId) {
    setLocationStats([]);
    setLocationLoading(false);
    return;
  }

  setLocationStats([]);
  setLocationLoading(true);
  setLocationError(null);

  const unsubscribe = subscribeToLocationStats(
    eventId,
    (data) => {
      setLocationStats(data);
      setLocationLoading(false);
    },
    (error) => {
      setLocationError(error.message);
      setLocationLoading(false);
    }
  );

  return () => unsubscribe();
}, [selectedEvent?.eventId]);

// Statistiques géographiques globales
const [globalLocationStats, setGlobalLocationStats] = useState([]);

useEffect(() => {
  const unsubscribe = subscribeToGlobalLocationStats(
    (data) => {
      setGlobalLocationStats(data);
    },
    (error) => {
      console.error(
        "Erreur statistiques géographiques globales :",
        error
      );
    }
  );

  return () => unsubscribe();
}, []);


  // Statistiques globales
  const totals = useMemo(() => {
    return events.reduce(
      (acc, event) => ({
        tickets:
          acc.tickets + (Number(event.totalTickets) || 0),

        revenue:
          acc.revenue + (Number(event.totalRevenue) || 0),
        orders: acc.orders + (Number(event.totalOrders) || 0),
      }),
      {
        tickets: 0,
        revenue: 0,
        orders: 0,
      }
    );
  }, [events]);

  // Recherche et tri des événements
  const filteredEvents = useMemo(() => {
    const normalizedSearch = search.toLowerCase().trim();

    return events
      .filter((event) => {
        const name = (
          event.eventName ||
          event.eventId ||
          ""
        ).toLowerCase();

        return name.includes(normalizedSearch);
      })
      .sort((a, b) => {
        if (sortBy === "tickets") {
          return (
            (Number(b.totalTickets) || 0) -
            (Number(a.totalTickets) || 0)
          );
        }

        if (sortBy === "revenue") {
          return (
            (Number(b.totalRevenue) || 0) -
            (Number(a.totalRevenue) || 0)
          );
        }

        return (
          (a.eventName || a.eventId || "").localeCompare(
            b.eventName || b.eventId || "",
            "fr"
          )
        );
      });
  }, [events, search, sortBy]);

  // Chargement
  if (loading) {
    return (
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <div className="events-message">
            Chargement des événements...
          </div>
        </main>
      </div>
    );
  }

  // Gestion des erreurs
  if (error) {
    return (
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <div className="events-message error">
            Erreur lors du chargement : {error}
          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // PAGE DÉTAILS D'UN ÉVÉNEMENT
  // ==========================================

  if (selectedEvent) {
    const event = selectedEvent;

    const tickets = Number(event.totalTickets) || 0;
    const revenue = Number(event.totalRevenue) || 0;
    const orders = Number(event.totalOrders) || 0;
    return (
      <div className="app-layout">
        <Sidebar />

        <main className="main-content">
          <div className="event-details">

            {/* Retour */}
            <button
              className="back-button"
              onClick={() => setSelectedEvent(null)}
            >
              <ArrowLeft size={18} />
              Retour aux événements
            </button>

            {/* En-tête */}
            <header className="details-header">
              <div className="details-header-icon">
                <Music size={26} />
              </div>

              <div>
                <span className="details-label">
                  ANALYSE ÉVÉNEMENT
                </span>

                <h1>
                  {event.eventName || event.eventId}
                </h1>

                <p>
                  ID : {event.eventId || event.id}
                </p>
              </div>
            </header>

            {/* Indicateurs */}
            <section className="details-stats">

              <div className="details-stat-card">
                <div className="detail-stat-icon purple">
                  <Ticket size={22} />
                </div>

                <span>Billets vendus</span>

                <strong>
                  {formatNumber(tickets)}
                </strong>
              </div>

              <div className="details-stat-card">
                <div className="detail-stat-icon green">
                  <Banknote size={22} />
                </div>

                <span>Recettes générées</span>

                <strong>
                  {formatCurrency(revenue)}
                </strong>
              </div>

              <div className="details-stat-card">
                <div className="detail-stat-icon blue">
                  <Ticket size={22} />
                </div>

                <span>Panier moyen</span>

                <strong>
                  {formatBasket(tickets, orders)}
                </strong>
              </div>

            </section>

            {/* Analyse */}
            <section className="details-panel">
              <div className="details-panel-header">
                <div>
                  <h2>Analyse des performances</h2>
                  <p>
                    Vue détaillée des ventes de cet événement
                  </p>
                </div>
              </div>

              
            {chartsLoading ? (
              <div className="details-placeholder">
                <p>Chargement des graphiques...</p>
              </div>
            ) : chartsError ? (
              <div className="details-placeholder error">
                <p>Erreur : {chartsError}</p>
              </div>
            ) : (
              <div className="charts-container">

                {/* GRAPHIQUE 1 : BILLETS VENDUS */}
                <div className="chart-card">
                  <div className="chart-heading">
                    <div>
                      <h3>Évolution des ventes</h3>
                      <p>Nombre de billets vendus par jour</p>
                    </div>
                    <Ticket size={22} />
                  </div>

                  {dailyStats.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={dailyStats}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="tickets"
                          name="Billets vendus"
                          stroke="#805ad5"
                          strokeWidth={3}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="chart-empty">
                      Aucune vente quotidienne disponible.
                    </p>
                  )}
                </div>

                <div className="chart-card">
                  <div className="chart-heading">
                    <div>
                      <h3>Évolution cumulée des ventes</h3>
                      <p>Total de billets vendus depuis le début du suivi</p>
                    </div>
                    <Ticket size={22} />
                  </div>

                  {cumulativeDailyStats.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={cumulativeDailyStats}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="cumulativeTickets"
                          name="Billets cumulés"
                          stroke="#805ad5"
                          strokeWidth={3}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="chart-empty">
                      Aucune donnée quotidienne disponible.
                    </p>
                  )}
                </div>

                {/* GRAPHIQUE 2 : RECETTES */}
                <div className="chart-card">
                  <div className="chart-heading">
                    <div>
                      <h3>Évolution des recettes</h3>
                      <p>Chiffre d'affaires par jour</p>
                    </div>
                    <Banknote size={22} />
                  </div>

                  {dailyStats.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={dailyStats}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip
                          formatter={(value) => [
                            formatCurrency(Number(value)),
                            "Recettes",
                          ]}
                        />
                        <Bar
                          dataKey="revenue"
                          name="Recettes"
                          fill="#38a169"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="chart-empty">
                      Aucune recette quotidienne disponible.
                    </p>
                  )}
                </div>

                {/* GRAPHIQUE 3 : RÉPARTITION HORAIRE */}
                <div className="chart-card chart-card-full">
                  <div className="chart-heading">
                    <div>
                      <h3>Répartition horaire des ventes</h3>
                      <p>Nombre de billets vendus selon l'heure d'achat</p>
                    </div>
                    <CalendarDays size={22} />
                  </div>

                  {hourlyStats.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={hourlyStats}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="hour" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar
                          dataKey="tickets"
                          name="Billets vendus"
                          fill="#4299e1"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="chart-empty">
                      Aucune donnée horaire disponible.
                    </p>
                  )}
                </div>

                <section className="stats-section">
                  <h2>Répartition géographique</h2>

                  <LocationMap
                    locationStats={locationStats}
                  />
                </section>

              </div>
            )}

            </section>

          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // PAGE PRINCIPALE DES ÉVÉNEMENTS
  // ==========================================

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <div className="events-content">

          {/* EN-TÊTE */}
          <header className="events-header">
            <div>
              <h1>Événements</h1>

              <p>
                Consultez les performances de vos événements
              </p>
            </div>

            <div className="events-header-meta">
              <div className="events-count">
                <CalendarDays size={18} />
                {events.length} événements
              </div>

              <span className="events-live-status">
                <span className="status-dot"></span>
                <span>
                  Données en direct
                  <small>
                    {lastSyncedAt
                      ? `Dernière synchro : ${new Intl.DateTimeFormat(
                          "fr-CH",
                          {
                            dateStyle: "short",
                            timeStyle: "medium",
                          }
                        ).format(lastSyncedAt)}`
                      : "En attente de synchronisation"}
                  </small>
                </span>
              </span>
            </div>
          </header>

          {/* INDICATEURS GLOBAUX */}
          <section className="events-summary">

            <div className="events-summary-card">
              <div className="summary-icon purple">
                <Ticket />
              </div>

              <div>
                <span>Total des billets vendus</span>

                <strong>
                  {formatNumber(totals.tickets)}
                </strong>
              </div>
            </div>

            <div className="events-summary-card">
              <div className="summary-icon purple">
                <Ticket />
              </div>

              <div>
                <span>Panier moyen</span>
                <strong>
                  {formatBasket(totals.tickets, totals.orders)}
                </strong>
              </div>
            </div>

            <div className="events-summary-card">
              <div className="summary-icon green">
                <Banknote />
              </div>

              <div>
                <span>Recettes totales</span>

                <strong>
                  {formatCurrency(totals.revenue)}
                </strong>
              </div>
            </div>

            <div className="events-summary-card">
              <div className="summary-icon orange">
                <CalendarDays />
              </div>

              <div>
                <span>Nombre d'événements</span>

                <strong>
                  {formatNumber(events.length)}
                </strong>
              </div>
            </div>

          </section>

          {/* RECHERCHE ET TRI */}
          <section className="events-toolbar">

            <div className="events-search">
              <Search size={19} />

              <input
                type="text"
                placeholder="Rechercher un événement..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="events-sort">
              <ArrowUpDown size={18} />

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="tickets">
                  Trier par billets vendus
                </option>

                <option value="revenue">
                  Trier par recettes
                </option>

                <option value="name">
                  Trier par nom
                </option>
              </select>
            </div>

          </section>

          {/* TABLEAU DES ÉVÉNEMENTS */}
          <section className="events-table-panel">

            <div className="events-table-header">
              <div>
                <h2>Performances des événements</h2>

                <p>
                  Résultats agrégés issus de Firestore
                </p>
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="events-empty">
                <CalendarDays size={35} />

                <strong>Aucun événement trouvé</strong>

                <p>
                  Essayez une autre recherche.
                </p>
              </div>
            ) : (

              <div className="events-table-wrapper">
                <table className="events-table">

                  <thead>
                    <tr>
                      <th>Événement</th>
                      <th>Billets vendus</th>
                      <th>Recettes</th>
                      <th>Panier moyen</th>
                      <th>Part des recettes</th>
                      <th></th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredEvents.map((event) => {
                      const tickets =
                        Number(event.totalTickets) || 0;

                      const revenue =
                        Number(event.totalRevenue) || 0;

                      const revenuePercentage =
                        totals.revenue > 0
                          ? (revenue / totals.revenue) * 100
                          : 0;

                      return (
                        <tr
                          key={event.id || event.eventId}
                          className="event-row"
                          onClick={() => setSelectedEvent(event)}
                          tabIndex={0}
                          role="button"
                          aria-label={`Voir les détails de ${
                            event.eventName || event.eventId
                          }`}
                          onKeyDown={(e) => {
                            if (
                              e.key === "Enter" ||
                              e.key === " "
                            ) {
                              e.preventDefault();
                              setSelectedEvent(event);
                            }
                          }}
                        >

                          <td>
                            <div className="event-name-cell">
                              <div className="event-avatar">
                                <Music size={19} />
                              </div>

                              <div>
                                <strong>
                                  {event.eventName || event.eventId}
                                </strong>

                                <span>
                                  ID : {event.eventId || event.id}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <strong>
                              {formatNumber(tickets)}
                            </strong>
                          </td>

                          <td>
                            <strong className="revenue-value">
                              {formatCurrency(revenue)}
                            </strong>
                          </td>

                          <td>
                            <strong>
                              {formatBasket(
                                tickets,
                                Number(event.totalOrders) || 0
                              )}
                            </strong>
                          </td>

                          <td>
                            <div className="revenue-share">
                              <strong>
                                {revenuePercentage.toFixed(1)} %
                              </strong>

                              <div className="share-track">
                                <div
                                  className="share-fill"
                                  style={{
                                    width: `${revenuePercentage}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className="event-open">
                              Voir détails →
                            </span>
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>

                </table>
              </div>
            )}

            <div className="events-table-footer">
              {filteredEvents.length} événement(s) affiché(s)
            </div>

          </section>
          <section className="stats-section">
            <h2>Répartition géographique globale</h2>

            <p>
              Nombre de billets vendus par commune,
              tous événements confondus.
            </p>

            <LocationMap
              locationStats={globalLocationStats}
            />
          </section>
        </div>
      </main>
    </div>
  );
}

export default Events;
