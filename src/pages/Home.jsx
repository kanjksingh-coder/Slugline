import React from "react";
import { useAuth } from "@/lib/AuthContext";
import Layout from "@/components/Layout";
import Dashboard from "@/components/Dashboard";
import HomeLanding from "@/components/HomeLanding";

export default function Home() {
  const { user } = useAuth();

  // Public homepage: visitors see what SlugLine is, signed-in students get their dashboard.
  if (!user) return <HomeLanding />;

  return (
    <Layout>
      <Dashboard />
    </Layout>
  );
}