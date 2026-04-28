import { useRef, useState } from "react";
import { useAuth } from "@/store/use-auth";
import { useMissions, useRapports, useCreateRapport } from "@/hooks/use-api";
import { Input } from "@/components/ui/input";
import { Search, FileText, Briefcase, Paperclip, CheckCircle, Upload, Download } from "lucide-react";
import { LARAVEL_BASE_URL, getToken } from "@/lib/laravel";

function fmtDate(val: string | null | undefined) {
  if (!val) return "—";
  try { return new Date(val).toLocaleDateString("fr-FR"); } catch { return val; }
}

export function MissionsPage() {
  const { role, user } = useAuth();
  if (role === "manager") return <ManagerMissionsView />;
  return <AgentMissionsView userId={user.id} />;
}

/* ─────────────────────────────────────────────
   Utility — authenticated file download
───────────────────────────────────────────── */
async function downloadRapport(cheminFichier: string, titre: string) {
  const token = getToken();
  const url = `${LARAVEL_BASE_URL}/storage/${cheminFichier}`;
  try {
    const res = await fetch(url, {
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'ngrok-skip-browser-warning': 'true',
      },
    });
    if (!res.ok) throw new Error("Échec du téléchargement");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = titre || cheminFichier.split('/').pop() || 'rapport';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, '_blank');
  }
}

/* ─────────────────────────────────────────────
   MANAGER VIEW — rapports seulement
───────────────────────────────────────────── */
function ManagerMissionsView() {
  const { data: rapports = [], isLoading } = useRapports();
  const [search, setSearch] = useState("");
  const [downloading, setDownloading] = useState<number | null>(null);

  const filtered = rapports.filter((r) => {
    const q = search.toLowerCase();
    return !search ||
      r.titre.toLowerCase().includes(q) ||
      String(r.mission_id).includes(q) ||
      (r.mission?.num_ordre ?? '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center py-3 border-b border-gray-200">
        <h1 className="text-xl font-bold text-gray-800">Rapports des Missions</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Consultez les rapports soumis par les agents.
        </p>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          data-testid="input-search-rapport"
          placeholder="Rechercher par N° ordre ou titre..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 text-sm border-gray-300"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-gray-400 text-sm">Chargement...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">Aucun rapport disponible.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rapport) => (
            <div
              key={rapport.id}
              data-testid={`card-rapport-${rapport.id}`}
              className="border border-gray-200 rounded-xl p-4 bg-white hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="h-9 w-9 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <Briefcase className="h-4 w-4 text-[#E87722]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#E87722] uppercase tracking-wide">
                        {rapport.mission?.num_ordre ?? `Mission #${rapport.mission_id}`}
                      </span>
                      <span
                        data-testid={`status-rapport-${rapport.id}`}
                        className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-medium"
                      >
                        {rapport.etat_rapport === 'brouillon' ? 'Brouillon' : rapport.etat_rapport}
                      </span>
                    </div>
                    <p className="font-semibold text-gray-800 text-sm mt-0.5">{rapport.titre}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {rapport.mission?.description ?? '—'} · Date rapport : {fmtDate(rapport.date_rapport)}
                    </p>
                    {rapport.chemin_fichier && (
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Paperclip className="h-3.5 w-3.5 text-gray-400" />
                        <span className="text-xs text-gray-600">{rapport.chemin_fichier.split('/').pop()}</span>
                      </div>
                    )}
                    {rapport.observation && (
                      <p className="text-xs text-gray-500 mt-1 italic">{rapport.observation}</p>
                    )}
                  </div>
                </div>
                {rapport.chemin_fichier && (
                  <button
                    data-testid={`button-download-rapport-${rapport.id}`}
                    disabled={downloading === rapport.id}
                    onClick={async () => {
                      setDownloading(rapport.id);
                      await downloadRapport(rapport.chemin_fichier, rapport.titre);
                      setDownloading(null);
                    }}
                    className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 text-xs font-medium hover:bg-blue-100 transition-colors disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloading === rapport.id ? "..." : "Télécharger"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   AGENT VIEW — tableau missions + upload rapport
───────────────────────────────────────────── */
function AgentMissionsView({ userId }: { userId: number }) {
  const { data: missions = [], isLoading: loadingMissions } = useMissions();
  const { data: rapports = [], isLoading: loadingRapports } = useRapports();
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("Toutes");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const isLoading = loadingMissions || loadingRapports;

  const myMissions = userId > 0
    ? missions.filter((m) => m.user_id === userId)
    : missions;

  const years = [
    "Toutes",
    ...Array.from(
      new Set(myMissions.map((m) => m.date_depart?.slice(0, 4)).filter(Boolean))
    ).sort((a, b) => Number(b) - Number(a)),
  ];

  const filtered = myMissions.filter((m) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      m.num_ordre.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q) ||
      m.itineraire.toLowerCase().includes(q);
    const matchYear = yearFilter === "Toutes" || m.date_depart?.startsWith(yearFilter);
    const matchFrom = !dateFrom || (m.date_depart ?? '') >= dateFrom;
    const matchTo = !dateTo || (m.date_depart ?? '') <= dateTo;
    return matchSearch && matchYear && matchFrom && matchTo;
  });

  const rapportByMission: Record<number, typeof rapports[0]> = {};
  for (const r of rapports) rapportByMission[r.mission_id] = r;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center py-3 border-b border-gray-200">
        <h1 className="text-xl font-bold text-gray-800">Détails des Missions</h1>
      </div>

      <div className="flex flex-wrap items-center gap-3 py-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            data-testid="input-search-mission"
            placeholder="Rechercher par N° mission, objet, itinéraire..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-sm border-gray-300"
          />
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span className="font-medium">Année:</span>
          <select
            data-testid="select-year-filter"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
          >
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span className="font-medium">Du:</span>
          <input
            data-testid="input-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
          />
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span className="font-medium">Au:</span>
          <input
            data-testid="input-date-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-gray-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#E87722] text-white">
              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">N° Ordre</th>
              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Date Début</th>
              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Date Fin</th>
              <th className="px-3 py-2.5 text-left font-semibold">Objet</th>
              <th className="px-3 py-2.5 text-left font-semibold">Itinéraire</th>
              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Montant (DA)</th>
              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Date Traitement</th>
              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Mois de paie</th>
              <th className="px-3 py-2.5 text-left font-semibold">Statut</th>
              <th className="px-3 py-2.5 text-left font-semibold">Rapport</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={10} className="text-center py-10 text-gray-400">Chargement...</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={10} className="text-center py-10 text-gray-400">Aucune mission trouvée.</td>
              </tr>
            ) : (
              filtered.map((mission, index) => {
                const rapport = rapportByMission[mission.id];
                const hasRapport = !!rapport;
                const rowBg = index % 2 === 0 ? "bg-white" : "bg-[#f0f7f0]";

                return (
                  <tr
                    key={mission.id}
                    data-testid={`row-mission-${mission.id}`}
                    className={`${rowBg} border-t border-gray-200 hover:bg-orange-50 transition-colors`}
                  >
                    <td className="px-3 py-2.5 font-medium text-gray-800">{mission.num_ordre}</td>
                    <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{fmtDate(mission.date_depart)}</td>
                    <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{fmtDate(mission.date_retour)}</td>
                    <td className="px-3 py-2.5 text-gray-800 font-medium max-w-[200px]">{mission.description}</td>
                    <td className="px-3 py-2.5 text-gray-700">{mission.itineraire}</td>
                    <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">
                      {mission.montant_frais ? Number(mission.montant_frais).toLocaleString('fr-DZ') : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{fmtDate(mission.date_traitement)}</td>
                    <td className="px-3 py-2.5 text-gray-700">{mission.mois_paie || '—'}</td>
                    <td className="px-3 py-2.5">
                      <span
                        data-testid={`status-mission-${mission.id}`}
                        className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          hasRapport ? "text-green-700 bg-green-50" : "text-orange-600 bg-orange-50"
                        }`}
                      >
                        {hasRapport ? "Traité" : "En attente"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <RapportUploadCell mission={mission} rapport={rapport ?? null} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Upload cell — titre + file picker
───────────────────────────────────────────── */
function RapportUploadCell({
  mission,
  rapport,
}: {
  mission: { id: number; num_ordre: string };
  rapport: { titre: string; chemin_fichier: string } | null;
}) {
  const { mutate, isPending } = useCreateRapport();
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (rapport) {
    return (
      <div
        data-testid={`report-attached-${mission.id}`}
        className="flex items-center gap-1.5 text-green-700"
      >
        <CheckCircle className="h-3.5 w-3.5" />
        <span className="text-xs truncate max-w-[120px]" title={rapport.titre}>
          {rapport.titre}
        </span>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    mutate({ missionId: mission.id, titre: file.name, file });
    e.target.value = "";
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        className="hidden"
        data-testid={`input-file-rapport-${mission.id}`}
        onChange={handleFileChange}
      />
      <button
        data-testid={`button-attach-rapport-${mission.id}`}
        onClick={() => fileInputRef.current?.click()}
        disabled={isPending}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-orange-100 text-[#E87722] text-xs font-medium hover:bg-orange-200 transition-colors disabled:opacity-50"
      >
        {isPending ? <Upload className="h-3.5 w-3.5 animate-bounce" /> : <Paperclip className="h-3.5 w-3.5" />}
        {isPending ? "Envoi..." : "Joindre"}
      </button>
    </>
  );
}
