import React, { useRef, useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { stages } from "../stages";
import { localDate } from "./helpers";

export default function Editor({ record, close, save }) {
  const modal = useRef(null);
  const [stage, setStage] = useState(record.stage || stages[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    modal.current.showModal();
  }, []);
  async function commit(data) {
    setBusy(true);
    try {
      await save(data);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.ctc = data.ctc === "" ? null : Number(data.ctc);
    data.interview = data.interview
      ? new Date(data.interview).toISOString()
      : null;
    commit(data);
  }
  return (
    <dialog ref={modal} onCancel={close} aria-label="Application editor">
      <div className="between">
        <h2>{record._id ? "Edit" : "Add"} application</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      <form onSubmit={submit}>
        <label>
          Company
          <input
            name="company"
            maxLength={100}
            defaultValue={record.company}
            required
          />
        </label>
        <label>
          Role
          <input
            name="role"
            maxLength={100}
            defaultValue={record.role}
            required
          />
        </label>
        <div className="pair">
          <label>
            Applied on
            <input
              type="date"
              name="applied"
              required
              defaultValue={
                record.applied || localDate(new Date()).slice(0, 10)
              }
            />
          </label>
          <label>
            CTC (₹ LPA)
            <input
              type="number"
              name="ctc"
              min="0"
              max="10000"
              step="any"
              defaultValue={record.ctc}
            />
          </label>
        </div>
        <label>
          Stage
          <select
            name="stage"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {stage === "Interview" && (
          <label>
            Interview time (local)
            <input
              type="datetime-local"
              name="interview"
              defaultValue={
                record.interview ? localDate(new Date(record.interview)) : ""
              }
            />
          </label>
        )}
        {stage !== "Interview" && record.interview && (
          <small>Saving this stage will clear the interview time.</small>
        )}
        <label>
          Preparation notes
          <textarea
            name="notes"
            maxLength={3000}
            rows="4"
            defaultValue={record.notes}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="between">
          {record._id ? (
            <button
              type="button"
              disabled={busy}
              className="danger"
              onClick={() => {
                if (confirm("Delete this application permanently?"))
                  commit(null);
              }}
            >
              <Trash2 /> Delete
            </button>
          ) : (
            <span />
          )}
          <button className="primary" disabled={busy}>
            Save application
          </button>
        </div>
      </form>
    </dialog>
  );
}
