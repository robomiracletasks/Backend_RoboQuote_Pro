import mongoose from "mongoose";

const quotationSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Customer",
    default: null,
  },
  quotationNo: {
    type: String,
    unique: true,
    required: true,
  },
  quotationType: {
    type: String,
    enum: ["Rent", "Sell"],
    default: "Sell",
  },
  quotationDate: Date,
  preparedFor: {
    name: String,
    institution: String,
    pincode: String,
    city: String,
    district: String,
    state: String,
    email: String,
    phone: String,
  },
  product: {
    productId: mongoose.Schema.Types.ObjectId,
    productName: String,
    quantity: Number,
    unitPrice: Number,
    gstPercentage: Number,
    gstAmount: Number,
    packing: Number,
    transitInsurance: Number,
    shipping: Number,
    grandTotal: Number,
    productImage: String,
  },
  rentalDetails: {
    eventDate: { type: String, default: "" },
    daysCount: { type: Number, default: 1 },
    perUnitCost: { type: Number, default: 0 },
    perDayCost: { type: Number, default: 0 },
    accommodationByClient: { type: Boolean, default: true },
    advancePercentage: { type: Number, default: 50 },
  },
  status: {
    type: String,
    enum: ["draft", "sent", "accepted"],
    default: "draft",
  },
  includeAbout: { type: Boolean, default: true },
  includeVisionMission: { type: Boolean, default: true },
  includeTerms: { type: Boolean, default: true },
  includeTeam: { type: Boolean, default: true },
  pdfUrl: String,
  pdfDriveFileId: String,
  customPages: [
    {
      id: String,
      imageUrl: String,
      driveFileId: String,
      label: String,
    },
  ],
  pageOrder: [
    {
      id: String,
      type: { type: String, enum: ["standard", "custom"] },
      label: String,
    },
  ],
  createdBy: mongoose.Schema.Types.ObjectId,
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

quotationSchema.index({ customerId: 1 });
quotationSchema.index({ "product.productId": 1 });

export default mongoose.model("Quotation", quotationSchema);
