import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { InsertRequest, InsertMission, InsertFaq, InsertUser, InsertQuestion } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { laravelRequest, laravelFormDataRequest } from "@/lib/laravel";

const LARAVEL_FAQS_KEY = "laravel:faqs";
const LARAVEL_USERS_KEY = "laravel:users";
const LARAVEL_DEMANDES_KEY = "laravel:demandes";
const LARAVEL_MISSIONS_KEY = "laravel:missions";
const LARAVEL_RAPPORTS_KEY = "laravel:rapports";
const LARAVEL_CONGES_KEY = "laravel:conges";

const statutToStatus: Record<string, string> = {
  en_attente: 'submitted', approuvee: 'approved', rejetee: 'rejected',
};
const statusToStatut: Record<string, string> = {
  submitted: 'en_attente', approved: 'approuvee', rejected: 'rejetee',
};

// === USERS (Laravel API) ===
function mapLaravelUser(u: {
  id: number; nom: string; prenom: string; email: string; role: string;
  sexe?: string | null; date_naissance?: string | null; lieu_naissance?: string | null;
  telephone?: string | null; adresse?: string | null; groupe_sanguin?: string | null;
  date_embauche?: string | null; situation_familiale?: string | null;
  fonction_id?: number | null; structure_id?: number | null;
  structure?: { id?: number; designation: string } | null;
  fonction?: { id?: number; designation: string } | null;
}) {
  const roleMap: Record<string, string> = { agent_rh: 'hr', responsable: 'manager', admin: 'admin', agent: 'agent' };
  return {
    id: u.id,
    nom: u.nom,
    prenom: u.prenom,
    fullName: `${u.prenom} ${u.nom}`.trim(),
    firstName: u.prenom,
    lastName: u.nom,
    email: u.email,
    username: u.email,
    role: roleMap[u.role] ?? u.role,
    department: u.structure?.designation ?? null,
    fonctionId: u.fonction_id ?? u.fonction?.id ?? null,
    structureId: u.structure_id ?? u.structure?.id ?? null,
    fonctionLabel: u.fonction?.designation ?? null,
    structureLabel: u.structure?.designation ?? null,
    hireDate: u.date_embauche ?? null,
    familialStatus: u.situation_familiale ?? null,
    bloodType: u.groupe_sanguin ?? null,
    sexe: u.sexe ?? null,
    birthDate: u.date_naissance ?? null,
    lieuNaissance: u.lieu_naissance ?? null,
    telephone: u.telephone ?? null,
    adresse: u.adresse ?? null,
    password: '',
    matricule: null,
  };
}

// === FONCTIONS / STRUCTURES (Laravel API) ===
const LARAVEL_FONCTIONS_KEY = "laravel:fonctions";
const LARAVEL_STRUCTURES_KEY = "laravel:structures";

export type LaravelFonction = { id: number; designation: string };
export type LaravelStructure = { id: number; designation: string };

export function useFonctions() {
  return useQuery<LaravelFonction[]>({
    queryKey: [LARAVEL_FONCTIONS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/fonctions');
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : (data.data ?? []);
    },
  });
}

export function useStructures() {
  return useQuery<LaravelStructure[]>({
    queryKey: [LARAVEL_STRUCTURES_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/structures');
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : (data.data ?? []);
    },
  });
}

export function useUsers() {
  return useQuery({
    queryKey: [LARAVEL_USERS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/users');
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data ?? []);
      return list.map(mapLaravelUser);
    }
  });
}

export function useUserProfile(id: number | null) {
  return useQuery({
    queryKey: [LARAVEL_USERS_KEY, 'profile', id],
    enabled: !!id && id > 0,
    queryFn: async () => {
      const res = await laravelRequest('GET', `/api/users/${id}`);
      if (!res.ok) return null;
      return res.json() as Promise<import('@/store/use-auth').LaravelUser>;
    }
  });
}

const frontendToLaravelRole: Record<string, string> = {
  hr: 'agent_rh',
  manager: 'responsable',
  admin: 'admin',
  agent: 'agent',
};

function buildUserPayload(
  data: Partial<InsertUser> & {
    sexe?: string;
    birthDate?: string;
    fonctionId?: number | string | null;
    structureId?: number | string | null;
    telephone?: string | null;
    adresse?: string | null;
    lieuNaissance?: string | null;
  },
  includePassword = true,
) {
  const toIntOrNull = (v: unknown): number | null => {
    if (v === '' || v === null || v === undefined) return null;
    const n = typeof v === 'number' ? v : parseInt(String(v), 10);
    return Number.isFinite(n) ? n : null;
  };
  const emptyToNull = (v: unknown) => (v === '' || v === undefined ? null : v);

  const payload: Record<string, unknown> = {
    nom: data.lastName || data.fullName?.split(' ').slice(1).join(' ') || '',
    prenom: data.firstName || data.fullName?.split(' ')[0] || '',
    email: data.email,
    role: frontendToLaravelRole[data.role ?? 'agent'] ?? data.role,
    sexe: emptyToNull(data.sexe),
    date_naissance: emptyToNull(data.birthDate),
    lieu_naissance: emptyToNull(data.lieuNaissance),
    telephone: emptyToNull(data.telephone),
    adresse: emptyToNull(data.adresse),
    date_embauche: emptyToNull(data.hireDate),
    situation_familiale: emptyToNull(data.familialStatus),
    groupe_sanguin: emptyToNull(data.bloodType),
    fonction_id: toIntOrNull(data.fonctionId),
    structure_id: toIntOrNull(data.structureId),
  };
  if (includePassword && data.password) {
    payload.password = data.password;
    payload.password_confirmation = data.password;
  }
  return payload;
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertUser) => {
      const res = await laravelRequest('POST', '/api/users', buildUserPayload(data, true));
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de la création");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_USERS_KEY] });
      toast({ title: "Succès", description: "Utilisateur créé avec succès" });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertUser> }) => {
      const res = await laravelRequest('PUT', `/api/users/${id}`, buildUserPayload(data, !!data.password));
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de la mise à jour");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_USERS_KEY] });
      toast({ title: "Succès", description: "Utilisateur mis à jour avec succès" });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await laravelRequest('DELETE', `/api/users/${id}`);
      if (!res.ok) throw new Error("Échec de la suppression");
      return res.status === 204 ? null : res.json().catch(() => null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_USERS_KEY] });
      toast({ title: "Supprimé", description: "Utilisateur supprimé avec succès" });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

// === REQUESTS (Leaves, Documents) ===
export function useRequests() {
  return useQuery({
    queryKey: [api.requests.list.path],
    queryFn: async () => {
      const res = await fetch(api.requests.list.path);
      if (!res.ok) throw new Error("Failed to fetch requests");
      return res.json();
    }
  });
}

export function useCreateRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertRequest) => {
      const res = await fetch(api.requests.create.path, {
        method: api.requests.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create request");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      toast({ title: "Demande envoyée", description: "Votre demande a été soumise." });
    },
    onError: () => toast({ title: "Erreur", description: "Échec de la soumission", variant: "destructive" })
  });
}

export function useUpdateRequestStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, status, reason }: { id: number, status: string, reason?: string }) => {
      const url = buildUrl(api.requests.updateStatus.path, { id });
      const res = await fetch(url, {
        method: api.requests.updateStatus.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reason }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      toast({ title: "Statut mis à jour", description: "La demande a été traitée." });
    }
  });
}

// === MISSIONS (Laravel API) ===
type LaravelMission = {
  id: number; num_ordre: string; user_id: number;
  date_depart: string; date_retour: string; itineraire: string;
  description: string; montant_frais: string; mois_paie: string;
  date_traitement: string; created_at: string;
  user?: { id: number; nom: string; prenom: string } | null;
};

type LaravelRapport = {
  id: number; mission_id: number; titre: string;
  chemin_fichier: string; date_rapport: string;
  etat_rapport: string; observation: string | null; created_at: string;
  mission?: LaravelMission | null;
};

export function useMissions() {
  return useQuery({
    queryKey: [LARAVEL_MISSIONS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/missions');
      if (!res.ok) return [];
      const data = await res.json();
      return (Array.isArray(data) ? data : (data.data ?? [])) as LaravelMission[];
    }
  });
}

export function useRapports() {
  return useQuery({
    queryKey: [LARAVEL_RAPPORTS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/rapports');
      if (!res.ok) return [];
      const data = await res.json();
      return (Array.isArray(data) ? data : (data.data ?? [])) as LaravelRapport[];
    }
  });
}

export function useCreateRapport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ missionId, titre, file }: { missionId: number; titre: string; file: File }) => {
      const fd = new FormData();
      fd.append('mission_id', String(missionId));
      fd.append('titre', titre);
      fd.append('file', file);
      fd.append('date_rapport', new Date().toISOString().split('T')[0]);
      fd.append('etat_rapport', 'brouillon');
      const res = await laravelFormDataRequest('POST', '/api/rapports', fd);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de l'envoi du rapport");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_RAPPORTS_KEY] });
      toast({ title: "Rapport soumis", description: "Le rapport de mission a été enregistré." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useUpdateMissionReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, reportText, reportFileName, reportFileData }: { id: number; reportText?: string; reportFileName?: string; reportFileData?: string }) => {
      const url = buildUrl(api.missions.updateReport.path, { id });
      const res = await fetch(url, {
        method: api.missions.updateReport.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportText, reportFileName, reportFileData }),
      });
      if (!res.ok) throw new Error("Failed to update report");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.missions.list.path] });
      toast({ title: "Rapport soumis", description: "Le rapport de mission a été enregistré." });
    }
  });
}

// === FAQS (Laravel API) ===
export function useFaqs() {
  return useQuery({
    queryKey: [LARAVEL_FAQS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/faqs');
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data ?? []);
      return list.map((f: { id: number; question: string; reponse?: string; answer?: string }) => ({
        id: f.id,
        question: f.question,
        answer: f.reponse ?? f.answer ?? '',
      }));
    }
  });
}

export function useCreateFaq() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertFaq) => {
      const res = await laravelRequest('POST', '/api/faqs', {
        question: data.question,
        reponse: data.answer,
      });
      if (!res.ok) throw new Error("Failed to create FAQ");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_FAQS_KEY] });
      toast({ title: "FAQ Ajoutée", description: "La question a été ajoutée à la base de connaissances." });
    }
  });
}

// === NOTIFICATIONS (Laravel API) ===
const LARAVEL_NOTIFICATIONS_KEY = "laravel:notifications";

export type MappedNotification = {
  id: number;
  userId: number;
  message: string;
  type: string | null;
  relatedId: number | null;
  isRead: boolean;
  createdAt: string;
};

function mapLaravelNotification(n: {
  id: number; user_id: number; message: string;
  type?: string | null; related_id?: number | null;
  is_read: number | boolean; created_at: string;
}): MappedNotification {
  return {
    id: n.id,
    userId: n.user_id,
    message: n.message,
    type: n.type ?? null,
    relatedId: n.related_id ?? null,
    isRead: Boolean(n.is_read),
    createdAt: n.created_at,
  };
}

export function useNotifications() {
  return useQuery({
    queryKey: [LARAVEL_NOTIFICATIONS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/notifications');
      if (!res.ok) return [] as MappedNotification[];
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data ?? []);
      return list.map(mapLaravelNotification) as MappedNotification[];
    }
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await laravelRequest('PUT', `/api/notifications/${id}/read`);
      if (!res.ok) throw new Error("Failed to mark as read");
      return res.json().catch(() => null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_NOTIFICATIONS_KEY] });
    }
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await laravelRequest('DELETE', `/api/notifications/${id}`);
      if (!res.ok) throw new Error("Failed to delete notification");
      return res.status === 204 ? null : res.json().catch(() => null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_NOTIFICATIONS_KEY] });
    }
  });
}

export function useDeleteAllNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: number[]) => {
      await Promise.all(
        ids.map((id) => laravelRequest('DELETE', `/api/notifications/${id}`))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_NOTIFICATIONS_KEY] });
    }
  });
}

// === DEMANDES (Laravel API — full objects with step data) ===
export type LaravelDemande = {
  id: number;
  user_id: number;
  traite_par_id: number | null;
  date_demande: string;
  commentaire: string | null;
  statut_demande: 'en_attente' | 'approuvee' | 'refusee';
  type_demande: string;
  champ_correction: string | null;
  ancienne_valeur: string | null;
  nouvelle_valeur: string | null;
  fichier: string | null;
  current_step: 'a_responsable' | 'a_admin' | 'a_rh' | 'terminee' | 'refusee';
  decision_responsable: 'en_attente' | 'validee' | 'refusee';
  decision_admin: 'en_attente' | 'validee' | 'refusee';
  decision_rh: 'en_attente' | 'traitee';
  commentaire_traitement: string | null;
  created_at: string;
  updated_at: string;
  user?: { id: number; nom: string; prenom: string } | null;
  traite_par?: { id: number; nom: string; prenom: string } | null;
};

export function useMyDemandes() {
  return useQuery({
    queryKey: [LARAVEL_DEMANDES_KEY, 'mine'],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/demandes');
      if (!res.ok) return [] as LaravelDemande[];
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data ?? []);
      return list as LaravelDemande[];
    }
  });
}

export function useCreateDemande() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await laravelRequest('POST', '/api/demandes', payload);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de la soumission");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_DEMANDES_KEY] });
      toast({ title: "Demande envoyée", description: "Votre demande a été soumise avec succès." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useTraiterDemande() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({
      id, typeDemande, dateDebut, dateFin, typeConge, fichier, commentaireTraitement,
    }: {
      id: number;
      typeDemande?: string;
      dateDebut?: string;
      dateFin?: string;
      typeConge?: string;
      fichier?: File | null;
      commentaireTraitement?: string;
    }) => {
      const fd = new FormData();
      fd.append('_method', 'PUT');
      fd.append('decision_rh', 'traitee');
      fd.append('statut_demande', 'approuvee');
      if (dateDebut) fd.append('date_debut', dateDebut);
      if (dateFin) fd.append('date_fin', dateFin);
      if (typeConge) fd.append('type_conge', typeConge);
      if (fichier) {
        // Le backend attend toujours le champ `fichier` sur PUT /api/demandes/{id}
        // (aussi bien pour un congé que pour un document type attestation / émoluments)
        fd.append('fichier', fichier);
      }
      if (commentaireTraitement) fd.append('commentaire_traitement', commentaireTraitement);
      const res = await laravelFormDataRequest('POST', `/api/demandes/${id}`, fd);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? JSON.stringify(body?.errors ?? 'Échec du traitement'));
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_DEMANDES_KEY] });
      toast({ title: "Demande traitée", description: "La demande a été traitée avec succès." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useUpdateDemande() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const res = await laravelRequest('PUT', `/api/demandes/${id}`, payload);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de la mise à jour");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_DEMANDES_KEY] });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

// === PLANNING (Laravel API) ===
const LARAVEL_PLANNING_KEY = "laravel:planning";

export type LaravelPlanningEvent = {
  type: string;          // 'weekend' | 'conge' | 'mission' | 'holiday' | …
  start: string;         // 'YYYY-MM-DD'
  end: string;           // 'YYYY-MM-DD'
  label?: string | null;
};

export type LaravelPlanningResponse = {
  month: string;         // 'YYYY-MM'
  events: LaravelPlanningEvent[];
};

export function usePlanning(month: string) {
  return useQuery({
    queryKey: [LARAVEL_PLANNING_KEY, month],
    enabled: !!month,
    queryFn: async () => {
      const res = await laravelRequest('GET', `/api/planning?month=${month}`);
      if (!res.ok) return { month, events: [] } as LaravelPlanningResponse;
      const data = await res.json();
      return {
        month: data?.month ?? month,
        events: Array.isArray(data?.events) ? data.events : [],
      } as LaravelPlanningResponse;
    },
  });
}

export type LaravelPlanningServiceEmployee = {
  employee_id: number;
  name: string;
  events: LaravelPlanningEvent[];
};

export type LaravelPlanningServiceResponse = {
  month: string;
  employees: LaravelPlanningServiceEmployee[];
  feries: LaravelPlanningEvent[];
};

export function usePlanningService(month: string) {
  return useQuery({
    queryKey: [LARAVEL_PLANNING_KEY, 'service', month],
    enabled: !!month,
    queryFn: async () => {
      const res = await laravelRequest('GET', `/api/planning/service?month=${month}`);
      if (!res.ok) {
        return { month, employees: [], feries: [] } as LaravelPlanningServiceResponse;
      }
      const data = await res.json();
      return {
        month: data?.month ?? month,
        employees: Array.isArray(data?.employees) ? data.employees : [],
        feries: Array.isArray(data?.feries) ? data.feries : [],
      } as LaravelPlanningServiceResponse;
    },
  });
}

// === DOCUMENTS (Laravel API) ===
const LARAVEL_DOCUMENTS_KEY = "laravel:documents";

export type LaravelDocument = {
  id: number;
  user_id?: number | null;
  demande_id?: number | null;
  type?: string | null;
  type_document?: string | null;
  nom?: string | null;
  titre?: string | null;
  libelle?: string | null;
  description?: string | null;
  chemin_fichier?: string | null;
  fichier?: string | null;
  path?: string | null;
  created_at: string;
  updated_at?: string;
  demande?: LaravelDemande | null;
  user?: { id: number; nom: string; prenom: string } | null;
};

export function useMyDocuments() {
  return useQuery({
    queryKey: [LARAVEL_DOCUMENTS_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/documents');
      if (!res.ok) return [] as LaravelDocument[];
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data ?? []);
      return list as LaravelDocument[];
    }
  });
}

// === PROFILE CORRECTIONS (via Laravel /api/demandes filtered by type_demande=correction) ===
function mapDemandToCorrection(d: {
  id: number; user_id: number; champ_correction: string | null;
  ancienne_valeur: string | null; nouvelle_valeur: string | null;
  statut_demande: string; commentaire: string | null; created_at: string;
  user?: { nom: string; prenom: string } | null;
}) {
  return {
    id: d.id,
    userId: d.user_id,
    fieldName: d.champ_correction ?? '',
    currentValue: d.ancienne_valeur ?? '',
    newValue: d.nouvelle_valeur ?? '',
    status: statutToStatus[d.statut_demande] ?? d.statut_demande,
    reason: d.commentaire ?? null,
    createdAt: d.created_at,
    userName: d.user ? `${d.user.prenom} ${d.user.nom}`.trim() : null,
  };
}

export function useProfileCorrections() {
  return useQuery({
    queryKey: [LARAVEL_DEMANDES_KEY, 'correction'],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/demandes');
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data ?? []);
      return list
        .filter((d: { type_demande: string }) => d.type_demande === 'correction')
        .map(mapDemandToCorrection);
    }
  });
}

export function useCreateProfileCorrection() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: import("@shared/schema").InsertProfileCorrection) => {
      const res = await laravelRequest('POST', '/api/demandes', {
        type_demande: 'correction',
        champ_correction: data.fieldName,
        ancienne_valeur: data.currentValue,
        nouvelle_valeur: data.newValue,
        commentaire: data.reason ?? null,
        date_demande: new Date().toISOString().split('T')[0],
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de la soumission");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_DEMANDES_KEY, 'correction'] });
      toast({ title: "Demande envoyée", description: "Votre demande de correction a été soumise à l'administrateur." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useUpdateProfileCorrectionStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string; reason?: string }) => {
      const res = await laravelRequest('PUT', `/api/demandes/${id}`, {
        statut_demande: statusToStatut[status] ?? status,
      });
      if (!res.ok) throw new Error("Échec de la mise à jour");
      return res.json().catch(() => null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_DEMANDES_KEY, 'correction'] });
      queryClient.invalidateQueries({ queryKey: [LARAVEL_USERS_KEY] });
      toast({ title: "Statut mis à jour", description: "La demande a été traitée." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useDeleteProfileCorrection() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await laravelRequest('DELETE', `/api/demandes/${id}`);
      if (!res.ok) throw new Error("Échec de la suppression");
      return res.status === 204 ? null : res.json().catch(() => null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_DEMANDES_KEY, 'correction'] });
      toast({ title: "Supprimé", description: "Demande supprimée." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

// === RECRUITMENT REQUESTS ===
export function useRecruitmentRequests() {
  return useQuery({
    queryKey: [api.recruitmentRequests.list.path],
    queryFn: async () => {
      const res = await fetch(api.recruitmentRequests.list.path);
      if (!res.ok) throw new Error("Failed to fetch recruitment requests");
      return res.json();
    }
  });
}

export function useCreateRecruitmentRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: import("@shared/schema").InsertRecruitmentRequest) => {
      const res = await fetch(api.recruitmentRequests.create.path, {
        method: api.recruitmentRequests.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create recruitment request");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.recruitmentRequests.list.path] });
      toast({ title: "Demande envoyée", description: "Votre demande de recrutement a été soumise à l'administrateur." });
    },
    onError: () => toast({ title: "Erreur", description: "Échec de la soumission", variant: "destructive" })
  });
}

export function useUpdateRecruitmentRequestStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, status, reason }: { id: number; status: string; reason?: string }) => {
      const url = buildUrl(api.recruitmentRequests.updateStatus.path, { id });
      const res = await fetch(url, {
        method: api.recruitmentRequests.updateStatus.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reason }),
      });
      if (!res.ok) throw new Error("Failed to update recruitment request status");
      return res.json();
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: [api.recruitmentRequests.list.path] });
      if (vars.status === 'approved') {
        queryClient.invalidateQueries({ queryKey: [api.users.list.path] });
        toast({ title: "Employé ajouté", description: "La demande a été acceptée et l'employé a été créé dans le système." });
      }
    },
    onError: () => toast({ title: "Erreur", description: "Échec de la mise à jour", variant: "destructive" })
  });
}

export function useDeleteRecruitmentRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/recruitment-requests/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete recruitment request");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.recruitmentRequests.list.path] });
      toast({ title: "Supprimé", description: "Demande de recrutement supprimée." });
    },
    onError: () => toast({ title: "Erreur", description: "Échec de la suppression", variant: "destructive" })
  });
}

// === CONGES (Laravel API) ===
export type LaravelConge = {
  id: number;
  user_id: number;
  demande_id: number;
  date_debut: string;
  date_fin: string;
  type_conge: string;
  commentaire: string | null;
  fichier: string | null;
  created_at: string;
  updated_at: string;
  user?: {
    id: number; nom: string; prenom: string; email: string; role: string;
  } | null;
  demande?: {
    id: number; user_id: number; traite_par_id: number | null;
    date_demande: string; commentaire: string | null;
    statut_demande: string; type_demande: string;
    current_step: string;
    decision_responsable: string; decision_admin: string; decision_rh: string;
    commentaire_traitement: string | null;
  } | null;
};

export function useConges() {
  return useQuery({
    queryKey: [LARAVEL_CONGES_KEY],
    queryFn: async () => {
      const res = await laravelRequest('GET', '/api/conges');
      if (!res.ok) return [];
      const data = await res.json();
      return (Array.isArray(data) ? data : (data.data ?? [])) as LaravelConge[];
    }
  });
}

export function useCreateConge() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: {
      type_conge: string;
      date_debut: string;
      date_fin: string;
      commentaire?: string;
    }) => {
      const res = await laravelRequest('POST', '/api/conges', {
        ...data,
        date_demande: new Date().toISOString().split('T')[0],
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Échec de la soumission de la demande");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_CONGES_KEY] });
      toast({ title: "Demande envoyée", description: "Votre demande de congé a été soumise." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

export function useUpdateCongeStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ demandeId, statut, commentaire }: { demandeId: number; statut: string; commentaire?: string }) => {
      const res = await laravelRequest('PUT', `/api/demandes/${demandeId}`, {
        statut_demande: statut,
        commentaire_traitement: commentaire ?? null,
      });
      if (!res.ok) throw new Error("Échec de la mise à jour du statut");
      return res.json().catch(() => null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LARAVEL_CONGES_KEY] });
      toast({ title: "Statut mis à jour", description: "La demande de congé a été traitée." });
    },
    onError: (err: Error) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
  });
}

// === QUESTIONS ===
export function useQuestions() {
  return useQuery({
    queryKey: [api.questions.list.path],
    queryFn: async () => {
      const res = await fetch(api.questions.list.path);
      if (!res.ok) throw new Error("Failed to fetch questions");
      return res.json();
    }
  });
}

export function useCreateQuestion() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertQuestion) => {
      const res = await fetch(api.questions.create.path, {
        method: api.questions.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create question");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.questions.list.path] });
      toast({ title: "Question envoyée", description: "Votre question a été soumise." });
    },
    onError: () => toast({ title: "Erreur", description: "Échec de la soumission", variant: "destructive" })
  });
}
