"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { API_URL } from "./schedulo-api";

/**
 * Isla cliente: formulario de inicio de sesión. Tras un login exitoso pide a
 * Next que vuelva a renderizar en el servidor (router.refresh), que ahora
 * resuelve la sesión y muestra el panel sin recargar la página entera.
 */
export function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        setError(
          "The email or password is incorrect, or the account is not enabled.",
        );
        return;
      }
      setPassword("");
      router.refresh();
    } catch {
      setError(
        "Could not connect to Schedulo. Make sure the API is running.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="login-layout" aria-labelledby="page-title">
        <div className="intro-panel">
          <Image className="login-logo" src="/schedulo-icon.png" alt="" width={112} height={112} priority />
          <p className="eyebrow">Schedulo</p>
          <h1 id="page-title">Scheduling made simple.</h1>
          <p className="intro">
            Sign in to access the features available to your account.
          </p>
        </div>
        <form className="login-card" onSubmit={handleLogin}>
          <h2>Sign in</h2>
          <p className="form-help">
            Use the email and password of an enabled account.
          </p>
          <label htmlFor="email">Email address</label>
          <input
            autoComplete="username"
            id="email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
          <label htmlFor="password">Password</label>
          <input
            autoComplete="current-password"
            id="password"
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <button className="button" disabled={submitting} type="submit">
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
