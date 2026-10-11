import React from "react";
import GmailConnect from "@/components/GmailConnect";

export default function ConnectedAccounts() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Connected accounts</h1>
        <p className="text-sm text-slate-500 mt-1">Connect external accounts so Slugline can find opportunities for you.</p>
      </div>
      <GmailConnect />
    </div>
  );
}