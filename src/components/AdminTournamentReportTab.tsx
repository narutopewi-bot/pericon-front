"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import * as fonts from "@/components/fonts";
import { Carta } from "@/lib/library";

interface AdminTournamentReportTabProps {
  apiUrl: string;
  adminToken: string;
  onActionMessage?: (msg: string) => void;
}

interface LiveMatchSnapshot {
  isLive: boolean;
  gameId: number;
  playerOneName: string;
  playerTwoName: string;
  pointsOne: number;
  pointsTwo: number;
  roundOne: number;
  roundTwo: number;
  handCount: number;
  currentStake: number;
  lifeCardId: number;
  leadCardId: number;
  leadPlayer: number;
  isPlayerOneTurn: boolean;
  isTumbaOne: boolean;
  isTumbaTwo: boolean;
  isObligado: boolean;
  cardsOneCount: number;
  cardsTwoCount: number;
  isFinished: boolean;
  winnerName: string;
  isBotMatch: boolean;
  lastTurnActionAtUtc: string;
}

interface ActiveLiveMatch {
  matchId: number;
  tournamentId: number;
  tournamentName: string;
  round: string;
  matchIndex: number;
  gameId: number;
  playerOneUsername: string;
  playerTwoUsername: string;
  totalPot: number;
  netPrize: number;
  liveState: LiveMatchSnapshot | null;
}

interface ChampionRank {
  userId: number;
  username: string;
  winsCount: number;
  runnerUpCount: number;
  tournamentsPlayed: number;
  winRate: number;
  totalPrizesWon: number;
  lastTitleAt: string | null;
}

interface TournamentParticipantItem {
  userId: number;
  username: string;
  slotIndex: number;
  isEliminated: boolean;
  eliminatedInRound: string | null;
  joinedAt: string;
}

interface TournamentMatchItem {
  id: number;
  round: string;
  matchIndex: number;
  playerOneId: number | null;
  playerOneUsername: string;
  playerOneScore: number;
  playerTwoId: number | null;
  playerTwoUsername: string;
  playerTwoScore: number;
  winnerId: number | null;
  winnerUsername: string | null;
  status: string;
  gameId: number | null;
}

interface TournamentHistoryItem {
  id: number;
  name: string;
  buyInCoins: number;
  maxParticipants: number;
  currentParticipants: number;
  status: string;
  totalPot: number;
  houseCommission: number;
  netPrize: number;
  winnerUserId: number | null;
  winnerUsername: string | null;
  runnerUpUserId: number | null;
  runnerUpUsername: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  participants: TournamentParticipantItem[];
  matches: TournamentMatchItem[];
}

interface TournamentReportResponse {
  summary: {
    totalTournaments: number;
    finishedTournaments: number;
    activeTournaments: number;
    inscriptionsOpen: number;
    totalPotAll: number;
    totalHouseCommissions: number;
    totalPrizesPaid: number;
    uniqueParticipants: number;
  };
  activeLiveMatches: ActiveLiveMatch[];
  championsRanking: ChampionRank[];
  history: TournamentHistoryItem[];
}

interface LiveModalPayload {
  found: boolean;
  gameId: number;
  tournamentName: string;
  round: string;
  status: string;
  totalPot: number;
  netPrize: number;
  playerOneUsername: string;
  playerTwoUsername: string;
  playerOneScore: number;
  playerTwoScore: number;
  winnerUsername: string | null;
  liveState: LiveMatchSnapshot | null;
}

export default function AdminTournamentReportTab({
  apiUrl,
  adminToken,
  onActionMessage,
}: AdminTournamentReportTabProps) {
  const [report, setReport] = useState<TournamentReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modal Espectador en Vivo (Final / Semifinal)
  const [watchingGameId, setWatchingGameId] = useState<number | null>(null);
  const [liveModalData, setLiveModalData] = useState<LiveModalPayload | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = {};
    if (adminToken) h["Authorization"] = `Bearer ${adminToken}`;
    return h;
  }, [adminToken]);

  const fetchReport = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await fetch(`${apiUrl}/api/admin/tournaments/report`, {
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
      const data: TournamentReportResponse = await res.json();
      setReport(data);
    } catch (e: any) {
      setError(e?.message || "No se pudo cargar el reporte de torneos.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiUrl, authHeaders]);

  const fetchLiveMatch = useCallback(async (gameId: number) => {
    try {
      const res = await fetch(`${apiUrl}/api/admin/tournaments/live-match/${gameId}`, {
        headers: authHeaders,
      });
      if (!res.ok) return;
      const data: LiveModalPayload = await res.json();
      setLiveModalData(data);
    } catch {
      // ignorar fallo transitorio en polling
    } finally {
      setLiveLoading(false);
    }
  }, [apiUrl, authHeaders]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Refresco automático del reporte cada 12s si hay torneos activos
  useEffect(() => {
    if (!report || (report.summary.activeTournaments === 0 && report.activeLiveMatches.length === 0)) return;
    const t = setInterval(() => fetchReport(true), 12000);
    return () => clearInterval(t);
  }, [report, fetchReport]);

  // Polling en vivo cada 2.5s cuando Bedwin está viendo la Final
  useEffect(() => {
    if (!watchingGameId) return;
    setLiveLoading(true);
    fetchLiveMatch(watchingGameId);
    const interval = setInterval(() => fetchLiveMatch(watchingGameId), 2500);
    return () => clearInterval(interval);
  }, [watchingGameId, fetchLiveMatch]);

  const filteredHistory = useMemo(() => {
    if (!report) return [];
    const q = searchTerm.trim().toLowerCase();
    return report.history.filter((t) => {
      if (statusFilter === "finalizado" && t.status !== "Finalizado") return false;
      if (statusFilter === "en_curso" && !["Semifinal", "Final", "EnJuego"].includes(t.status)) return false;
      if (statusFilter === "inscripciones" && t.status !== "Inscripciones") return false;
      if (statusFilter === "cancelado" && !t.status.toLowerCase().includes("cancel")) return false;
      if (!q) return true;
      const inName = t.name.toLowerCase().includes(q);
      const inWinner = (t.winnerUsername || "").toLowerCase().includes(q);
      const inRunner = (t.runnerUpUsername || "").toLowerCase().includes(q);
      const inParts = t.participants.some((p) => p.username.toLowerCase().includes(q));
      return inName || inWinner || inRunner || inParts;
    });
  }, [report, statusFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / pageSize));
  const paginatedHistory = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredHistory.slice(start, start + pageSize);
  }, [filteredHistory, currentPage, totalPages]);

  const exportChampionsCsv = () => {
    if (!report || report.championsRanking.length === 0) return;
    const headers = ["Puesto", "Jugador", "Titulos", "Subcampeonatos", "TorneosJugados", "Efectividad%", "PremiosMonedas", "UltimoTitulo"];
    const rows = report.championsRanking.map((c, idx) => [
      idx + 1,
      `"${c.username.replace(/"/g, '""')}"`,
      c.winsCount,
      c.runnerUpCount,
      c.tournamentsPlayed,
      c.winRate,
      c.totalPrizesWon,
      c.lastTitleAt || "-",
    ].join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ranking_campeones_torneos_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onActionMessage?.("CSV del Ranking de Campeones exportado correctamente.");
  };

  const statusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "finalizado") return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
    if (s === "final") return "bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse";
    if (s === "semifinal" || s === "enjuego") return "bg-amber-500/20 text-amber-300 border-amber-500/40";
    if (s.includes("cancel")) return "bg-stone-700/40 text-stone-300 border-stone-500/40";
    return "bg-sky-500/20 text-sky-300 border-sky-500/40";
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className={`${fonts.bowlbyOneSC.className} text-xl md:text-2xl text-amber-400 tracking-wide`}>
            🏆 Reporte de Torneos &amp; Final en Vivo
          </h1>
          <p className="text-xs text-amber-200/70 mt-1">
            Historial completo de campeones, participantes, llaves y espectador en tiempo real de las partidas activas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportChampionsCsv}
            disabled={!report || report.championsRanking.length === 0}
            className="px-3.5 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition disabled:opacity-40 cursor-pointer"
          >
            📥 Exportar Campeones CSV
          </button>
          <button
            onClick={() => fetchReport()}
            className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold transition cursor-pointer"
          >
            🔄 Refrescar
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading && !report ? (
        <div className="p-10 text-center text-amber-200/70 text-sm bg-[#160b05] border border-amber-500/20 rounded-2xl">
          Cargando historial de torneos...
        </div>
      ) : report ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#160b05] border border-amber-500/30 rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-amber-200/60 font-bold">Total Torneos</div>
              <div className="text-2xl font-black text-amber-300 mt-1">{report.summary.totalTournaments}</div>
              <div className="text-[11px] text-amber-100/60 mt-1">
                {report.summary.finishedTournaments} finalizados • {report.summary.inscriptionsOpen} abiertos
              </div>
            </div>
            <div className="bg-[#160b05] border border-rose-500/30 rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-rose-200/70 font-bold">En Vivo Ahora</div>
              <div className="text-2xl font-black text-rose-300 mt-1">{report.activeLiveMatches.length}</div>
              <div className="text-[11px] text-rose-100/60 mt-1">
                {report.summary.activeTournaments} torneo(s) en curso
              </div>
            </div>
            <div className="bg-[#160b05] border border-emerald-500/30 rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-bold">Premios Pagados</div>
              <div className="text-2xl font-black text-emerald-300 mt-1">
                {report.summary.totalPrizesPaid.toLocaleString("es-VE")}
              </div>
              <div className="text-[11px] text-emerald-100/60 mt-1">
                Comisión casa: {report.summary.totalHouseCommissions.toLocaleString("es-VE")}
              </div>
            </div>
            <div className="bg-[#160b05] border border-sky-500/30 rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-sky-200/70 font-bold">Jugadores Únicos</div>
              <div className="text-2xl font-black text-sky-300 mt-1">{report.summary.uniqueParticipants}</div>
              <div className="text-[11px] text-sky-100/60 mt-1">
                Pozo acumulado: {report.summary.totalPotAll.toLocaleString("es-VE")}
              </div>
            </div>
          </div>

          {/* SECCIÓN EN VIVO AHORA (LA FINAL / SEMIFINALES) */}
          <div className="bg-gradient-to-r from-[#260c0c] via-[#1a0e06] to-[#260c0c] border border-rose-500/40 rounded-2xl p-4 shadow-lg">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${report.activeLiveMatches.length > 0 ? "bg-rose-500 animate-ping" : "bg-stone-500"}`} />
                <h2 className="text-sm font-black uppercase tracking-wider text-rose-300">
                  🔴 Partidas de Torneo en Vivo ({report.activeLiveMatches.length})
                </h2>
              </div>
              <span className="text-[11px] text-amber-200/60">Auto-refresco cada 12 s</span>
            </div>

            {report.activeLiveMatches.length === 0 ? (
              <p className="text-xs text-amber-100/60 py-2">
                No hay ninguna semifinal ni final de torneo en juego en este momento. Cuando arranque una, aparecerá aquí con el botón <strong>Ver en Vivo</strong>.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.activeLiveMatches.map((m) => (
                  <div
                    key={m.matchId}
                    className="bg-black/40 border border-rose-400/40 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        {m.round === "Final" ? "🔥 GRAN FINAL" : m.round}
                      </span>
                      <span className="text-[11px] text-amber-300 font-bold">
                        Premio: {m.netPrize.toLocaleString("es-VE")}
                      </span>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-amber-200/70 mb-1">{m.tournamentName}</div>
                      <div className="flex items-center justify-center gap-3 text-sm font-black text-amber-100">
                        <span>{m.playerOneUsername}</span>
                        <span className="text-amber-400">
                          {m.liveState ? `${m.liveState.pointsOne} - ${m.liveState.pointsTwo}` : "VS"}
                        </span>
                        <span>{m.playerTwoUsername}</span>
                      </div>
                      {m.liveState && (
                        <div className="text-[11px] text-emerald-300/90 mt-1">
                          Mano #{m.liveState.handCount} • Bazas {m.liveState.roundOne}-{m.liveState.roundTwo} • Apuesta x{m.liveState.currentStake}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => setWatchingGameId(m.gameId)}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:brightness-110 text-white font-black text-xs transition cursor-pointer"
                    >
                      👁️ Ver en Vivo (Espectador)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RANKING DE CAMPEONES */}
          <div className="bg-[#160b05] border border-amber-500/30 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">
                🥇 Ranking de Campeones (Quién ha ganado más torneos)
              </h2>
              <span className="text-[11px] text-amber-200/60">{report.championsRanking.length} jugadores</span>
            </div>

            {report.championsRanking.length === 0 ? (
              <p className="text-xs text-amber-100/60 py-4 text-center">Aún no hay participaciones registradas en torneos.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-amber-500/20 text-amber-300/80 uppercase text-[10px] tracking-wider">
                      <th className="py-2.5 px-2">Puesto</th>
                      <th className="py-2.5 px-2">Jugador</th>
                      <th className="py-2.5 px-2 text-center">Títulos 🏆</th>
                      <th className="py-2.5 px-2 text-center">Subcamp. 🥈</th>
                      <th className="py-2.5 px-2 text-center">Jugados</th>
                      <th className="py-2.5 px-2 text-center">% Éxito</th>
                      <th className="py-2.5 px-2 text-right">Premios</th>
                      <th className="py-2.5 px-2 text-right">Último Título</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.championsRanking.slice(0, 25).map((c, idx) => (
                      <tr key={c.userId} className="border-b border-amber-500/10 hover:bg-amber-500/5">
                        <td className="py-2.5 px-2 font-black text-amber-300">
                          {idx === 0 ? "🥇 1.º" : idx === 1 ? "🥈 2.º" : idx === 2 ? "🥉 3.º" : `${idx + 1}.º`}
                        </td>
                        <td className="py-2.5 px-2 font-bold text-amber-100">{c.username}</td>
                        <td className="py-2.5 px-2 text-center font-black text-emerald-300">{c.winsCount}</td>
                        <td className="py-2.5 px-2 text-center font-semibold text-amber-200/80">{c.runnerUpCount}</td>
                        <td className="py-2.5 px-2 text-center text-amber-100/80">{c.tournamentsPlayed}</td>
                        <td className="py-2.5 px-2 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {c.winRate}%
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-emerald-300">
                          {c.totalPrizesWon.toLocaleString("es-VE")}
                        </td>
                        <td className="py-2.5 px-2 text-right text-amber-200/60">{c.lastTitleAt || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* HISTORIAL COMPLETO DE TORNEOS */}
          <div className="bg-[#160b05] border border-amber-500/30 rounded-2xl p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">
                📜 Historial de Torneos ({filteredHistory.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  placeholder="Buscar torneo o jugador..."
                  className="px-3 py-1.5 rounded-xl bg-black/50 border border-amber-500/30 text-xs text-amber-100 placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                  className="px-3 py-1.5 rounded-xl bg-black/50 border border-amber-500/30 text-xs text-amber-100 focus:outline-none focus:border-amber-400"
                >
                  <option value="all">Todos los estados</option>
                  <option value="finalizado">Finalizados</option>
                  <option value="en_curso">En curso</option>
                  <option value="inscripciones">Inscripciones</option>
                  <option value="cancelado">Cancelados</option>
                </select>
              </div>
            </div>

            {paginatedHistory.length === 0 ? (
              <p className="text-xs text-amber-100/60 py-6 text-center">No hay torneos que coincidan con el filtro.</p>
            ) : (
              <div className="space-y-2.5">
                {paginatedHistory.map((t) => {
                  const isExpanded = expandedId === t.id;
                  return (
                    <div key={t.id} className="bg-black/35 border border-amber-500/20 rounded-xl overflow-hidden">
                      <div
                        onClick={() => setExpandedId(isExpanded ? null : t.id)}
                        className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2 cursor-pointer hover:bg-amber-500/5 transition"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] text-amber-200/50 font-mono">#{t.id}</span>
                          <span className="font-black text-amber-200 text-xs md:text-sm">{t.name}</span>
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusBadge(t.status)}`}>
                            {t.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px]">
                          {t.winnerUsername && (
                            <span className="text-emerald-300 font-bold">🏆 {t.winnerUsername}</span>
                          )}
                          <span className="text-amber-200/70">
                            👥 {t.currentParticipants}/{t.maxParticipants}
                          </span>
                          <span className="text-amber-300 font-semibold">
                            Premio: {t.netPrize.toLocaleString("es-VE")}
                          </span>
                          <span className="text-amber-200/50">{t.finishedAt || t.createdAt}</span>
                          <span className="text-amber-400 font-bold">{isExpanded ? "▲" : "▼"}</span>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-amber-500/15 bg-[#120904] p-3.5 space-y-4">
                          {/* Participantes */}
                          <div>
                            <div className="text-[11px] font-black uppercase tracking-wider text-amber-300/80 mb-2">
                              👥 Participantes ({t.participants.length})
                            </div>
                            {t.participants.length === 0 ? (
                              <div className="text-xs text-amber-100/50">Sin inscritos.</div>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {t.participants.map((p) => (
                                  <span
                                    key={`${t.id}-${p.userId}-${p.slotIndex}`}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                      t.winnerUserId === p.userId
                                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                        : t.runnerUpUserId === p.userId
                                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                        : p.isEliminated
                                        ? "bg-stone-800/60 text-stone-300 border-stone-600/40"
                                        : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                                    }`}
                                  >
                                    {t.winnerUserId === p.userId ? "🏆 " : t.runnerUpUserId === p.userId ? "🥈 " : ""}
                                    {p.username}
                                    {p.isEliminated && p.eliminatedInRound ? ` (${p.eliminatedInRound})` : ""}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Llaves / Partidas */}
                          <div>
                            <div className="text-[11px] font-black uppercase tracking-wider text-amber-300/80 mb-2">
                              ⚔️ Llaves del Torneo ({t.matches.length})
                            </div>
                            {t.matches.length === 0 ? (
                              <div className="text-xs text-amber-100/50">Aún no se han generado las llaves.</div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {t.matches.map((m) => (
                                  <div
                                    key={m.id}
                                    className="bg-black/40 border border-amber-500/20 rounded-xl p-3 flex flex-col gap-1.5"
                                  >
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="font-black uppercase text-amber-300">
                                        {m.round === "Final" ? "🔥 Gran Final" : `${m.round} #${m.matchIndex + 1}`}
                                      </span>
                                      <span className={`px-1.5 py-0.5 rounded border font-bold ${statusBadge(m.status)}`}>
                                        {m.status}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs font-bold text-amber-100">
                                      <span className={m.winnerUsername === m.playerOneUsername ? "text-emerald-300" : ""}>
                                        {m.playerOneUsername}
                                      </span>
                                      <span className="text-amber-400 font-black">
                                        {m.playerOneScore} - {m.playerTwoScore}
                                      </span>
                                      <span className={m.winnerUsername === m.playerTwoUsername ? "text-emerald-300" : ""}>
                                        {m.playerTwoUsername}
                                      </span>
                                    </div>
                                    {m.status === "EnJuego" && m.gameId && (
                                      <button
                                        onClick={() => setWatchingGameId(m.gameId)}
                                        className="mt-1 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-[11px] font-black transition cursor-pointer"
                                      >
                                        👁️ Ver en Vivo
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Paginación */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <span className="text-amber-200/60">
                  Página {Math.min(currentPage, totalPages)} de {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg bg-amber-950/60 border border-amber-500/30 text-amber-200 disabled:opacity-35 cursor-pointer"
                  >
                    ← Anterior
                  </button>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1 rounded-lg bg-amber-950/60 border border-amber-500/30 text-amber-200 disabled:opacity-35 cursor-pointer"
                  >
                    Siguiente →
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}

      {/* MODAL ESPECTADOR EN VIVO */}
      {watchingGameId !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#190d06] border-2 border-rose-500/60 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping" />
                <div>
                  <h3 className={`${fonts.bowlbyOneSC.className} text-base text-amber-400`}>
                    {liveModalData?.round === "Final" ? "GRAN FINAL EN VIVO" : "PARTIDA EN VIVO"}
                  </h3>
                  <p className="text-[11px] text-amber-200/70">
                    {liveModalData?.tournamentName || "Torneo"} • Juego #{watchingGameId} • Auto-actualización 2.5s
                  </p>
                </div>
              </div>
              <button
                onClick={() => { setWatchingGameId(null); setLiveModalData(null); }}
                className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer"
              >
                ✕ Cerrar
              </button>
            </div>

            {liveLoading && !liveModalData ? (
              <div className="py-10 text-center text-amber-200/70 text-xs">Conectando con la mesa en vivo...</div>
            ) : liveModalData?.liveState ? (
              <div className="space-y-4">
                {/* Marcador */}
                <div className="grid grid-cols-3 items-center gap-2 bg-black/50 border border-amber-500/30 rounded-xl p-3 text-center">
                  <div>
                    <div className="text-xs font-black text-amber-100 truncate">
                      {liveModalData.liveState.playerOneName || liveModalData.playerOneUsername}
                    </div>
                    <div className="text-3xl font-black text-emerald-300 mt-1">{liveModalData.liveState.pointsOne}</div>
                    <div className="text-[10px] text-amber-200/70">
                      Bazas: {liveModalData.liveState.roundOne} • 🃏 {liveModalData.liveState.cardsOneCount}
                    </div>
                    {liveModalData.liveState.isTumbaOne && (
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 text-[9px] font-black border border-red-500/40">
                        TUMBA
                      </span>
                    )}
                    {liveModalData.liveState.isLive && liveModalData.liveState.isPlayerOneTurn && (
                      <span className="inline-block mt-1 ml-1 px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 text-[9px] font-black border border-amber-400/50">
                        TURNO
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="text-[10px] font-bold uppercase text-amber-300/70">
                      Mano #{liveModalData.liveState.handCount}
                    </span>
                    <span className="text-lg font-black text-amber-400 my-1">VS</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black">
                      Apuesta x{liveModalData.liveState.currentStake}
                    </span>
                    {liveModalData.liveState.isObligado && (
                      <span className="mt-1 px-2 py-0.5 rounded bg-rose-600/30 text-rose-200 text-[9px] font-black border border-rose-500/40">
                        OBLIGADO
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-black text-amber-100 truncate">
                      {liveModalData.liveState.playerTwoName || liveModalData.playerTwoUsername}
                    </div>
                    <div className="text-3xl font-black text-amber-300 mt-1">{liveModalData.liveState.pointsTwo}</div>
                    <div className="text-[10px] text-amber-200/70">
                      Bazas: {liveModalData.liveState.roundTwo} • 🃏 {liveModalData.liveState.cardsTwoCount}
                    </div>
                    {liveModalData.liveState.isTumbaTwo && (
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 text-[9px] font-black border border-red-500/40">
                        TUMBA
                      </span>
                    )}
                    {liveModalData.liveState.isLive && !liveModalData.liveState.isPlayerOneTurn && (
                      <span className="inline-block mt-1 ml-1 px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 text-[9px] font-black border border-amber-400/50">
                        TURNO
                      </span>
                    )}
                  </div>
                </div>

                {/* Mesa Pública (Vida + Carta lanzada) */}
                <div className="bg-emerald-950/50 border border-emerald-500/30 rounded-xl p-4 flex items-center justify-center gap-8">
                  <div className="text-center">
                    <div className="text-[10px] uppercase font-black text-amber-300 mb-1.5">La Vida</div>
                    {liveModalData.liveState.lifeCardId >= 0 ? (
                      <img
                        src={Carta(liveModalData.liveState.lifeCardId)}
                        alt="La Vida"
                        className="w-20 h-auto rounded-lg shadow-lg border-2 border-amber-400 mx-auto"
                      />
                    ) : (
                      <div className="w-20 h-28 rounded-lg border border-amber-500/30 bg-black/40 flex items-center justify-center text-xs text-amber-200/50">—</div>
                    )}
                  </div>

                  <div className="text-center">
                    <div className="text-[10px] uppercase font-black text-rose-300 mb-1.5">Carta en Mesa</div>
                    {liveModalData.liveState.leadCardId >= 0 ? (
                      <img
                        src={Carta(liveModalData.liveState.leadCardId)}
                        alt="Carta en mesa"
                        className="w-20 h-auto rounded-lg shadow-lg border-2 border-rose-400 mx-auto"
                      />
                    ) : (
                      <div className="w-20 h-28 rounded-lg border border-dashed border-amber-500/30 bg-black/30 flex items-center justify-center text-[10px] text-amber-200/50 px-2">
                        Esperando jugada
                      </div>
                    )}
                  </div>
                </div>

                {liveModalData.liveState.isFinished && (
                  <div className="p-3 rounded-xl bg-emerald-900/50 border border-emerald-400/50 text-center text-emerald-200 text-xs font-black">
                    🏆 Partida finalizada — Ganador: {liveModalData.liveState.winnerName || liveModalData.winnerUsername || "Confirmado"}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-black/40 border border-amber-500/20 text-center space-y-2">
                <div className="text-xs font-bold text-amber-200">
                  Estado actual: {liveModalData?.status || "Finalizada"}
                </div>
                <div className="text-sm font-black text-amber-100">
                  {liveModalData?.playerOneUsername} {liveModalData?.playerOneScore} - {liveModalData?.playerTwoScore} {liveModalData?.playerTwoUsername}
                </div>
                {liveModalData?.winnerUsername && (
                  <div className="text-xs font-bold text-emerald-300">
                    🏆 Ganador: {liveModalData.winnerUsername}
                  </div>
                )}
                <p className="text-[11px] text-amber-200/60">
                  La mesa ya no está activa en memoria en tiempo real.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
