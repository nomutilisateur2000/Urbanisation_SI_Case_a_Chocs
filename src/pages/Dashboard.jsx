import { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";

import {
  Ticket,
  Banknote,
  CalendarDays,
  Lightbulb,
  TrendingUp,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

import {
  subscribeToEventStats,
  subscribeToMonthlyStats,
} from "../services/statisticsService";

import "./Dashboard.css";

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

const monthLabels = [
  "Jan",
  "Fév",
  "Mar",
  "Avr",
  "Mai",
  "Juin",
  "Juil",
  "Août",
  "Sep",
  "Oct",
  "Nov",
  "Déc",
];

const previousYearDemoTickets = [
  42, 55, 48, 63, 76, 82, 91, 105, 97, 88, 72, 120,
];

function Dashboard() {
  const [statistics, setStatistics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [currentYearStats, setCurrentYearStats] = useState([]);
  const [previousYearStats, setPreviousYearStats] = useState([]);
  const [monthlyLoading, setMonthlyLoading] = useState(true);
  const [monthlyError, setMonthlyError] = useState(null);
  const currentYear = Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Zurich",
      year: "numeric",
    }).format(new Date())
  );

  useEffect(() => {
    const unsubscribe = subscribeToEventStats(
      (data) => {
        setStatistics(data);
        setLastSyncedAt(new Date());
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let currentYearLoaded = false;
    let previousYearLoaded = false;
    let active = true;

    const checkMonthlyLoading = () => {
      if (active && currentYearLoaded && previousYearLoaded) {
        setMonthlyLoading(false);
      }
    };

    const unsubscribeCurrent = subscribeToMonthlyStats(
      currentYear,
      (data) => {
        if (!active) return;
        setCurrentYearStats(data);
        currentYearLoaded = true;
        checkMonthlyLoading();
      },
      (err) => {
        if (!active) return;
        setMonthlyError(err.message);
        setMonthlyLoading(false);
      }
    );

    const unsubscribePrevious = subscribeToMonthlyStats(
      currentYear - 1,
      (data) => {
        if (!active) return;
        setPreviousYearStats(data);
        previousYearLoaded = true;
        checkMonthlyLoading();
      },
      (err) => {
        if (!active) return;
        setMonthlyError(err.message);
        setMonthlyLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribeCurrent();
      unsubscribePrevious();
    };
  }, [currentYear]);

  // Calcul des indicateurs globaux
  const totals = useMemo(() => {
    const result = statistics.reduce(
      (acc, event) => ({
        tickets: acc.tickets + (Number(event.totalTickets) || 0),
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

    return result;
  }, [statistics]);

  const monthlyChartData = useMemo(() => {
    const currentYearByMonth = Array(12).fill(0);
    const previousYearByMonth = Array(12).fill(0);

    currentYearStats.forEach((item) => {
      const monthIndex = Number(item.month) - 1;
      if (monthIndex >= 0 && monthIndex < 12) {
        currentYearByMonth[monthIndex] +=
          Number(item.totalTickets) || 0;
      }
    });

    const usesDemoData = previousYearStats.length === 0;
    if (usesDemoData) {
      previousYearDemoTickets.forEach((tickets, index) => {
        previousYearByMonth[index] = tickets;
      });
    } else {
      previousYearStats.forEach((item) => {
        const monthIndex = Number(item.month) - 1;
        if (monthIndex >= 0 && monthIndex < 12) {
          previousYearByMonth[monthIndex] +=
            Number(item.totalTickets) || 0;
        }
      });
    }

    return {
      usesDemoData,
      data: monthLabels.map((month, index) => ({
        month,
        currentYearTickets: currentYearByMonth[index],
        previousYearTickets: previousYearByMonth[index],
      })),
    };
  }, [currentYearStats, previousYearStats]);

  // Classement des événements
  const topEvents = useMemo(() => {
    return [...statistics]
      .sort(
        (a, b) =>
          (Number(b.totalTickets) || 0) -
          (Number(a.totalTickets) || 0)
      )
      .slice(0, 5);
  }, [statistics]);

  // Données du graphique par événement
  const chartData = useMemo(() => {
    return [...statistics]
      .sort(
        (a, b) =>
          (Number(b.totalTickets) || 0) -
          (Number(a.totalTickets) || 0)
      )
      .slice(0, 8)
      .map((event) => ({
        name: event.eventName || event.eventId,
        billets: Number(event.totalTickets) || 0,
        recettes: Number(event.totalRevenue) || 0,
      }));
  }, [statistics]);

  if (loading) {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <div className="dashboard-message">
          Chargement des statistiques...
        </div>
      </main>
    </div>
  );
}

if (error) {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <div className="dashboard-message error">
          Impossible de récupérer les statistiques : {error}
        </div>
      </main>
    </div>
  );
}

  return (
    <div className="app-layout">

      {/* SIDEBAR */}
        <Sidebar />

      {/* CONTENU PRINCIPAL */}
      <main className="main-content dashboard-content">

        <header className="dashboard-header">
          <div>
            <h1>Tableau de bord</h1>
            <p>Analyse des ventes de billets</p>
          </div>

          <div className="header-right">
            <span className="live-status">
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

        {/* INDICATEURS */}
        <section className="stats-grid">

          <StatCard
            icon={<Ticket />}
            title="Billets vendus"
            value={formatNumber(totals.tickets)}
            color="purple"
          />

          <StatCard
            icon={<Banknote />}
            title="Recettes totales"
            value={formatCurrency(totals.revenue)}
            color="orange"
          />

          <StatCard
            icon={<Ticket />}
            title="Panier moyen"
            value={formatBasket(totals.tickets, totals.orders)}
            color="blue"
          />

        </section>

        {/* GRAPHIQUE ET INFORMATIONS */}
        <section className="dashboard-grid">

          <div className="panel chart-panel">
            <div className="panel-header">
              <div>
                <h2>
                  <TrendingUp size={21} />
                  Ventes par événement
                </h2>
                <p>Classement selon le nombre de billets vendus</p>
              </div>
            </div>

            {chartData.length === 0 ? (
              <p className="empty-state">
                Aucune donnée disponible.
              </p>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{
                      top: 15,
                      right: 15,
                      left: 0,
                      bottom: 45,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="name"
                      angle={-25}
                      textAnchor="end"
                      interval={0}
                      tick={{ fontSize: 11 }}
                    />

                    <YAxis />

                    <Tooltip
                      formatter={(value) => [
                        formatNumber(value),
                        "Billets vendus",
                      ]}
                    />

                    <Bar
                      dataKey="billets"
                      fill="#7040d5"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* INSIGHTS */}
          <div className="panel insights-panel">
            <h2>
              <Lightbulb size={21} />
              Indicateurs clés
            </h2>

            <div className="insight-card purple-insight">
              <Ticket size={22} />
              <div>
                <strong>{statistics.length} événements</strong>
                <p>Présents dans les statistiques</p>
              </div>
            </div>

            <div className="insight-card green-insight">
              <TrendingUp size={22} />
              <div>
                <strong>{formatNumber(totals.tickets)} billets</strong>
                <p>Vendus sur l'ensemble des événements</p>
              </div>
            </div>

            <div className="insight-card orange-insight">
              <Banknote size={22} />
              <div>
                <strong>{formatCurrency(totals.revenue)}</strong>
                <p>Recettes cumulées</p>
              </div>
            </div>
          </div>

        </section>

        <section className="panel monthly-panel">
          <div className="panel-header">
            <div>
              <h2>
                <CalendarDays size={21} />
                Ventes mensuelles : {currentYear} vs {currentYear - 1}
              </h2>
              <p>Nombre de billets vendus par mois</p>
            </div>
          </div>

          {monthlyLoading ? (
            <p className="empty-state">Chargement des statistiques mensuelles...</p>
          ) : monthlyError ? (
            <p className="dashboard-message error">
              Erreur des statistiques mensuelles : {monthlyError}
            </p>
          ) : (
            <>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyChartData.data}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" />
                    <YAxis allowDecimals={false} />
                    <Tooltip formatter={(value) => [formatNumber(value), "Billets"]} />
                    <Legend />
                    <Bar
                      dataKey="currentYearTickets"
                      name={`${currentYear} (réel)`}
                      fill="#7040d5"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="previousYearTickets"
                      name={
                        monthlyChartData.usesDemoData
                          ? `${currentYear - 1} (démonstration)`
                          : `${currentYear - 1}`
                      }
                      fill="#38a169"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {monthlyChartData.usesDemoData && (
                <p className="demo-data-note">
                  Données N-1 simulées pour la démonstration : aucun historique
                  de l’année précédente n’est disponible dans Firestore.
                </p>
              )}
            </>
          )}
        </section>

        {/* TOP EVENEMENTS */}
        <section className="panel events-panel">

          <h2>
            <CalendarDays size={21} />
            Top événements
          </h2>

          {topEvents.length === 0 ? (
            <p className="empty-state">
              Aucun événement disponible.
            </p>
          ) : (
            <div className="events-list">

              {topEvents.map((event, index) => {
                const percentage =
                  totals.tickets > 0
                    ? (Number(event.totalTickets || 0) /
                        totals.tickets) *
                      100
                    : 0;

                return (
                  <div className="top-event-row" key={event.id}>

                    <div className="event-rank">
                      {index + 1}
                    </div>

                    <div className="event-info">
                      <strong>
                        {event.eventName || event.eventId}
                      </strong>
                      <span>
                      </span>
                    </div>

                    <div className="event-progress">
                      <div className="progress-label">
                        {formatNumber(event.totalTickets || 0)}
                        {" "}billets
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>
                    </div>

                    <strong className="event-percentage">
                      {percentage.toFixed(1)} %
                    </strong>

                  </div>
                );
              })}

            </div>
          )}

        </section>

        <footer className="dashboard-footer">
          Case à Chocs · Tableau de bord des ventes
        </footer>

      </main>
    </div>
  );
}

// Composant réutilisable pour les cartes KPI
function StatCard({ icon, title, value, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>
        {icon}
      </div>

      <div className="stat-info">
        <span>{title}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

export default Dashboard;