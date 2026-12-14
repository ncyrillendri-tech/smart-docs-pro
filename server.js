
const express = require("express");
const cors = require("cors");
const CloudConvert = require("cloudconvert");

const app = express();

app.use(cors());
app.use(express.json({ limit: "12mb" }));

app.get("/", (req, res) => {
  res.send("SMART DOCS PRO - Serveur opérationnel !");
});

app.post("/convert", async (req, res) => {
  try {
    const apiKey = process.env.CLOUDCONVERT_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Clé CloudConvert non configurée."
      });
    }

    const { filename, fileBase64, outputFormat } = req.body;

    const allowedFormats = ["pdf", "docx", "xlsx", "jpg", "png"];

    if (!filename || !fileBase64 || !allowedFormats.includes(outputFormat)) {
      return res.status(400).json({
        error: "Informations de conversion invalides."
      });
    }

    if (typeof fileBase64 !== "string" || fileBase64.length > 11000000) {
      return res.status(413).json({
        error: "Fichier trop volumineux. Limite : environ 8 Mo."
      });
    }

    const cloudConvert = new CloudConvert(apiKey);

    const job = await cloudConvert.jobs.create({
      tasks: {
        "import-file": {
          operation: "import/base64",
          file: fileBase64,
          filename: filename
        },
        "convert-file": {
          operation: "convert",
          input: "import-file",
          output_format: outputFormat
        },
        "export-file": {
          operation: "export/url",
          input: "convert-file"
        }
      }
    });

    const finishedJob = await cloudConvert.jobs.wait(job.id);
    const files = cloudConvert.jobs.getExportUrls(finishedJob);

    if (!files || !files.length) {
      throw new Error("Aucun fichier converti disponible.");
    }

    res.json({
      success: true,
      downloadUrl: files[0].url,
      filename: files[0].filename
    });

  } catch (error) {
    console.error("Erreur conversion :", error.message);
    res.status(500).json({
      error: "La conversion a échoué. Réessaie plus tard."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("SMART DOCS PRO démarré sur le port " + PORT);
});
