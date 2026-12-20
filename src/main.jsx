import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  LogOut,
  Plus,
  Search,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  Clock3,
  Gift,
  ClipboardList,
  ChartNoAxesColumn,
  LayoutDashboard,
} from "lucide-react";
import Editor from "./Editor";
import { api, format } from "./helpers";
import { stages } from "../stages";
import "./style.css";

function Brand() {
  return (
    <strong className="brand">
      <i>
        <Layers />
      </i>
      ApplyTrack
    </strong>
  );
}
function Auth({ login }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      login(
        await api(
          signup ? "register" : "login",
          "POST",
          Object.fromEntries(new FormData(e.target)),
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section>
        <Brand />
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>Keep your applications and interviews in one place.</p>
        <form onSubmit={submit}>
          <label>
            Email
            <input type="email" required name="email" autoComplete="email" />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              placeholder="At least 8 characters"
              name="password"
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </label>
          {error && <div role="alert">{error}</div>}
          <button className="primary" disabled={busy}>
            {signup ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="link"
          onClick={() => {
            setSignup(!signup);
            setError("");
          }}
        >
          {signup
            ? "Already registered? Sign in"
            : "New here? Create an account"}
        </button>
      </section>
    </main>
  );
}

function Insights({ rows, counts, edit }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const upcoming = rows
    .filter((r) => Date.parse(r.interview) > now)
    .sort((a, b) => a.interview.localeCompare(b.interview));
  return (
    <aside>
      <section>
        <h2>
          <CalendarDays /> Upcoming interviews
        </h2>
        {upcoming.map((r) => (
          <button key={r._id} className="appointment" onClick={() => edit(r)}>
            <span className="date">
              {format(r.interview, { month: "short" })}
              <b>{format(r.interview, { day: "2-digit" })}</b>
            </span>
            <span>
              <b>{r.company}</b>
              <small>{r.role}</small>
              <small>
                <Clock3 />
                {format(r.interview, {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
        {!upcoming.length && (
          <p>Schedule an interview in the application editor to see it here.</p>
        )}
      </section>
      <section>
        <h2>
          <ChartNoAxesColumn /> Stage breakdown
        </h2>
        <div className="bar">
          {stages.map((s, i) => (
            <span key={s} className={"s" + i} style={{ flex: counts[s] }} />
          ))}
        </div>
        {stages.map((s, i) => (
          <div className="between legend" key={s}>
            <span className={"s" + i}>
              <em />
              {s}
            </span>
            <b>{counts[s]}</b>
          </div>
        ))}
      </section>
    </aside>
  );
}

function Dashboard({ account, login }) {
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  function handle(e) {
    if (e.status === 401) login(null);
    else setError(e.message);
  }
  async function load() {
    setError("");
    setLoading(true);
    try {
      setRows(await api("applications"));
    } catch (e) {
      handle(e);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(data) {
    try {
      const result = await api(
        "applications" + (edit._id ? "/" + edit._id : ""),
        data ? (edit._id ? "PUT" : "POST") : "DELETE",
        data || undefined,
      );
      const remaining = rows.filter((r) => r._id !== edit._id);
      setRows(
        result
          ? [result, ...remaining].sort((a, b) =>
              b.applied.localeCompare(a.applied),
            )
          : remaining,
      );
      setEdit(null);
      if (result) {
        setQuery("");
        setStage("");
      }
    } catch (e) {
      if (e.status === 401) login(null);
      else throw e;
    }
  }
  const counts = Object.fromEntries(
    stages.map((s) => [s, rows.filter((r) => r.stage === s).length]),
  );
  const shown = rows.filter(
    (r) =>
      (!stage || stage === r.stage) &&
      [r.company, r.role].some((v) =>
        v.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  const stats = [
    ["Total applications", rows.length, BriefcaseBusiness],
    ["Assessments", counts.Assessment, ClipboardList],
    ["Interviews", counts.Interview, CalendarDays],
    ["Offers", counts.Offer, Gift],
  ];
  return (
    <>
      <header>
        <div className="wrap between">
          <Brand />
          <span className="nav">
            <LayoutDashboard /> Dashboard
          </span>
          <div className="account">
            <i>{account.email[0].toUpperCase()}</i>
            <span>{account.email}</span>
            <button
              aria-label="Sign out"
              title="Sign out"
              onClick={async () => {
                try {
                  await api("logout", "POST");
                  login(null);
                } catch (e) {
                  handle(e);
                }
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="between heading">
          <div>
            <h1>Application dashboard</h1>
            <p>Track your job search and prepare for what’s next.</p>
          </div>
          <button
            className="primary"
            onClick={() => setEdit({})}
            disabled={loading || !!error}
          >
            <Plus /> Add application
          </button>
        </div>
        {error ? (
          <div role="alert">
            {error}
            <button onClick={load}>Retry</button>
          </div>
        ) : loading ? (
          <p>Loading applications…</p>
        ) : (
          <>
            <div className="stats">
              {stats.map(([label, value, Icon], i) => (
                <section key={label}>
                  <i className={"s" + [0, 1, 2, 3][i]}>
                    <Icon />
                  </i>
                  <div>
                    {label}
                    <strong>{value}</strong>
                  </div>
                </section>
              ))}
            </div>
            <div className="grid">
              <section className="list">
                <div className="between tools">
                  <h2>
                    Applications <small>{shown.length}</small>
                  </h2>
                  <div>
                    <label className="search">
                      <Search />
                      <input
                        type="search"
                        placeholder="Search company or role"
                        aria-label="Search company or role"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label="Filter by stage"
                      value={stage}
                      onChange={(e) => setStage(e.target.value)}
                    >
                      <option value="">All stages</option>
                      {stages.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="row labels">
                  <span>Company & role</span>
                  <span>Applied on</span>
                  <span>CTC (LPA)</span>
                  <span>Stage</span>
                </div>
                {shown.map((r) => (
                  <button
                    key={r._id}
                    className="row item"
                    onClick={() => setEdit(r)}
                  >
                    <span className="company">
                      <i className={"logo s" + (r.company.charCodeAt(0) % 5)}>
                        {r.company[0].toUpperCase()}
                      </i>
                      <span>
                        <b>{r.company}</b>
                        <small>{r.role}</small>
                      </span>
                    </span>
                    <span>
                      {format(r.applied + "T12:00:00", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <span>{r.ctc == null ? "—" : "₹" + r.ctc}</span>
                    <span className={"badge s" + stages.indexOf(r.stage)}>
                      <em />
                      {r.stage}
                    </span>
                    <ChevronRight />
                  </button>
                ))}
                {!shown.length && (
                  <p className="empty">
                    {rows.length
                      ? "No matches. Try another company or stage."
                      : "Click Add application to track your first role."}
                  </p>
                )}
              </section>
              <Insights rows={rows} counts={counts} edit={setEdit} />
            </div>
          </>
        )}
      </main>
      {edit && <Editor record={edit} close={() => setEdit(null)} save={save} />}
    </>
  );
}
function App() {
  const [account, setAccount] = useState(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    api("me")
      .then(setAccount)
      .catch((e) =>
        e.status === 401 ? setAccount(null) : setError(e.message),
      );
  }, []);
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={() => location.reload()}>Retry</button>
      </p>
    );
  if (account === undefined) return <p>Loading…</p>;
  return account ? (
    <Dashboard account={account} login={setAccount} />
  ) : (
    <Auth login={setAccount} />
  );
}
createRoot(document.getElementById("root")).render(<App />);
