import { useState } from "react";
import { useAuth } from "@/store/use-auth";
import {
  useProfileCorrections,
  useUpdateProfileCorrectionStatus,
  useDeleteProfileCorrection,
  useRecruitmentRequests,
  useUpdateRecruitmentRequestStatus,
  useDeleteRecruitmentRequest,
} from "@/hooks/use-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { CheckCircle2, Trash2, User, Briefcase, ArrowLeftRight, UserPlus, Inbox } from "lucide-react";
import type { ProfileCorrection, RecruitmentRequest } from "@shared/schema";

const fieldLabels: Record<string, string> = {
  nom:                 'Nom',
  prenom:              'Prénom',
  email:               'Email',
  date_embauche:       "Date d'embauche",
  date_naissance:      'Date de naissance',
  sexe:                'Sexe',
  situation_familiale: 'Situation familiale',
  groupe_sanguin:      'Groupe sanguin',
};

const statusBadge = (status: string) => {
  if (status === 'approved') return <Badge className="bg-green-100 text-green-700 border-green-200 rounded-lg">Acceptée</Badge>;
  return <Badge className="bg-amber-100 text-amber-700 border-amber-200 rounded-lg">En attente</Badge>;
};

type DeleteTarget = { type: 'correction' | 'recruitment'; id: number };

export function AdminRequestsPage() {
  const { role } = useAuth();

  const { data: corrections = [], isLoading: loadingCorrections } = useProfileCorrections();
  const { data: recruitments = [], isLoading: loadingRecruitments } = useRecruitmentRequests();
  const { mutate: updateCorrection, isPending: updatingCorrection } = useUpdateProfileCorrectionStatus();
  const { mutate: deleteCorrection, isPending: deletingCorrection } = useDeleteProfileCorrection();
  const { mutate: updateRecruitment, isPending: updatingRecruitment } = useUpdateRecruitmentRequestStatus();
  const { mutate: deleteRecruitment, isPending: deletingRecruitment } = useDeleteRecruitmentRequest();

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  if (role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-slate-800">Accès Refusé</h2>
          <p className="text-slate-500">Seul l'administrateur peut accéder à cette page.</p>
        </div>
      </div>
    );
  }

  const handleApproveCorrection = (id: number) => updateCorrection({ id, status: 'approved' });
  const handleApproveRecruitment = (id: number) => updateRecruitment({ id, status: 'approved' });

  const handleDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'correction') {
      deleteCorrection(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
    } else {
      deleteRecruitment(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
    }
  };

  const isDeleting = deletingCorrection || deletingRecruitment;

  const pendingCorrections = (corrections as ProfileCorrection[]).filter(c => c.status === 'submitted');
  const handledCorrections = (corrections as ProfileCorrection[]).filter(c => c.status !== 'submitted');
  const pendingRecruitments = (recruitments as RecruitmentRequest[]).filter(r => r.status === 'submitted');
  const handledRecruitments = (recruitments as RecruitmentRequest[]).filter(r => r.status !== 'submitted');

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-foreground tracking-tight">Boîte de Réception Admin</h1>
        <p className="text-muted-foreground mt-1">
          Traitez les demandes de correction de profil et les demandes d'ajout d'agent.
        </p>
      </div>

      <Tabs defaultValue="corrections">
        <TabsList className="rounded-xl bg-slate-100 p-1">
          <TabsTrigger value="corrections" className="rounded-lg gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
            <User className="h-4 w-4" />
            Corrections de profil
            {pendingCorrections.length > 0 && (
              <Badge className="ml-1 bg-primary text-white text-xs px-1.5 py-0 rounded-full">{pendingCorrections.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="recrutement" className="rounded-lg gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
            <UserPlus className="h-4 w-4" />
            Demandes Recrutement
            {pendingRecruitments.length > 0 && (
              <Badge className="ml-1 bg-primary text-white text-xs px-1.5 py-0 rounded-full">{pendingRecruitments.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── PROFILE CORRECTIONS ── */}
        <TabsContent value="corrections" className="mt-4 space-y-4">
          {loadingCorrections ? (
            <div className="text-center py-12 text-muted-foreground">Chargement...</div>
          ) : corrections.length === 0 ? (
            <EmptyState label="Aucune demande de correction reçue" />
          ) : (
            <>
              {pendingCorrections.length > 0 && (
                <Card className="border-none enterprise-shadow rounded-2xl">
                  <CardHeader><CardTitle className="text-base">En attente de traitement</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {pendingCorrections.map(c => (
                      <CorrectionCard
                        key={c.id} item={c}
                        onApprove={() => handleApproveCorrection(c.id)}
                        onDelete={() => setDeleteTarget({ type: 'correction', id: c.id })}
                        isUpdating={updatingCorrection || deletingCorrection}
                      />
                    ))}
                  </CardContent>
                </Card>
              )}
              {handledCorrections.length > 0 && (
                <Card className="border-none enterprise-shadow rounded-2xl">
                  <CardHeader><CardTitle className="text-base text-slate-500">Traitées</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {handledCorrections.map(c => (
                      <CorrectionCard
                        key={c.id} item={c}
                        onDelete={() => setDeleteTarget({ type: 'correction', id: c.id })}
                        isUpdating={deletingCorrection}
                        readonly
                      />
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* ── RECRUITMENT REQUESTS ── */}
        <TabsContent value="recrutement" className="mt-4 space-y-4">
          {loadingRecruitments ? (
            <div className="text-center py-12 text-muted-foreground">Chargement...</div>
          ) : recruitments.length === 0 ? (
            <EmptyState label="Aucune demande de recrutement reçue" />
          ) : (
            <>
              {pendingRecruitments.length > 0 && (
                <Card className="border-none enterprise-shadow rounded-2xl">
                  <CardHeader><CardTitle className="text-base">En attente de traitement</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {pendingRecruitments.map(r => (
                      <RecruitmentCard
                        key={r.id} item={r}
                        onApprove={() => handleApproveRecruitment(r.id)}
                        onDelete={() => setDeleteTarget({ type: 'recruitment', id: r.id })}
                        isUpdating={updatingRecruitment || deletingRecruitment}
                      />
                    ))}
                  </CardContent>
                </Card>
              )}
              {handledRecruitments.length > 0 && (
                <Card className="border-none enterprise-shadow rounded-2xl">
                  <CardHeader><CardTitle className="text-base text-slate-500">Traitées</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {handledRecruitments.map(r => (
                      <RecruitmentCard
                        key={r.id} item={r}
                        onDelete={() => setDeleteTarget({ type: 'recruitment', id: r.id })}
                        isUpdating={deletingRecruitment}
                        readonly
                      />
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="rounded-2xl max-w-sm">
          <DialogHeader>
            <DialogTitle>Supprimer la demande</DialogTitle>
            <DialogDescription>Cette action est irréversible. La demande sera définitivement supprimée.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Annuler</Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
              className="rounded-xl"
              data-testid="button-confirm-delete"
            >
              {isDeleting ? "Suppression..." : "Supprimer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="text-center py-16">
      <Inbox className="h-12 w-12 mx-auto mb-4 text-slate-300" />
      <p className="text-muted-foreground">{label}</p>
    </div>
  );
}

function CorrectionCard({
  item, onApprove, onDelete, isUpdating, readonly = false,
}: {
  item: ProfileCorrection;
  onApprove?: () => void;
  onDelete: () => void;
  isUpdating: boolean;
  readonly?: boolean;
}) {
  return (
    <div className="flex items-start gap-4 p-4 border border-slate-200 rounded-xl bg-white hover:shadow-sm transition-shadow" data-testid={`card-correction-${item.id}`}>
      <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0">
        <ArrowLeftRight className="h-5 w-5 text-blue-500" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <p className="font-semibold text-slate-900">
              Correction : <span className="text-primary">{fieldLabels[item.fieldName] || item.fieldName}</span>
            </p>
            <div className="flex items-center gap-3 mt-1 text-sm text-slate-600 flex-wrap">
              {item.currentValue && <span className="line-through text-slate-400">{item.currentValue}</span>}
              {item.currentValue && <span className="text-slate-400">→</span>}
              <span className="font-medium text-slate-800 bg-green-50 px-2 py-0.5 rounded">{item.newValue}</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Utilisateur #{item.userId} · {item.createdAt ? new Date(item.createdAt).toLocaleDateString('fr-FR') : ''}
            </p>
          </div>
          <div>{statusBadge(item.status)}</div>
        </div>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        {!readonly && onApprove && (
          <Button
            size="icon" variant="ghost"
            className="h-9 w-9 rounded-lg text-green-600 hover:bg-green-50 hover:text-green-700"
            onClick={onApprove} disabled={isUpdating}
            title="Accepter" data-testid={`button-approve-correction-${item.id}`}
          >
            <CheckCircle2 className="h-5 w-5" />
          </Button>
        )}
        <Button
          size="icon" variant="ghost"
          className="h-9 w-9 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500"
          onClick={onDelete} disabled={isUpdating}
          title="Supprimer" data-testid={`button-delete-correction-${item.id}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function RecruitmentCard({
  item, onApprove, onDelete, isUpdating, readonly = false,
}: {
  item: RecruitmentRequest;
  onApprove?: () => void;
  onDelete: () => void;
  isUpdating: boolean;
  readonly?: boolean;
}) {
  return (
    <div className="flex items-start gap-4 p-4 border border-slate-200 rounded-xl bg-white hover:shadow-sm transition-shadow" data-testid={`card-recruitment-${item.id}`}>
      <div className="h-10 w-10 rounded-full bg-orange-50 flex items-center justify-center flex-shrink-0">
        <Briefcase className="h-5 w-5 text-orange-500" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <p className="font-semibold text-slate-900">{item.firstName} {item.lastName}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {item.department && <span className="text-sm text-slate-600">{item.department}</span>}
              {item.salary && <span className="text-sm text-slate-400">· {item.salary}</span>}
            </div>
            {item.description && <p className="text-xs text-slate-500 mt-1">{item.description}</p>}
            <p className="text-xs text-slate-400 mt-1">
              {item.createdAt ? new Date(item.createdAt).toLocaleDateString('fr-FR') : ''}
            </p>
          </div>
          <div>{statusBadge(item.status)}</div>
        </div>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        {!readonly && onApprove && (
          <Button
            size="icon" variant="ghost"
            className="h-9 w-9 rounded-lg text-green-600 hover:bg-green-50 hover:text-green-700"
            onClick={onApprove} disabled={isUpdating}
            title="Accepter et créer l'employé" data-testid={`button-approve-recruitment-${item.id}`}
          >
            <CheckCircle2 className="h-5 w-5" />
          </Button>
        )}
        <Button
          size="icon" variant="ghost"
          className="h-9 w-9 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500"
          onClick={onDelete} disabled={isUpdating}
          title="Supprimer" data-testid={`button-delete-recruitment-${item.id}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
