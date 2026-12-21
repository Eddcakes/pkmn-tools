"use client";

import { useUserAuth } from "@/hooks/useUserPersistence";

import { Button } from "../components/Button";

export function AuthButton() {
  const { isAuthenticated, isLoading, signIn, signOut } = useUserAuth();

  if (isLoading) {
    return (
      <Button variant="secondary" disabled>
        Loading...
      </Button>
    );
  }

  if (isAuthenticated) {
    return (
      <Button
        variant="secondary"
        onClick={() => {
          void signOut();
        }}
      >
        Sign out
      </Button>
    );
  }

  return (
    <Button
      variant="primary"
      onClick={() => {
        void signIn("google");
      }}
    >
      Sign in with Google
    </Button>
  );
}
