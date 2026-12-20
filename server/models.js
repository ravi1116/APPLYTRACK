import mongoose from "mongoose";
import { stages } from "../stages.js";

const { Schema, model } = mongoose;
export const User = model(
  "User",
  new Schema({
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
  }),
);

const requiredText = {
  type: String,
  trim: true,
  required: true,
  maxlength: 100,
};
const application = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    company: requiredText,
    role: requiredText,
    stage: { type: String, required: true, enum: stages },
    applied: {
      type: String,
      required: true,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(value);
        return Number.isFinite(+date) && date.toISOString().startsWith(value);
      },
    },
    interview: Date,
    ctc: { type: Number, min: 0, max: 10000 },
    notes: { type: String, maxlength: 3000, trim: true },
  },
  { timestamps: true },
);
application.index({ owner: 1, applied: -1 });
export const Application = model("Application", application);
