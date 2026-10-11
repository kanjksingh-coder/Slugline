import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPolicy() {
  const lastUpdated = "October 11, 2026";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Campus Signal
        </Link>

        <h1 className="font-heading text-4xl font-bold tracking-tight mb-2">
          Privacy Policy
        </h1>
        <p className="text-muted-foreground text-sm mb-12">
          Last updated: {lastUpdated}
        </p>

        <div className="prose prose-slate dark:prose-invert max-w-none space-y-8 text-[15px] leading-relaxed">
          <section>
            <p className="text-muted-foreground">
              Campus Signal ("we", "us", or "our") operates the web application
              available at{" "}
              <a
                href="https://slugline.base44.app"
                className="text-foreground underline underline-offset-2 hover:text-muted-foreground"
              >
                slugline.base44.app
              </a>{" "}
              (the "Service"). We built Campus Signal to help students discover,
              track, and manage campus opportunities, deadlines, and events in
              one organized feed. This policy explains what information we
              collect, how we use it, and the choices you have.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              1. Information We Collect
            </h2>
            <h3 className="font-semibold mt-5 mb-2">Information you provide</h3>
            <ul className="list-disc pl-6 space-y-1.5 text-muted-foreground">
              <li>
                <span className="text-foreground font-medium">Account information:</span>{" "}
                your email address and password (stored as a one-way hash) when
                you register.
              </li>
              <li>
                <span className="text-foreground font-medium">Profile information:</span>{" "}
                your campus, timezone, and interests that you enter to personalize
                your feed.
              </li>
              <li>
                <span className="text-foreground font-medium">Imported content:</span>{" "}
                text you paste into the import tool, and class schedule files you
                upload for scanning.
              </li>
            </ul>
            <h3 className="font-semibold mt-5 mb-2">
              Information from connected sources
            </h3>
            <p className="text-muted-foreground mb-2">
              When you connect a third-party account, we retrieve content you
              choose to import, subject to the permissions you grant:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-muted-foreground">
              <li>
                <span className="text-foreground font-medium">Gmail:</span>{" "}
                message content from campus-related emails you select for import.
              </li>
              <li>
                <span className="text-foreground font-medium">Slack:</span>{" "}
                public channel messages from workspaces you connect.
              </li>
              <li>
                <span className="text-foreground font-medium">Instagram:</span>{" "}
                public posts from accounts you choose to follow through the app.
              </li>
            </ul>
            <p className="text-muted-foreground mt-3">
              We never see or store your third-party passwords. Connections use
              OAuth, so you can revoke access at any time from within Campus
              Signal or directly from the third party's account settings.
            </p>
            <h3 className="font-semibold mt-5 mb-2">Information collected automatically</h3>
            <ul className="list-disc pl-6 space-y-1.5 text-muted-foreground">
              <li>Usage data such as pages viewed and features used, to improve the Service.</li>
              <li>Device and browser information, for security and compatibility.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              2. How We Use Your Information
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-muted-foreground">
              <li>To create and maintain your account and authenticate you.</li>
              <li>
                To extract and organize opportunities from content you import or
                from connected sources, using AI-assisted processing.
              </li>
              <li>
                To personalize your feed based on your campus, interests, and the
                hosts you follow.
              </li>
              <li>To display opportunities, deadlines, and events on your calendar and map.</li>
              <li>To send notifications about opportunities you have saved.</li>
              <li>To maintain the security and integrity of the Service.</li>
              <li>To comply with legal obligations.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              3. AI-Assisted Processing
            </h2>
            <p className="text-muted-foreground">
              Campus Signal uses AI models to interpret imported announcements and
              extract structured data such as event titles, dates, locations, and
              hosts. The AI only processes content you bring into the Service
              (pasted text, uploaded files, or messages from connected sources).
              We do not use your data to train external AI models. AI-extracted
              information is stored in your private account and is not shared
              with other users.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              4. How We Store and Protect Data
            </h2>
            <p className="text-muted-foreground">
              Your data is stored securely on the Base44 platform infrastructure.
              Each user's records are isolated so that only you can read, edit, or
              delete your own opportunities, saved items, profile, and imported
              content. Uploaded schedule files are stored privately and can only
              be accessed through your account. We use encryption in transit and
              at rest. No method of transmission or storage is fully secure,
              however, and we cannot guarantee absolute security.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              5. Data Sharing
            </h2>
            <p className="text-muted-foreground mb-2">
              We do not sell your personal information. We share data only in
              these limited circumstances:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-muted-foreground">
              <li>
                <span className="text-foreground font-medium">Service providers:</span>{" "}
                the Base44 platform that hosts the Service and the AI providers
                that power extraction, under agreements that restrict their use of
                your data.
              </li>
              <li>
                <span className="text-foreground font-medium">Legal compliance:</span>{" "}
                when required by law, court order, or to protect our rights or safety.
              </li>
              <li>
                <span className="text-foreground font-medium">Business transfers:</span>{" "}
                in connection with a merger, acquisition, or sale of assets.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              6. Your Choices and Rights
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-muted-foreground">
              <li>
                <span className="text-foreground font-medium">Access and export:</span>{" "}
                you can view your data within the app at any time.
              </li>
              <li>
                <span className="text-foreground font-medium">Delete your data:</span>{" "}
                you can delete individual opportunities, saved items, your profile,
                or your entire account. Deleting your account removes your data
                from the Service.
              </li>
              <li>
                <span className="text-foreground font-medium">Disconnect sources:</span>{" "}
                you can revoke Gmail, Slack, or Instagram access at any time from
                within the app or the third party's settings.
              </li>
              <li>
                <span className="text-foreground font-medium">Opt out of communications:</span>{" "}
                you can adjust notification preferences in your profile.
              </li>
            </ul>
            <p className="text-muted-foreground mt-3">
              If you are a California resident, you have rights under the
              California Consumer Privacy Act (CCPA), including the right to
              know, delete, and opt out of the sale of personal information. We
              do not sell your personal information.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              7. Data Retention
            </h2>
            <p className="text-muted-foreground">
              We retain your data for as long as your account is active. When you
              delete your account, we remove your data from our active systems
              within a reasonable period, except where retention is required for
              legal or security purposes.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              8. Children's Privacy
            </h2>
            <p className="text-muted-foreground">
              Campus Signal is intended for use by college and university
              students. We do not knowingly collect information from children
              under 13. If you believe we have collected information from a child,
              please contact us so we can delete it.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              9. Third-Party Links and Services
            </h2>
            <p className="text-muted-foreground">
              The Service may display or link to third-party websites and
              services (event registration pages, host websites, etc.). We are
              not responsible for the privacy practices of those third parties.
              We encourage you to review their privacy policies.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              10. Changes to This Policy
            </h2>
            <p className="text-muted-foreground">
              We may update this policy from time to time. We will post the
              updated version on this page and revise the "Last updated" date. If
              we make material changes, we will notify you through the Service.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold mt-10 mb-3">
              11. Contact Us
            </h2>
            <p className="text-muted-foreground">
              If you have questions about this Privacy Policy or your data, you
              can reach out through the Base44 support channels associated with
              this application.
            </p>
          </section>
        </div>

        <div className="mt-16 pt-8 border-t border-border text-sm text-muted-foreground">
          <p>
            Campus Signal ·{" "}
            <a
              href="https://slugline.base44.app"
              className="underline underline-offset-2 hover:text-foreground"
            >
              slugline.base44.app
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}