import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  productName: {
    type: String,
    required: [true, "Please provide a product name"],
    trim: true,
  },
  category: String,
  height: String,
  weight: String,
  workingTime: String,
  chargingTime: String,
  dof: String,
  camera: String,
  connectivity: String,
  features: [String],
  rentPrice: {
    type: Number,
    required: [true, "Please provide a rent price"],
  },
  sellPrice: {
    type: Number,
    required: [true, "Please provide a sell price"],
  },
  gstPercentage: {
    type: Number,
    default: 18,
  },
  productImage: {
    type: String,
    default: null,
  },
  driveFileId: {
    type: String,
    default: null,
  },
  active: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

productSchema.index({ productName: 1 });
productSchema.index({ category: 1 });

export default mongoose.model("Product", productSchema);
