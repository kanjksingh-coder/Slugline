import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Slack, Instagram, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

const SOURCES = [
  { icon: Mail, name: "Gmail", desc: "Find opportunities hiding in your campus email. Read-only access.", color: "text-slate-700 dark:text-slate-300" },
  { icon: Slack, name: "Slack", desc: "Scan the public channels of your campus workspace.", color: "text-purple-600" },
  { icon: Instagram, name: "Instagram", desc: "Follow campus accounts and pull in what they post.", color: "text-pink-600" },
];

export default function LandingSources() {
  const [needsLogin, setNeedsLogin] = useState(false);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
      <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 text-center">
        Connect your campus sources
      </h2>
      <p className="text-sm text-slate-500 text-center max-w-xl mx-auto mt-2">
        Link the accounts you already follow and SlugLine keeps your feed fresh on its own. You need
        to log in to link your Gmail, Slack, or Instagram account.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
        {SOURCES.map((s) => (
          <div key={s.name} className="bg-white dark:bg-black border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <s.icon className={`w-5 h-5 ${s.color}`} />
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">{s.name}</h3>
            </div>
            <p className="text-sm text-slate-500 flex-1">{s.desc}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setNeedsLogin(true)}>
              Link {s.name}
            </Button>
          </div>
        ))}
      </div>

      {needsLogin && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 bg-white dark:bg-black border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-400 shrink-0" />
            You need to log in to link your social accounts.
          </p>
          <div className="flex items-center gap-2">
            <Button asChild size="sm">
              <Link to="/login">Log in</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/register">Create account</Link>
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}