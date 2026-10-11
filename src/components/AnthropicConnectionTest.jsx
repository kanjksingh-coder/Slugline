import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Sparkles, Loader2, CheckCircle2, XCircle, ShieldCheck } from "lucide-react";

export default function AnthropicConnectionTest() {
  const { user } = useAuth();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  if (!user || user.role !== "admin") return null;

  const runTest = async () => {
    setTesting(true);
    setError(null);
    setResult(null);
    try {
      const res = await base44.functions.invoke("testAnthropic", {});
      if (res.data?.ok) {
        setResult(res.data);
      } else {
        setError(res.data?.error || "Test failed");
      }
    } catch (e) {
      setError(e?.message || "Failed to run connection test");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
            <Sparkles className="w-4.5 h-4.5 text-amber-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              AI Provider
              <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-normal">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin
              </span>
            </h3>
            <p className="text-sm text-slate-500 mt-0.5">
              Anthropic (Claude) powers opportunity extraction. One developer key serves all students.
            </p>
          </div>
        </div>
        <button
          onClick={runTest}
          disabled={testing}
          className="px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 shrink-0"
        >
          {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Test connection"}
        </button>
      </div>

      {result && (
        <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-100 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="w-4 h-4" /> Connection OK
          </div>
          <div className="text-xs text-emerald-800/80">
            <span className="text-emerald-600">Model:</span> {result.model}
          </div>
          <div className="text-xs text-emerald-800/80">
            <span className="text-emerald-600">Response:</span> {result.response}
          </div>
          <div className="text-xs text-emerald-800/60">
            Tokens — {result.inputTokens} in, {result.outputTokens} out
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-100">
          <div className="flex items-center gap-2 text-sm font-medium text-red-700">
            <XCircle className="w-4 h-4" /> Connection failed
          </div>
          <p className="text-xs text-red-600 mt-1 break-words">{error}</p>
        </div>
      )}
    </div>
  );
}