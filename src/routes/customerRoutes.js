import express from "express";
import {
  createCustomer,
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  getCustomerHistory,
  getPincodeInfo,
} from "../controllers/customerController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Pincode lookup (no auth required for auto-fill UX)
router.get("/pincode/:pincode", protect, getPincodeInfo);

router.post("/", protect, createCustomer);
router.get("/", protect, getAllCustomers);
router.get("/:id", protect, getCustomerById);
router.put("/:id", protect, updateCustomer);
router.delete("/:id", protect, deleteCustomer);
router.get("/:id/history", protect, getCustomerHistory);

export default router;
