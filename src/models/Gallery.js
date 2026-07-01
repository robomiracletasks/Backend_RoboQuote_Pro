import mongoose from "mongoose";

const gallerySchema = new mongoose.Schema({
  imageName: { type: String, required: true },
  imageUrl:  { type: String, required: true },
  driveFileId: { type: String, default: null },
  imagePath: { type: String, required: true },
  uploadedAt:{ type: Date, default: Date.now },
});

export default mongoose.model("Gallery", gallerySchema);
