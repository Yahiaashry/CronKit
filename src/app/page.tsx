const EXAMPLE_REQUEST = `curl -X POST https://your-app.vercel.app/api/v1/parse \\
  -H "Authorization: Bearer cron_live_xxxxxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "Every weekday at 9am Cairo time",
    "timezone": "Africa/Cairo"
  }'`;

const EXAMPLE_RESPONSE = `{
  "cron": "0 9 * * 1-5",
  "timezone": "Africa/Cairo",
  "explanation": "At 09:00, Monday through Friday",
  "next_runs": [
    "2026-09-30T09:00:00+03:00",
    "2026-10-01T09:00:00+03:00",
    "2026-10-02T09:00:00+03:00"
  ],
  "warnings": [],
  "meta": { "request_id": "req_abc123", "version": "1.0" }
}`;

const ENDPOINTS = [
  { method: "POST", path: "/api/v1/parse", desc: "Plain English → cron expression" },
  { method: "POST", path: "/api/v1/describe", desc: "Cron expression → plain English" },
  { method: "POST", path: "/api/v1/next", desc: "Cron → the next N run times" },
  { method: "POST", path: "/api/v1/validate", desc: "Check if a cron expression is valid" },
  { method: "GET", path: "/api/v1/timezones", desc: "List supported IANA timezones" },
];

const FEATURES = [
  {
    title: "Plain language in, cron out",
    desc: "\"Every weekday at 9am\" becomes 0 9 * * 1-5. No cron syntax required.",
  },
  {
    title: "Timezone-correct run times",
    desc: "Next runs computed in any IANA timezone, DST transitions included.",
  },
  {
    title: "Field-level validation",
    desc: "Know exactly which field is wrong and why — not just \"invalid expression\".",
  },
];

export default function Home() {
  return (
    <main className="container">
      <span className="badge">v1 · CronKit API</span>
      <h1>
        The cron API that speaks <em>human</em>.
      </h1>
      <p className="subtitle">
        You give it a schedule in plain language or cron, and it gives you back the
        cron, the explanation, the next run times, and any warnings — correctly, with
        timezones, in one API call.
      </p>

      <h2>Five endpoints. That's the whole product.</h2>
      <div className="grid">
        {FEATURES.map((f) => (
          <div className="card" key={f.title}>
            <h3>{f.title}</h3>
            <p>{f.desc}</p>
          </div>
        ))}
      </div>

      <h2>Endpoints</h2>
      <div>
        {ENDPOINTS.map((e) => (
          <div className="endpoint-row" key={e.path}>
            <span className={`method ${e.method === "GET" ? "get" : "post"}`}>{e.method}</span>
            <span className="path">{e.path}</span>
            <span className="endpoint-desc">{e.desc}</span>
          </div>
        ))}
      </div>

      <h2>Quick start</h2>
      <p>
        Every request needs an API key:{" "}
        <code className="pill">Authorization: Bearer cron_live_...</code> or{" "}
        <code className="pill">x-api-key: cron_live_...</code>
      </p>
      <pre>{EXAMPLE_REQUEST}</pre>
      <pre>{EXAMPLE_RESPONSE}</pre>

      <h2>Rate limits</h2>
      <p>
        Free <code className="pill">100 calls/month</code>
        Starter <code className="pill">10,000 calls/month</code>
        Growth <code className="pill">100,000 calls/month</code>
        Pay-per-call <code className="pill">$0.001 / call</code>
      </p>

      <footer>
        CronKit API — it translates, validates, and calculates. It does not run your
        jobs, store your schedules, or send notifications.
      </footer>
    </main>
  );
}
