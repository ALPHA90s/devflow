const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const multer = require("multer");
const fs = require("fs");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const axios = require("axios");
const path = require("path");
require("dotenv").config();

const Project = require("./models/Project");
const User = require("./models/User");

const app = express();
app.use(cors());
app.use(express.json());


// ================= DATABASE =================
mongoose.connect(process.env.MONGO_URL)
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.log("Mongo Error:", err));


// ================= AUTH =================
const auth = (req, res, next) => {
  const token = req.headers.authorization;
  if (!token) return res.status(401).json({ error: "No token" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
};


// ================= FILE STORAGE =================
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  }
});

const upload = multer({ storage });


// ================= SIGNUP =================
app.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: "User exists" });

    const hashed = await bcrypt.hash(password, 10);

    const newUser = new User({
      name: name || "User",
      email,
      password: hashed
    });

    await newUser.save();

    res.json({ message: "Signup successful" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Signup failed" });
  }
});


// ================= LOGIN =================
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: "User not found" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ error: "Wrong password" });

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ token });

  } catch {
    res.status(500).json({ error: "Login failed" });
  }
});


// ================= PROJECT =================
app.post("/create-project", auth, async (req, res) => {
  const project = new Project({
    name: req.body.name,
    description: req.body.description,
    userId: req.userId,
    files: []
  });

  await project.save();
  res.json({ message: "Project created" });
});

app.get("/projects", auth, async (req, res) => {
  const projects = await Project.find({ userId: req.userId });
  res.json(projects);
});


// ================= UPLOAD FILE =================
app.post("/upload-file/:id", auth, upload.single("file"), async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!project) return res.status(404).json({ error: "Project not found" });

    project.files.push({
      originalName: req.file.originalname,
      storedName: req.file.filename
    });

    await project.save();

    res.json({ message: "File uploaded" });

  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Upload failed" });
  }
});


// ================= VIEW FILE =================
app.get("/file/:storedName", (req, res) => {
  try {
    const storedName = decodeURIComponent(req.params.storedName);
    const filePath = path.join(__dirname, "uploads", storedName);

    console.log("VIEW FILE:", filePath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).send("File not found");
    }

    res.sendFile(filePath);

  } catch (err) {
    console.error("View file error:", err);
    res.status(500).send("Error reading file");
  }
});


// ================= DELETE FILE =================
app.delete("/delete-file/:projectId/:storedName", auth, async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      userId: req.userId
    });

    if (!project)
      return res.status(404).json({ error: "Project not found" });

    // Remove file only from database
    project.files = project.files.filter(
      f => f.storedName !== req.params.storedName
    );

    await project.save();

    res.json({ message: "File removed from project" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error deleting file" });
  }
});


// ================= DELETE PROJECT =================
app.delete("/delete-project/:id", auth, async (req, res) => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!project) return res.status(404).json({ error: "Project not found" });

    project.files.forEach(f => {
      const filePath = path.join(__dirname, "uploads", f.storedName);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    });

    await Project.deleteOne({ _id: project._id });

    res.json({ message: "Project deleted" });

  } catch {
    res.status(500).json({ error: "Project delete failed" });
  }
});


// ================= AI =================
app.post("/ai-explain", auth, async (req, res) => {
  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_KEY}`,
      {
        contents: [{ parts: [{ text: req.body.code }] }]
      }
    );

    res.json({
      explanation: response.data.candidates[0].content.parts[0].text
    });

  } catch {
    res.status(500).json({ error: "AI failed" });
  }
});


app.listen(5000, () =>
  console.log("Server running on port 5000")
);
