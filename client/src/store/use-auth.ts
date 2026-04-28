import { create } from 'zustand';
import { getToken, removeToken, setToken } from '@/lib/laravel';

export type Role = 'agent' | 'manager' | 'hr' | 'admin';

export interface LaravelUser {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  sexe: string | null;
  date_naissance: string | null;
  lieu_naissance: string | null;
  telephone: string | null;
  adresse: string | null;
  groupe_sanguin: string | null;
  date_embauche: string | null;
  situation_familiale: string | null;
  fonction_id: number | null;
  structure_id: number | null;
  structure: { id: number; designation: string } | null;
  fonction: { id: number; designation: string } | null;
}

export interface FakeUser {
  email: string;
  password: string;
  role: Role;
  fullName: string;
  department: string;
  leaveBalance: number;
  usedLeaves: number;
}

export const FAKE_USERS: FakeUser[] = [
  { email: 'admin@gmail.com',   password: 'admin123',   role: 'admin',   fullName: 'Admin System',   department: 'Administration',     leaveBalance: 22, usedLeaves: 0 },
  { email: 'agent@gmail.com',   password: 'agent123',   role: 'agent',   fullName: 'Ahmed Benali',   department: 'Département IT',    leaveBalance: 22, usedLeaves: 8 },
  { email: 'manager@gmail.com', password: 'manager123', role: 'manager', fullName: 'Karim Safir',    department: 'Département IT',    leaveBalance: 22, usedLeaves: 3 },
  { email: 'rh@gmail.com',      password: 'rh123',      role: 'hr',      fullName: 'Samira Djeffal', department: 'Ressources Humaines', leaveBalance: 22, usedLeaves: 5 },
];

export function mapLaravelRole(laravelRole: string): Role {
  if (laravelRole === 'responsable') return 'manager';
  if (laravelRole === 'agent_rh') return 'hr';
  if (laravelRole === 'admin') return 'admin';
  return 'agent';
}

function departmentForRole(role: Role): string {
  if (role === 'hr') return 'Ressources Humaines';
  if (role === 'admin') return 'Administration';
  return 'Département IT';
}

interface AuthState {
  isAuthenticated: boolean;
  role: Role;
  actualRole: Role;
  needsRoleSelection: boolean;
  token: string | null;
  user: {
    id: number;
    fullName: string;
    department: string;
    leaveBalance: number;
    usedLeaves: number;
    email: string;
    laravelUser: LaravelUser | null;
  };
  setRole: (role: Role) => void;
  selectViewMode: (mode: Role) => void;
  switchView: () => void;
  loginWithFakeUser: (fakeUser: FakeUser) => void;
  loginSuccess: (token: string, laravelUser: LaravelUser) => void;
  logout: () => void;
}

const DEFAULT_USER = {
  id: 0,
  fullName: '',
  department: '',
  leaveBalance: 0,
  usedLeaves: 0,
  email: '',
  laravelUser: null,
};

function buildUserFromLaravel(laravelUser: LaravelUser, role: Role) {
  return {
    id: laravelUser.id,
    fullName: `${laravelUser.prenom} ${laravelUser.nom}`.trim(),
    department: departmentForRole(role),
    leaveBalance: 0,
    usedLeaves: 0,
    email: laravelUser.email,
    laravelUser,
  };
}

function hydrateFromStorage(): Partial<AuthState> {
  const token = getToken();
  if (!token) return {};
  try {
    const raw = localStorage.getItem('portail_rh_user');
    if (!raw) return {};
    const laravelUser: LaravelUser = JSON.parse(raw);
    const role = mapLaravelRole(laravelUser.role);
    return {
      isAuthenticated: true,
      token,
      role,
      actualRole: role,
      needsRoleSelection: role === 'manager' || role === 'hr',
      user: buildUserFromLaravel(laravelUser, role),
    };
  } catch {
    return {};
  }
}

export const useAuth = create<AuthState>((set) => ({
  isAuthenticated: false,
  role: 'agent',
  actualRole: 'agent',
  needsRoleSelection: false,
  token: null,
  user: DEFAULT_USER,
  ...hydrateFromStorage(),

  setRole: (role) =>
    set((state) => ({
      role,
      user: { ...state.user, department: departmentForRole(role) },
    })),

  switchView: () => set({ needsRoleSelection: true }),

  selectViewMode: (mode) =>
    set((state) => ({
      role: mode,
      needsRoleSelection: false,
      user: { ...state.user, department: departmentForRole(mode) },
    })),

  loginWithFakeUser: (fakeUser) => {
    set({
      isAuthenticated: true,
      token: null,
      role: fakeUser.role,
      actualRole: fakeUser.role,
      needsRoleSelection: fakeUser.role === 'manager' || fakeUser.role === 'hr',
      user: {
        id: 0,
        fullName: fakeUser.fullName,
        department: fakeUser.department,
        leaveBalance: fakeUser.leaveBalance,
        usedLeaves: fakeUser.usedLeaves,
        email: fakeUser.email,
        laravelUser: null,
      },
    });
  },

  loginSuccess: (token, laravelUser) => {
    const role = mapLaravelRole(laravelUser.role);
    setToken(token);
    localStorage.setItem('portail_rh_user', JSON.stringify(laravelUser));
    set({
      isAuthenticated: true,
      token,
      role,
      actualRole: role,
      needsRoleSelection: role === 'manager' || role === 'hr',
      user: buildUserFromLaravel(laravelUser, role),
    });
  },

  logout: () => {
    removeToken();
    localStorage.removeItem('portail_rh_user');
    set({
      isAuthenticated: false,
      role: 'agent',
      actualRole: 'agent',
      needsRoleSelection: false,
      token: null,
      user: DEFAULT_USER,
    });
  },
}));
