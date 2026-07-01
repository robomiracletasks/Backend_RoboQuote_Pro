import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    customerName: {
      type: String,
      default: "NIL",
      trim: true,
    },
    companyName: {
      type: String,
      default: "NIL",
      trim: true,
    },
    mobile: {
      type: String,
      default: "NIL",
      trim: true,
    },
    email: {
      type: String,
      default: "NIL",
      trim: true,
    },
    address: {
      type: String,
      default: "NIL",
      trim: true,
    },
    city: {
      type: String,
      default: "NIL",
      trim: true,
    },
    state: {
      type: String,
      default: "NIL",
      trim: true,
    },
    pincode: {
      type: String,
      default: "NIL",
      trim: true,
    },
    hasGst: {
      type: Boolean,
      default: false,
    },
    gstNumber: {
      type: String,
      default: "NIL",
      trim: true,
    },
    notes: {
      type: String,
      default: "NIL",
      trim: true,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  {
    timestamps: true,
  }
);

customerSchema.index({ customerName: 1 });
customerSchema.index({ email: 1 });
customerSchema.index({ mobile: 1 });

export default mongoose.model("Customer", customerSchema);
