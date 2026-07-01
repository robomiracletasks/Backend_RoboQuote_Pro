import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Customer",
    default: null,
  },
  quotationRef: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Quotation",
    default: null,
  },
  paidAmount: {
    type: Number,
    default: 0,
  },
  invoiceNo: {
    type: String,
    required: true,
    unique: true,
  },
  invoiceType: {
    type: String,
    enum: ["Rent", "Sell"],
    default: "Sell",
  },
  invoiceDate: {
    type: Date,
    required: true,
  },
  templateType: {
    type: String,
    enum: ["rental", "tax", "proforma"],
    default: "tax",
  },
  status: {
    type: String,
    enum: ["draft", "accepted"],
    default: "draft",
  },
  preparedBy: String,
  termsAndConditions: String,
  
  // Format 1 (Rental) specific fields
  rentalDetails: {
    customerName: String,
    productName: String,
    rentalDate: Date,
    daysText: String, // e.g. "One day"
    daysCount: { type: Number, default: 1 },
    basePrice: Number,
    extraBatteryCharge: Number,
    extraBatteryText: String, // e.g. "Extra Battery"
    gstPercentage: { type: Number, default: 18 },
  },

  // Format 2 (Tax Invoice) specific fields
  taxInvoiceDetails: {
    consignee: {
      name: String,
      address: String,
      gstin: String,
      state: String,
      stateCode: String,
    },
    buyer: {
      name: String,
      address: String,
      gstin: String,
      state: String,
      stateCode: String,
    },
    deliveryNote: String,
    paymentMode: { type: String, default: "NEFT" },
    referenceNo: String,
    referenceDate: Date,
    otherReferences: String,
    buyerOrderNo: String,
    buyerOrderDate: Date,
    dispatchDocNo: String,
    deliveryNoteDate: Date,
    dispatchedThrough: String,
    destination: String,
    
    // Items list (for Tax Invoice)
    items: [
      {
        description: String,
        hsnSac: String,
        gstRate: { type: Number, default: 18 },
        quantity: { type: Number, default: 1 },
        unit: { type: String, default: "nos" }, // per (e.g. Nos)
        rateInclTax: Number,
        rateExclTax: Number,
        discountPercentage: { type: Number, default: 0 },
        amount: Number,
      }
    ],
    gstType: {
      type: String,
      enum: ["igst", "cgst-sgst"],
      default: "igst",
    },
    roundOff: { type: Number, default: 0 },
  },
  
  // Computed totals
  totals: {
    subtotal: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
  },
  
  pdfUrl: String,
  pdfDriveFileId: String,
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

invoiceSchema.index({ customerId: 1 });
invoiceSchema.index({ quotationRef: 1 });

export default mongoose.model("Invoice", invoiceSchema);
