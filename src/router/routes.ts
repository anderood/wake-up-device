import express, { type Request, type Response } from "express";
import ApiController from "../controllers/api.controller.ts";
import PasscardsController from "../controllers/passcards.controller.ts";

const apiController = new ApiController();
const passcardsController = new PasscardsController();

const router = express.Router();

router.get("/", apiController.index);
router.get("/passcards", passcardsController.list.bind(passcardsController));
router.get("/passcards/:id", passcardsController.show.bind(passcardsController));
router.post("/passcards", passcardsController.store.bind(passcardsController));
router.patch("/passcards/:id", passcardsController.update.bind(passcardsController));
router.put("/passcards/:id", passcardsController.update.bind(passcardsController));
router.delete("/passcards/:id", passcardsController.destroy.bind(passcardsController));

export default router;
