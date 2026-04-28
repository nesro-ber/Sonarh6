import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth, FAKE_USERS } from "@/store/use-auth";
import { useToast } from "@/hooks/use-toast";
import { laravelRequest } from "@/lib/laravel";
import { queryClient } from "@/lib/queryClient";

export function useLogin() {
  const { loginSuccess, loginWithFakeUser } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const fakeUser = FAKE_USERS.find(
        (u) => u.email === email && u.password === password
      );
      if (fakeUser) {
        return { fake: true, fakeUser, token: null, user: null };
      }

      const res = await laravelRequest('POST', '/api/login', { email, password });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? "Email ou mot de passe incorrect.");
      }

      const data = await res.json();
      return {
        fake: false,
        fakeUser: null,
        token: data.token as string,
        user: data.user as Parameters<typeof loginSuccess>[1],
      };
    },
    onSuccess: (data) => {
      if (data.fake && data.fakeUser) {
        loginWithFakeUser(data.fakeUser);
      } else if (data.token && data.user) {
        loginSuccess(data.token, data.user);
      }
      navigate("/");
    },
    onError: (err: Error) => {
      toast({
        title: "Connexion refusée",
        description: err.message,
        variant: "destructive",
      });
    },
  });
}

export function useLogout() {
  const { logout, token } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async () => {
      if (token) {
        await laravelRequest('POST', '/api/logout').catch(() => {});
      }
    },
    onSuccess: () => {
      logout();
      queryClient.clear();
      navigate("/login");
    },
    onError: () => {
      logout();
      queryClient.clear();
      navigate("/login");
      toast({ title: "Déconnexion effectuée", variant: "default" });
    },
  });
}
