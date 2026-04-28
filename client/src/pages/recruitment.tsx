import { useState } from "react";
import { useAuth } from "@/store/use-auth";
import { useRecruitmentRequests, useCreateRecruitmentRequest } from "@/hooks/use-api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter 
} from "@/components/ui/dialog";
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { UserPlus, Plus, User, Clock } from "lucide-react";
import type { RecruitmentRequest } from "@shared/schema";

const departments = [
  { value: 'IT', label: 'Informatique' },
  { value: 'HR', label: 'Ressources Humaines' },
  { value: 'Finance', label: 'Finance' },
  { value: 'Operations', label: 'Opérations' },
];

const sexeOptions = [
  { value: 'masculin', label: 'Masculin' },
  { value: 'feminin', label: 'Féminin' },
];

const situationOptions = [
  { value: 'celibataire', label: 'Célibataire' },
  { value: 'marie', label: 'Marié(e)' },
];

const bloodTypeOptions = [
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' },
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' },
];

const emptyForm = {
  firstName: '',
  lastName: '',
  department: 'IT',
  salary: '',
  matricule: '',
  email: '',
  dateEmbauche: '',
  dateNaissance: '',
  sexe: '',
  situationFamiliale: '',
  typeSang: '',
};

export function RecruitmentPage() {
  const { role } = useAuth();
  const { data: recruitments = [] } = useRecruitmentRequests();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const { mutate: submitRequest, isPending } = useCreateRecruitmentRequest();

  if (role !== 'hr' && role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-slate-800">Accès Refusé</h2>
          <p className="text-slate-500">Seul le département RH peut accéder à cette page.</p>
        </div>
      </div>
    );
  }

  const handleSubmit = () => {
    if (!formData.firstName || !formData.lastName) return;
    const description = [
      formData.matricule && `Matricule: ${formData.matricule}`,
      formData.email && `Email: ${formData.email}`,
      formData.dateEmbauche && `Date embauche: ${formData.dateEmbauche}`,
      formData.dateNaissance && `Date naissance: ${formData.dateNaissance}`,
      formData.sexe && `Sexe: ${formData.sexe}`,
      formData.situationFamiliale && `Situation: ${formData.situationFamiliale}`,
      formData.typeSang && `Groupe sanguin: ${formData.typeSang}`,
    ].filter(Boolean).join(' | ');

    submitRequest({
      firstName: formData.firstName,
      lastName: formData.lastName,
      contractType: null,
      proposedPosition: null,
      department: formData.department || null,
      salary: formData.salary || null,
      description: description || null,
      status: 'submitted',
      reason: null,
    }, {
      onSuccess: () => {
        setIsDialogOpen(false);
        setFormData(emptyForm);
      }
    });
  };

  const set = (key: keyof typeof emptyForm) => (value: string) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const pendingRecruitments = (recruitments as RecruitmentRequest[]).filter(r => r.status === 'submitted');

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Recrutement</h1>
          <p className="text-muted-foreground mt-1">
            Gestion des employés et demandes d'ajout de nouveaux agents.
          </p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button
              data-testid="button-add-agent"
              className="bg-primary hover:bg-primary/90 text-white rounded-xl shadow-lg shadow-primary/20 gap-2"
            >
              <Plus className="h-4 w-4" /> Ajouter un Agent
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[640px] rounded-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold">Demande d'ajout d'un nouvel agent</DialogTitle>
              <DialogDescription className="text-base font-medium">
                Remplissez le formulaire ci-dessous pour soumettre une demande d'ajout d'un nouvel agent.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 py-4">

              {/* Prénom / Nom */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Prénom</label>
                  <Input
                    data-testid="input-firstName"
                    placeholder="Prénom"
                    className="rounded-xl h-12 border-slate-200 focus:ring-primary/20"
                    value={formData.firstName}
                    onChange={(e) => set('firstName')(e.target.value)}
                  />
                </div>
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Nom</label>
                  <Input
                    data-testid="input-lastName"
                    placeholder="Nom"
                    className="rounded-xl h-12 border-slate-200 focus:ring-primary/20"
                    value={formData.lastName}
                    onChange={(e) => set('lastName')(e.target.value)}
                  />
                </div>
              </div>

              {/* Matricule / Email */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Matricule</label>
                  <Input
                    data-testid="input-matricule"
                    placeholder="Ex: AG002"
                    className="rounded-xl h-12 border-slate-200 focus:ring-primary/20"
                    value={formData.matricule}
                    onChange={(e) => set('matricule')(e.target.value)}
                  />
                </div>
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Email</label>
                  <Input
                    data-testid="input-email"
                    type="email"
                    placeholder="prenom.nom@sonatrach.dz"
                    className="rounded-xl h-12 border-slate-200 focus:ring-primary/20"
                    value={formData.email}
                    onChange={(e) => set('email')(e.target.value)}
                  />
                </div>
              </div>

              {/* Date d'embauche / Date de naissance */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Date d'embauche</label>
                  <Input
                    data-testid="input-dateEmbauche"
                    type="date"
                    className="rounded-xl h-12 border-slate-200 focus:ring-primary/20"
                    value={formData.dateEmbauche}
                    onChange={(e) => set('dateEmbauche')(e.target.value)}
                  />
                </div>
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Date de naissance</label>
                  <Input
                    data-testid="input-dateNaissance"
                    type="date"
                    className="rounded-xl h-12 border-slate-200 focus:ring-primary/20"
                    value={formData.dateNaissance}
                    onChange={(e) => set('dateNaissance')(e.target.value)}
                  />
                </div>
              </div>

              {/* Sexe / Situation familiale */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Sexe</label>
                  <Select value={formData.sexe} onValueChange={set('sexe')}>
                    <SelectTrigger data-testid="select-sexe" className="w-full rounded-xl h-12 border-slate-200 focus:ring-primary/20">
                      <SelectValue placeholder="Sélectionner" />
                    </SelectTrigger>
                    <SelectContent>
                      {sexeOptions.map(o => (
                        <SelectItem key={o.value} value={o.value} className="font-medium">{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2.5">
                  <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Situation familiale</label>
                  <Select value={formData.situationFamiliale} onValueChange={set('situationFamiliale')}>
                    <SelectTrigger data-testid="select-situationFamiliale" className="w-full rounded-xl h-12 border-slate-200 focus:ring-primary/20">
                      <SelectValue placeholder="Sélectionner" />
                    </SelectTrigger>
                    <SelectContent>
                      {situationOptions.map(o => (
                        <SelectItem key={o.value} value={o.value} className="font-medium">{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Type de sang */}
              <div className="space-y-2.5">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Type de sang</label>
                <Select value={formData.typeSang} onValueChange={set('typeSang')}>
                  <SelectTrigger data-testid="select-typeSang" className="w-full rounded-xl h-12 border-slate-200 focus:ring-primary/20">
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {bloodTypeOptions.map(o => (
                      <SelectItem key={o.value} value={o.value} className="font-medium">{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Département */}
              <div className="space-y-2.5">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-500">Département</label>
                <Select value={formData.department} onValueChange={set('department')}>
                  <SelectTrigger data-testid="select-department" className="w-full rounded-xl h-12 border-slate-200 focus:ring-primary/20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map(dept => (
                      <SelectItem key={dept.value} value={dept.value} className="font-medium">{dept.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

            </div>

            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-xl font-bold">Annuler</Button>
              <Button
                data-testid="button-submit-agent"
                onClick={handleSubmit}
                disabled={isPending || !formData.firstName || !formData.lastName}
                className="bg-primary hover:bg-primary/90 text-white rounded-xl font-bold px-8"
              >
                {isPending ? "En cours..." : "Soumettre la demande"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border-none enterprise-shadow rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Nouveaux recrutés
            {pendingRecruitments.length > 0 && (
              <Badge className="ml-1 bg-amber-100 text-amber-700 border-amber-200 rounded-full text-xs px-2">
                {pendingRecruitments.length} en attente
              </Badge>
            )}
          </CardTitle>
          <CardDescription>Demandes soumises en attente de création de compte par l'administrateur</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {pendingRecruitments.length === 0 ? (
              <div className="text-center py-12">
                <UserPlus className="h-12 w-12 mx-auto mb-4 text-slate-200" />
                <p className="text-muted-foreground">Aucune demande en attente</p>
              </div>
            ) : (
              pendingRecruitments.map((r) => (
                <div key={r.id} className="flex items-start gap-4 p-4 border border-slate-200 rounded-xl bg-white hover:shadow-sm transition-shadow" data-testid={`row-pending-recruit-${r.id}`}>
                  <div className="h-10 w-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
                    <User className="h-5 w-5 text-amber-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{r.firstName} {r.lastName}</p>
                        <div className="flex items-center gap-3 mt-0.5 text-sm text-slate-500">
                          {r.department && <span>{r.department}</span>}
                          {r.salary && <span>· {r.salary}</span>}
                        </div>
                        {r.description && (
                          <p className="text-xs text-slate-400 mt-1">{r.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg flex-shrink-0">
                        <Clock className="h-3.5 w-3.5" />
                        En attente
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
