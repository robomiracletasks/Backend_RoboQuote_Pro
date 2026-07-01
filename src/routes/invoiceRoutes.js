import express from "express";
import {
  createInvoice,
  getAllInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice,
  downloadPdf,
  generatePdf,
  getPreviewHtml,
} from "../controllers/invoiceController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createInvoice);
router.get("/", protect, getAllInvoices);
router.get("/:id/preview-html", protect, getPreviewHtml);
router.get("/:id", protect, getInvoiceById);
router.put("/:id", protect, updateInvoice);
router.delete("/:id", protect, deleteInvoice);
router.post("/:id/generate-pdf", protect, generatePdf);
router.get("/:id/download", protect, downloadPdf);

export default router;
