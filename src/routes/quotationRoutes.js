import express from "express";
import {
  createQuotation,
  getAllQuotations,
  getQuotationById,
  updateQuotation,
  deleteQuotation,
  downloadPdf,
  generatePdf,
  getPincode,
  uploadCustomPage,
  updatePageOrder,
  getPreviewHtml,
} from "../controllers/quotationController.js";
import { protect } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";
import { body } from "express-validator";
import { validate } from "../middleware/validator.js";

const quotationValidation = [
  body("preparedFor.name").optional({ checkFalsy: true }).trim(),
  body("preparedFor.email").optional({ checkFalsy: true }).isEmail().withMessage("Valid Client Email is required"),
  body("preparedFor.phone").optional({ checkFalsy: true }).trim(),
];

const router = express.Router();

router.get("/pincode/:pincode", protect, getPincode);
router.post("/create", protect, validate(quotationValidation), createQuotation);
router.get("/", protect, getAllQuotations);
router.get("/:id/preview-html", protect, getPreviewHtml);
router.get("/:id", protect, getQuotationById);
router.put("/:id", protect, validate(quotationValidation), updateQuotation);
router.delete("/:id", protect, deleteQuotation);
router.post("/:id/generate-pdf", protect, generatePdf);
router.get("/:id/download", protect, downloadPdf);
router.post("/:id/pages", [protect, upload.single("customPageImage")], uploadCustomPage);
router.put("/:id/pages/order", protect, updatePageOrder);

export default router;
