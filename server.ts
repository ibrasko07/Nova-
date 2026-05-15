import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import Replicate from "replicate";
import multer from "multer";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;
const upload = multer({ storage: multer.memoryStorage() });

// Helpers
const getAi = () => {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenAI({ 
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });
};

const getGroq = () => {
  if (!process.env.GROQ_API_KEY) return null;
  return new Groq({ apiKey: process.env.GROQ_API_KEY });
};

const getReplicate = () => {
  if (!process.env.REPLICATE_API_TOKEN) return null;
  return new Replicate({ auth: process.env.REPLICATE_API_TOKEN });
};

app.use(express.json({ limit: '50mb' }));

// API: Chat (Groq with fallback to Gemini)
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, model = "llama3-70b-8192" } = req.body;
    const groq = getGroq();

    if (groq) {
      const completion = await groq.chat.completions.create({
        messages,
        model,
        stream: true,
      });

      res.setHeader('Content-Type', 'text/plain');
      for await (const chunk of completion) {
        res.write(chunk.choices[0]?.delta?.content || '');
      }
      res.end();
    } else {
      // Fallback to Gemini if Groq is not configured
      const ai = getAi();
      const lastMessage = messages[messages.length - 1].content;
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: lastMessage,
      });
      res.json({ content: response.text });
    }
  } catch (error: any) {
    console.error("Chat Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API: Image Generation (Replicate)
app.post("/api/image/generate", async (req, res) => {
  try {
    const { prompt, aspectRatio = "1:1", style = "realistic" } = req.body;
    const replicate = getReplicate();
    if (!replicate) throw new Error("Replicate token not configured");

    const output = await replicate.run(
      "bytedance/sdxl-lightning-4step:5599ed30703defd1d160a25a9a30cf570d5ad395f3ef29684d00938db4ad236",
      {
        input: {
          prompt: `${prompt}, ${style} style, ultra hd, high resolution`,
          width: aspectRatio === "16:9" ? 1024 : 768,
          height: aspectRatio === "9:16" ? 1024 : 768,
        }
      }
    );
    res.json({ output });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// API: Music Generation (Replicate)
app.post("/api/music/generate", async (req, res) => {
  try {
    const { prompt, duration = 30 } = req.body;
    const replicate = getReplicate();
    if (!replicate) throw new Error("Replicate token not configured");

    const output = await replicate.run(
      "meta/musicgen:b05b39c70a0e332c1b4e3be03460a254191fe767b05537600866632426917639",
      {
        input: {
          prompt,
          duration,
          model_version: "stereo-large"
        }
      }
    );
    res.json({ output });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// API: Video Generation (Replicate)
app.post("/api/video/generate", async (req, res) => {
  try {
    const { prompt, imageUrl } = req.body;
    const replicate = getReplicate();
    if (!replicate) throw new Error("Replicate token not configured");

    // Luma Dream Machine or similar on Replicate
    const output = await replicate.run(
      "lucataco/luma-dream-machine:3230e704/dream-machine",
      {
        input: {
          prompt,
          image: imageUrl
        }
      }
    );
    res.json({ output });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// API: Homework / Vision Analysis (Gemini)
app.post("/api/analyze/vision", upload.single('image'), async (req: any, res) => {
  try {
    const { prompt } = req.body;
    const file = req.file;
    if (!file) throw new Error("No image uploaded");

    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          inlineData: {
            mimeType: file.mimetype,
            data: file.buffer.toString('base64'),
          }
        },
        { text: prompt || "Solve this homework step by step with clear explanations." }
      ],
    });
    res.json({ result: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// API: Document Analysis (Gemini)
app.post("/api/analyze/doc", upload.single('doc'), async (req: any, res) => {
  try {
    const { prompt } = req.body;
    const file = req.file;
    if (!file) throw new Error("No document uploaded");

    const ai = getAi();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          inlineData: {
            mimeType: file.mimetype,
            data: file.buffer.toString('base64'),
          }
        },
        { text: prompt || "Summarize this document and extract key points." }
      ],
    });
    res.json({ result: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Vite middleware
async function startServer() {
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
