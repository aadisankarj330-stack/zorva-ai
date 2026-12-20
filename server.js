const express = require("express");
const path = require("path");
require("dotenv").config();

const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const OLLAMA_URL =
  process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const DEFAULT_MODEL =
  process.env.OLLAMA_MODEL || "qwen3:1.7b";

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/status", async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!response.ok) throw new Error("Ollama is not responding");

    res.json({
      online: true,
      name: "ZORVA AI",
      model: DEFAULT_MODEL
    });
  } catch (error) {
    res.status(503).json({
      online: false,
      error: "Ollama is not running. Start Ollama and try again."
    });
  }
});

app.get("/api/models", async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!response.ok) throw new Error("Could not get models");

    const data = await response.json();

    res.json({
      models: (data.models || []).map(model => ({
        name: model.name,
        size: model.size
      }))
    });
  } catch (error) {
    res.status(500).json({
      error: "Could not load Ollama models."
    });
  }
});

app.post("/chat", async (req, res) => {
  try {
    const { messages, model, think } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Please provide a message."
      });
    }

    const selectedModel = model || DEFAULT_MODEL;

    const ollamaResponse = await fetch(
      `${OLLAMA_URL}/api/chat`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            {
              role: "system",
              content:
                "You are ZORVA AI, a helpful, friendly and intelligent assistant. Give clear, accurate and useful answers. Do not claim to be NOVA."
            },
            ...messages
          ],
          stream: false,
          think: Boolean(think),
          keep_alive: "30m",
          options: {
            num_ctx: 2048,
            num_predict: 512,
            temperature: 0.6
          }
        }),
        signal: AbortSignal.timeout(120000)
      }
    );

    const data = await ollamaResponse.json();

    if (!ollamaResponse.ok) {
      return res.status(ollamaResponse.status).json({
        error: data.error || "Ollama returned an error."
      });
    }

    res.json({
      reply: data.message?.content || "",
      model: selectedModel
    });

  } catch (error) {
    console.error("Chat error:", error);

    res.status(500).json({
      error:
        error.name === "TimeoutError"
          ? "The model took too long to respond. Try a shorter message."
          : "Cannot connect to Ollama. Make sure Ollama is running."
    });
  }
});

app.listen(PORT, () => {
  console.log("--------------------------------");
  console.log("       ZORVA AI SERVER");
  console.log("--------------------------------");
  console.log(`Website: http://localhost:${PORT}`);
  console.log(`Model: ${DEFAULT_MODEL}`);
  console.log("--------------------------------");
});