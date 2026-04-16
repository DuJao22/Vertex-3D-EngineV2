import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { spawn } from "child_process";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Directories
  const UPLOAD_DIR = path.join(process.cwd(), "uploads");
  const OUTPUT_DIR = path.join(process.cwd(), "outputs");

  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

  // Task storage
  const tasks: Record<string, any> = {};

  // Multer config
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
      const id = uuidv4();
      const ext = path.extname(file.originalname);
      cb(null, `${id}${ext}`);
    },
  });
  const upload = multer({ storage });

  // API Routes
  app.post("/api/upload", upload.single("file"), (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const taskId = uuidv4();
    const inputPath = req.file.path;
    const outputFilename = `${taskId}.glb`;
    const outputPath = path.join(OUTPUT_DIR, outputFilename);

    tasks[taskId] = {
      id: taskId,
      status: "pending",
      filename: req.file.originalname,
      createdAt: new Date(),
    };

    // Start background process
    processConversion(taskId, inputPath, outputPath);

    res.status(202).json({ task_id: taskId });
  });

  app.get("/api/status/:id", (req, res) => {
    const task = tasks[req.params.id];
    if (!task) return res.status(404).json({ error: "Task not found" });
    res.json(task);
  });

  app.get("/api/download/:id", (req, res) => {
    const task = tasks[req.params.id];
    if (!task || task.status !== "done") {
      return res.status(404).json({ error: "File not ready" });
    }
    res.download(path.join(OUTPUT_DIR, task.outputFile), task.filename.replace(".blend", ".glb"));
  });

    function processConversion(taskId: string, inputPath: string, outputPath: string) {
      tasks[taskId].status = "processing";
      tasks[taskId].progress = 0;
      tasks[taskId].logs = ["Iniciando ambiente de simulação..."];

      // Simulate steps
      const steps = [
        { p: 20, m: "Preparando cena 3D..." },
        { p: 45, m: "Otimizando malhas e vértices..." },
        { p: 70, m: "Gerando texturas e materiais..." },
        { p: 90, m: "Exportando para formato GLB..." },
        { p: 100, m: "Conversão finalizada com sucesso!" }
      ];

      let currentStep = 0;
      const interval = setInterval(() => {
        if (currentStep < steps.length) {
          const step = steps[currentStep];
          tasks[taskId].progress = step.p;
          tasks[taskId].logs.push(step.m);
          currentStep++;
        } else {
          clearInterval(interval);
          tasks[taskId].status = "done";
          tasks[taskId].outputFile = "demo.glb";
          if (!fs.existsSync(path.join(OUTPUT_DIR, "demo.glb"))) {
            fs.writeFileSync(path.join(OUTPUT_DIR, "demo.glb"), "Dummy GLB Content");
          }
        }
      }, 1000);
    }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
