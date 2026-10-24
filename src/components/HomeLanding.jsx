import React from "react";
import { Link } from "react-router-dom";
import { ListChecks, Calendar, Bookmark, ArrowRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import LandingSources from "@/components/LandingSources";

const LOGO_URL = "https://media.base44.com/images/public/6ac9da62233ec473001b2def/6488b3e2f_image.png";

const FEATURES = [
  {
    icon: ListChecks,
    title: "One organized feed",
    desc: "Campus events, club applications, sign-ups, and announcements collected into a single feed, ranked by your interests and the hosts you follow.",
  },
  {
    icon: Calendar,
    title: "Deadlines you won't miss",
    desc: "Registration windows and application deadlines are pulled out of each announcement and added to your calendar with reminders.",
  },
  {
    icon: Bookmark,
    title: "Save it and go",
    desc: "Save what matters, export it to your own calendar, and keep your class schedule and campus venues on the same map.",
  },
];

const STEPS = [
  { n: "1", title: "Bring in announcements", desc: "Paste a message, upload a flyer, or connect an account you already follow." },
  { n: "2", title: "SlugLine reads them", desc: "Titles, hosts, times, venues, and links are extracted and verified automatically." },
  { n: "3", title: "Track everything in one place", desc: "Follow deadlines, find venues, and save the opportunities you care about." },
];

export default function HomeLanding() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-black">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white overflow-hidden shrink-0">
              <Image src={LOGO_URL} fittingType="fit" className="w-full h-full" />
            </div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">SlugLine</span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/login">Log in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/register">Create account</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 text-center">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Everything happening on campus, in one place.
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
          SlugLine is a personal dashboard for students. It gathers campus events, applications,
          sign-ups, and deadlines from announcements and the accounts you already follow, then turns
          them into one organized feed, calendar, and map, so you always know what's happening and
          what's due next.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/register">
              Get started <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/login">Log in</Link>
          </Button>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-14">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-white dark:bg-black border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
                <f.icon className="w-5 h-5 text-slate-700 dark:text-slate-300" />
              </div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">{f.title}</h3>
              <p className="text-sm text-slate-500 mt-1.5">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-14">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 text-center mb-6">How it works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center text-sm font-semibold shrink-0">
                {s.n}
              </div>
              <div>
                <h3 className="font-medium text-slate-900 dark:text-slate-100">{s.title}</h3>
                <p className="text-sm text-slate-500 mt-1">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <LandingSources />

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-black">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 text-center">
          <Link
            to="/privacy-policy"
            className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
          >
            Privacy Policy
          </Link>
        </div>
      </footer>
    </div>
  );
}