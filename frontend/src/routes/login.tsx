import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthCard } from "../components/auth-card";
import { Button, ErrorAlert, Field, Input } from "../components/ui";
import { authClient, authErrorMessage, currentUserQuery } from "../lib/auth";

/**
 * /login
 * - validateSearch: acepta ?redirect=/ruta para volver a donde estaba el usuario.
 * - beforeLoad: si ya tiene sesión, lo manda directo a /tickets.
 */
export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(currentUserQuery);
    if (user) throw redirect({ to: "/tickets" });
  },
  component: LoginPage,
});

function LoginPage() {
  const { redirect: redirectTo } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const login = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signIn.email({ email, password });
      if (error) throw new Error(authErrorMessage(error));
    },
    onSuccess: async () => {
      // La sesión cambió: se borra el usuario guardado en caché (era null)
      // para que la siguiente ruta lo vuelva a pedir al backend
      queryClient.removeQueries({ queryKey: currentUserQuery.queryKey });
      toast.success("Sesión iniciada");
      await navigate({ to: redirectTo ?? "/tickets" });
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate();
  };

  return (
    <AuthCard title="Iniciar sesión" subtitle="Ingresa para ver y gestionar tus tickets">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email">
          <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña">
          <Input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        {login.isError && <ErrorAlert message={login.error.message} />}

        <Button type="submit" loading={login.isPending} className="w-full">
          Entrar
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-500">
        ¿No tienes cuenta?{" "}
        <Link to="/register" className="font-medium text-indigo-600 hover:underline">
          Regístrate
        </Link>
      </p>
    </AuthCard>
  );
}
