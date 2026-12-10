/**
 * Login page `/login`: the only page available without a session.
 * Signed-in users never see it; the request interceptor sends them to `/`.
 */
import type { Metadata } from "next";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { LoginForm } from "./login-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Iniciar sesión · InnovaBirthday",
};

/** Renders the centered login card. */
export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Iniciar sesión</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
