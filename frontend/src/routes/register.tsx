import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthCard } from "../components/auth-card";
import { Button, ErrorAlert, Field, Input, Select } from "../components/ui";
import { authClient, authErrorMessage, currentUserQuery } from "../lib/auth";
import { LABELS, USER_ROLES, type UserRole } from "../lib/types";

/** /register: crea la cuenta y deja la sesión iniciada (autoSignIn en el backend). */
export const Route = createFileRoute("/register")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(currentUserQuery);
    if (user) throw redirect({ to: "/tickets" });
  },
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "empleado" as UserRole });
  const update = (field: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const register = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signUp.email(form);
      if (error) throw new Error(authErrorMessage(error));
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: currentUserQuery.queryKey });
      toast.success("Cuenta creada. ¡Bienvenido!");
      await navigate({ to: "/tickets" });
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    register.mutate();
  };

  return (
    <AuthCard title="Crear cuenta" subtitle="Regístrate para usar el sistema de soporte">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Nombre completo">
          <Input required minLength={2} autoComplete="name" value={form.name} onChange={update("name")} />
        </Field>
        <Field label="Email">
          <Input type="email" required autoComplete="email" value={form.email} onChange={update("email")} />
        </Field>
        <Field label="Contraseña (mínimo 8 caracteres)">
          <Input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
          />
        </Field>
        <Field label="Rol">
          <Select value={form.role} onChange={update("role")}>
            {USER_ROLES.map((role) => (
              <option key={role} value={role}>
                {LABELS.role[role]}
              </option>
            ))}
          </Select>
          <span className="block text-xs text-slate-500">
            Empleado: crea tickets. Agente: atiende y resuelve tickets.
          </span>
        </Field>

        {register.isError && <ErrorAlert message={register.error.message} />}

        <Button type="submit" loading={register.isPending} className="w-full">
          Crear cuenta
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-500">
        ¿Ya tienes cuenta?{" "}
        <Link to="/login" search={{}} className="font-medium text-indigo-600 hover:underline">
          Inicia sesión
        </Link>
      </p>
    </AuthCard>
  );
}
