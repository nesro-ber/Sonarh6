import { useAuth } from "@/store/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Users, Briefcase, Clock, CheckCircle2, Palmtree, AlertCircle, FileText, Bell, Trash2, Check, X } from "lucide-react";
import { useRequests, useMissions, useUsers, useNotifications, useMarkNotificationRead, useDeleteNotification, useDeleteAllNotifications } from "@/hooks/use-api";
import type { MappedNotification } from "@/hooks/use-api";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

export function Dashboard() {
  const { role, user } = useAuth();
  
  const { data: requests, isLoading: loadingReqs } = useRequests();
  const { data: missions, isLoading: loadingMissions } = useMissions();
  const { data: usersData, isLoading: loadingUsers } = useUsers();
  const { data: notifications } = useNotifications();

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  const getStats = () => {
    if (role === 'agent') {
      return [
        {
          title: "Solde de Congés",
          value: `${user.leaveBalance} jours`,
          icon: Palmtree,
          trend: `${user.usedLeaves} jours utilisés`,
          loading: false,
          color: "bg-green-50 text-green-600"
        },
        {
          title: "Demandes Validées",
          value: requests?.filter(r => r.userId === user.id && ['completed', 'approved_hr', 'validated_manager'].includes(r.status)).length || 0,
          icon: CheckCircle2,
          trend: "Dernière il y a 2j",
          loading: loadingReqs,
          color: "bg-blue-50 text-blue-600"
        },
        {
          title: "Demandes en attente",
          value: requests?.filter(r => r.userId === user.id && r.status === 'submitted').length || 0,
          icon: Clock,
          trend: "En cours de traitement",
          loading: loadingReqs,
          color: "bg-orange-50 text-orange-600"
        },
        {
          title: "Mission Active",
          value: missions?.filter(m => m.status === 'active').length || 0,
          icon: Briefcase,
          trend: "1 mission terrain",
          loading: loadingMissions,
          color: "bg-primary/10 text-primary"
        }
      ];
    }

    if (role === 'admin') {
      return [
        {
          title: "Total Employé",
          value: usersData?.length || 0,
          icon: Users,
          trend: "+2 ce mois",
          loading: loadingUsers,
          color: "bg-blue-50 text-blue-600"
        },
        {
          title: "Total Service",
          value: new Set(usersData?.map(u => u.department) || []).size || 0,
          icon: Briefcase,
          trend: "Services actifs",
          loading: loadingUsers,
          color: "bg-orange-50 text-orange-600"
        },
        {
          title: "Total Demande",
          value: requests?.length || 0,
          icon: FileText,
          trend: "En tout",
          loading: loadingReqs,
          color: "bg-green-50 text-green-600"
        }
      ];
    }

    if (role === 'manager') {
      return [
        {
          title: "Demande Refusée",
          value: requests?.filter(r => r.status === 'rejected').length || 0,
          icon: AlertCircle,
          trend: "Demandes rejetées",
          loading: loadingReqs,
          color: "bg-red-50 text-red-600"
        },
        {
          title: "Demande Validée",
          value: requests?.filter(r => ['validated_manager', 'approved_hr', 'completed'].includes(r.status)).length || 0,
          icon: CheckCircle2,
          trend: "Demandes approuvées",
          loading: loadingReqs,
          color: "bg-green-50 text-green-600"
        },
        {
          title: "Demande en Attente",
          value: requests?.filter(r => r.status === 'submitted').length || 0,
          icon: Clock,
          trend: "En cours de traitement",
          loading: loadingReqs,
          color: "bg-orange-50 text-orange-600"
        },
        {
          title: "Aujourd'hui",
          value: requests?.filter(r => {
            const createdDate = new Date(r.createdAt!);
            const today = new Date();
            return createdDate.toDateString() === today.toDateString();
          }).length || 0,
          icon: Palmtree,
          trend: "Nouvelles demandes",
          loading: loadingReqs,
          color: "bg-blue-50 text-blue-600"
        }
      ];
    }
    
    return [
      {
        title: "Total Employés",
        value: usersData?.length || 0,
        icon: Users,
        trend: "+12% ce mois",
        loading: loadingUsers,
        color: "bg-blue-50 text-blue-600"
      },
      {
        title: "Demande de Jour",
        value: requests?.filter(r => r.type === 'leave').length || 0,
        icon: Palmtree,
        trend: "Congés et permissions",
        loading: loadingReqs,
        color: "bg-green-50 text-green-600"
      },
      {
        title: "À Traiter",
        value: requests?.filter(r => r.status === 'submitted').length || 0,
        icon: AlertCircle,
        trend: "Soumises, non traitées",
        loading: loadingReqs,
        color: "bg-red-50 text-red-600"
      },
      {
        title: "En Validation",
        value: requests?.filter(r => r.status === 'validated_manager').length || 0,
        icon: Clock,
        trend: "En cours de traitement",
        loading: loadingReqs,
        color: "bg-orange-50 text-orange-600"
      }
    ];
  };

  const stats = getStats();

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-foreground">Bonjour, {user.fullName}</h1>
        <p className="text-muted-foreground text-lg">Voici un aperçu de votre espace RH aujourd'hui.</p>
      </div>

      <motion.div 
        variants={container}
        initial="hidden"
        animate="show"
        className="grid gap-6 md:grid-cols-2 lg:grid-cols-4"
      >
        {stats.map((stat, idx) => (
          <motion.div key={idx} variants={item}>
            <MetricCard 
              title={stat.title}
              value={stat.value}
              icon={stat.icon}
              trend={stat.trend}
              loading={stat.loading}
              color={stat.color}
            />
          </motion.div>
        ))}
      </motion.div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 enterprise-shadow rounded-2xl border-none">
          <CardHeader>
            <CardTitle>Activité Récente</CardTitle>
            <CardDescription>Vos dernières actions sur le portail</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {(() => {
                const recent = (role === 'agent' ? requests?.filter(r => r.userId === user.id) : requests)?.slice(0, 3) ?? [];
                if (recent.length === 0) return (
                  <p className="text-sm text-muted-foreground text-center py-4">Aucune activité récente</p>
                );
                const STATUS_LABELS: Record<string, string> = {
                  submitted: 'En attente', validated_manager: 'Validé Manager',
                  approved_hr: 'Approuvé RH', completed: 'Complété', rejected: 'Refusé',
                };
                return recent.map((req) => (
                  <div key={req.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center ${req.status === 'completed' ? 'bg-green-50 text-green-600' : req.status === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-orange-50 text-orange-600'}`}>
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium leading-none">Demande de {req.type === 'leave' ? 'congé' : 'document'}</p>
                      <p className="text-sm text-muted-foreground">{STATUS_LABELS[req.status] ?? req.status} — {req.description}</p>
                    </div>
                    <div className="text-sm text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(req.createdAt!), { addSuffix: true, locale: fr })}
                    </div>
                  </div>
                ));
              })()}
            </div>
          </CardContent>
        </Card>

        <NotificationsPanel userId={user.id} notifications={notifications || []} />
      </div>
    </div>
  );
}

function NotificationsPanel({ userId, notifications }: { userId: number; notifications: MappedNotification[] }) {
  const myNotifs = notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => {
      if (!a.isRead && b.isRead) return -1;
      if (a.isRead && !b.isRead) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const unreadCount = myNotifs.filter((n) => !n.isRead).length;
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: deleteOne } = useDeleteNotification();
  const { mutate: deleteAll } = useDeleteAllNotifications();

  return (
    <Card className="col-span-3 enterprise-shadow rounded-2xl border border-orange-100 flex flex-col bg-gradient-to-br from-orange-50/80 via-amber-50/40 to-white">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#E87722]" />
            <CardTitle className="text-base">Notifications</CardTitle>
            {unreadCount > 0 && (
              <span className="h-5 min-w-5 px-1.5 rounded-full bg-[#E87722] text-white text-xs font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
          {myNotifs.length > 0 && (
            <button
              data-testid="button-delete-all-notifications"
              onClick={() => deleteAll(myNotifs.map(n => n.id))}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" /> Tout supprimer
            </button>
          )}
        </div>
        <CardDescription>Alertes et mises à jour</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto space-y-2 pr-1">
        {myNotifs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-gray-400">
            <Bell className="h-8 w-8 mb-2 opacity-30" />
            <p className="text-sm">Aucune notification</p>
          </div>
        ) : (
          myNotifs.map((n) => (
            <div
              key={n.id}
              data-testid={`notification-${n.id}`}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                n.isRead
                  ? "bg-white/50 border-orange-100/60 opacity-60"
                  : "bg-white/80 border-orange-200 shadow-sm"
              }`}
            >
              <div className={`mt-0.5 h-2 w-2 rounded-full flex-shrink-0 ${n.isRead ? "bg-gray-300" : "bg-[#E87722]"}`} />
              <p className={`flex-1 text-sm leading-snug ${n.isRead ? "text-gray-500" : "text-gray-800 font-medium"}`}>
                {n.message}
              </p>
              <div className="flex items-center gap-1 flex-shrink-0">
                {!n.isRead && (
                  <button
                    data-testid={`button-mark-read-${n.id}`}
                    onClick={() => markRead(n.id)}
                    title="Marquer comme lu"
                    className="p-1 rounded text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  data-testid={`button-delete-notification-${n.id}`}
                  onClick={() => deleteOne(n.id)}
                  title="Supprimer"
                  className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function MetricCard({ title, value, icon: Icon, trend, loading, color }: any) {
  return (
    <Card className="enterprise-shadow rounded-2xl border-none overflow-hidden group hover:shadow-lg transition-all duration-300">
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-4">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${color} group-hover:scale-110 transition-transform duration-300`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          {loading ? (
            <Skeleton className="h-8 w-20" />
          ) : (
            <span className="text-3xl font-bold tracking-tight text-foreground">{value}</span>
          )}
          <span className="text-xs text-muted-foreground font-medium">{trend}</span>
        </div>
      </CardContent>
    </Card>
  );
}
